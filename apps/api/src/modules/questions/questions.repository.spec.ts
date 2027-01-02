import { describe, expect, it, vi } from "vitest";
import { QuestionsRepository } from "./questions.repository.js";
import type { PrismaService } from "../../prisma/prisma.service.js";

it("limits standing candidates to this school's written-only 100% rounds and paper slots", async () => {
  const findMany = vi.fn().mockResolvedValue([]);
  const repo = new QuestionsRepository({
    admissionRound: { findMany },
  } as unknown as PrismaService);
  await repo.findStandingRounds("ncu", 2026, ["biomed"]);
  expect(findMany.mock.calls[0]?.[0].where).toMatchObject({
    year: 2026,
    admissionType: "exam",
    applicantType: "一般生",
    group: { departmentId: { in: ["biomed"] }, department: { schoolId: "ncu" } },
    writtenWeight: 100,
    methods: { equals: ["written"] },
    papers: { some: { weight: 100 } },
    AND: [
      { OR: [{ reviewWeight: null }, { reviewWeight: 0 }] },
      { OR: [{ interviewWeight: null }, { interviewWeight: 0 }] },
    ],
  });
});

describe("QuestionsRepository.findPapers", () => {
  it("applies the requested type filter to returned question refs", async () => {
    const examSubjectFindMany = vi.fn().mockResolvedValue([]);
    const examSubjectCount = vi.fn().mockResolvedValue(0);
    const prisma = {
      examSubject: {
        findMany: examSubjectFindMany,
        count: examSubjectCount,
      },
      $transaction: (queries: Array<Promise<unknown>>) => Promise.all(queries),
    } as unknown as PrismaService;

    const repo = new QuestionsRepository(prisma);

    await repo.findPapers({ type: "mc" }, 1, 20);

    expect(examSubjectFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          questions: expect.objectContaining({
            where: { type: "mc" },
          }),
        }),
      }),
    );
  });
});
