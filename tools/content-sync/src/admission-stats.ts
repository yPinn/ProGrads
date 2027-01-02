import type { PrismaClient } from "@prograds/db";
import {
  AdmissionType,
  RegistrationYml,
  ResultYml,
  WrittenTotalSchema,
  type WrittenResultYml,
  type RoundResult,
} from "@prograds/shared";
import { parse as parseYaml } from "yaml";
import { checkAdmissionPath } from "./admissions.js";
import type { Resolver } from "./sync.js";

export type RegistrationResult =
  { school: string; matched: number; unmatched: number } | { skipped: string };

// admission-stats/<year>/<school>/[<season>/]{registration,result}.yml; year/school are cross-checked
// against the file body. The season segment IS the admission_type verbatim (shared
// AdmissionType enum), omitted for the default (exam) — mirrors admissions.ts.
export function parseAdmissionStatsPath(relPath: string): {
  year: number;
  school: string;
  admissionType: AdmissionType;
} {
  const parts = relPath.split("/");
  if (parts.length !== 4 && parts.length !== 5) {
    throw new Error(
      `unexpected admission-stats path: ${relPath} (want admission-stats/<year>/<school>/[<season>/]registration.yml)`,
    );
  }
  const year = Number.parseInt(parts[1] ?? "", 10);
  const school = parts[2] ?? "";
  const season = AdmissionType.safeParse(parts.length === 5 ? parts[3] : "exam");
  if (!Number.isInteger(year) || !school || !season.success) {
    throw new Error(
      `unexpected admission-stats path: ${relPath} (want admission-stats/<year>/<school>/[<season>/]registration.yml)`,
    );
  }
  return { year, school, admissionType: season.data };
}

// Parse, validate and backfill AdmissionRound.applicants from one registration.yml. Rows are
// resolved against existing AdmissionGroup/AdmissionRound rows (created by departments.yml
// sync) by (dept slug, group code) — this content type never creates a round, only enriches
// one already produced by the admissions pipeline. Joint-recruit codes (one number spanning
// several depts) and rows without a resolved `dept` are skipped, not guessed; a dept/round
// that isn't seeded/synced yet is likewise skipped (report only) rather than an error, since
// registration.yml legitimately outruns departments.yml coverage.
export async function syncRegistration(
  prisma: PrismaClient,
  resolver: Resolver,
  relPath: string,
  rawYml: string,
): Promise<RegistrationResult> {
  const yml = RegistrationYml.parse(parseYaml(rawYml));
  const pathRef = checkAdmissionPath(relPath, yml, parseAdmissionStatsPath);

  const school = await resolver.school(yml.school);
  let matched = 0;
  let unmatched = 0;

  for (const row of yml.rows) {
    if (row.joint || !row.dept) {
      unmatched++;
      continue;
    }

    const department = await resolver.department(school.id, row.dept);
    const group = await prisma.admissionGroup.findUnique({
      where: { departmentId_code: { departmentId: department.id, code: row.code ?? "" } },
      select: { id: true },
    });
    if (!group) {
      unmatched++;
      continue;
    }

    const round = await prisma.admissionRound.findUnique({
      where: {
        admissionGroupId_year_admissionType: {
          admissionGroupId: group.id,
          year: yml.year,
          admissionType: pathRef.admissionType,
        },
      },
      select: { id: true, metadata: true },
    });
    if (!round) {
      unmatched++;
      continue;
    }

    // In-service rows share the round with their general-track sibling (no separate
    // AdmissionRound per applicant_type); stash them in metadata instead of overwriting
    // the round's primary applicants figure.
    if (row.applicant_type?.includes("在職")) {
      const existing = (round.metadata as Record<string, unknown> | null) ?? {};
      await prisma.admissionRound.update({
        where: { id: round.id },
        data: { metadata: { ...existing, applicantsInService: row.applicants } },
      });
    } else {
      await prisma.admissionRound.update({
        where: { id: round.id },
        data: { applicants: row.applicants },
      });
    }
    matched++;
  }

  return { school: yml.school, matched, unmatched };
}

