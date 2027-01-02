// Nuxt UI theme tokens. See https://ui.nuxt.com/getting-started/theme
const TOUCH = "pointer-coarse:min-h-touch";
const TOUCH_ITEM = `${TOUCH} pointer-coarse:items-center`;
// Anything that floats takes the card surface; the library's bg-default is the darker page colour,
// which made menus and dialogs look sunk into the cards they cover.
const FLOATING = "bg-(--surface-card)";
const DIALOG_TITLE = "font-serif text-title-sm font-normal tracking-tight select-none";
const TOUCH_CLOSE = "pointer-coarse:min-w-touch pointer-coarse:justify-center";
const FIELD_OUTLINES = [
  {
    variant: "outline",
    class: "enabled:not-focus-visible:ring-(--ui-border-control)",
  } as const,
  {
    variant: "outline",
    color: "error",
    highlight: true,
    class:
      "enabled:not-focus-visible:ring-error-ink enabled:focus-visible:ring-error-ink enabled:focus-visible:outline-error-ink",
  } as const,
];
const TEXT_FIELD = {
  slots: { base: "enabled:placeholder:text-muted" },
  compoundVariants: FIELD_OUTLINES,
};
const SELECT_FIELD = {
  slots: {
    base: `${TOUCH} group/field`,
    item: TOUCH_ITEM,
    content: FLOATING,
    placeholder: "group-enabled/field:text-muted",
  },
  compoundVariants: FIELD_OUTLINES,
};

export default defineAppConfig({
  ui: {
    // Homer «A Basket of Clams» (ColorLisa, TUNED): ink-blue primary, warm stone neutral.
    // Exact light/dark values are overridden on --ui-* in assets/css/semantic.css.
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
    button: {
      slots: { base: `${TOUCH} focus-visible:outline-(--ui-primary)` },
      compoundVariants: [
        {
          color: "primary",
          variant: "solid",
          class: "hover:bg-(--ui-primary-hover) active:bg-(--ui-primary-active)",
        },
        {
          color: "primary",
          variant: "link",
          class: "hover:text-primary active:text-primary hover:underline underline-offset-2",
        },
        {
          color: "error",
          variant: "solid",
          class:
            "bg-error-ink hover:bg-error-ink active:bg-error-ink hover:underline underline-offset-2",
        },
      ],
    },
    input: { ...TEXT_FIELD, slots: { base: `${TOUCH} ${TEXT_FIELD.slots.base}` } },
    textarea: TEXT_FIELD,
    select: SELECT_FIELD,
    selectMenu: SELECT_FIELD,
    // Dialog titles and field labels are interface text, so a drag does not select them.
    modal: {
      slots: {
        content: FLOATING,
        close: TOUCH_CLOSE,
        title: DIALOG_TITLE,
        description: "select-none",
      },
    },
    slideover: { slots: { content: FLOATING, close: TOUCH_CLOSE, title: DIALOG_TITLE } },
    toast: { slots: { root: FLOATING } },
    // The bare status colours are pale markers, unreadable as text (semantic.css): messages use ink
    // and leave the colour to the tint, edge and icon; where the words themselves are red, -ink.
    alert: { slots: { title: "text-highlighted", description: "text-toned opacity-100" } },
    formField: {
      slots: { label: "select-none", error: "text-error-ink" },
      variants: { required: { true: { label: "after:text-error-ink" } } },
    },
    // Nuxt UI's sm badge is 10px; caption (12px) is the smallest step in the type scale.
    badge: { variants: { size: { sm: { base: "px-1.5 py-0.5 text-caption" } } } },
  },
});
