import type { AdmissionGroup, AdmissionRound } from "@prograds/shared";
import { describe, expect, it } from "vitest";
import {
  admissionFigures,
  channelLine,
  choiceOptions,
  isChoicePaper,
  isShared,
  MAX_COMPARED,
  noPapersLine,
  parsePicks,
  roundsOfYear,
  scoringLine,
  sharedFirst,
  sharedSubjects,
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
    expect(scoringLine(round({ methods: ["review", "interview"] }))).toBe("審查、面試");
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

const paper = (name: string, slugs: string[], note: string | null = null) => ({
  name,
  note,
  subjects: slugs.map((slug) => ({ id: slug, slug, name: slug })),
});

describe("choice papers", () => {
  it("are recognised by the name or, for a bare 選考科目, by the note", () => {
    const pick = [
      paper("離散數學或線性代數", ["dm", "la"]),
      paper("經濟學或統計學(擇一應考)", ["econ", "stat"]),
      paper("電子學、電磁學、近代物理(任選二)", ["em"]),
      paper("選考科目", ["mgmt", "econ"], "管理學 / 經濟學 二選一"),
    ];
    expect(pick.map(isChoicePaper)).toEqual([true, true, true, true]);
    expect(isChoicePaper(paper("離散數學與線性代數", ["dm", "la"], "加權 x1.0"))).toBe(false);
  });

  it("state the options only when the name leaves them out, without the editors' remarks", () => {
    const options = (name: string, note: string | null) => choiceOptions(paper(name, [], note));
    expect(options("選考科目", "作業研究 / 生產管理 三選一（無對映 slug）")).toBe(
      "作業研究 / 生產管理 三選一",
    );
    expect(options("選考科目", "經濟學 / 統計學 任選二科")).toBe("經濟學 / 統計學 任選二科");
    expect(options("選考科目", "邏輯設計 / 電子學 選考(僅電子學有對映 slug)")).toBe(
      "邏輯設計 / 電子學 選考",
    );
    expect(options("電子學或電磁學", "二擇一, 3001/3007")).toBeUndefined();
    expect(options("英文", null)).toBeUndefined();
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
  it("leave out what one group may skip, and a group whose subject we do not know", () => {
    const choice = paper("離散數學或線性代數", ["dm", "la"]);
    expect([
      ...sharedSubjects([{ papers: [choice, paper("os", ["os"])] }, sits("la", "os")]),
    ]).toEqual(["os"]);
    expect(sharedSubjects([{ papers: [paper("作業研究", [])] }, sits("os"), sits("os")]).size).toBe(
      0,
    );
    expect(isShared(choice, "la", new Set(["la"]))).toBe(false);
  });
  it("come first, in the same order in every column, with every paper kept", () => {
    const papers = [
      paper("作業研究", []),
      paper("ds或la", ["ds", "la"]),
      paper("la", ["la"]),
      paper("os與ds", ["os", "ds"]),
    ];
    expect(sharedFirst(papers, new Set(["ds", "la"])).map((p) => p.name)).toEqual([
      "os與ds",
      "la",
      "作業研究",
      "ds或la",
    ]);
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
