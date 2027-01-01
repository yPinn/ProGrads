<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";

// A hand-drawn loop around its slot, sized to the content. One pen does three jobs on the site:
// chalk-blue for "you are here", red for the right answer. `seed` picks one of three loops so
// neighbours do not look stamped. Decorative: callers state the meaning in text or aria.
const props = withDefaults(defineProps<{ on?: boolean; seed?: number }>(), { on: true, seed: 0 });

const host = useTemplateRef<HTMLElement>("host");
const size = ref({ width: 0, height: 0 });
let observer: ResizeObserver | undefined;
onMounted(() => {
  observer = new ResizeObserver(() => {
    if (host.value) {
      const { offsetWidth, offsetHeight } = host.value;
      size.value = { width: offsetWidth, height: offsetHeight };
    }
  });
  if (host.value) observer.observe(host.value);
});
onBeforeUnmount(() => observer?.disconnect());

// Unit-square Bézier points: start past the top, loop once, overshoot the start.
const LOOPS = [
  "0.66 0.03, 0.3 -0.06, -0.03 0.14, 0 0.52, 0.03 0.96, 0.42 1.05, 0.7 0.98, 1 0.9, 1.05 0.5, 0.96 0.24, 0.86 -0.02, 0.56 -0.06, 0.36 0.06",
  "0.34 0, 0.7 -0.08, 1.04 0.12, 1.01 0.5, 0.98 0.94, 0.62 1.07, 0.32 1, 0 0.92, -0.05 0.56, 0.03 0.26, 0.12 0, 0.42 -0.04, 0.64 0.05",
  "0.58 -0.02, 0.24 -0.04, -0.05 0.22, 0.01 0.58, 0.06 1, 0.5 1.04, 0.76 0.96, 1.04 0.86, 1.03 0.4, 0.92 0.18, 0.8 -0.05, 0.5 0, 0.3 0.09",
].map((loop) => loop.split(", ").map((point) => point.split(" ").map(Number)));
const PAD = { x: 9, y: 4 };
const box = computed(() => ({
  width: size.value.width + PAD.x * 2,
  height: size.value.height + PAD.y * 2,
}));
function path(offset: number): string {
  const [start, ...curve] = (LOOPS[props.seed % LOOPS.length] ?? []).map(
    ([x = 0, y = 0]) =>
      `${(x * box.value.width + offset).toFixed(1)} ${(y * box.value.height + offset * 0.6).toFixed(1)}`,
  );
  return `M ${start} C ${curve.join(", ")}`;
}
</script>

<template>
  <span ref="host" class="relative inline-block">
    <slot />
    <svg
      v-if="on && size.width"
      class="pen pointer-events-none absolute overflow-visible"
      :style="{ left: `${-PAD.x}px`, top: `${-PAD.y}px` }"
      :width="box.width"
      :height="box.height"
      aria-hidden="true"
    >
      <path :d="path(0)" pathLength="1" stroke-width="1.9" />
      <path :d="path(0.9)" pathLength="1" stroke-width="1.1" opacity="0.55" />
    </svg>
  </span>
</template>
