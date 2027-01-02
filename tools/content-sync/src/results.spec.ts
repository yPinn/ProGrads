import assert from "node:assert/strict";
import { it } from "node:test";
import type { PrismaClient } from "@prograds/db";
import { syncResults } from "./admission-stats.js";
import { syncDepartments } from "./admissions.js";
import { Resolver } from "./sync.js";

it("keeps admissions and results independent through replacements and removals", async () => {
  const sourcePath = "admissions/2026/ncu/departments.yml";
  const round = {
    id: "round",
    year: 2026,
    admissionGroupId: "group",
    admissionCode: "302",
    group: { code: "sysbio", department: { slug: "biomed", school: { slug: "ncu" } } },
    metadata: { sourcePath, applicantsInService: 3 } as Record<string, unknown>,
  };
  const papers: unknown[] = [];
  const tx = {
    exam: { findMany: async () => [] },
    admissionGroup: { upsert: async () => ({ id: "group" }) },
    admissionRound: {
      findMany: async () => [round],
      upsert: async ({ update }: { update: object }) => Object.assign(round, update),
      update: async ({ data }: { data: object }) => Object.assign(round, data),
    },
    admissionRoundPaper: {
      deleteMany: async () => {
        papers.length = 0;
      },
      create: async ({ data }: { data: { metadata: unknown } }) => {
        papers.push(data.metadata);
        return { id: "slot" };
      },
    },
  };
  const db = {
    ...tx,
    school: { findUnique: async () => ({ id: "school" }) },
    department: { findUnique: async () => ({ id: "dept" }) },
    $transaction: async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
  } as unknown as PrismaClient;
  const options = { "3002": "ds-ust", "3004": null };
  const admissions = (mapped = true) =>
    syncDepartments(
      db,
      new Resolver(db),
      sourcePath,
      JSON.stringify({
        school: "ncu",
        year: 2026,
        depts: [
          {
            dept: "biomed",
            groups: [
              {
                code: "sysbio",
                admission_code: "302",
                note: "preserve",
                papers: [{ name: "Test", weight: 100, ust_options: mapped ? options : undefined }],
              },
            ],
          },
        ],
      }),
    );
  const row = { dept: "biomed", code: "sysbio", official_code: "302", regular: 67.6, waitlist: 45 };
  const refs = {
    source_url: "https://example.edu/r",
    parameters_url: "https://example.edu/p",
    subjects: { "3002": { a0: 46.5, h0: 68, b1: 0.698, nonzero: 34, trimmed: 3 } },
  };
  const results = (rows: object[]) =>
    syncResults(db, [
      {
        path: "admission-stats/2026/ncu/result.yml",
        raw: JSON.stringify({ school: "ncu", year: 2026, ...refs, rows }),
      },
    ]);

  await results([row]);
  await admissions();
  const expected = {
    sourcePath,
    applicantsInService: 3,
    note: "preserve",
    result: { ...refs, ...row },
  };
  assert.deepEqual(round.metadata, expected);
  assert.deepEqual(papers, [{ ustOptions: options }]);
  await admissions();
  await results([row]);
  await results([row]);
  assert.deepEqual(round.metadata, expected);
  assert.deepEqual(papers, [{ ustOptions: options }]);
  await results([{ ...row, waitlist: undefined }]);
  assert.ok(!("waitlist" in (round.metadata.result as object)));
  await results([]);
  assert.ok(!("result" in round.metadata));
  await results([row]);
  await syncResults(db, []);
  await admissions();
  assert.deepEqual(round.metadata, { sourcePath, applicantsInService: 3, note: "preserve" });
  assert.deepEqual(papers, [{ ustOptions: options }]);
  await admissions(false);
  assert.deepEqual(papers, [undefined]);
  await assert.rejects(results([{ ...row, official_code: "303" }]), /code mismatch/);
  await assert.rejects(results([{ ...row, code: "other" }]), /unmatched/);
});

it("replaces a four-paper result independently of admissions and rejects stale or mismatched references", async () => {
  const exam = {
    id: "exam",
    school: { slug: "ntu" },
    year: 2023,
    metadata: { other: true } as Record<string, unknown>,
  };
  const papers = ["dsa", "co-os-b", "math-a", "english-a"].map((slug, i) => ({
    slug,
    factor: i === 3 ? 0.1 : 1,
  }));
  const links = new Map(papers.map((p) => [p.slug, new Set(["csie", "nm"])]));
  const subjects = papers.map((p) => ({
    ...p,
    id: p.slug,
    name: p.slug,
    questions: [{ points: 100 }],
  }));
  const tx = {
    admissionRound: { findMany: async () => [] },
    exam: {
      findMany: async () => [exam],
      update: async ({ data }: { data: object }) => Object.assign(exam, data),
    },
    department: { findFirstOrThrow: async () => ({ id: "csie" }) },
    examSubject: { findMany: async () => subjects },
  };
  const db = {
    $transaction: async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
  } as unknown as PrismaClient;
  const row = { official_code: "905", dept: "csie", name: "資工一般生", regular: 228.1 };
  const sync = (extra: object = {}) =>
    syncResults(
      db,
      [
        {
          path: "admission-stats/2023/ntu/result.yml",
          raw: JSON.stringify({
            school: "ntu",
            year: 2023,
            admission_code: "905",
            prospectus_url: "https://example.edu/p",
            source_url: "https://example.edu/r",
            papers,
            rows: [row],
            ...extra,
          }),
        },
      ],
      links,
    );
  await sync();
  const first = exam.metadata;
  assert.deepEqual(first.writtenTotal, {
    dept: "csie",
    name: row.name,
    admissionCode: "905",
    regular: 228.1,
    prospectusUrl: "https://example.edu/p",
    sourceUrl: "https://example.edu/r",
    papers: papers.map((p) => ({ ...p, id: p.slug, name: p.slug, total: 100 })),
  });
  await sync();
  assert.deepEqual(exam.metadata, first);
  await sync({ rows: [{ ...row, regular: 220 }] });
  assert.equal((exam.metadata.writtenTotal as { regular: number }).regular, 220);
  await sync({ rows: [{ ...row, regular: undefined }] });
  assert.deepEqual(exam.metadata, { other: true });
  await sync();
  await sync({ rows: [] });
  assert.deepEqual(exam.metadata, { other: true });
  await sync();
  await assert.rejects(sync({ admission_code: "906" }), /code mismatch/);
  await assert.rejects(
    sync({ papers: [...papers.slice(1), { slug: "other", factor: 1 }] }),
    /unknown paper other/,
  );
  await assert.rejects(sync({ papers: [...papers.slice(1), papers[1]] }), /duplicate paper/);
  links.set("dsa", new Set(["nm"]));
  await assert.rejects(sync(), /unknown paper dsa/);
  await syncResults(db, []);
  assert.deepEqual(exam.metadata, { other: true });
});
