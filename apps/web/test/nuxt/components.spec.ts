import { describe, it, expect, vi } from "vitest";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import { h } from "vue";
import type { NuxtError } from "#app";
import ErrorReportDialog from "~/components/ErrorReportDialog.vue";
import ErrorState from "~/components/ErrorState.vue";
import QueryState from "~/components/QueryState.vue";
import AppButton from "~/components/AppButton.vue";
import AppLink from "~/components/AppLink.vue";
import AppSegmented from "~/components/AppSegmented.vue";
import ErrorPage from "~/error.vue";

describe("AppButton", () => {
  it("lets design tokens replace Nuxt UI's default size and radius", async () => {
    const wrapper = await mountSuspended(AppButton, {
      attrs: { class: "text-title-sm text-default rounded-card" },
    });
    const classes = wrapper.get("button").classes();
    expect(classes).toEqual(expect.arrayContaining(["text-title-sm", "text-default"]));
    expect(classes).not.toContain("text-sm");
    expect(classes).not.toContain("rounded-md");
  });
});

describe("AppLink", () => {
  it("opens only external URLs in a new tab", async () => {
    const external = await mountSuspended(AppLink, { props: { to: "https://example.com/a" } });
    expect(external.get("a").attributes()).toMatchObject({
      target: "_blank",
      rel: "noopener noreferrer",
    });
    const internal = await mountSuspended(AppLink, { props: { to: "/questions" } });
    expect(internal.get("a").attributes("target")).toBeUndefined();
  });
});

describe("AppSegmented", () => {
  it("marks the current option and emits the value of a clicked one", async () => {
    const wrapper = await mountSuspended(AppSegmented, {
      props: {
        modelValue: "all",
        label: "年度",
        options: [
          { label: "全部", value: "all" },
          { label: "2026", value: 2026 },
        ],
      },
    });
    const buttons = wrapper.findAll("button");
    expect(buttons.map((b) => b.attributes("aria-pressed"))).toEqual(["true", "false"]);
    await buttons[1]?.trigger("click");
    expect(wrapper.emitted("update:modelValue")).toEqual([[2026]]);
  });
});

describe("ErrorState", () => {
  it("renders the failure title and a visitor-facing message", async () => {
    const wrapper = await mountSuspended(ErrorState, { props: { error: new Error("boom") } });
    expect(wrapper.text()).toContain("載入失敗");
    expect(wrapper.text()).toContain("系統暫時無法回應");
  });

  it("emits retry when the retry action is clicked", async () => {
    const wrapper = await mountSuspended(ErrorState, { props: { error: new Error("boom") } });
    await wrapper.get("button").trigger("click");
    expect(wrapper.emitted("retry")).toBeTruthy();
  });
});

describe("QueryState", () => {
  it("renders the loading slot while pending (with a status live region)", async () => {
    const wrapper = await mountSuspended(QueryState, {
      props: { pending: true },
      slots: { loading: () => h("div", "骨架"), default: () => h("div", "資料") },
    });
    expect(wrapper.text()).toContain("骨架");
    expect(wrapper.text()).not.toContain("資料");
    expect(wrapper.get('[role="status"]').attributes("aria-busy")).toBe("true");
  });

  it("renders ErrorState and forwards retry when errored", async () => {
    const wrapper = await mountSuspended(QueryState, {
      props: { pending: false, error: new Error("boom") },
      slots: { default: () => h("div", "資料") },
    });
    expect(wrapper.text()).toContain("載入失敗");
    expect(wrapper.text()).toContain("系統暫時無法回應");
    await wrapper.get("button").trigger("click");
    expect(wrapper.emitted("retry")).toBeTruthy();
  });

  it("renders the empty slot when empty and not pending/errored", async () => {
    const wrapper = await mountSuspended(QueryState, {
      props: { pending: false, empty: true },
      slots: { empty: () => "尚無項目", default: () => h("div", "DATA_SLOT") },
    });
    expect(wrapper.text()).toContain("尚無項目");
    expect(wrapper.text()).not.toContain("DATA_SLOT");
  });

  it("renders the default (data) slot once loaded", async () => {
    const wrapper = await mountSuspended(QueryState, {
      props: { pending: false, empty: false },
      slots: { default: () => h("div", "DATA_SLOT") },
    });
    expect(wrapper.text()).toContain("DATA_SLOT");
  });
});

describe("error page", () => {
  it.each([
    [404, "找不到考卷", "找不到考卷"],
    [404, "Page not found: /nope", "找不到這個頁面"],
    [500, "Server Error", "發生錯誤，請稍後再試。"],
  ])("shows %i %s as Chinese", async (status, statusText, shown) => {
    const error = { status, statusText, message: "" } as unknown as NuxtError;
    const wrapper = await mountSuspended(ErrorPage, { props: { error } });
    expect(wrapper.text()).toContain(String(status));
    expect(wrapper.text()).toContain(shown);
    expect(wrapper.text()).not.toMatch(/not found|server error/i);
  });
});

describe("ErrorReportDialog", () => {
  it("says in Chinese what is missing", async () => {
    const wrapper = await mountSuspended(ErrorReportDialog, {
      props: { questionExternalId: "q-1", open: true },
      attachTo: document.body,
    });
    await vi.waitFor(() => expect(document.querySelector("[role=dialog] form")).not.toBeNull());
    document
      .querySelector("[role=dialog] form")
      ?.dispatchEvent(new Event("submit", { cancelable: true }));
    await vi.waitFor(() => {
      const text = document.querySelector("[role=dialog]")?.textContent;
      expect(text).toContain("請選擇錯誤類型。");
      expect(text).toContain("請寫下問題，最多 2000 字。");
    });
    wrapper.unmount();
  });
});
