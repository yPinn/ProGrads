import { mountSuspended } from "@nuxt/test-utils/runtime";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick } from "vue";
import { useWideScreen } from "./useWideScreen";

afterEach(() => vi.unstubAllGlobals());

describe("useWideScreen", () => {
  it("follows the width and stops listening when the page goes", async () => {
    let onChange = () => {};
    const media = {
      matches: false,
      addEventListener: vi.fn((_: string, listener: () => void) => (onChange = listener)),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal("matchMedia", () => media);
    const wrapper = await mountSuspended(
      defineComponent({
        setup() {
          const wide = useWideScreen();
          return () => h("p", wide.value ? "wide" : "narrow");
        },
      }),
    );
    expect(wrapper.text()).toBe("narrow");

    media.matches = true;
    onChange();
    await nextTick();
    expect(wrapper.text()).toBe("wide");

    wrapper.unmount();
    expect(media.removeEventListener).toHaveBeenCalledWith("change", onChange);
  });
});
