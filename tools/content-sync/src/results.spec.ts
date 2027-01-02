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
