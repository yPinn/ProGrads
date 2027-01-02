import { beforeAll, describe, it, expect, vi } from "vitest";
import { useRouter } from "#app";
import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime";
import type { AdmissionScheduleItem } from "@prograds/shared";
import { currentAcademicYear } from "~/utils/academic-year";
import SchedulesPage from "~/pages/schedules.vue";
import QuestionsPage from "~/pages/questions/index.vue";
import IndexPage from "~/pages/index.vue";
import AdmissionsPage from "~/pages/admissions/index.vue";
import QuestionPage from "~/pages/questions/[externalId].vue";
import PaperPage from "~/pages/questions/paper/[id].vue";

// The Nuxt test app is a singleton across mountSuspended calls, so its QueryClient cache
// is shared. To stay independent, each page is exercised by a single test with its own
// query key: schedules covers the empty branch, questions covers the data branch.

const paperSummary = {
  examSubject: {
    id: "es1",
    slug: "cs",
    name: "計算機概論",
    departments: [
      { id: "d1", slug: "ntu-csie", name: "資訊工程學系", schoolId: "sc1", trackId: null },
    ],
  },
  exam: {
    id: "e1",
    year: 2025,
    admissionType: "exam",
    school: { id: "sc1", slug: "ntu", name: "臺灣大學" },
  },
  subjects: [{ id: "s1", slug: "algorithms", name: "演算法" }],
  questions: [{ externalId: "q-1", number: "1", type: "mc", group: null }],
};

const school = {
  id: "sc1",
  slug: "ntu",
  name: "臺灣大學",
  shortName: "臺大",
  admissionsUrl: "https://example.edu.tw/admissions",
};
const central = { id: "sc3", slug: "ncu", name: "中央大學" };
registerEndpoint("/schools", () => ({
  data: [school, { id: "sc2", slug: "nthu", name: "清華大學" }, central],
}));

// One old year has events, dated around the real today; every other year is empty.
const scheduleYear = currentAcademicYear(new Date()) - 2;
const scheduleEvent = (
  { slug, name, shortName }: AdmissionScheduleItem["school"],
  event: AdmissionScheduleItem["event"],
  days: number,
) => ({
  school: { slug, name, shortName },
  year: scheduleYear,
  admissionType: "exam",
  event,
  at: new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString(),
  endAt: null,
  location: null,
  sequence: null,
});
registerEndpoint("/schedules", (event) => ({
  data: event.node?.req.url?.includes(`year=${scheduleYear}`)
    ? [
        scheduleEvent(school, "registration_end", -40),
        scheduleEvent(central, "admit_card", -30),
        scheduleEvent(school, "written_exam", 3),
        scheduleEvent(central, "interview", 60),
      ]
    : [],
}));
registerEndpoint("/schedules/upcoming", () => ({ data: [] }));
registerEndpoint("/questions", () => ({
  data: [],
  meta: { page: 1, pageSize: 12, total: 0 },
}));
registerEndpoint("/questions/papers", () => ({
  data: [paperSummary],
  meta: { page: 1, pageSize: 20, total: 1 },
}));

