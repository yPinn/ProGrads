<script setup lang="ts">
// Searchable select over { label, value } items (see utils/select.ts); search also matches the
// slug, so "ntu" finds 臺灣大學. placeholder, loading, disabled and class fall through.
defineProps<{ items: { label: string; value: string }[]; label: string }>();
const model = defineModel<string>();
</script>

<template>
  <USelectMenu
    v-model="model"
    :items="items"
    value-key="value"
    :filter-fields="['label', 'value']"
    :aria-label="label"
  />
</template>
