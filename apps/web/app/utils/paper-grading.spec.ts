import type { Explanation } from "@prograds/shared";
import { describe, expect, it } from "vitest";
import {
  allowsSeveral,
  answerLine,
  autoPoints,
  gradePaper,
  isAnswerRight,
  isAutoGradable,
  selfPoints,
} from "./paper-grading";

const choices = [{ label: "A", contentMd: "x", isCorrect: true }];
const explanation: Explanation = {
  standardAnswer: "x",
  answerType: "single_choice",
  confidence: "high",
  reviewStatus: "ai_reviewed",
  modelUsed: null,
};

describe("paper grading", () => {
  it("keeps ungraded choices visible without counting their points or answers", () => {
    const questions = [
      { choices, explanation, points: 2 },
      { choices, explanation: { ...explanation, reviewStatus: "flagged" as const }, points: 3 },
      { choices, explanation: { ...explanation, confidence: "low" as const }, points: 5 },
      { choices: [], explanation, points: 7 },
    ];
    expect(questions.filter(isAutoGradable).map((q) => q.points)).toEqual([2]);
  });
  it("keeps ordinary answer keys gradable without an explanation or confidence", () => {
    expect(isAutoGradable({ choices, explanation: null })).toBe(true);
    expect(isAutoGradable({ choices, explanation: { ...explanation, confidence: null } })).toBe(
      true,
    );
  });

  const question = (right: string, reviewStatus: Explanation["reviewStatus"] = "ai_reviewed") => ({
    choices: ["A", "B", "C"].map((label) => ({
      label,
      contentMd: label,
      isCorrect: right.includes(label),
    })),
    explanation: { ...explanation, reviewStatus },
  });

  it("needs every right option and nothing else", () => {
    expect(isAnswerRight(question("AB"), ["B", "A"])).toBe(true);
    expect(isAnswerRight(question("AB"), ["A"])).toBe(false);
    expect(isAnswerRight(question("A"), ["A", "B"])).toBe(false);
  });

  const item = { ...question("A"), type: "mc" as const, externalId: "one", points: 6 };
  const partial = { ...item, ...question("AB"), scoring: "per_option" as const };

  it("deducts per wrong answer or per wrong decision, never on blank choices", () => {
    const single = { ...item, points: 5, scoring: "single" as const, deduction: 1 };
    const multi = {
      ...partial,
      points: 5,
      deduction: 0.5,
      choices: [
        ...partial.choices,
        ...["D", "E"].map((label) => ({ label, contentMd: label, isCorrect: false })),
      ],
    };
    expect(autoPoints(single, ["A"])).toBe(5);
    expect(autoPoints(single, ["B"])).toBe(-1);
    expect(autoPoints(single, [])).toBe(0);
    expect(autoPoints(multi, ["A", "B"])).toBe(5);
    expect(autoPoints(multi, ["A"])).toBe(3.5);
    expect(autoPoints(multi, ["C", "D", "E"])).toBe(-2.5);
    expect(autoPoints(multi, [])).toBe(0);
    const disputed = { ...multi, externalId: "two", ungraded: true as const };
    const grade = (one: string[], two: string[], own?: string) =>
      gradePaper([single, disputed], { one, two }, { two: own ?? "" }).score;
    expect(grade(["A"], ["C"])).toMatchObject({ min: 2.5, max: 10 });
    expect(grade(["A"], ["C"], "-2.5")).toMatchObject({ min: 2.5, max: 2.5, selfGraded: 1 });
    expect(grade(["A"], ["C"], "-3")).toMatchObject({ min: 2.5, max: 10, selfGraded: 0 });
    expect(grade(["B"], ["C"])).toMatchObject({ min: 0, max: 4 });
    expect(grade(["B"], [], "5")).toMatchObject({ min: 0, max: 0, selfGraded: 0, undecided: 0 });
    expect(
      gradePaper(
        [
          { ...single, ungraded: true },
          { ...item, externalId: "two" },
        ],
        { one: ["B"], two: ["A"] },
        {},
      ).score,
    ).toMatchObject({ min: 5, max: 11 });
  });

  it("uses explicit input rules even on a mixed paper or with one correct option", () => {
    expect(allowsSeveral({ ...item, scoring: "single" }, [partial])).toBe(false);
    expect(allowsSeveral({ ...item, scoring: "per_option" })).toBe(true);
    expect(allowsSeveral({ ...item, scoring: "multiple" })).toBe(true);
    expect(autoPoints({ ...partial, scoring: "multiple" }, ["A"])).toBe(0);
  });
  it("grades single and legacy questions all or nothing without penalties", () => {
    const single = { ...item, scoring: "single" as const };
    expect(autoPoints(single, [])).toBe(0);
    expect(autoPoints(single, ["B"])).toBe(0);
    expect(autoPoints(single, ["A"])).toBe(6);
    expect(autoPoints({ ...item, ...question("AB") }, ["A"])).toBe(0);
    expect(autoPoints({ ...item, points: null }, ["A"])).toBeNull();
  });
  it("credits each correct decision, except on a blank response", () => {
    expect(autoPoints(partial, [])).toBe(0);
    expect(autoPoints(partial, ["A"])).toBe(4);
    expect(autoPoints(partial, ["A", "B", "C"])).toBe(4);
    expect(autoPoints(partial, ["C"])).toBe(0);
    expect(autoPoints(partial, ["B", "A"])).toBe(6);
    expect(autoPoints({ ...partial, points: 5 }, ["A"])).toBeCloseTo(10 / 3);
    expect(autoPoints({ ...partial, ...question("AB", "flagged") }, ["A"])).toBeNull();
  });
  it("keeps disputed, low-confidence and written questions in the full range", () => {
    const questions = [
      partial,
      { ...item, ...question("A", "flagged"), externalId: "flag" },
      { ...item, explanation: { ...explanation, confidence: "low" as const }, externalId: "low" },
      { ...item, ungraded: true as const, explanation: null, externalId: "ungraded" },
      ...(["calc", "essay", "proof"] as const).map((type) => ({
        ...item,
        choices: [],
        type,
        externalId: type,
      })),
    ];
    const answers = { one: ["A"], flag: ["A"], low: ["A"], ungraded: ["A"] };
    expect(gradePaper(questions, answers, {})).toEqual({
      correct: 0,
      score: { min: 4, max: 40, total: 42, undecided: 36, selfGraded: 0 },
    });
    expect(
      gradePaper(questions, answers, { one: "6", flag: "0", essay: "2.5", calc: "7" }).score,
    ).toEqual({ min: 6.5, max: 30.5, total: 42, undecided: 24, selfGraded: 2 });
  });
  it("accepts self-grades from zero to full credit, including fractions and cleared input", () => {
    for (const input of ["", " ", "-1", "6.01", "NaN", "1x", "Infinity"]) {
      expect(selfPoints(input, 6)).toBeNull();
    }
    expect(selfPoints(".5", 6)).toBe(0.5);
    const written = { ...item, type: "proof" as const, choices: [] };
    expect(gradePaper([written], {}, { one: "6" }).score).toEqual({
      min: 6,
      max: 6,
      total: 6,
      undecided: 0,
      selfGraded: 1,
    });
    expect(gradePaper([written], {}, { one: "" }).score?.undecided).toBe(6);
  });
  it("counts only exact answers when even one question has no points", () => {
    const missing = { ...item, externalId: "two", points: null };
    expect(gradePaper([partial, missing], { one: ["A"], two: ["A"] }, {})).toEqual({
      correct: 1,
      score: null,
    });
    expect(gradePaper([{ ...missing, choices: [] }], {}, { two: "4" }).score).toBeNull();
    expect(gradePaper([item], { one: ["A"] }, {})).toEqual({
      correct: 1,
      score: { min: 6, max: 6, total: 6, undecided: 0, selfGraded: 0 },
    });
  });

  it("does not let the input type reveal how many options are right", () => {
    const multiple = [question("AB"), question("A"), question("C")];
    expect(allowsSeveral(question("A"), multiple)).toBe(true);
    const single = [question("A"), question("B"), question("C"), question("AB", "flagged")];
    expect(allowsSeveral(question("AB", "flagged"), single)).toBe(false);
    // A multiple-choice section inside a mostly single-choice paper.
    expect(allowsSeveral(question("AB"), single)).toBe(true);
  });

  it("states the result in one line", () => {
    expect(answerLine(question("AB"), [])).toBe("正解 A、B");
    expect(answerLine(question("AB"), ["B", "A"])).toBe("答對了，正解 A、B");
    expect(answerLine(question("AB"), ["C", "A"])).toBe("你選 A、C，正解 A、B");
    expect(answerLine(question("A", "flagged"), ["B"])).toBe("這題答案有爭議，參考答案 A");
    expect(answerLine(question("", "flagged"), ["B"])).toBe("這題沒有正確選項");
  });
});
