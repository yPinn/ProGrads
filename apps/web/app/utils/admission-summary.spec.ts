import type { AdmissionGroup, AdmissionRound } from "@prograds/shared";
import { describe, expect, it } from "vitest";
import {
  admissionFigures,
  channelLine,
  MAX_COMPARED,
  noPapersLine,
  parsePicks,
  roundsOfYear,
  scoringLine,
  sharedFirst,
  sharedSubjects,
  subjectsOf,
  yearsOf,
} from "./admission-summary";

const round = (over: Partial<AdmissionRound> = {}) =>
  ({
    year: 2026,
    admissionType: "exam",
    methods: [],
    writtenWeight: null,
    reviewWeight: null,
    interviewWeight: null,
    quota: null,
    applicants: null,
    admitted: null,
    papers: [],
    ...over,
  }) as unknown as AdmissionRound;
const sits = (...slugs: string[]) =>
  round({
    papers: slugs.map((slug) => ({ name: slug, subjects: [{ id: slug, slug, name: slug }] })),
  } as unknown as Partial<AdmissionRound>);

describe("channelLine", () => {
  it("leaves out what the brochure does not state", () => {
    const r = round({ applicantType: "一般生", admissionCode: "901" });
    expect(channelLine(r)).toBe("考試，一般生，代碼 901");
    expect(channelLine(round({ admissionCode: null, applicantType: null }))).toBe("考試");
  });
});

describe("scoringLine", () => {
  it("prefers published weights and leaves out the zero ones", () => {
    const r = round({ methods: ["written"], writtenWeight: 100, interviewWeight: 0 });
    expect(scoringLine(r)).toBe("筆試 100%");
  });
  it("falls back to the methods, then to nothing", () => {
    expect(scoringLine(round({ methods: ["review", "interview"] }))).toBe("審查、口試");
    expect(scoringLine(round())).toBe("");
  });
});

describe("noPapersLine", () => {
  it("says there is no written exam only when the brochure shows that", () => {
    expect(noPapersLine(round({ reviewWeight: 60, interviewWeight: 40 }))).toBe(
      "無筆試，採審查 60%，面試 40%",
    );
    expect(noPapersLine(round({ methods: ["written"] }))).toBe("考科未收錄");
    expect(noPapersLine(round({ writtenWeight: 100 }))).toBe("考科未收錄");
    expect(noPapersLine(round())).toBe("考科未收錄");
  });
});

describe("admissionFigures", () => {
  it("marks an estimated rate and leaves unpublished numbers null", () => {
    expect(admissionFigures(round({ quota: 10, applicants: 2000 }))).toEqual([
      { label: "名額", value: "10" },
      { label: "報名人數", value: "2,000" },
      { label: "錄取率", value: "0.5%", note: "估算" },
    ]);
    expect(admissionFigures(round()).map((f) => f.value)).toEqual([null, null, null]);
    expect(admissionFigures(round({ applicants: 10, admitted: 1 }))[2]?.note).toBeUndefined();
  });
});

describe("rounds and years", () => {
  const groups = [
    { id: "a", name: "甲組", rounds: [round(), round({ year: 2025 })] },
    { id: "b", name: "", rounds: [round({ year: 2025 })] },
  ] as unknown as AdmissionGroup[];
  it("lists years newest first and flattens one of them", () => {
    expect(yearsOf(groups)).toEqual([2026, 2025]);
    expect(roundsOfYear(groups, 2025).map((row) => row.name)).toEqual(["甲組", "不分組"]);
    expect(roundsOfYear(groups, undefined)).toEqual([]);
  });
});

describe("shared subjects", () => {
  it("are those every written exam asks for, ignoring rounds without one", () => {
    expect([...sharedSubjects([sits("os", "ds", "la"), sits("la", "ds"), round()])]).toEqual([
      "ds",
      "la",
    ]);
  });
  it("are none with fewer than two written exams", () => {
    expect(sharedSubjects([sits("os"), round()]).size).toBe(0);
    expect(sharedSubjects([]).size).toBe(0);
  });
  it("come first, in the same order in every column", () => {
    const shared = new Set(["ds", "la"]);
    expect(sharedFirst(sits("la", "os", "ds"), shared).map((s) => s.slug)).toEqual([
      "ds",
      "la",
      "os",
    ]);
    expect(subjectsOf(sits("os", "os"))).toHaveLength(1);
  });
});

describe("parsePicks", () => {
  it("keeps well-formed entries once and caps them", () => {
    expect(parsePicks("ntu.ee,,nccu,ntu.ee,nycu.cs-a,../x.y")).toEqual(["ntu.ee", "nycu.cs-a"]);
    expect(parsePicks(undefined)).toEqual([]);
    expect(parsePicks(Array.from({ length: 20 }, (_, i) => `s.d${i}`).join(","))).toHaveLength(
      MAX_COMPARED,
    );
  });
});
