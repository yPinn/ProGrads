import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import { expect, it } from "vitest";
import { defineComponent, h } from "vue";
import { UFormField, UInput, USelect, USelectMenu, UTextarea } from "#components";
import AppButton from "~/components/AppButton.vue";
import AppSelectMenu from "~/components/AppSelectMenu.vue";
import QuestionText from "~/components/QuestionText.vue";
import tokens from "../../design/tokens.json";

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const read = (path: string) => readFileSync(resolve(webRoot, path), "utf8");

function rgb(hex: string) {
  const value = hex.slice(1);
  const digits =
    value.length === 3 ? [...value].map((digit) => digit.repeat(2)) : value.match(/../g);
  if (!digits || digits.length !== 3) throw new Error(`Expected an opaque RGB colour: ${hex}`);
  return digits.map((channel) => Number.parseInt(channel, 16) / 255);
}

function mix(foreground: number[], background: number[], percent: number) {
  return foreground.map(
    (channel, i) => (channel * percent + background[i]! * (100 - percent)) / 100,
  );
}

function luminance(rgb: number[]) {
  const [r, g, b] = rgb.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(label: string, ink: number[], ground: number[], threshold = 4.5) {
  const values = [luminance(ink), luminance(ground)];
  expect((Math.max(...values) + 0.05) / (Math.min(...values) + 0.05), label).toBeGreaterThanOrEqual(
    threshold,
  );
}

it("preserves code and interactive contrast in both themes", async () => {
  execFileSync(process.execPath, [resolve(webRoot, "design/verify-tokens.mjs")]);
  const codeStyle = /\.question-text pre\s*\{([^}]+)\}/.exec(
    read("app/components/QuestionText.vue"),
  )?.[1];
  const codeGround = codeStyle?.match(
    /background-color: color-mix\(in srgb, var\(--board\) (\d+)%, (#\w+)\);/,
  );
  if (!codeGround) throw new Error("Missing shared QuestionText code ground and chalk ink");
  expect(codeStyle).toMatch(/^\s*color: var\(--board-ink\);/m);

  const marker = read("app/assets/css/components.css");
  const markerStrength = {
    light:
      /color-mix\(in srgb, var\(--ui-warning\) var\(--marker-strength, (\d+)%\), transparent\)/.exec(
        marker,
      )?.[1],
    dark: /--marker-strength: (\d+)%;/.exec(marker)?.[1],
  };
  const name = /highlight:\s*\{\s*theme: "([^"]+)"/.exec(read("nuxt.config.ts"))?.[1];
  if (!name) throw new Error("Missing configured MDC syntax theme");
  const require = createRequire(import.meta.url);
  const mdc = createRequire(require.resolve("@nuxtjs/mdc"));
  const { default: theme } = mdc(`@shikijs/themes/${name}`) as {
    default: {
      colors: { "editor.foreground": string };
      tokenColors: {
        scope?: string | string[];
        settings: { foreground?: string; background?: string; content?: string };
      }[];
    };
  };

  for (const mode of ["light", "dark"] as const) {
    const palette = tokens[`semantic-${mode}`].color;
    const color = (role: keyof typeof palette) => rgb(palette[role].$value);
    const ground = mix(color("board"), rgb(codeGround[2]!), Number(codeGround[1]));
    contrast(`${mode} plain code`, color("board-ink"), ground);
    contrast(`${mode} syntax default`, rgb(theme.colors["editor.foreground"]), ground);
    for (const { scope, settings } of theme.tokenColors) {
      // Editor decorations (e.g. the visible carriage-return glyph) are not syntax tokens.
      if (settings.foreground && !settings.content) {
        contrast(
          `${mode} syntax ${scope}`,
          rgb(settings.foreground),
          settings.background ? rgb(settings.background) : ground,
        );
      }
    }
    for (const role of ["primary-hover", "primary-active", "error-ink"] as const) {
      contrast(`${mode} button ${role}`, color("text-inverted"), color(role));
    }
    for (const surface of ["bg", "surface-card", "bg-elevated"] as const) {
      contrast(`${mode} field outline on ${surface}`, color("border-control"), color(surface), 3);
      contrast(
        `${mode} invalid field outline on ${surface}`,
        color("error-ink"),
        color(surface),
        3,
      );
      contrast(`${mode} focus on ${surface}`, color("primary"), color(surface), 3);
      contrast(`${mode} placeholder on ${surface}`, color("text-muted"), color(surface));
    }
    for (const surface of ["bg", "surface-card"] as const) {
      contrast(`${mode} link button on ${surface}`, color("primary"), color(surface));
      const stripe = mix(color("warning"), color(surface), Number(markerStrength[mode]));
      for (const role of ["text", "text-toned", "text-highlighted"] as const) {
        contrast(`${mode} marker with ${role} on ${surface}`, color(role), stripe);
      }
    }
  }

  for (const kind of ["stem", "passage", "choice", "answer"] as const) {
    const wrapper = await mountSuspended(QuestionText, {
      props: { kind, value: "```text\na[i] = 1\n```" },
    });
    expect(wrapper.get(`.question-text.question-text--${kind} pre`).text()).toContain("a[i] = 1");
    wrapper.unmount();
  }
  for (const [intent, hover] of [
    ["primary", "hover:bg-(--ui-primary-hover)"],
    ["danger", "hover:bg-error-ink"],
    ["link", "hover:text-primary"],
  ] as const) {
    const wrapper = await mountSuspended(AppButton, { props: { intent } });
    expect(wrapper.get("button").classes()).toContain(hover);
    expect(wrapper.get("button").classes()).toContain("focus-visible:outline-(--ui-primary)");
    wrapper.unmount();
  }
  const fieldOutline = "enabled:not-focus-visible:ring-(--ui-border-control)";
  const input = await mountSuspended(UInput);
  const textarea = await mountSuspended(UTextarea);
  for (const [wrapper, element] of [
    [input, "input"],
    [textarea, "textarea"],
  ] as const) {
    expect(wrapper.get(element).classes()).toEqual(
      expect.arrayContaining([fieldOutline, "enabled:placeholder:text-muted"]),
    );
    wrapper.unmount();
  }
  const select = await mountSuspended(USelect, { props: { placeholder: "Select" } });
  const menu = await mountSuspended(AppSelectMenu, {
    props: { label: "School", items: [] },
    attrs: { placeholder: "Select" },
  });
  for (const wrapper of [select, menu]) {
    expect(wrapper.get("button").classes()).toEqual(
      expect.arrayContaining([fieldOutline, "group/field"]),
    );
    expect(wrapper.get('[data-slot="placeholder"]').classes()).toContain(
      "group-enabled/field:text-muted",
    );
    wrapper.unmount();
  }
});

it("keeps the error outline at rest and on focus for every invalid field", async () => {
  const fields = [UInput, UTextarea, USelect, USelectMenu];
  const wrapper = await mountSuspended(
    defineComponent({
      setup: () => () =>
        h(
          "div",
          fields.map((field, index) =>
            h(UFormField, { name: `field-${index}`, error: "Required" }, () => h(field)),
          ),
        ),
    }),
  );
  const controls = wrapper.findAll("input, textarea, button");
  expect(controls).toHaveLength(fields.length);
  for (const control of controls) {
    expect(control.attributes("aria-invalid")).toBe("true");
    expect(control.classes()).toEqual(
      expect.arrayContaining([
        "enabled:not-focus-visible:ring-error-ink",
        "enabled:focus-visible:ring-error-ink",
        "enabled:focus-visible:outline-error-ink",
      ]),
    );
    expect(control.classes()).not.toContain("enabled:not-focus-visible:ring-(--ui-border-control)");
  }
  wrapper.unmount();
});