describe("schedules page", () => {
  it("offers a different year when there are no events", async () => {
    const latestYear = currentAcademicYear(new Date());
    const wrapper = await mountSuspended(SchedulesPage);
    await vi.waitFor(() => expect(wrapper.text()).toContain(`${latestYear} 學年還沒有日程`));
    const otherYear = wrapper
      .findAll("button")
      .find((button) => button.text() === `${latestYear - 1} 學年`);
    expect(otherYear).toBeDefined();
    await otherYear?.trigger("click");
    await vi.waitFor(() => expect(wrapper.text()).toContain(`${latestYear - 1} 學年還沒有日程`));
    expect(useRouter().currentRoute.value.query.year).toBe(String(latestYear - 1));
  });

  it("shows short labels and exposes all full names in the school filter", async () => {
    const wrapper = await mountSuspended(SchedulesPage, {
      route: `/schedules?year=${scheduleYear}&school=ntu,ncu`,
    });
    await vi.waitFor(() => {
      const filter = wrapper.get('[aria-label="學校，臺大（臺灣大學），中央大學"]');
      expect(filter.text()).toContain("臺大");
      expect(filter.text()).toContain("中央大學");
      expect(wrapper.get("details li span[aria-hidden=true]").text()).toBe("臺大");
      expect(wrapper.get("details li .sr-only").text()).toBe("臺灣大學");
    });
    wrapper.unmount();
  });

  it("lists what is ahead by date, folds what is past, and keeps to the schools in the URL", async () => {
    const all = await mountSuspended(SchedulesPage, { route: `/schedules?year=${scheduleYear}` });
    await vi.waitFor(() => expect(all.text()).toContain("3 天後"));
    const fold = all.get("details");
    expect(fold.attributes("open")).toBeUndefined();
    expect(fold.get("summary").text()).toBe("已過去 2 筆");
    expect(all.text().indexOf("筆試")).toBeLessThan(all.text().indexOf("面試"));
    expect(all.text()).not.toContain("60 天後"); // only the near ones are counted down
    all.unmount();

    const one = await mountSuspended(SchedulesPage, {
      route: `/schedules?year=${scheduleYear}&school=ntu`,
    });
    await vi.waitFor(() => expect(one.text()).toContain("筆試"));
    expect(one.text()).not.toContain("面試");
    expect(one.get("summary").text()).toBe("已過去 1 筆");
    one.unmount();

    const none = await mountSuspended(SchedulesPage, {
      route: `/schedules?year=${scheduleYear}&school=ccu`,
    });
    await vi.waitFor(() => expect(none.text()).toContain("所選學校在"));
    await none
      .findAll("button")
      .find((b) => b.text() === "顯示全部學校")
      ?.trigger("click");
    await vi.waitFor(() => expect(none.text()).toContain("面試"));
  });
});

describe("questions page", () => {
  it("renders paper cards with an in-paper 題號 selector from the API", async () => {
    const wrapper = await mountSuspended(QuestionsPage);
    await vi.waitFor(() => {
      // Paper card shows the 卷名 + 考科 badge; questions render as 題號 buttons.
      expect(wrapper.text()).toContain("計算機概論");
      expect(wrapper.text()).toContain("演算法");
    });
  });
});

const question = {
  ...paperSummary.questions[0],
  sourceUrl: null,
  licenseStatus: "school_official",
  contentMd: "題幹",
  groupPassageMd: null,
  exam: paperSummary.exam,
  examSubject: { ...paperSummary.examSubject, subjects: paperSummary.subjects },
  subjects: paperSummary.subjects,
  choices: [
    { label: "A", contentMd: "選項甲", isCorrect: true },
    { label: "B", contentMd: "選項乙", isCorrect: false },
  ],
  explanation: null,
  prev: null,
  next: null,
};

describe("question page", () => {
  it("marks the choices only after the answer is shown, and starts over on request", async () => {
    registerEndpoint("/questions/q-1", () => ({ data: question }));
    const wrapper = await mountSuspended(QuestionPage, { route: "/questions/q-1" });
    // The first Markdown render loads the parser, which takes longer than the default second.
    await vi.waitFor(() => expect(wrapper.text()).toContain("選項乙"), 15_000);
    const press = (label: string) =>
      wrapper
        .findAll("button")
        .find((button) => button.text() === label)
        ?.trigger("click");

    await wrapper.findAll("input")[1]?.setValue();
    expect(wrapper.text()).not.toContain("正解");

    await press("顯示答案");
    expect(wrapper.text()).toContain("你選 B，正解 A");
    expect(wrapper.get("input").attributes("disabled")).toBeDefined();

    await press("重新作答");
    expect(wrapper.text()).not.toContain("正解");
    expect(wrapper.find("input:checked").exists()).toBe(false);
  }, 20_000);
});

