import type { AdmissionGroup, AdmissionRound, AdmissionRoundPaper } from "@prograds/shared";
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

type Paper = Pick<AdmissionRoundPaper, "name" | "note" | "subjects">;

// A paper where the candidate picks what to answer, so none of its subjects is required. Brochures
// put it in the paper's name (離散數學或線性代數) or, for a bare 選考科目, only in the note.
export function isChoicePaper(p: Paper): boolean {
  return /或|擇一|任選|選考|[二三四五][選擇][一二]/.test(`${p.name} ${p.note ?? ""}`);
}

// What there is to pick from and how many, for a paper whose name does not say:
// "統計學 / 生產管理 / 人因工程 三選一". Subjects outside our list appear only here. The note is cut
// after the rule, because what follows are remarks for the editors.
export function choiceOptions(p: Paper): string | undefined {
  if (/或|[選擇][一二]/.test(p.name)) return undefined;
  return /^.*?(?:[二三四五][選擇][一二]|任選[一二]科|選考)/.exec(p.note ?? "")?.[0];
}

const requiredSlugs = (p: Paper) => (isChoicePaper(p) ? [] : p.subjects.map((s) => s.slug));

// Subjects that every listed round with a written exam requires: study once, apply to all. A round
// whose subjects are all a choice, or not in our subject list, requires none of them for certain.
// Empty for fewer than two such rounds, where "shared" says nothing.
export function sharedSubjects(rounds: { papers: Paper[] }[]): Set<string> {
  const [first, ...rest] = rounds
    .filter((r) => r.papers.length)
    .map((r) => new Set(r.papers.flatMap(requiredSlugs)));
  if (!first || !rest.length) return new Set();
  return new Set([...first].filter((slug) => rest.every((slugs) => slugs.has(slug))));
}

export const isShared = (p: Paper, slug: string, shared: Set<string>) =>
  shared.has(slug) && !isChoicePaper(p);

// Papers with a shared subject lead in one common order, so they line up across the columns.
export function sharedFirst<P extends Paper>(papers: P[], shared: Set<string>): P[] {
  const order = [...shared];
  const rank = (p: P) => {
    const ranks = requiredSlugs(p).filter((slug) => shared.has(slug));
    return ranks.length ? Math.min(...ranks.map((slug) => order.indexOf(slug))) : order.length;
  };
  return [...papers].sort((a, b) => rank(a) - rank(b));
}

export const MAX_COMPARED = 8;

// "school.dept,school.dept" from the URL. Anyone can edit it, so malformed and repeated entries
// are dropped and the number of requests it can start is capped.
export function parsePicks(value: unknown): string[] {
  if (typeof value !== "string") return [];
  const ids = value.split(",").filter((id) => /^[\w-]+\.[\w-]+$/.test(id));
  return [...new Set(ids)].slice(0, MAX_COMPARED);
}
