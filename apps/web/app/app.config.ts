// Nuxt UI theme tokens. See https://ui.nuxt.com/getting-started/theme
const TOUCH = "pointer-coarse:min-h-touch";
const TOUCH_ITEM = `${TOUCH} pointer-coarse:items-center`;
const TOUCH_CLOSE = "pointer-coarse:min-w-touch pointer-coarse:justify-center";

export default defineAppConfig({
  ui: {
    // Homer «A Basket of Clams» (ColorLisa, TUNED): ink-blue primary, warm stone neutral.
    // Exact light/dark values are overridden on --ui-* in assets/css/main.css.
    colors: {
      primary: "blue",
      neutral: "stone",
    },
    // tailwind-merge only knows Tailwind's own names. Without these it reads text-title-sm as a
    // colour and drops it, and keeps rounded-card next to the default radius. Mirrors tokens.css.
    tv: {
      twMergeConfig: {
        extend: {
          theme: {
            text: [
              "caption",
              "small",
              "body",
              "reading",
              "board",
              "choice",
              "answer",
              "title-sm",
              "title-md",
              "figure",
              "title-lg",
              "display",
            ],
            radius: ["card"],
            spacing: ["page", "section", "header", "nav", "card", "control", "touch"],
          },
        },
      },
    },
    // A wider phone gutter than Nuxt UI's default; the nav and every page share this edge.
    container: { base: "px-5" },
    // bg-elevated skeleton default is near-invisible on cream and disappears without motion;
    // border-accented fixes that.
    skeleton: { base: "animate-pulse rounded-card bg-(--ui-border-accented)" },
    // Controls stay compact for a mouse and grow to the 44px touch target on touch devices.
    button: { slots: { base: TOUCH } },
    input: { slots: { base: TOUCH } },
    select: { slots: { base: TOUCH, item: TOUCH_ITEM } },
    selectMenu: { slots: { base: TOUCH, item: TOUCH_ITEM } },
    // Dialog titles and field labels are interface text, so a drag does not select them.
    modal: {
      slots: { close: TOUCH_CLOSE, title: "select-none", description: "select-none" },
    },
    slideover: { slots: { close: TOUCH_CLOSE, title: "select-none" } },
    formField: { slots: { label: "select-none" } },
    // Nuxt UI's sm badge is 10px; caption (12px) is the smallest step in the type scale.
    badge: { variants: { size: { sm: { base: "px-1.5 py-0.5 text-caption" } } } },
  },
});
