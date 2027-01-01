import type { AdmissionGroup, AdmissionRound } from "@prograds/shared";
import { ADMISSION_METHOD_LABELS, ADMISSION_TYPE_LABELS } from "~/utils/admission-labels";
import { admitRate } from "~/utils/admit-rate";

// Channel, who may apply and the official code.
export function channelLine(
  r: Pick<AdmissionRound, "admissionType" | "applicantType" | "admissionCode">,
): string {
  return [
    ADMISSION_TYPE_LABELS[r.admissionType],
    r.applicantType,
    r.admissionCode && `代碼 ${r.admissionCode}`,
  ]
    .filter(Boolean)
    .join("，");
}

// How a round scores its applicants, in words: weights when published, else the methods.
// "" when the brochure says neither.
export function scoringLine(
  r: Pick<AdmissionRound, "methods" | "writtenWeight" | "reviewWeight" | "interviewWeight">,
): string {
  const weights = [
    ["筆試", r.writtenWeight],
    ["審查", r.reviewWeight],
    ["面試", r.interviewWeight],
  ] as const;
  const weighted = weights.filter(([, w]) => w).map(([name, w]) => `${name} ${w}%`);
  return weighted.length
    ? weighted.join("，")
    : r.methods.map((m) => ADMISSION_METHOD_LABELS[m]).join("、");
}

// What to say where the exam subjects would be. A round with a written exam but no papers is a gap
// in our data, not a round without an exam.
export function noPapersLine(r: Parameters<typeof scoringLine>[0]): string {
  const scoring = scoringLine(r);
  if (!scoring || r.methods.includes("written") || r.writtenWeight) return "考科未收錄";
  return `無筆試，採${scoring}`;
}

export interface AdmissionFigure {
  label: string;
  /** null: the school has not published it. */
  value: string | null;
  note?: string;
}

// The three numbers candidates compare, always in this order.
export function admissionFigures(
  r: Pick<AdmissionRound, "quota" | "applicants" | "admitted">,
): AdmissionFigure[] {
  const count = (n: number | null) => n?.toLocaleString("zh-TW") ?? null;
  const rate = admitRate(r);
  return [
    { label: "名額", value: count(r.quota) },
    { label: "報名人數", value: count(r.applicants) },
    { label: "錄取率", value: rate?.percent ?? null, note: rate?.estimated ? "估算" : undefined },
  ];
}

// Every group × round as one row, for one academic year.
export function roundsOfYear(groups: AdmissionGroup[], year: number | undefined) {
  return groups.flatMap((g) =>
    g.rounds
      .filter((r) => r.year === year)
      .map((r, i) => ({ id: `${g.id}-${r.admissionType}-${i}`, name: g.name || "不分組", r })),
  );
}

export function yearsOf(groups: AdmissionGroup[]): number[] {
  const years = new Set(groups.flatMap((g) => g.rounds.map((r) => r.year)));
  return [...years].sort((a, b) => b - a);
}

export function subjectsOf(r: Pick<AdmissionRound, "papers">) {
  return [...new Map(r.papers.flatMap((p) => p.subjects).map((s) => [s.slug, s])).values()];
}

// Subjects that every listed round with a written exam asks for: study once, apply to all.
// Empty for fewer than two such rounds, where "shared" says nothing.
export function sharedSubjects(rounds: Pick<AdmissionRound, "papers">[]): Set<string> {
  const sets = rounds.map((r) => subjectsOf(r).map((s) => s.slug)).filter((s) => s.length);
  const [first, ...rest] = sets;
  if (!first || !rest.length) return new Set();
  return new Set(first.filter((slug) => rest.every((s) => s.includes(slug))));
}

// Shared subjects lead in one common order, so they line up across the columns.
export function sharedFirst(r: Pick<AdmissionRound, "papers">, shared: Set<string>) {
  const order = [...shared];
  const rank = (slug: string) => (shared.has(slug) ? order.indexOf(slug) : order.length);
  return subjectsOf(r).sort((a, b) => rank(a.slug) - rank(b.slug));
}

export const MAX_COMPARED = 8;

// "school.dept,school.dept" from the URL. Anyone can edit it, so malformed and repeated entries
// are dropped and the number of requests it can start is capped.
export function parsePicks(value: unknown): string[] {
  if (typeof value !== "string") return [];
  const ids = value.split(",").filter((id) => /^[\w-]+\.[\w-]+$/.test(id));
  return [...new Set(ids)].slice(0, MAX_COMPARED);
}
