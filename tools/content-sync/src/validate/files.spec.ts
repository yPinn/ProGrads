import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { parseQuestionBody } from "../body.js";
import { admissionsValidator } from "./admissions.js";
import { admissionStatsValidator } from "./admission-stats.js";
import { questionsValidator } from "./questions.js";
import type { ContentValidator } from "./runner.js";

function check(validator: ContentValidator, rel: string, raw: string) {
  const dir = mkdtempSync(join(tmpdir(), "validation-"));
  try {
    const file = join(dir, "sample");
    writeFileSync(file, raw);
    return validator.checkFile(rel, file);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const question = (body: string, status = "ai_generated", scoring?: string, type = "mc") =>
  check(
    questionsValidator,
    "ntu/2026/test/q01.md",
    [
      "---",
      "question_id: ntu-2026-test-q01",
      "exam_subject: Test",
      "subjects: [os]",
      "departments: [csie]",
      "question_type: " + type,
      ...(scoring ? ["scoring: " + scoring] : []),
      'source_url: ""',
      "license_status: school_official",
      "review_status: " + status,
      "---",
      body,
    ].join("\n"),
  );
const stem = "## 題目\nTest\n";
const choices = "## 選項\n- (A) one\n- (B) two\n";
const answer = "## 答案\nA";
const valid = stem + choices + answer;
describe("question body validation", () => {
  it("validates the optional choice scoring rule against type and answer", () => {
    assert.deepEqual(question(valid, undefined, "single").errors, []);
    assert.deepEqual(
      question(valid, undefined, "per_option\npoints: 5\ndeduction: 0.5").errors,
      [],
    );
    for (const fields of ["single\ndeduction: 1", "single\npoints: 5\ndeduction: -1"]) {
      assert.match(question(valid, undefined, fields).errors.join(), /deduction/);
    }
    assert.deepEqual(question(valid, undefined, "per_option").errors, []);
    assert.deepEqual(question(valid, undefined, "multiple").errors, []);
    assert.deepEqual(question(valid + ",B", undefined, "per_option").errors, []);
    assert.deepEqual(question(valid + ",B", "flagged", "single").errors, []);
    assert.match(question(valid + ",B", undefined, "single").errors.join(), /scoring/);
    assert.match(question(valid, undefined, "unknown").errors.join(), /scoring/);
    assert.match(question(stem, undefined, "per_option", "essay").errors.join(), /scoring/);
  });
  it("accepts multiline choices", () => {
    assert.deepEqual(question(valid.replace("one", "one\n  continued")).errors, []);
  });
  for (const fence of ["```", "~~~"])
    it("preserves fenced headings with " + fence, () => {
      const code = [fence + "js", "## 題目", "## other", fence.slice(1), "## 答案", fence].join(
        "\n",
      );
      const raw = stem + code + "\n" + choices + answer;
      assert.deepEqual(question(raw).errors, []);
      assert.equal(parseQuestionBody(raw, true).questionMd, "Test\n" + code);
      assert.match(question(raw + "\n## other").errors.join(), /unread heading/);
    });
  for (const [name, body, pattern] of [
    ["unread", valid + "\n## 題組情境\nextra", /unread heading/],
    ["duplicate", valid + "\n## 題目\nmore", /duplicate heading/],
    ["absent stem", choices + answer, /題目/],
    ["empty stem", "## 題目\n \n" + choices + answer, /題目/],
    ["absent choices", stem + answer, /選項/],
    ["bad choices", stem + "## 選項\nbroken\n" + answer, /選項/],
    ["absent answer", stem + choices, /答案/],
    ["bad answer", stem + choices + "## 答案\n123", /答案/],
    ["partially invalid answer", valid + ",junk", /答案/],
    ["unknown label", valid + ",C", /not in choices/],
    ["duplicate labels", valid.replace("(B)", "（a）"), /duplicate choice/],
  ] as const)
    it("rejects " + name, () => assert.match(question(body).errors.join(), pattern));
  for (const claim of ["官方答案", "官方解答", "官方取"])
    it("warns on " + claim, () => {
      const r = question(valid + "\n## 標準解答\n" + claim);
      assert.deepEqual(r.errors, []);
      assert.ok(r.warnings?.[0]?.includes(claim));
    });
  it("accepts 無 as the answer of a flagged question only", () => {
    const none = stem + choices + "## 答案\n無";
    assert.deepEqual(question(none, "flagged").errors, []);
    assert.deepEqual(parseQuestionBody(none, true).correctLabels, []);
    assert.match(question(none).errors.join(), /needs review_status flagged/);
  });
  it("accepts the six sections and a multi-select answer", () => {
    const r = question("## 題組篇章\nintro\n" + valid + ",B\n## 標準解答\nx\n## 知識點延伸\ny");
    assert.deepEqual(r.errors, []);
    assert.deepEqual(r.warnings, []);
  });
});

describe("admission file validation", () => {
  it("checks result sources, subject parameters and group identity", () => {
    const row = {
      dept: "biomed",
      code: "sysbio",
      official_code: "302",
      regular: 67.6,
      waitlist: 45,
    };
    const parameters = { a0: 46.5, h0: 68, b1: 0.698, nonzero: 34, trimmed: 3 };
    const validate = (extra: object) =>
      check(
        admissionStatsValidator,
        "2026/ncu/result.yml",
        JSON.stringify({
          school: "ncu",
          year: 2026,
          source_url: "https://example.edu/r",
          parameters_url: "https://example.edu/p",
          subjects: { "3002": parameters },
          rows: [row],
          ...extra,
        }),
      ).errors;
    assert.deepEqual(validate({}), []);
    for (const invalid of [
      { year: 2025 },
      { source_url: "" },
      { rows: [row, row] },
      { rows: [{ ...row, regular: -1 }] },
      { subjects: { "3002": { ...parameters, trimmed: 18 } } },
      { subjects: { "3002": { ...parameters, b1: 0 } } },
    ]) {
      assert.ok(validate(invalid).length);
    }
  });
  const departments = (depts: unknown[]) =>
    check(
      admissionsValidator,
      "2026/ntu/departments.yml",
      JSON.stringify({ school: "ntu", year: 2026, depts }),
    );
  it("rejects duplicate named or default codes even across repeated department blocks", () => {
    for (const groups of [
      [{}, { code: "" }],
      [{ code: "se" }, { code: "se" }],
    ]) {
      assert.match(departments([{ dept: "csie", groups }]).errors.join(), /duplicate group code/);
    }
    assert.match(
      departments(["csie", "csie"].map((dept) => ({ dept, groups: [{}] }))).errors.join(),
      /duplicate group code/,
    );
    assert.deepEqual(
      departments(["csie", "nm"].map((dept) => ({ dept, groups: [{}, { code: "se" }] }))).errors,
      [],
    );
  });
  it("only accepts group-level papers", () => {
    const papers = [{ name: "Test" }];
    assert.match(departments([{ dept: "csie", groups: [{}], papers }]).errors.join(), /papers/);
    assert.deepEqual(departments([{ dept: "csie", groups: [{ papers }] }]).errors, []);
  });
  for (const [validator, file, extra] of [
    [admissionsValidator, "schedule.yml", {}],
    [admissionsValidator, "departments.yml", { depts: [] }],
    [admissionStatsValidator, "registration.yml", { rows: [] }],
  ] as const)
    it("checks path and body for " + file, () => {
      const run = (prefix: string) =>
        check(
          validator,
          prefix + "/" + file,
          JSON.stringify({ year: 2026, school: "ntu", ...extra }),
        ).errors;
      assert.deepEqual(run("2026/ntu"), []);
      for (const prefix of ["2025/ntu", "2026/nthu", "2026/ntu/bogus"])
        assert.ok(run(prefix).length, prefix);
      if (file !== "departments.yml")
        assert.match(run("2026/ntu/recommended").join(), /admission_type/);
      else assert.deepEqual(run("2026/ntu/recommended"), []);
    });
});
