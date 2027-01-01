import type { PaperTestQuestion } from "@prograds/shared";

export function isAutoGradable(q: Pick<PaperTestQuestion, "choices" | "explanation">): boolean {
  return (
    q.choices.length > 0 &&
    q.explanation?.reviewStatus !== "flagged" &&
    q.explanation?.confidence !== "low"
  );
}