describe("paper submission", () => {
  const standings = [
    {
      group: "生醫資電組",
      admissionCode: "302",
      paperCode: "3002",
      parameters: { a0: 46.5, h0: 68, b1: 0.698, nonzero: 34, trimmed: 3 },
      regular: 67.6,
      waitlist: 45,
      sourceUrl: "https://example.edu/r",
      parametersUrl: "https://example.edu/p",
    },
  ];
  async function attempt(id: string, points: number | null, official = true) {
    registerEndpoint("/questions/papers/" + id, () => ({
      data: {
        examSubject: question.examSubject,
        exam: { ...question.exam, year: 2026 },
        durationMinutes: null,
        standings: official ? standings : undefined,
        questions: [
          { ...question, points },
          { ...question, number: "2", externalId: "q-2", points: 34, ungraded: true },
        ],
      },
    }));
    const wrapper = await mountSuspended(PaperPage, { route: "/questions/paper/" + id });
    await vi.waitFor(() => expect(wrapper.find('input[type="radio"]').exists()).toBe(true), 15000);
    expect(wrapper.text()).not.toContain("官方錄取標準");
    expect(wrapper.text()).not.toContain("不倒扣");
    await wrapper.get('input[type="radio"]').setValue();
    await wrapper
      .findAll("button")
      .find((b) => b.text() === "交卷")!
      .trigger("click");
    return wrapper;
  }
  it("mentions wrong-answer deductions only when the paper has choice questions", async () => {
    const choice = { ...question, points: 50, scoring: "single" };
    const essay = { ...choice, number: "2", externalId: "q-2", type: "essay", choices: [] };
    for (const [id, questions] of [
      ["no-choices", [{ ...essay, scoring: undefined }]],
      ["with-choices", [choice, essay]],
    ] as const) {
      registerEndpoint("/questions/papers/" + id, () => ({
        data: {
          examSubject: question.examSubject,
          exam: question.exam,
          durationMinutes: null,
          questions,
        },
      }));
      const wrapper = await mountSuspended(PaperPage, { route: "/questions/paper/" + id });
      await vi.waitFor(() => expect(wrapper.text()).toContain("交卷後顯示答案"), 15000);
      expect(wrapper.text().includes("答錯不倒扣")).toBe(id === "with-choices");
      expect(wrapper.text()).not.toContain("還沒登錄");
      wrapper.unmount();
    }
  }, 20_000);
  it("reveals sources on submission and updates a crossing interval after self-grading", async () => {
    const wrapper = await attempt("ust-sample", 66);
    expect(wrapper.text()).toContain("倒扣規則還沒登錄完整");
    expect(wrapper.text()).toContain("可能達線");
    expect(wrapper.text()).not.toContain("非零分考卷");
    expect(wrapper.get('a[href="https://example.edu/r"]').text()).toBe("官方錄取標準");
    expect(wrapper.text()).toContain("不預測是否錄取");
    await wrapper.get('input[inputmode="decimal"]').setValue("6");
    expect(wrapper.text()).toContain("67.8");
    expect(wrapper.text()).toContain("91.1%");
    expect(wrapper.text()).toContain("34 份");
    expect(wrapper.text()).not.toContain("可能達線");
    wrapper.unmount();
  });
  it("keeps a home practice total, saves self-grades and immediately clears the comparison", async () => {
    const papers = ["cs", "math-a", "co-os-b", "english-a"].map((slug, i) => ({
      slug,
      id: "test-" + slug,
      name: slug,
      total: 100,
      factor: i === 3 ? 0.1 : 1,
    }));
    registerEndpoint("/questions/papers/test-cs", () => ({
      data: {
        examSubject: question.examSubject,
        exam: { ...question.exam, year: 2023 },
        durationMinutes: null,
        writtenTotal: {
          dept: "csie",
          admissionCode: "905",
          name: "資工一般生",
          regular: 228.1,
          sourceUrl: "https://example.edu/result",
          prospectusUrl: "https://example.edu/prospectus",
          papers,
        },
        questions: [
          { ...question, points: 5, scoring: "single", deduction: 1 },
          {
            ...question,
            number: "2",
            externalId: "q-2",
            points: 5,
            scoring: "per_option",
            deduction: 0.5,
            ungraded: true,
          },
          { ...question, number: "3", externalId: "q-3", type: "essay", points: 90, choices: [] },
        ],
      },
    }));
    const wrapper = await mountSuspended(PaperPage, { route: "/questions/paper/test-cs" });
    await vi.waitFor(() => expect(wrapper.find('input[type="radio"]').exists()).toBe(true), 15000);
    expect(wrapper.text()).not.toContain("不倒扣");
    expect(wrapper.text()).not.toContain("還沒登錄");
    expect(wrapper.text()).toContain("已答 0/2");
    expect(wrapper.text()).not.toContain("模擬值");
    expect(wrapper.text()).not.toContain("最低錄取總分");
    await wrapper.get('input[type="radio"]').setValue();
    await wrapper
      .findAll("button")
      .find((b) => b.text() === "取消作答")!
      .trigger("click");
    expect(wrapper.get<HTMLInputElement>('input[type="radio"]').element.checked).toBe(false);
    await wrapper.get('input[type="radio"]').setValue();
    await wrapper.get('input[type="checkbox"]').setValue(true);
    await wrapper
      .findAll("button")
      .find((b) => b.text() === "交卷")!
      .trigger("click");
    await vi.waitFor(() => expect(wrapper.text()).toContain("已完成 1／4 科"));
    expect(wrapper.text()).toContain("228.10／310");
    expect(wrapper.get('a[href="/questions/paper/test-english-a"]').text()).toBe("english-a");
    expect(wrapper.find("time").exists()).toBe(true);
    expect(wrapper.text()).toContain("尚未完成，滿分 100 分");
    expect(wrapper.text()).toContain("尚未完成，以 10% 採計，滿分 10 分");
    await wrapper.get('input[inputmode="text"]').setValue("-1");
    await wrapper.get('input[inputmode="decimal"]').setValue("0");
    expect(wrapper.text()).toContain("即使滿分也無法達到");
    const key = "prograds:written:ntu:2023:905:cs";
    const saved = localStorage.getItem(key)!;
    expect(JSON.parse(saved)).toMatchObject({ slug: "cs", min: 4, max: 4 });
    await wrapper
      .findAll("button")
      .find((b) => b.text() === "再測一次")!
      .trigger("click");
    await wrapper.get('input[type="radio"]').setValue();
    expect(wrapper.text()).toContain("cs 4／100 分");
    expect(localStorage.getItem(key)).toBe(saved);
    wrapper.unmount();

    const reopened = await mountSuspended(PaperPage, { route: "/questions/paper/test-cs" });
    await vi.waitFor(() => expect(reopened.text()).toContain("已完成 1／4 科"));
    expect(localStorage.getItem(key)).toBe(saved);
    await reopened
      .findAll("button")
      .find((b) => b.text() === "清除本組成績")!
      .trigger("click");
    expect(reopened.text()).not.toContain("最低錄取總分");
    expect(localStorage.getItem(key)).toBeNull();
    reopened.unmount();

    const englishKey = "prograds:written:ntu:2023:905:english-a";
    const english = JSON.stringify({
      slug: "english-a",
      min: 90,
      max: 90,
      total: 100,
      date: "2026-01-01T00:00:00.000Z",
    });
    localStorage.setItem(englishKey, english);
    const next = await mountSuspended(PaperPage, { route: "/questions/paper/test-cs" });
    await vi.waitFor(() => expect(next.text()).toContain("90 分，以 10% 採計得 9／10 分"));
    expect(next.text()).not.toContain("×");
    expect(localStorage.getItem(englishKey)).toBe(english);
    expect(localStorage.getItem(key)).toBeNull();
    await next.get('input[type="radio"]').setValue();
    const submit = () =>
      next
        .findAll("button")
        .find((b) => b.text() === "交卷")!
        .trigger("click");
    await submit();
    await vi.waitFor(() => expect(document.body.textContent).toContain("還有 1 題沒作答"));
    expect(localStorage.getItem(key)).toBeNull();
    await next.get('input[type="checkbox"]').setValue(true);
    await submit();
    await vi.waitFor(() => expect(next.text()).toContain("已完成 2／4 科"));
    await next
      .findAll("button")
      .find((b) => b.text() === "清除本組成績")!
      .trigger("click");
    expect(next.text()).toContain("已清除本組成績");
    expect(next.text()).not.toContain("已完成 2／4 科");
    expect(localStorage.getItem(key)).toBeNull();
    expect(localStorage.getItem(englishKey)).toBeNull();
    next.unmount();
  });
  it("omits comparisons for incomplete points or missing data", async () => {
    const incomplete = await attempt("missing-points", null);
    expect(incomplete.text()).toContain("答對 1／1 題");
    expect(incomplete.text()).not.toContain("官方錄取標準");
    incomplete.unmount();
    const ordinary = await attempt("ordinary", 66, false);
    expect(ordinary.text()).not.toContain("官方錄取標準");
    ordinary.unmount();
  });
});

