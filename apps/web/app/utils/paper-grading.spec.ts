import type { Explanation } from "@prograds/shared";
import { describe, expect, it } from "vitest";
import { isAutoGradable } from "./paper-grading";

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
});
