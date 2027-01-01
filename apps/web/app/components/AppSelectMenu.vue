<script setup lang="ts" generic="M extends boolean = false">
// Searchable select over { label, value } items (see utils/select.ts); search also matches the
// slug, so "ntu" finds 臺灣大學. `multiple` makes the model a list and adds a clear button.
// placeholder, loading, disabled and class fall through.
defineProps<{
  items: { label: string; value: string }[];
  label: string;
  multiple?: M & boolean;
}>();
const model = defineModel<M extends true ? string[] : string>();
</script>

<template>
  <USelectMenu
    v-model="model"
    :items="items"
    value-key="value"
    :multiple="multiple"
    :clear="multiple"
    :filter-fields="['label', 'value']"
    :aria-label="label"
  />
</template>
