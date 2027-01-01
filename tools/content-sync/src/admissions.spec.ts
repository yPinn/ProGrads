import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { PrismaClient } from "@prograds/db";
import { Resolver } from "./sync.js";
import {
  syncDepartments,
  parseAdmissionsPath,
  validateAdmissionTypeMatchesPath,
} from "./admissions.js";

describe("admissions path parsing", () => {
  it("defaults flat schedule paths to exam admission type", () => {
    assert.deepEqual(parseAdmissionsPath("admissions/2026/ntu/schedule.yml"), {
      year: 2026,
      school: "ntu",
      admissionType: "exam",
    });
  });

  it("maps season path segments to admission types", () => {
    assert.equal(
      parseAdmissionsPath("admissions/2026/ntu/recommended/schedule.yml").admissionType,
      "recommended",
    );
    assert.equal(
      parseAdmissionsPath("admissions/2026/ntu/in_service/schedule.yml").admissionType,
      "in_service",
    );
  });

  it("rejects schedule body admission_type that disagrees with the path season", () => {
    const pathRef = parseAdmissionsPath("admissions/2026/ntu/recommended/schedule.yml");
    assert.throws(
      () => validateAdmissionTypeMatchesPath(pathRef, "exam", "schedule.yml"),
      /admission_type mismatch/,
    );
  });
});

describe("syncDepartments file ownership", () => {
  const file = "admissions/2026/ntu/recommended/departments.yml";
  const scope = {
    year: 2026,
    admissionType: "recommended",
    group: { department: { schoolId: "school" } },
    metadata: { path: ["sourcePath"], equals: file },
  };
  function fixture(fail = false) {
    const deletions: unknown[] = [];
    const writes: unknown[] = [];
    const tx = {
      admissionGroup: {
        upsert: async () => ({ id: "kept" }),
        deleteMany: async (args: unknown) => deletions.push(args),
      },
      admissionRound: {
        findMany: async ({ where }: { where: unknown }) => {
          assert.deepEqual(where, scope);
          return [
            {
              id: "current",
              admissionGroupId: "kept",
              metadata: { sourcePath: file, applicantsInService: 3 },
            },
            { id: "old", admissionGroupId: "removed", metadata: { sourcePath: file } },
          ];
        },
        upsert: async ({ update, create }: { update: object; create: object }) => {
          if (fail) throw new Error("write failed");
          writes.push(update, create);
          return { id: "current" };
        },
        deleteMany: async (args: unknown) => deletions.push(args),
      },
      admissionRoundPaper: { deleteMany: async () => ({ count: 0 }) },
    };
    const db = {
      ...tx,
      school: { findUnique: async () => ({ id: "school" }) },
      department: { findUnique: async () => ({ id: "dept" }) },
      $transaction: async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
    } as unknown as PrismaClient;
    const run = () =>
      syncDepartments(
        db,
        new Resolver(db),
        file,
        JSON.stringify({
          school: "ntu",
          year: 2026,
          depts: [
            { dept: "csie", groups: [{ code: "a", note: "internal", metadata: { other: 1 } }] },
          ],
        }),
      );
    return { deletions, writes, run };
  }
  it("retains notes and in-service counts and does not overwrite general applicants", async () => {
    const { run, writes } = fixture();
    await run();
    assert.equal(writes.length, 2);
    for (const row of writes) {
      assert.ok(row && typeof row === "object" && "metadata" in row);
      assert.deepEqual(row.metadata, {
        sourcePath: file,
        note: "internal",
        other: 1,
        applicantsInService: 3,
      });
      assert.ok(!("applicants" in row));
    }
  });
  it("only removes missing rounds for this source, school, year and type, then only their orphaned groups", async () => {
    const { run, deletions } = fixture();
    await run();
    assert.deepEqual(deletions, [
      { where: { ...scope, id: { in: ["old"] } } },
      { where: { id: { in: ["removed"] }, rounds: { none: {} } } },
    ]);
  });
  it("never cleans up after a failed import", async () => {
    const { run, deletions } = fixture(true);
    await assert.rejects(run(), /write failed/);
    assert.deepEqual(deletions, []);
  });
});
