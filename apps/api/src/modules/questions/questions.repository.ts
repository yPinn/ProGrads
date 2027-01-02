import { Injectable } from "@nestjs/common";
import type { QuestionType } from "@prograds/shared";
import { PrismaService } from "../../prisma/prisma.service.js";

const schoolSelect = {
  id: true,
  slug: true,
  name: true,
  shortName: true,
  admissionsUrl: true,
} as const;

export interface QuestionFilters {
  subject?: string;
  track?: string;
  school?: string;
  year?: number;
  type?: QuestionType;
}

@Injectable()
export class QuestionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  private where(f: QuestionFilters) {
    // School/year live on the exam; track is reached via the paper's departments (M:N).
    const examSubjectWhere = {
      ...(f.track ? { departments: { some: { department: { track: { slug: f.track } } } } } : {}),
      ...(f.school || f.year !== undefined
        ? {
            exam: {
              ...(f.school ? { school: { slug: f.school } } : {}),
              ...(f.year !== undefined ? { year: f.year } : {}),
            },
          }
        : {}),
    };
    return {
      ...(f.type ? { type: f.type } : {}),
      ...(f.subject ? { subjects: { some: { subject: { slug: f.subject } } } } : {}),
      ...(Object.keys(examSubjectWhere).length > 0 ? { examSubject: examSubjectWhere } : {}),
    };
  }

  async findMany(f: QuestionFilters, page: number, pageSize: number) {
    const where = this.where(f);
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.question.findMany({
        where,
        include: {
          subjects: { include: { subject: true } },
          examSubject: {
            select: {
              id: true,
              slug: true,
              name: true,
              departments: { include: { department: true } },
              exam: {
                select: { id: true, year: true, admissionType: true, school: true },
              },
            },
          },
        },
        // Group each paper's questions together (newest year → school → paper), then by
        // in-paper order; externalId is the unique tiebreaker for stable pagination.
        orderBy: [
          { examSubject: { exam: { year: "desc" } } },
          { examSubject: { exam: { school: { slug: "asc" } } } },
          { examSubject: { slug: "asc" } },
          { order: "asc" },
          { externalId: "asc" },
        ],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.question.count({ where }),
    ]);
    return { rows, total };
  }

  // Paper-grouped listing: ExamSubjects matching the filters, each with its ordered question
  // refs for an in-paper question-number selector. Paginated at the paper level.
  async findPapers(f: QuestionFilters, page: number, pageSize: number) {
    const examWhere = {
      ...(f.school ? { school: { slug: f.school } } : {}),
      ...(f.year !== undefined ? { year: f.year } : {}),
    };
    const where = {
      ...(f.track ? { departments: { some: { department: { track: { slug: f.track } } } } } : {}),
      ...(f.subject ? { subjects: { some: { subject: { slug: f.subject } } } } : {}),
      ...(f.type ? { questions: { some: { type: f.type } } } : {}),
      ...(Object.keys(examWhere).length > 0 ? { exam: examWhere } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.examSubject.findMany({
        where,
        include: {
          subjects: { include: { subject: true } },
          departments: { include: { department: true } },
          exam: { select: { id: true, year: true, admissionType: true, school: true } },
          questions: {
            where: f.type ? { type: f.type } : undefined,
            select: { externalId: true, number: true, type: true, metadata: true },
            orderBy: [{ order: "asc" }, { externalId: "asc" }],
          },
        },
        orderBy: [
          { exam: { year: "desc" } },
          { exam: { school: { slug: "asc" } } },
          { slug: "asc" },
        ],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.examSubject.count({ where }),
    ]);
    return { rows, total };
  }

  // Filter facets: subjects/schools/years that actually have content, so the question-bank
  // dropdowns never offer empty options. Subjects carry their paper count (distinct papers, via
  // the paper composition link) — a sync invariant guarantees every paper with questions has a
  // matching subject link.
  async findFacets() {
    const [subjects, schools, years] = await this.prisma.$transaction([
      this.prisma.subject.findMany({
        where: { examSubjects: { some: {} } },
        select: { id: true, slug: true, name: true, _count: { select: { examSubjects: true } } },
        orderBy: [{ examSubjects: { _count: "desc" } }, { name: "asc" }],
      }),
      this.prisma.school.findMany({
        where: { exams: { some: { examSubjects: { some: { questions: { some: {} } } } } } },
        select: schoolSelect,
        orderBy: [{ displayOrder: "asc" }, { slug: "asc" }],
      }),
      this.prisma.exam.findMany({
        where: { examSubjects: { some: { questions: { some: {} } } } },
        select: { year: true },
        distinct: ["year"],
        orderBy: { year: "desc" },
      }),
    ]);
    return { subjects, schools, years };
  }

  findSubjectBySlug(slug: string) {
    return this.prisma.subject.findUnique({
      where: { slug },
      select: { id: true, slug: true, name: true },
    });
  }

  // All questions tagged with a subject (cross-school), minimal columns for the trends pivot:
  // type + the canonical KnowledgePoint join + the exam's year/school. No school/year filtering
  // here — the service needs the full spread to build the school picker and pick a sensible
  // default. knowledgePoints is empty for any subject with no registered taxonomy yet.
  findForTrends(subjectSlug: string) {
    return this.prisma.question.findMany({
      where: { subjects: { some: { subject: { slug: subjectSlug } } } },
      select: {
        type: true,
        knowledgePoints: { select: { knowledgePoint: { select: { name: true } } } },
        examSubject: {
          select: {
            exam: {
              select: { year: true, school: { select: schoolSelect } },
            },
          },
        },
      },
    });
  }

  // The "lead" of a 題組: lowest-order question in the same paper sharing this group slug.
  // The shared passage lives in its contentMd (see content pipeline convention).
  findGroupLead(examSubjectId: string, group: string) {
    return this.prisma.question.findFirst({
      where: { examSubjectId, metadata: { path: ["group"], equals: group } },
      orderBy: [{ order: "asc" }, { externalId: "asc" }],
      select: { externalId: true, metadata: true },
    });
  }

  // Same-paper neighbours for prev/next nav. Ordering mirrors the paper's question order
  // (order asc, externalId asc); tuple comparison gives the immediate neighbour.
  async findSiblings(examSubjectId: string, order: number, externalId: string) {
    const [prev, next] = await this.prisma.$transaction([
      this.prisma.question.findFirst({
        where: {
          examSubjectId,
          OR: [{ order: { lt: order } }, { order, externalId: { lt: externalId } }],
        },
        orderBy: [{ order: "desc" }, { externalId: "desc" }],
        select: { externalId: true, number: true },
      }),
      this.prisma.question.findFirst({
        where: {
          examSubjectId,
          OR: [{ order: { gt: order } }, { order, externalId: { gt: externalId } }],
        },
        orderBy: [{ order: "asc" }, { externalId: "asc" }],
        select: { externalId: true, number: true },
      }),
    ]);
    return { prev, next };
  }

  findStandingRounds(schoolId: string, year: number, departmentIds: string[]) {
    return this.prisma.admissionRound.findMany({
      where: {
        year,
        admissionType: "exam",
        applicantType: "一般生",
        group: { departmentId: { in: departmentIds }, department: { schoolId } },
        writtenWeight: 100,
        methods: { equals: ["written"] },
        AND: [
          { OR: [{ reviewWeight: null }, { reviewWeight: 0 }] },
          { OR: [{ interviewWeight: null }, { interviewWeight: 0 }] },
        ],
        papers: { some: { weight: 100 } },
      },
      select: {
        admissionCode: true,
        metadata: true,
        group: { select: { name: true, department: { select: { name: true } } } },
        papers: { select: { metadata: true } },
      },
      orderBy: { admissionCode: "asc" },
    });
  }

  // Keep full questions in exam order, including the choices and explanation for review.
  findPaperById(examSubjectId: string) {
    return this.prisma.examSubject.findUnique({
      where: { id: examSubjectId },
      include: {
        subjects: { include: { subject: true } },
        departments: { include: { department: true } },
        exam: { include: { school: true } },
        questions: {
          include: {
            subjects: { include: { subject: true } },
            choices: { orderBy: { label: "asc" } },
            explanation: true,
          },
          orderBy: [{ order: "asc" }, { externalId: "asc" }],
        },
      },
    });
  }

  findByExternalId(externalId: string) {
    return this.prisma.question.findUnique({
      where: { externalId },
      include: {
        subjects: { include: { subject: true } },
        choices: { orderBy: { label: "asc" } },
        explanation: true,
        examSubject: {
          include: {
            subjects: { include: { subject: true } },
            departments: { include: { department: true } },
            exam: { include: { school: true } },
          },
        },
      },
    });
  }
}
