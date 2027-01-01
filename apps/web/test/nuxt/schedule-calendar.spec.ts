import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime";
import { expect, it, vi } from "vitest";
import type { AdmissionScheduleItem } from "@prograds/shared";
import SchedulesPage from "~/pages/schedules.vue";
import ScheduleCalendar from "~/components/ScheduleCalendar.vue";
import ScheduleDaySummary from "~/components/ScheduleDaySummary.vue";
import { monthWeeks } from "~/utils/schedule-calendar";
import { Temporal } from "temporal-polyfill";

const exam: AdmissionScheduleItem = {
  school: { name: "國立清華大學", slug: "nthu", shortName: "清大" },
  event: "written_exam",
  admissionType: "exam",
  year: 2027,
  at: "2027-01-26T16:00:00Z",
  endAt: null,
  sequence: null,
  location: null,
};

it("keeps a lone full name horizontal and splits the combined label only after the delimiter", async () => {
  const old = { ...exam, school: { name: "國立陽明交通大學", slug: "nycu" } };
  const date = Temporal.PlainDate.from("2027-01-27");
  const day = monthWeeks(date, [
    { ...old, event: "registration_end" },
    { ...old, event: "document_deadline" },
    { ...old, event: "admit_card" },
  ])
    .flat()
    .find((cell) => cell.key === date.toString())!;
  const summary = await mountSuspended(ScheduleDaySummary, {
    props: { day, names: new Map(), capacity: 5 },
  });
  try {
    expect(summary.findAll(".entry").map((entry) => entry.text())).toEqual([
      "報名、繳件截止陽明交通大學",
      "准考證陽明交通大學",
    ]);
    expect(
      summary.findAll(".entry:first-child .whitespace-pre").map((part) => part.text()),
    ).toEqual(["報名、", "繳件截止"]);
    expect(summary.get(".schools span").classes()).toContain("whitespace-normal");
  } finally {
    summary.unmount();
  }
});

it("navigates across months with a single tab stop and opens complete day details", async () => {
  const items = [
    exam,
    { ...exam, school: { name: "國立成功大學", slug: "ncku" } },
    { ...exam, school: { name: "國立中正大學", slug: "ccu", shortName: "中正" } },
    { ...exam, school: { name: "國立陽明交通大學", slug: "nycu", shortName: "陽明交大" } },
    { ...exam, event: "result" as const, sequence: 1 },
    {
      ...exam,
      event: "result" as const,
      sequence: 2,
      location: "綜合大樓",
      at: "2027-01-27T10:00:00+08:00",
    },
    { ...exam, event: "admit_card" as const },
  ];
  const wrapper = await mountSuspended(ScheduleCalendar, {
    attachTo: document.body,
    props: { items, today: "2027-01-02", names: new Map([["ncku", "成大"]]), preview: [] },
  });
  try {
    const day = wrapper.get('[data-date="2027-01-27"]');
    expect(wrapper.get('[aria-current="date"]').attributes("data-date")).toBe("2027-01-02");
    expect(wrapper.get('[aria-current="date"] .text-primary').text()).toBe("2");
    expect(wrapper.findAll('[role="grid"] [tabindex="0"]')).toHaveLength(1);
    expect(day.attributes("aria-label")).toContain(
      "筆試，4 所學校：國立清華大學、國立成功大學、國立中正大學、國立陽明交通大學",
    );
    expect(day.text()).toContain("筆試4 校清大成大中正陽明交大");
    expect(day.findAll(".entry:first-child .schools .whitespace-nowrap")).toHaveLength(4);
    expect(day.text()).toContain("另有 1 筆");
    await day.trigger("keydown", { key: "PageDown" });
    await vi.waitFor(() =>
      expect(document.activeElement?.getAttribute("data-date")).toBe("2027-02-27"),
    );
    expect(wrapper.get("h2").text()).toBe("2027 年 2 月");
    await wrapper.get('[data-date="2027-02-27"]').trigger("keydown", { key: "PageUp" });
    const back = wrapper.get('[data-date="2027-01-27"]');
    await back.trigger("click");
    await vi.waitFor(() =>
      expect(document.querySelector('[role="dialog"]')?.textContent).toContain("綜合大樓"),
    );
    const dialog = document.querySelector('[role="dialog"]')!;
    expect(dialog.textContent).toContain("第 1 梯");
    expect(dialog.textContent).toContain("第 2 梯");
    expect(dialog.textContent).toContain("10:00");
    expect(dialog.querySelectorAll("li")).toHaveLength(7);
    expect(wrapper.emitted("locate")).toHaveLength(1);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
    await vi.waitFor(() =>
      expect(document.activeElement?.getAttribute("data-date")).toBe("2027-01-27"),
    );
  } finally {
    wrapper.unmount();
  }
});

registerEndpoint("/schools", () => ({ data: [{ ...exam.school, id: "school" }] }));
registerEndpoint("/schedules", () => ({
  data: [
    { ...exam, event: "admit_card", at: "2027-01-01T00:00:00+08:00" },
    {
      ...exam,
      event: "interview",
      at: "2027-01-02T09:00:00+08:00",
      endAt: "2027-01-08T00:00:00+08:00",
    },
    exam,
  ],
}));

it("links the fold and ongoing dates, and refreshes both sides at Taipei midnight", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-01-01T16:26:00Z"));
  const media = window.matchMedia("(min-width: 0px)");
  Object.defineProperty(media, "matches", { value: true });
  const match = vi.spyOn(window, "matchMedia").mockReturnValue(media);
  const scroll = vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(() => {});
  try {
    const page = await mountSuspended(SchedulesPage, {
      route: "/schedules",
      attachTo: document.body,
    });
    try {
      await vi.waitFor(() => expect(page.find('[role="grid"]').exists()).toBe(true), {
        timeout: 5000,
      });
      expect(page.get('[aria-current="date"]').attributes("data-date")).toBe("2027-01-02");
      expect(page.get('[data-start="2027-01-02"]').text()).toContain("今天");
      await page.get('[data-start="2027-01-27"] button').trigger("click");
      await vi.waitFor(() =>
        expect(document.activeElement?.getAttribute("data-date")).toBe("2027-01-27"),
      );
      await page.get('[data-date="2027-01-05"]').trigger("click");
      expect(scroll.mock.instances.at(-1)).toBe(page.get('[data-start="2027-01-02"]').element);
      await page.get('[data-date="2027-01-01"]').trigger("click");
      expect(page.get("details").element.open).toBe(true);
      vi.setSystemTime(new Date("2027-01-02T16:00:00Z"));
      document.dispatchEvent(new Event("visibilitychange"));
      await vi.waitFor(() =>
        expect(page.get('[aria-current="date"]').attributes("data-date")).toBe("2027-01-03"),
      );
      expect(page.get('[data-start="2027-01-02"]').text()).toContain("進行中");
    } finally {
      page.unmount();
    }
  } finally {
    match.mockRestore();
    scroll.mockRestore();
    vi.useRealTimers();
  }
});
