import { Injectable } from "@nestjs/common";
import type {
  AdmissionEvent,
  AdmissionGroup,
  AdmissionScheduleItem,
  AdmissionSeasonInfo,
} from "@prograds/shared";
import { AdmissionsRepository } from "./admissions.repository.js";

// Key a season by (year, admissionType) — the join key shared with admission_round, since
// there's no FK between the two tables.
function seasonKey(year: number, admissionType: string): string {
  return `${year}:${admissionType}`;
}

interface ScheduleEventRow {
  event: AdmissionEvent;
  at: Date;
  endAt: Date | null;
  location: string | null;
  sequence: number | null;
  season: {
    year: number;
    admissionType: AdmissionScheduleItem["admissionType"];
    school: AdmissionScheduleItem["school"];
  };
}

function mapScheduleEvent(e: ScheduleEventRow): AdmissionScheduleItem {
  const { slug, name, shortName } = e.season.school;
  return {
    school: { slug, name, shortName },
    year: e.season.year,
    admissionType: e.season.admissionType,
    event: e.event,
    at: e.at.toISOString(),
    endAt: e.endAt ? e.endAt.toISOString() : null,
    location: e.location,
    sequence: e.sequence,
  };
}

@Injectable()
export class AdmissionsService {
  constructor(private readonly repo: AdmissionsRepository) {}

  // A department's admission groups, each carrying its per-year rounds (quota / subjects / schedule).
  async getGroups(filters: {
    school: string;
    dept: string;
    year?: number;
  }): Promise<AdmissionGroup[]> {
    const [groups, seasons] = await Promise.all([
      this.repo.findGroups(filters),
      this.repo.findSeasons(filters.school),
    ]);
    const seasonByKey = new Map<string, AdmissionSeasonInfo>(
      seasons.map((s) => [
        seasonKey(s.year, s.admissionType),
        {
          announcedAt: s.announcedAt ? s.announcedAt.toISOString() : null,
          applicationFee: s.applicationFee,
          interviewFee: s.interviewFee,
          feeWaiver: s.feeWaiver,
        },
      ]),
    );

    return groups.map((g) => ({
      id: g.id,
      code: g.code,
      name: g.name,
      displayOrder: g.displayOrder,
      rounds: g.rounds.map((r) => ({
        year: r.year,
        admissionType: r.admissionType,
        admissionCode: r.admissionCode,
        applicantType: r.applicantType,
        quota: r.quota,
        applicants: r.applicants,
        admitted: r.admitted,
        resultBatch: r.resultBatch,
        methods: r.methods,
        calculator: r.calculator,
        writtenWeight: r.writtenWeight,
        reviewWeight: r.reviewWeight,
        interviewWeight: r.interviewWeight,
        interviewAt: r.interviewAt ? r.interviewAt.toISOString() : null,
        tiebreak: r.tiebreak,
        sourceUrl: r.sourceUrl,
        season: seasonByKey.get(seasonKey(r.year, r.admissionType)) ?? null,
        papers: r.papers.map((p) => ({
          name: p.name,
          section: p.section,
          weight: p.weight,
          note: p.note,
          subjects: p.subjects.map((link) => ({
            id: link.subject.id,
            slug: link.subject.slug,
            name: link.subject.name,
          })),
        })),
      })),
    }));
  }

  // School-level events of one admission season (year), flattened with school + time.
  async getSchedule(filters: {
    year: number;
    school?: string;
    event?: AdmissionEvent;
  }): Promise<AdmissionScheduleItem[]> {
    const events = await this.repo.findEvents(filters);
    return events.map(mapScheduleEvent);
  }

  // Next N events across all schools/years by absolute time (deadline-reminder widgets).
  async getUpcomingSchedule(limit: number): Promise<AdmissionScheduleItem[]> {
    const events = await this.repo.findUpcomingEvents(limit);
    return events.map(mapScheduleEvent);
  }
}
