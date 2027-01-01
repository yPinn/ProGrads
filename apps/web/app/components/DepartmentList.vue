<script setup lang="ts">
// 系所 picker shown once a school is chosen; shared by 報名資訊 and 師資陣容.
defineProps<{
  schoolName?: string;
  items: { label: string; value: string }[];
  pending?: boolean;
}>();
const emit = defineEmits<{ select: [value: string] }>();

// Honour OS reduce-motion for the JS-driven stagger (CSS guard can't reach it).
const prefersReducedMotion = useReducedMotion();
</script>

<template>
  <section>
    <SectionHeading class="mb-3">{{ schoolName }} · 系所</SectionHeading>

    <AppList v-if="pending" as="div">
      <USkeleton v-for="n in 6" :key="n" class="mx-5 my-4 h-5 w-48" />
    </AppList>

    <EmptyState v-else-if="!items.length">該校尚無系所資料。</EmptyState>

    <AppList v-else>
      <li v-for="(d, di) in items" :key="d.value" v-motion="motionFadeUp(di, prefersReducedMotion)">
        <AppListRow
          as="button"
          interactive
          type="button"
          class="flex w-full items-center justify-between text-left"
          @click="emit('select', d.value)"
        >
          <span>{{ d.label }}</span>
          <span class="text-muted">→</span>
        </AppListRow>
      </li>
    </AppList>
  </section>
</template>
