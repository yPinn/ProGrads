<script setup lang="ts">
import { computed } from "vue";

// Text link (see docs/08). Default: stands alone (nav, back, "see all") with a 44px tap height.
// `inline`: sits inside running text, so it is underlined instead. Size and base colour come from
// the surrounding text. Absolute URLs open in a new tab; NuxtLink adds rel="noopener noreferrer".
const props = defineProps<{ to: string; inline?: boolean }>();
const target = computed(() => (/^https?:\/\//.test(props.to) ? "_blank" : undefined));
</script>

<template>
  <NuxtLink
    :to="to"
    :target="target"
    class="focus-ring hover:text-default transition-colors"
    :class="inline ? 'underline underline-offset-2' : 'inline-flex min-h-touch items-center'"
  >
    <slot />
  </NuxtLink>
</template>
