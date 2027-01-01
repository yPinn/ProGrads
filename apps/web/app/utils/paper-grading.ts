import type { PaperTestQuestion } from "@prograds/shared";

type Gradable = Pick<PaperTestQuestion, "choices" | "explanation">;

export function isAutoGradable(q: Gradable): boolean {
  return (
    q.choices.length > 0 &&
    q.explanation?.reviewStatus !== "flagged" &&
    q.explanation?.confidence !== "low"
  );
}

export const correctLabels = (q: Pick<Gradable, "choices">): string[] =>
  q.choices
    .filter((c) => c.isCorrect)
    .map((c) => c.label)
    .sort();

export const isAnswerRight = (q: Pick<Gradable, "choices">, picks: string[]): boolean =>
  [...picks].sort().join() === correctLabels(q).join();

const hasSeveralAnswers = (q: Gradable) => isAutoGradable(q) && correctLabels(q).length > 1;

// Whether the reader may pick more than one choice. No data field says so, and offering checkboxes
// only where two options are right would give the count away, so it is decided for the whole paper:
// where a quarter of its questions have several answers, all of them allow several. Two right
// options on a question that is not graded are a dispute, not a multiple-choice question.
export function allowsSeveral(q: Gradable, paper: Gradable[] = []): boolean {
  const withChoices = paper.filter((x) => x.choices.length);
  return (
    hasSeveralAnswers(q) ||
    (withChoices.length > 0 &&
      withChoices.filter(hasSeveralAnswers).length / withChoices.length >= 0.25)
  );
}

// One line that says how the reader did once the answer is shown.
export function answerLine(q: Gradable, picks: string[]): string {
  const labels = correctLabels(q);
  const answer = labels.length ? `正解 ${labels.join("、")}` : "這題沒有正確選項";
  if (!isAutoGradable(q)) {
    return labels.length
      ? `這題答案有爭議，不批改。參考答案：${labels.join("、")}`
      : "這題沒有正確選項，不批改。";
  }
  if (!picks.length) return answer;
  if (isAnswerRight(q, picks)) return `答對了，${answer}`;
  return `你選 ${[...picks].sort().join("、")}，${answer}`;
}
