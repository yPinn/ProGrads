<script setup lang="ts">
import type { SelectItem } from "~/utils/select";

defineProps<{
  title: string;
  items: SelectItem[];
  pending?: boolean;
  failed?: boolean;
  emptyText: string;
}>();

const emit = defineEmits<{ select: [value: string]; retry: [] }>();
</script>

<template>
  <section
    class="border-default grid gap-5 border-y select-none py-7 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]"
  >
    <h2 class="font-serif text-title-md self-center">{{ title }}</h2>
    <div class="self-center">
      <p v-if="pending" role="status" class="text-muted text-small">載入中…</p>
      <div v-else-if="failed" class="flex flex-wrap items-center gap-3">
        <p role="status" class="text-muted text-small">載入失敗</p>
        <AppButton intent="secondary" size="sm" @click="emit('retry')">重試</AppButton>
      </div>
      <ul v-else-if="items.length" class="flex flex-wrap gap-2" :aria-label="title">
        <li v-for="item in items.slice(0, 6)" :key="item.value">
          <AppButton
            intent="secondary"
            size="sm"
            class="min-h-touch text-small"
            @click="emit('select', item.value)"
          >
            {{ item.label }}<span v-if="item.alias" class="sr-only">（{{ item.alias }}）</span>
          </AppButton>
        </li>
      </ul>
      <p v-else class="text-muted text-small">{{ emptyText }}</p>
    </div>
  </section>
</template>
