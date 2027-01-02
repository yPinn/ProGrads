import type { PaperTestQuestion } from "@prograds/shared";

type Gradable = Pick<
  PaperTestQuestion,
  "choices" | "explanation" | "scoring" | "deduction" | "ungraded"
> &
  Partial<Pick<PaperTestQuestion, "type">>;
type PaperItem = Gradable & Pick<PaperTestQuestion, "externalId" | "points" | "type">;

export function isAutoGradable(q: Gradable): boolean {
  return (
    (q.type === undefined || q.type === "mc") &&
    !q.ungraded &&
    q.choices.some((choice) => choice.isCorrect) &&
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

// For papers without explicit rules, offering checkboxes only where two options are right
// would give the count away, so the fallback is decided for the whole paper:
// where a quarter of its questions have several answers, all of them allow several. Two right
// options on a question that is not graded are a dispute, not a multiple-choice question.
export function allowsSeveral(q: Gradable, paper: Gradable[] = []): boolean {
  if (q.scoring) return q.scoring !== "single";
  const withChoices = paper.filter((x) => x.choices.length);
  return (
    hasSeveralAnswers(q) ||
    (withChoices.length > 0 &&
      withChoices.filter(hasSeveralAnswers).length / withChoices.length >= 0.25)
  );
}

export function minimumPoints(q: Gradable): number {
  return q.deduction ? -q.deduction * (q.scoring === "per_option" ? q.choices.length : 1) : 0;
}

export function autoPoints(q: PaperItem, picks: string[]): number | null {
  if (q.points === null) return null;
  if (q.deduction && !picks.length) return 0;
  if (!isAutoGradable(q)) return null;
  if (!picks.length) return 0;
  if (q.scoring !== "per_option") return isAnswerRight(q, picks) ? q.points : minimumPoints(q);
  const matches = q.choices.filter((c) => picks.includes(c.label) === c.isCorrect).length;
  return (
    q.points * (matches / q.choices.length) - (q.choices.length - matches) * (q.deduction ?? 0)
  );
}

export function selfPoints(value: string | undefined, max: number, min = 0): number | null {
  if (!value || !/^-?(?:\d+\.?\d*|\.\d+)$/.test(value.trim())) return null;
  const points = Number(value);
  return points >= min && points <= max ? points : null;
}

export function gradePaper(
  questions: PaperItem[],
  answers: Record<string, string[]>,
  selfGrades: Record<string, string>,
) {
  let correct = 0;
  let total = 0;
  let earned = 0;
  let undecided = 0;
  let pendingMin = 0;
  let selfGraded = 0;
  const complete = questions.length > 0 && questions.every((q) => q.points !== null);
  for (const q of questions) {
    const picks = answers[q.externalId] ?? [];
    if (isAutoGradable(q) && isAnswerRight(q, picks)) correct++;
    if (!complete || q.points === null) continue;
    total += q.points;
    const auto = autoPoints(q, picks);
    if (auto !== null) {
      earned += auto;
      continue;
    }
    const lower = minimumPoints(q);
    const own = selfPoints(selfGrades[q.externalId], q.points, lower);
    if (own === null) {
      pendingMin += lower;
      undecided += q.points;
    } else {
      earned += own;
      selfGraded++;
    }
  }
  return {
    correct,
    score: complete
      ? {
          min: Math.max(0, earned + pendingMin),
          max: Math.max(0, earned + undecided),
          total,
          undecided,
          selfGraded,
        }
      : null,
  };
}

// One line that says how the reader did once the answer is shown.
export function answerLine(q: Gradable, picks: string[]): string {
  const labels = correctLabels(q);
  if (!labels.length) return "這題沒有正確選項";
  if (!isAutoGradable(q)) return `這題答案有爭議，參考答案 ${labels.join("、")}`;
  const answer = `正解 ${labels.join("、")}`;
  if (!picks.length) return answer;
  if (isAnswerRight(q, picks)) return `答對了，${answer}`;
  return `你選 ${[...picks].sort().join("、")}，${answer}`;
}
