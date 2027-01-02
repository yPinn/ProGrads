import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { PrismaClient } from "@prograds/db";
import { Resolver, syncFile } from "./sync.js";

function questionMarkdown(extraFrontmatter = "", extraSections = ""): string {
  return `---
question_id: ntu-2026-co-os-q01
exam_subject: 計算機結構與作業系統
subjects:
  - os
departments:
  - csie
question_type: essay
source_url: ""
license_status: school_official
knowledge_points: []
${extraFrontmatter}---

## 題目

Explain scheduling.
${extraSections}`;
}

function makePrisma(
  calls: Array<{ method: string; args: unknown }>,
  kpCalls: Array<{ method: string; args: unknown }> = [],
  paper = {
    metadata: {} as Record<string, unknown>,
    updates: [] as unknown[],
    choices: [] as unknown[],
  },
  questionWrites: Array<{ create: { metadata: object }; update: { metadata: object } }> = [],
): PrismaClient {
  const tx = {
    exam: {
      upsert: async ({ update }: { update: object }) => {
        assert.ok(
          !("metadata" in update),
          "question re-import must preserve Exam.metadata.writtenTotal",
        );
        return { id: "exam-1" };
      },
    },
    examSubject: {
      upsert: async () => ({ id: "exam-subject-1", metadata: paper.metadata }),
      update: async (args: unknown) => paper.updates.push(args),
    },
    question: {
      upsert: async (data: (typeof questionWrites)[number]) => {
        questionWrites.push(data);
        return { id: "question-1" };
      },
    },
    questionSubject: {
      deleteMany: async () => ({ count: 1 }),
      createMany: async () => ({ count: 1 }),
    },
    questionKnowledgePoint: {
      deleteMany: async () => ({ count: 0 }),
      createMany: async (args: unknown) => {
        kpCalls.push({ method: "createMany", args });
        return { count: 1 };
      },
    },
    choice: {
      deleteMany: async () => ({ count: 0 }),
      createMany: async (args: unknown) => paper.choices.push(args),
    },
    explanation: {
      upsert: async (args: unknown) => {
        calls.push({ method: "upsert", args });
        return { id: "explanation-1" };
      },
      deleteMany: async (args: unknown) => {
        calls.push({ method: "deleteMany", args });
        return { count: 1 };
      },
    },
  };

  return {
    school: { findUnique: async () => ({ id: "school-1" }) },
    department: { findUnique: async () => ({ id: "department-1" }) },
    subject: { findUnique: async () => ({ id: "subject-1" }) },
    knowledgePoint: { findFirst: async () => ({ id: "kp-1" }) },
    $transaction: async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
  } as unknown as PrismaClient;
}

describe("syncFile explanation handling", () => {
  it("deletes a stale explanation when the standard answer section is absent", async () => {
    const calls: Array<{ method: string; args: unknown }> = [];
    const prisma = makePrisma(calls);
    const resolver = new Resolver(prisma);

    await syncFile(prisma, resolver, "questions/ntu/2026/co-os/q01.md", questionMarkdown());

    assert.deepEqual(
      calls.map((call) => call.method),
      ["deleteMany"],
    );
    assert.deepEqual(calls[0]?.args, { where: { questionId: "question-1" } });
  });

  it("upserts an explanation when the standard answer section has content", async () => {
    const calls: Array<{ method: string; args: unknown }> = [];
    const prisma = makePrisma(calls);
    const resolver = new Resolver(prisma);

    await syncFile(
      prisma,
      resolver,
      "questions/ntu/2026/co-os/q01.md",
      questionMarkdown(
        "",
        `
## 標準解答

Use round-robin scheduling.
`,
      ),
    );

    assert.deepEqual(
      calls.map((call) => call.method),
      ["upsert"],
    );
    assert.match(JSON.stringify(calls[0]?.args), /Use round-robin scheduling/);
  });
});

