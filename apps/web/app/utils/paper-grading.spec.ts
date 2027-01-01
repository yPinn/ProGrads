import type { Explanation } from "@prograds/shared";
import { describe, expect, it } from "vitest";
import { allowsSeveral, answerLine, isAnswerRight, isAutoGradable } from "./paper-grading";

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
    expect(answerLine(question("A", "flagged"), ["B"])).toBe("這題答案有爭議，不批改。參考答案：A");
    expect(answerLine(question("", "flagged"), ["B"])).toBe("這題沒有正確選項，不批改。");
  });
});
