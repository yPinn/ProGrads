import type { PrismaClient } from "@prograds/db";
import { AdmissionType, DepartmentsYml, ScheduleYml } from "@prograds/shared";
import { parse as parseYaml } from "yaml";
import type { Resolver } from "./sync.js";

export type ScheduleResult =
  { seasonId: string; events: number; slots: number } | { skipped: string };

export type DepartmentsResult =
  { school: string; groups: number; rounds: number; papers: number } | { skipped: string };

// Date-only values are stored at Taipei midnight, matching the content convention
// (T00:00:00+08:00). Full datetimes already carry their offset, so use them as-is.
function dayStart(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00+08:00`);
}

// interview_at may be a date (YYYY-MM-DD) or a full datetime; the former gets Taipei midnight.
function toDate(value: string): Date {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? dayStart(value) : new Date(value);
}

// admissions/<year>/<school>/[<season>/]<file>; year/school are cross-checked against the
// file body. The season segment IS the admission_type verbatim (shared AdmissionType enum),
// omitted for the default (exam) — no separate path↔type vocabulary to keep in sync.
export function parseAdmissionsPath(relPath: string): {
  year: number;
  school: string;
  admissionType: AdmissionType;
} {
  const parts = relPath.split("/");
  if (parts.length !== 4 && parts.length !== 5) {
    throw new Error(
      `unexpected admissions path: ${relPath} (want admissions/<year>/<school>/[<season>/]<file>)`,
    );
  }
  const year = Number.parseInt(parts[1] ?? "", 10);
  const school = parts[2] ?? "";
  const season = AdmissionType.safeParse(parts.length === 5 ? parts[3] : "exam");
  if (!Number.isInteger(year) || !school || !season.success) {
    throw new Error(
      `unexpected admissions path: ${relPath} (want admissions/<year>/<school>/[<season>/]<file>)`,
    );
  }
  return { year, school, admissionType: season.data };
}

export function validateAdmissionTypeMatchesPath(
  pathRef: { admissionType: AdmissionType },
  admissionType: AdmissionType,
  relPath: string,
): void {
  if (pathRef.admissionType !== admissionType) {
    throw new Error(
      `admission_type mismatch in ${relPath}: body "${admissionType}" != path-derived "${pathRef.admissionType}"`,
    );
  }
}

export function checkAdmissionPath(
  relPath: string,
  body: { school: string; year: number; admission_type?: AdmissionType },
  parsePath = parseAdmissionsPath,
) {
  const ref = parsePath(relPath);
  if (body.school !== ref.school || body.year !== ref.year)
    throw new Error(relPath + ": school/year mismatch with " + body.school + "/" + body.year);
  if (body.admission_type !== undefined)
    validateAdmissionTypeMatchesPath(ref, body.admission_type, relPath);
  return ref;
}

// Parse, validate, resolve and upsert one schedule.yml: the school-level admission season
// (fees / status / announcement) plus its flat event calendar and exam-period timetable.
// Children have no natural key, so they are replaced wholesale, mirroring the question sync.
export async function syncSchedule(
  prisma: PrismaClient,
  resolver: Resolver,
  relPath: string,
  rawYml: string,
): Promise<ScheduleResult> {
  const yml = ScheduleYml.parse(parseYaml(rawYml));
  checkAdmissionPath(relPath, yml);

  const school = await resolver.school(yml.school);

  // Flatten the per-day period timetable into one row per (date, period).
  const slotRows = yml.slots.flatMap((day) =>
    day.periods.map((p) => ({
      date: dayStart(day.date),
      period: p.period,
      startTime: p.start,
      endTime: p.end,
      note: p.note ?? null,
    })),
  );

  let seasonId = "";
  await prisma.$transaction(async (tx) => {
    const seasonData = {
      status: yml.status,
      announcedAt: yml.announced_at ? dayStart(yml.announced_at) : null,
      applicationFee: yml.fees?.application ?? null,
      interviewFee: yml.fees?.interview ?? null,
      feeWaiver: yml.fees?.waiver ?? [],
      sourceUrl: yml.source_url ?? null,
      metadata: { ...(yml.metadata ?? {}), sourcePath: relPath },
    };
    const season = await tx.admissionSeason.upsert({
      where: {
        schoolId_year_admissionType: {
          schoolId: school.id,
          year: yml.year,
          admissionType: yml.admission_type,
        },
      },
      update: seasonData,
      create: {
        schoolId: school.id,
        year: yml.year,
        admissionType: yml.admission_type,
        ...seasonData,
      },
    });
    seasonId = season.id;

    await tx.admissionSeasonEvent.deleteMany({ where: { seasonId: season.id } });
    if (yml.schedule.length > 0) {
      await tx.admissionSeasonEvent.createMany({
        data: yml.schedule.map((e) => ({
          seasonId: season.id,
          event: e.event,
          at: new Date(e.at),
          endAt: e.end ? new Date(e.end) : null,
          location: e.location ?? null,
          sequence: e.sequence ?? null,
          note: e.note ?? null,
        })),
      });
    }

    await tx.admissionExamSlot.deleteMany({ where: { seasonId: season.id } });
    if (slotRows.length > 0) {
      await tx.admissionExamSlot.createMany({
        data: slotRows.map((s) => ({ seasonId: season.id, ...s })),
      });
    }
  });

  return { seasonId, events: yml.schedule.length, slots: slotRows.length };
}

// Parse, validate, resolve and upsert one departments.yml: the per-department admission
// groups and their year-level rounds (quota / methods / weights / papers). Groups are
// content-derived here (no longer referenced by question content), so this is their single
// source of truth. Round children (papers + derived subject list) are replaced wholesale.
export async function syncDepartments(
  prisma: PrismaClient,
  resolver: Resolver,
  relPath: string,
  rawYml: string,
): Promise<DepartmentsResult> {
  const yml = DepartmentsYml.parse(parseYaml(rawYml));
  const pathRef = checkAdmissionPath(relPath, yml);

  const school = await resolver.school(yml.school);
  const scope = {
    year: yml.year,
    admissionType: pathRef.admissionType,
    group: { department: { schoolId: school.id } },
    metadata: { path: ["sourcePath"], equals: relPath },
  };
  const previous = await prisma.admissionRound.findMany({
    where: scope,
    select: { id: true, admissionGroupId: true, metadata: true },
  });
  const remaining = new Map(previous.map((row) => [row.admissionGroupId, row]));
  let groups = 0;
  let rounds = 0;
  let papers = 0;

  for (const dep of yml.depts) {
    const department = await resolver.department(school.id, dep.dept);

    for (const [index, g] of dep.groups.entries()) {
      // Resolve paper subjects before the transaction (cached reference reads).
      const paperDefs = await Promise.all(
        (g.papers ?? []).map(async (p) => ({
          name: p.name,
          section: p.section ?? null,
          weight: p.weight ?? null,
          metadata: p.ust_options ? { ustOptions: p.ust_options } : undefined,
          note: p.note ?? null,
          subjectIds: await Promise.all(
            (p.subjects ?? []).map((s) => resolver.subject(s).then((r) => r.id)),
          ),
        })),
      );

      const roundData = {
        quota: g.quota ?? null,
        sourceUrl: dep.source_url ?? null,
        admissionCode: g.admission_code ?? null,
        applicantType: g.applicant_type ?? null,
        resultBatch: g.result_batch ?? null,
        methods: g.methods ?? [],
        calculator: g.calculator ?? null,
        writtenWeight: g.exam?.written ?? null,
        reviewWeight: g.exam?.review ?? null,
        interviewWeight: g.exam?.interview ?? null,
        interviewAt: g.interview_at ? toDate(g.interview_at) : null,
        tiebreak: g.tiebreak ?? [],
      };

      await prisma.$transaction(async (tx) => {
        const group = await tx.admissionGroup.upsert({
          where: { departmentId_code: { departmentId: department.id, code: g.code } },
          update: {
            name: g.name ?? "",
            displayOrder: index,
            metadata: { ...(g.metadata ?? {}), sourcePath: relPath },
          },
          create: {
            departmentId: department.id,
            code: g.code,
            name: g.name ?? "",
            displayOrder: index,
            metadata: { ...(g.metadata ?? {}), sourcePath: relPath },
          },
        });
        // Registration and results have independent lifecycles from the prospectus.
        const old = remaining.get(group.id)?.metadata;
        const { applicantsInService: count, result } =
          old && typeof old === "object" && !Array.isArray(old) ? old : {};
        const metadata = {
          ...g.metadata,
          sourcePath: relPath,
          ...(g.note !== undefined ? { note: g.note } : {}),
          ...(typeof count === "number" ? { applicantsInService: count } : {}),
          ...(result ? { result } : {}),
        };
        remaining.delete(group.id);
        const round = await tx.admissionRound.upsert({
          where: {
            admissionGroupId_year_admissionType: {
              admissionGroupId: group.id,
              year: yml.year,
              admissionType: pathRef.admissionType,
            },
          },
          update: { ...roundData, metadata },
          create: {
            admissionGroupId: group.id,
            year: yml.year,
            admissionType: pathRef.admissionType,
            ...roundData,
            metadata,
          },
        });
        rounds++;

        // Rebuild papers + their subject links.
        await tx.admissionRoundPaper.deleteMany({ where: { roundId: round.id } });
        for (const pd of paperDefs) {
          const paper = await tx.admissionRoundPaper.create({
            data: {
              roundId: round.id,
              name: pd.name,
              section: pd.section,
              weight: pd.weight,
              metadata: pd.metadata,
              note: pd.note,
            },
          });
          if (pd.subjectIds.length > 0) {
            await tx.admissionRoundPaperSubject.createMany({
              data: pd.subjectIds.map((subjectId) => ({ paperId: paper.id, subjectId })),
            });
          }
          papers++;
        }
      });
      groups++;
    }
  }

  // Recheck ownership at deletion time, and never sweep unrelated orphan groups.
  if (remaining.size) {
    await prisma.$transaction(async (tx) => {
      await tx.admissionRound.deleteMany({
        where: { ...scope, id: { in: [...remaining.values()].map((r) => r.id) } },
      });
      await tx.admissionGroup.deleteMany({
        where: { id: { in: [...remaining.keys()] }, rounds: { none: {} } },
      });
    });
  }

  return { school: yml.school, groups, rounds, papers };
}