describe("syncFile knowledge point handling", () => {
  it("writes a QuestionKnowledgePoint row resolved from knowledge_point_slugs", async () => {
    const calls: Array<{ method: string; args: unknown }> = [];
    const kpCalls: Array<{ method: string; args: unknown }> = [];
    const prisma = makePrisma(calls, kpCalls);
    const resolver = new Resolver(prisma);

    await syncFile(
      prisma,
      resolver,
      "questions/ntu/2026/co-os/q01.md",
      questionMarkdown("knowledge_point_slugs:\n  - master-theorem\n"),
    );

    assert.equal(kpCalls.length, 1);
    assert.deepEqual(kpCalls[0]?.args, {
      data: [{ questionId: "question-1", knowledgePointId: "kp-1" }],
    });
  });

  it("skips QuestionKnowledgePoint createMany when knowledge_point_slugs is empty", async () => {
    const calls: Array<{ method: string; args: unknown }> = [];
    const kpCalls: Array<{ method: string; args: unknown }> = [];
    const prisma = makePrisma(calls, kpCalls);
    const resolver = new Resolver(prisma);

    await syncFile(prisma, resolver, "questions/ntu/2026/co-os/q01.md", questionMarkdown());

    assert.deepEqual(kpCalls, []);
  });
});

describe("syncFile paper and body", () => {
  const file = "questions/ntu/2026/co-os/q01.md";
  it("writes and clears scoring and preserves disputes without an explanation", async () => {
    const writes: Array<{ create: { metadata: object }; update: { metadata: object } }> = [];
    const db = makePrisma([], [], undefined, writes);
    const resolver = new Resolver(db);
    for (const fields of [
      "scoring: per_option\npoints: 5\ndeduction: 0.5\nreview_status: flagged\n",
      "scoring: single\n",
      "",
    ]) {
      const raw = questionMarkdown(
        fields,
        "\n## 選項\n- (A) first\n- (B) next\n## 答案\nA",
      ).replace("question_type: essay", "question_type: mc");
      await syncFile(db, resolver, file, raw);
    }
    for (const op of ["create", "update"] as const) {
      assert.deepEqual(writes[0]![op].metadata, {
        ...writes[2]![op].metadata,
        scoring: "per_option",
        deduction: 0.5,
        ungraded: true,
      });
      assert.deepEqual(writes[1]![op].metadata, { ...writes[2]![op].metadata, scoring: "single" });
      assert.ok(!("scoring" in writes[2]![op].metadata));
      assert.ok(!("ungraded" in writes[2]![op].metadata));
    }
  });
  it("clears a removed duration without dropping other metadata", async () => {
    const paper = { metadata: { durationMinutes: 55, other: 1 }, updates: [], choices: [] };
    const db = makePrisma([], [], paper);
    await syncFile(db, new Resolver(db), file, questionMarkdown());
    assert.deepEqual(paper.updates, [
      { where: { id: "exam-subject-1" }, data: { metadata: { other: 1 } } },
    ]);
  });
  it("preserves continuation lines in a choice", async () => {
    const paper = { metadata: {}, updates: [], choices: [] };
    const db = makePrisma([], [], paper);
    const raw = questionMarkdown(
      "",
      "\n## 選項\n- (A) first\n  continued\n- (B) next\n## 答案\nA",
    ).replace("question_type: essay", "question_type: mc");
    await syncFile(db, new Resolver(db), file, raw);
    assert.deepEqual(paper.choices, [
      {
        data: [
          {
            questionId: "question-1",
            label: "A",
            contentMd: "first\n  continued",
            isCorrect: true,
          },
          { questionId: "question-1", label: "B", contentMd: "next", isCorrect: false },
        ],
      },
    ]);
  });
  it("rejects unread headings before any transaction", async () => {
    const calls: Array<{ method: string; args: unknown }> = [];
    const db = makePrisma(calls);
    await assert.rejects(
      syncFile(db, new Resolver(db), file, questionMarkdown("", "\n## other\ntext")),
      /unread heading/,
    );
    assert.deepEqual(calls, []);
  });
});
