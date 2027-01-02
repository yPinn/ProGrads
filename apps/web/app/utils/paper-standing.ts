import type { PaperStanding, PaperTestQuestion, UstParameters } from "@prograds/shared";

export function ustGrade(raw: number, { a0, b1 }: UstParameters): number {
  if (raw === 0) return 0;
  // Correct binary noise at decimal half-ties before rounding to tenths.
  const tenths = Math.round((50 + (raw - a0) * b1) * 10 + 1e-10);
  return Math.min(100, Math.max(0.1, tenths / 10));
}

// Single-answer papers have discrete totals. A common divisor alone cannot detect all gaps.
export function reachableTotals(
  questions: Pick<PaperTestQuestion, "points" | "type" | "scoring">[],
) {
  const totals = new Set([0]);
  for (const q of questions) {
    if (
      q.type !== "mc" ||
      q.scoring === "per_option" ||
      q.points === null ||
      !Number.isInteger(q.points)
    )
      return [];
    for (const value of [...totals]) totals.add(value + q.points);
  }
  return [...totals].sort((a, b) => a - b);
}

export function paperStanding(
  score: { min: number; max: number },
  data: PaperStanding,
  totals: number[],
) {
  const { parameters: p } = data;
  const low = ustGrade(score.min, p);
  const high = ustGrade(score.max, p);
  const grade = low === high ? low.toFixed(1) : `${low.toFixed(1)}–${high.toFixed(1)}`;
  const rank =
    score.min > p.h0 ? Math.floor(((p.nonzero - p.trimmed) * 1000) / p.nonzero) / 10 : null;
  const cutoffs = [];
  for (const [label, cutoff] of [
    ["正取", data.regular],
    ["備取", data.waitlist],
  ] as const) {
    if (cutoff === undefined) continue;
    const raw = totals.find((n) => ustGrade(n, p) >= cutoff);
    const delta = (n: number) =>
      n === cutoff ? "持平" : `${n > cutoff ? "高" : "低"} ${Math.abs(n - cutoff).toFixed(2)} 分`;
    const difference =
      low === high
        ? delta(low)
        : `${low < cutoff && high >= cutoff ? "可能達線，" : ""}下限${delta(low)}、上限${delta(high)}`;
    cutoffs.push({ label, cutoff: cutoff.toFixed(2), raw, difference });
  }
  return { grade, rank, cutoffs };
}