describe("admissions page", () => {
  const round = {
    year: 2026,
    admissionType: "exam",
    admissionCode: "901",
    applicantType: "一般生",
    quota: 7,
    applicants: 100,
    admitted: null,
    resultBatch: null,
    methods: ["written"],
    calculator: false,
    writtenWeight: 100,
    reviewWeight: null,
    interviewWeight: null,
    interviewAt: null,
    tiebreak: [],
    sourceUrl: "https://ee.example.com/",
    season: null,
    papers: [
      {
        name: "演算法卷",
        section: null,
        weight: null,
        note: null,
        subjects: [
          { id: "s1", slug: "algorithms", name: "演算法" },
          { id: "s2", slug: "control", name: "控制系統" },
        ],
      },
      { name: "作業研究", section: null, weight: 50, note: null, subjects: [] },
    ],
  };
  beforeAll(() => {
    registerEndpoint("/departments", () => ({
      data: [
        { id: "d1", slug: "ee", name: "電機工程學系", schoolId: "sc1", trackId: null, school },
      ],
    }));
    registerEndpoint("/questions/facets", () => ({
      data: {
        subjects: [{ id: "s1", slug: "algorithms", name: "演算法", paperCount: 3 }],
        schools: [school],
        years: [2026],
      },
    }));
    registerEndpoint("/admissions", () => ({
      data: [{ id: "g1", code: "a", name: "甲組", displayOrder: 0, rounds: [round] }],
    }));
  });

  it("opens the department in the URL and links only subjects that have questions", async () => {
    const wrapper = await mountSuspended(AdmissionsPage, {
      route: "/admissions?school=ntu&dept=ee",
    });
    await vi.waitFor(() => expect(wrapper.text()).toContain("甲組"));
    expect(wrapper.get("h1").text()).toBe("臺灣大學 電機工程學系");
    expect(wrapper.get(`a[href="${school.admissionsUrl}"]`).text()).toBe("官方招生資訊");
    expect(wrapper.text()).toContain("7.0%");
    expect(wrapper.find('a[href="/questions?subject=algorithms"]').exists()).toBe(true);
    expect(wrapper.find('a[href="/questions?subject=control"]').exists()).toBe(false);
  });

  it("updates the official link when switching schools before choosing a department", async () => {
    const wrapper = await mountSuspended(AdmissionsPage, { route: "/admissions?school=ntu" });
    const link = `a[href="${school.admissionsUrl}"]`;
    await vi.waitFor(() => expect(wrapper.find(link).exists()).toBe(true));
    await useRouter().push("/admissions?school=nthu");
    await vi.waitFor(() => expect(wrapper.text()).toContain("清華大學 · 系所"));
    expect(wrapper.find(link).exists()).toBe(false);
    expect(wrapper.text()).not.toContain("官方招生資訊");
  });

  it("puts the department on screen into the comparison and keeps it in the URL", async () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: true,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const wrapper = await mountSuspended(AdmissionsPage, {
      route: "/admissions?school=ntu&dept=ee",
    });
    await wrapper
      .findAll("button")
      .find((button) => button.text() === "並排")
      ?.trigger("click");
    await vi.waitFor(() => expect(wrapper.find("table").exists()).toBe(true));
    expect(useRouter().currentRoute.value.query).toMatchObject({ view: "side", cmp: "ntu.ee" });
    expect(wrapper.get("table").text()).toContain("電機工程學系");
    expect(wrapper.get("table").text()).toContain(school.name);
    await vi.waitFor(() => expect(wrapper.get("table").text()).toContain("作業研究"));
    vi.unstubAllGlobals();
  });

  it("says so when a full comparison has no room for the department on screen", async () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: true,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const full = Array.from({ length: 8 }, (_, i) => `ntu.d${i}`).join(",");
    const wrapper = await mountSuspended(AdmissionsPage, {
      route: `/admissions?school=ntu&dept=ee&view=side&cmp=${full}`,
    });
    await vi.waitFor(() =>
      expect(wrapper.get("[role=status]").text()).toContain("臺灣大學 電機工程學系"),
    );
    vi.unstubAllGlobals();
  });

  it("starts at the school picker when the link lost its school", async () => {
    const wrapper = await mountSuspended(AdmissionsPage, { route: "/admissions?dept=ee" });
    expect(wrapper.get("h1").text()).toBe("報名資訊");
    await vi.waitFor(() => expect(wrapper.get("h2").text()).toBe("選擇學校"));
  });
});

describe("index page", () => {
  it("offers both ways in, and a sample question while the bank has none to show", async () => {
    const wrapper = await mountSuspended(IndexPage);
    expect(wrapper.get("h1").text()).toBe("研究所考古題，一題一題練");
    expect(wrapper.find('section[aria-labelledby="home-dates"]').exists()).toBe(false);
    await vi.waitFor(() =>
      expect(wrapper.find('a[href="/questions?subject=algorithms"]').exists()).toBe(true),
    );
    const board = wrapper.get('section[aria-label="練習黑板"]');
    await vi.waitFor(() => expect(board.text()).toContain("二分搜尋為什麼需要排序？"));
    expect(board.get("a").attributes("href")).toBe("/questions");
  });
});
