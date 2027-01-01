<script setup lang="ts" generic="M extends boolean = false">
import { selectAriaLabel, selectFilterFields, type SelectItem } from "~/utils/select";

// `multiple` makes the model a list and adds a clear button.
defineProps<{
  items: SelectItem[];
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
    :filter-fields="selectFilterFields"
    :aria-label="selectAriaLabel(label, items, model)"
  >
    <template #item-label="{ item }">
      {{ item.label }}<span v-if="item.alias" class="sr-only">（{{ item.alias }}）</span>
    </template>
  </USelectMenu>
</template>
