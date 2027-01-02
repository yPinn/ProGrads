import type { WrittenTotal } from "@prograds/shared";
import { z } from "zod";

const savedScore = z
  .object({
    slug: z.string(),
    min: z.number().finite().nonnegative(),
    max: z.number().finite().nonnegative(),
    total: z.number().finite().positive(),
    date: z.string().datetime(),
  })
  .strict();
type SavedScore = z.infer<typeof savedScore>;
type Score = Pick<SavedScore, "min" | "max" | "total">;

export function paperRecords(rule: WrittenTotal, school: string, year: number) {
  const key = (slug: string) =>
    ["prograds", "written", school, year, rule.admissionCode, slug].join(":");
  function read() {
    const records: SavedScore[] = [];
    for (const paper of rule.papers) {
      const raw = localStorage.getItem(key(paper.slug));
      if (!raw) continue;
      try {
        const result = savedScore.safeParse(JSON.parse(raw));
        if (!result.success) continue;
        const s = result.data;
        if (
          s.slug === paper.slug &&
          s.total === paper.total &&
          s.min <= s.max &&
          s.max <= s.total &&
          new Date(s.date).toISOString() === s.date
        )
          records.push(s);
      } catch {
        // A corrupt entry must not hide valid attempts on the other papers.
      }
    }
    return records;
  }
  return {
    load() {
      try {
        return { records: read(), failed: false };
      } catch {
        // A blocked browser has no saved scores to show before submission.
        return undefined;
      }
    },
    save(slug: string, { min, max, total }: Score) {
      const current = {
        slug,
        min: clean(min),
        max: clean(max),
        total: clean(total),
        date: new Date().toISOString(),
      };
      let records = [current];
      try {
        records = [...read().filter((s) => s.slug !== slug), current];
        localStorage.setItem(key(slug), JSON.stringify(current));
        return { records, failed: false };
      } catch {
        return { records, failed: true };
      }
    },
    clear() {
      try {
        for (const paper of rule.papers) localStorage.removeItem(key(paper.slug));
        return { records: [], failed: false };
      } catch {
        return { records: [], failed: true };
      }
    },
  };
}

// Remove floating point noise before persisting paper scores or comparing weighted totals.
const clean = (n: number) => Number(n.toFixed(10));
export function writtenTotal(rule: WrittenTotal, records: SavedScore[]) {
  let low = 0;
  let high = 0;
  let remaining = 0;
  let total = 0;
  const papers = rule.papers.map((p) => {
    const score = records.find((s) => s.slug === p.slug);
    const maximum = clean(p.total * p.factor);
    total += maximum;
    if (!score) remaining += maximum;
    const contribution = score && {
      min: clean(score.min * p.factor),
      max: clean(score.max * p.factor),
    };
    if (contribution) {
      low += contribution.min;
      high += contribution.max;
    }
    return { ...p, score, contribution, maximum };
  });
  const min = clean(low);
  const max = clean(high);
  const need = {
    min: Math.max(0, clean(rule.regular - max)),
    max: Math.max(0, clean(rule.regular - min)),
  };
  const status = min >= rule.regular ? "達到" : max >= rule.regular ? "可能達到" : "未達到";
  return { papers, min, max, total: clean(total), remaining: clean(remaining), need, status };
}
