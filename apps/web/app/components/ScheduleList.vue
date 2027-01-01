<script setup lang="ts">
import type { AdmissionScheduleItem } from "@prograds/shared";
import { computed } from "vue";
import {
  ADMISSION_EVENT_LABELS,
  ADMISSION_EVENT_PHASE,
  ADMISSION_TYPE_LABELS,
} from "~/utils/admission-labels";
import { formatEventTime, formatMonthDay, formatWeekday } from "~/utils/format";
import { countdown, daysUntil, groupByMonth } from "~/utils/schedule-days";

// Admission events by date: month, day, then that day's events. With `ahead`, the next two weeks
// (at least the next day with an event) stand out and say how far away they are.
const props = defineProps<{
  items: AdmissionScheduleItem[];
  now: number;
  ahead?: boolean;
  desktop: boolean;
  highlight: AdmissionScheduleItem[];
}>();
const emit = defineEmits<{ preview: [items: AdmissionScheduleItem[]]; locate: [key: string] }>();
const SOON_DAYS = 14;

const months = computed(() =>
  groupByMonth(props.items).map((month, m) => ({
    ...month,
    days: month.days.map((day, d) => {
      const away = daysUntil(day.at, props.now);
      const soon = props.ahead && (away <= SOON_DAYS || (m === 0 && d === 0));
      return { ...day, soon, note: soon ? countdown(away) : undefined };
    }),
  })),
);

// The channel is worth a word only when the list mixes them.
const mixed = computed(() => new Set(props.items.map((e) => e.admissionType)).size > 1);

function timeText(item: AdmissionScheduleItem) {
  const start = formatEventTime(item.at);
  if (!item.endAt) return start;
  const end = [formatMonthDay(item.endAt), formatEventTime(item.endAt)].filter(Boolean).join(" ");
  return [start, `至 ${end}`].filter(Boolean).join(" ");
}
</script>

<template>
  <div class="space-y-6">
    <section v-for="month in months" :key="month.key">
      <h2 class="text-muted text-small mb-2 font-medium tabular-nums select-none">
        {{ month.label }}
      </h2>
      <AppList>
        <AppListRow
          v-for="day in month.days"
          :key="day.key"
          :data-start="day.key"
          class="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-4 max-sm:px-4"
          :class="
            day.soon
              ? 'bg-(--surface-card) py-3 first:rounded-t-card last:rounded-b-card'
              : 'py-2.5'
          "
          @mouseenter="emit('preview', day.items)"
          @mouseleave="emit('preview', [])"
        >
          <div class="flex flex-wrap items-baseline gap-x-2 self-center">
            <AppButton
              v-if="desktop"
              intent="ghost"
              class="-mx-1 px-1 py-0 font-semibold tracking-tight tabular-nums"
              :class="day.soon ? 'text-figure' : 'text-body'"
              :aria-label="`在月曆查看 ${day.key}`"
              @focus="emit('preview', day.items)"
              @blur="emit('preview', [])"
              @click="emit('locate', day.key)"
            >
              <time :datetime="day.key">{{ formatMonthDay(day.at) }}</time>
            </AppButton>
            <time
              v-else
              :datetime="day.key"
              class="font-semibold tracking-tight tabular-nums"
              :class="day.soon ? 'text-figure' : 'min-w-11'"
              >{{ formatMonthDay(day.at) }}</time
            >
            <span class="text-small" :class="day.soon ? 'w-full' : 'text-muted'"
              >{{ formatWeekday(day.at)
              }}<template v-if="day.note">，{{ day.note }}</template></span
            >
          </div>
          <ul class="space-y-2 self-center">
            <li
              v-for="item in day.items"
              :key="`${item.school.slug}-${item.admissionType}-${item.event}-${item.sequence}`"
              class="flex flex-wrap items-center gap-x-3 gap-y-1"
              :class="
                highlight.includes(item) &&
                'rounded-card bg-elevated outline-primary outline outline-offset-2'
              "
            >
              <PhaseBadge :phase="ADMISSION_EVENT_PHASE[item.event]" class="sm:w-26">{{
                ADMISSION_EVENT_LABELS[item.event]
              }}</PhaseBadge>
              <!-- On a phone the time shares the label's line, and the school gets its own. -->
              <span
                v-if="timeText(item)"
                class="text-muted text-small ml-auto tabular-nums sm:order-last"
                >{{ timeText(item) }}</span
              >
              <span class="flex flex-wrap items-baseline gap-x-3 max-sm:w-full">
                <span class="font-medium">
                  <span aria-hidden="true">{{ item.school.shortName ?? item.school.name }}</span>
                  <span class="sr-only">{{ item.school.name }}</span>
                </span>
                <span v-if="mixed" class="text-muted text-small">{{
                  ADMISSION_TYPE_LABELS[item.admissionType]
                }}</span>
                <span v-if="item.sequence" class="text-muted text-small"
                  >第 {{ item.sequence }} 梯</span
                >
                <span v-if="item.location" class="text-muted text-small">{{ item.location }}</span>
              </span>
            </li>
          </ul>
        </AppListRow>
      </AppList>
    </section>
  </div>
</template>