// The input is the complete result file set. Replace each owned value as a whole so that
// removed fields, rows and files disappear even on a normal (non-pruning) sync.
export async function syncResults(
  prisma: PrismaClient,
  files: { path: string; raw: string }[],
  departments: ReadonlyMap<string, Set<string>> = new Map(),
) {
  const totals = new Map<string, WrittenResultYml>();
  const results = new Map<string, RoundResult>();
  for (const file of files) {
    const yml = ResultYml.parse(parseYaml(file.raw));
    checkAdmissionPath(file.path, yml, parseAdmissionStatsPath);
    if ("papers" in yml) {
      const key = JSON.stringify([yml.school, yml.year]);
      const [row] = yml.rows;
      if (!row) continue;
      if (yml.admission_code !== row.official_code)
        throw new Error("result code mismatch " + file.path);
      if (row.regular === undefined) continue;
      if (totals.has(key)) throw new Error("duplicate written total " + key);
      totals.set(key, yml);
      continue;
    }
    for (const row of yml.rows) {
      const key = JSON.stringify([yml.school, yml.year, row.dept, row.code]);
      if (results.has(key)) throw new Error("duplicate result group " + key);
      results.set(key, {
        ...row,
        subjects: yml.subjects,
        source_url: yml.source_url,
        parameters_url: yml.parameters_url,
      });
    }
  }
  await prisma.$transaction(async (tx) => {
    const rounds = await tx.admissionRound.findMany({
      where: {
        admissionType: "exam",
        metadata: { path: ["sourcePath"], string_starts_with: "admissions/" },
      },
      select: {
        id: true,
        metadata: true,
        year: true,
        admissionCode: true,
        group: {
          select: {
            code: true,
            department: { select: { slug: true, school: { select: { slug: true } } } },
          },
        },
      },
    });
    for (const round of rounds) {
      const { department, code } = round.group;
      const key = JSON.stringify([department.school.slug, round.year, department.slug, code]);
      const result = results.get(key);
      if (result && result.official_code !== round.admissionCode)
        throw new Error("result code mismatch " + key);
      results.delete(key);
      const old = round.metadata;
      if (!old || typeof old !== "object" || Array.isArray(old)) continue;
      const { result: previous, ...metadata } = old;
      if (!previous && !result) continue;
      await tx.admissionRound.update({
        where: { id: round.id },
        data: { metadata: result ? { ...metadata, result } : metadata },
      });
    }
    if (results.size) throw new Error("unmatched result group " + [...results.keys()].join(", "));

    // A historical exam can have papers but no published admissions season in the catalogue.
    const exams = await tx.exam.findMany({
      where: { admissionType: "exam" },
      select: { id: true, year: true, metadata: true, school: { select: { slug: true } } },
    });
    for (const exam of exams) {
      const key = JSON.stringify([exam.school.slug, exam.year]);
      const result = totals.get(key);
      const old = exam.metadata;
      const { writtenTotal: previous, ...metadata } =
        old && typeof old === "object" && !Array.isArray(old) ? old : {};
      const row = result?.rows[0];
      if (!result || !row) {
        if (previous !== undefined)
          await tx.exam.update({ where: { id: exam.id }, data: { metadata } });
        continue;
      }
      totals.delete(key);
      const department = await tx.department.findFirstOrThrow({
        where: { slug: row.dept, school: { slug: exam.school.slug } },
        select: { id: true },
      });
      const subjects = await tx.examSubject.findMany({
        where: { examId: exam.id },
        select: { id: true, name: true, slug: true, questions: { select: { points: true } } },
      });
      const papers = result.papers.map(({ slug, factor }) => {
        const subject = subjects.find((s) => s.slug === slug);
        // Department links are reconciled later. Only accept papers seen in this import.
        if (!subject || !departments.get(subject.id)?.has(department.id))
          throw new Error("unknown paper " + slug + " for " + key + " " + row.dept);
        if (!subject.questions.length || subject.questions.some((q) => q.points === null))
          throw new Error("incomplete points for " + slug);
        const total = subject.questions.reduce((sum, q) => sum + (q.points ?? 0), 0);
        return { slug, factor, total, id: subject.id, name: subject.name };
      });
      const writtenTotal = WrittenTotalSchema.parse({
        papers,
        dept: row.dept,
        name: row.name,
        admissionCode: row.official_code,
        regular: row.regular,
        sourceUrl: result.source_url,
        prospectusUrl: result.prospectus_url,
      });
      await tx.exam.update({
        where: { id: exam.id },
        data: { metadata: { ...metadata, writtenTotal } },
      });
    }
    if (totals.size) throw new Error("unmatched exam " + [...totals.keys()].join(", "));
  });
}
