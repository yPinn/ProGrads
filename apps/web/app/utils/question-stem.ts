// Exam papers open a stem with its marks, "(4 points)" or "(5%)"; shown beside the number instead.
const POINTS = /^\s*[（(]\s*(\d+)\s*(points?|pts\.?|分|%)\s*[)）]\s*/i;

export function splitPoints(md: string): { points: string; body: string } {
  const m = POINTS.exec(md);
  if (!m) return { points: "", body: md };
  return { points: m[2] === "%" ? `${m[1]}%` : `${m[1]} 分`, body: md.slice(m[0].length) };
}

const HALF_WIDTHS_PER_LINE = 58;
const BOARD_LINES = 15;

// Estimated height on the desktop blackboard, where about 58 half-width characters fit a line.
// shortcut: counts source characters, not rendered height; measure if display math misjudges.
export function estimateLines(md: string): number {
  const width = (s: string) => [...s].reduce((n, c) => n + (/[⺀-鿿＀-￯]/.test(c) ? 2 : 1), 0);
  return md.split("\n").reduce((n, line) => {
    if (!line.trim()) return n + 0.5;
    // Table padding and rules take no space once rendered.
    return n + Math.ceil(width(line.replace(/ {2,}|-{4,}/g, " ")) / HALF_WIDTHS_PER_LINE);
  }, 0);
}

// Short stems go on the blackboard; anything longer reads better as dark text on paper.
export const fitsBoard = (md: string): boolean => estimateLines(md) <= BOARD_LINES;

// Cloze passages mark their blanks as **(21)\_\_\_**; highlight the one being answered.
export function markBlank(md: string, number: string): string {
  const escaped = number.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return md.replace(
    new RegExp(`(\\*\\*\\(${escaped}\\)[^*\\n]*\\*\\*)(?!\\{)`),
    "$1{.marker .blank}",
  );
}
