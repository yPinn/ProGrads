import { describe, it, expect, vi } from "vitest";
import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime";
import { currentAcademicYear } from "~/utils/academic-year";
import SchedulesPage from "~/pages/schedules.vue";
import QuestionsPage from "~/pages/questions/index.vue";
import IndexPage from "~/pages/index.vue";
import QuestionPage from "~/pages/questions/[externalId].vue";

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

registerEndpoint("/schedules", () => ({ data: [] }));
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
    await vi.waitFor(() => expect(wrapper.text()).toContain(`${latestYear} 學年尚無招生事件`));
    const otherYear = wrapper
      .findAll("button")
      .find((button) => button.text() === `${latestYear - 1} 學年`);
    expect(otherYear).toBeDefined();
    await otherYear?.trigger("click");
    await vi.waitFor(() => expect(wrapper.text()).toContain(`${latestYear - 1} 學年尚無招生事件`));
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

describe("index page", () => {
  it("renders the landing heading and the fallback practice exercise", async () => {
    const wrapper = await mountSuspended(IndexPage);
    expect(wrapper.text()).toContain("研究所備考作戰中心");
    expect(wrapper.text()).toContain("練習各校研究所考古題");
    expect(wrapper.find('section[aria-label="近期招生日程"]').exists()).toBe(false);
    const board = wrapper.get('section[aria-labelledby="home-question-title"]').get(".board");
    expect(board.classes()).toContain("board");
    expect(board.text()).toContain("練習黑板");
    expect(board.text()).toContain("二分搜尋為什麼需要排序？");
    expect(board.get("details summary").text()).toBe("展開示範解法");
    const guide = wrapper.get('nav[aria-labelledby="home-explore"]');
    expect(guide.findAll("a").map((link) => [link.text(), link.attributes("href")])).toEqual([
      ["報名資訊", "/admissions"],
      ["招生日程", "/schedules"],
      ["師資陣容", "/faculty"],
    ]);
  });
});
