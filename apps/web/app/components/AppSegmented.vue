<script setup lang="ts" generic="T extends string | number">
// Pick-one toggle group (see docs/08). Separate buttons rather than a joined bar, so a long set
// (e.g. years in a narrow popover) can wrap. `label` names the group for assistive tech.
defineProps<{ options: readonly { label: string; value: T }[]; label: string }>();
const model = defineModel<T>({ required: true });
</script>

<template>
  <div role="group" :aria-label="label" class="flex flex-wrap gap-1.5 tabular-nums">
    <AppButton
      v-for="o in options"
      :key="o.value"
      :intent="model === o.value ? 'primary' : 'secondary'"
      :aria-pressed="model === o.value"
      @click="model = o.value"
    >
      {{ o.label }}
    </AppButton>
  </div>
</template>
