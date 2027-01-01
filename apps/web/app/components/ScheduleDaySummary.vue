<script setup lang="ts">
import { computed } from "vue";
import { type CalendarDay, phaseStyle, schoolLabel, showNames } from "~/utils/schedule-calendar";

const props = defineProps<{ day: CalendarDay; names: Map<string, string>; capacity: number }>();
const entries = computed(() =>
  props.day.visible.map((group) => {
    const names = group.schools.map((school) => schoolLabel(school, props.names));
    const exam = group.event === "written_exam";
    const includeNames = exam || showNames(names, props.capacity);
    return {
      ...group,
      exam,
      names: includeNames
        ? group.schools.map((school, i) => ({
            label: names[i],
            abbreviated: !!school.shortName || props.names.has(school.slug),
          }))
        : [],
      count: names.length > 1,
    };
  }),
);
</script>

<template>
  <span aria-hidden="true" class="flex w-full grow flex-col gap-1">
    <span
      v-for="entry in entries"
      :key="entry.label"
      class="entry"
      :class="{ exam: entry.exam }"
      :style="phaseStyle(entry.event)"
    >
      <span class="font-medium">
        <span
          v-for="(part, i) in entry.label.split(/(?<=[、 ])/)"
          :key="i"
          class="inline-block whitespace-pre"
          >{{ part }}</span
        >
      </span>
      <span v-if="entry.count" class="whitespace-nowrap">{{ entry.schools.length }} 校</span>
      <span v-if="entry.names.length" class="schools" :class="{ 'w-full': entry.count }">
        <span
          v-for="(name, i) in entry.names"
          :key="i"
          class="max-w-full flex-none"
          :class="name.abbreviated ? 'whitespace-nowrap' : 'text-balance whitespace-normal'"
          >{{ name.label }}</span
        >
      </span>
    </span>
    <span v-if="day.hidden" class="text-muted">另有 {{ day.hidden }} 筆</span>
    <span v-if="day.lines.length" class="mt-auto grid gap-0.5 py-0.5">
      <span
        v-for="line in day.lines"
        :key="line.event"
        class="h-0.5 bg-(--ink)"
        :style="phaseStyle(line.event)"
      />
    </span>
  </span>
</template>

<style scoped>
.entry,
.schools {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  column-gap: 0.25em;
}
.entry {
  margin-inline: 2px;
  padding: 1px 2px;
  background-color: var(--paper);
  color: var(--label);
  border-radius: var(--radius-card);
  text-wrap: balance;
}
.exam {
  border-top: 2px solid var(--ink);
  font-weight: 600;
}
.exam > :first-child {
  font-weight: 700;
}
</style>
