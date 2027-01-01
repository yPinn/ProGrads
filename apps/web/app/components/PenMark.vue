<script setup lang="ts">
import { computed } from "vue";

// Red-pen marking: a tick, a cross of the same weight, or an underline for a score. Size and colour
// come from the caller. Decorative: the result is always stated in text as well.
const props = withDefaults(
  defineProps<{ kind: "check" | "cross" | "underline"; seed?: number }>(),
  { seed: 0 },
);

const STROKES = {
  check: [
    ["M4 17 C7 20 9 23 11.5 27 C15 17 21 9 29 4"],
    ["M3 15 C6 18 9 22 11 26 C14 18 20 8 28 5"],
    ["M5 18 C7 20 10 24 12 28 C15 18 22 10 30 3"],
  ],
  cross: [
    ["M6 6 C12 11 20 19 26 26", "M26 5 C19 12 12 20 5 27"],
    ["M5 7 C13 13 19 18 27 25", "M25 6 C20 11 11 19 7 27"],
    ["M7 5 C12 12 19 20 25 27", "M27 7 C18 13 12 19 5 25"],
  ],
  underline: [
    ["M2 7 C40 3 90 2 158 5 C120 6 90 8 70 10"],
    ["M2 5 C50 2 110 4 158 6 C130 7 100 7 84 10"],
  ],
};
const strokes = computed(() => {
  const variants = STROKES[props.kind];
  return variants[props.seed % variants.length] ?? [];
});
</script>

<template>
  <svg
    class="pen inline-block shrink-0 overflow-visible"
    :viewBox="kind === 'underline' ? '0 0 160 12' : '0 0 32 32'"
    aria-hidden="true"
  >
    <path v-for="d in strokes" :key="d" :d="d" pathLength="1" stroke-width="3" />
  </svg>
</template>
