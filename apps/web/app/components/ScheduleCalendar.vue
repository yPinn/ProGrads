<script setup lang="ts">
import { Temporal } from "temporal-polyfill";
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  useTemplateRef,
  watch,
} from "vue";
import type { AdmissionScheduleItem } from "@prograds/shared";
import {
  ADMISSION_EVENT_LABELS,
  ADMISSION_EVENT_PHASE,
  ADMISSION_PHASE_LABELS,
  ADMISSION_PHASE_ORDER,
  ADMISSION_TYPE_LABELS,
} from "~/utils/admission-labels";
import {
  eventPeriod,
  initialSelectedDate,
  monthWeeks,
  type CalendarDay,
} from "~/utils/schedule-calendar";
import { formatDate, formatWeekday } from "~/utils/format";
import { icons } from "~/utils/icons";

const props = defineProps<{
  items: AdmissionScheduleItem[];
  today: string;
  names: Map<string, string>;
  preview: AdmissionScheduleItem[];
}>();
const emit = defineEmits<{
  highlight: [items: AdmissionScheduleItem[]];
  locate: [day: CalendarDay];
}>();

const grid = useTemplateRef<HTMLElement>("grid");
const cursor = shallowRef(initialSelectedDate(props.items, props.today));
const month = computed(() => cursor.value.with({ day: 1 }).toString());
const heading = computed(() => `${cursor.value.year} 年 ${cursor.value.month} 月`);
const weeks = computed(() => monthWeeks(Temporal.PlainDate.from(month.value), props.items));
const selected = ref("");
const hovered = shallowRef<CalendarDay>();
const focused = shallowRef<CalendarDay>();
const opened = ref("");
const weekdays = ["一", "二", "三", "四", "五", "六", "日"];

watch([month, () => props.items], () => {
  hovered.value = focused.value = undefined;
  selected.value = opened.value = "";
});
watch(
  () =>
    hovered.value ?? focused.value ?? weeks.value.flat().find((day) => day.key === selected.value),
  (day) => emit("highlight", day?.items ?? []),
);

const capacity = ref(4);
let observer: ResizeObserver;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    if (!entry) return;
    const em = parseFloat(getComputedStyle(entry.target).fontSize);
    // Subtract the column rule, cell gutters and the label's own padding.
    capacity.value = (entry.contentRect.width / 7 - 9) / em;
  });
  if (grid.value) observer.observe(grid.value);
});
onBeforeUnmount(() => observer?.disconnect());

function dateLabel(day: CalendarDay) {
  return `${formatDate(day.key)}（${formatWeekday(day.key)}）`;
}
function popoverContent(day: CalendarDay) {
  return { side: "bottom" as const, "aria-label": dateLabel(day) };
}
function toggle(day: CalendarDay, open: boolean) {
  if (!open) {
    if (opened.value === day.key) opened.value = "";
    return;
  }
  opened.value = selected.value = day.key;
  if (day.items.length) emit("locate", day);
}

async function focusDate(key: string) {
  hovered.value = undefined;
  cursor.value = Temporal.PlainDate.from(key);
  await nextTick();
  grid.value?.querySelector<HTMLElement>(`[data-date="${key}"]`)?.focus();
}
defineExpose({ focusDate });

function navigate(event: KeyboardEvent, key: string) {
  const date = Temporal.PlainDate.from(key);
  const moves: Record<string, Temporal.DurationLike> = {
    ArrowRight: { days: 1 },
    ArrowLeft: { days: -1 },
    ArrowUp: { days: -7 },
    ArrowDown: { days: 7 },
    Home: { days: 1 - date.dayOfWeek },
    End: { days: 7 - date.dayOfWeek },
    PageUp: { months: -1 },
    PageDown: { months: 1 },
  };
  const move = Object.hasOwn(moves, event.key) ? moves[event.key] : undefined;
  if (!move || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  void focusDate(date.add(move).toString());
}
</script>

<template>
  <section
    class="month-sheet rounded-card border-accented bg-(--surface-card) overflow-auto border"
    aria-label="招生月曆"
  >
    <header class="bg-(--surface-card) sticky top-0 z-10 px-3 pt-1">
      <div class="flex items-center gap-1">
        <h2 class="mr-auto pl-1 font-semibold tabular-nums select-none" aria-live="polite">
          {{ heading }}
        </h2>
        <AppButton intent="secondary" size="sm" @click="focusDate(today)">今天</AppButton>
        <IconButton
          :icon="icons.prev"
          label="上個月"
          @click="cursor = cursor.subtract({ months: 1 })"
        />
        <IconButton :icon="icons.next" label="下個月" @click="cursor = cursor.add({ months: 1 })" />
      </div>
      <div class="flex gap-2 pb-2 pl-1 select-none" aria-label="日程階段">
        <PhaseBadge v-for="phase in ADMISSION_PHASE_ORDER" :key="phase" :phase="phase">{{
          ADMISSION_PHASE_LABELS[phase]
        }}</PhaseBadge>
      </div>
    </header>
    <div ref="grid" role="grid" :aria-label="heading" class="text-caption tabular-nums">
      <div
        role="row"
        class="text-muted border-default grid grid-cols-7 border-t py-1 text-center select-none"
      >
        <span v-for="name in weekdays" :key="name" role="columnheader">週{{ name }}</span>
      </div>
      <div
        v-for="week in weeks"
        :key="week[0]?.key"
        role="row"
        class="border-default divide-default grid grid-cols-7 divide-x border-t"
      >
        <div
          v-for="day in week"
          :key="day.key"
          role="gridcell"
          :aria-selected="day.key === selected"
          class="grid min-w-0 grid-cols-1"
        >
          <UPopover
            :open="opened === day.key"
            :content="popoverContent(day)"
            @update:open="toggle(day, $event)"
          >
            <AppButton
              intent="ghost"
              class="day focus-ring text-default hover:bg-elevated flex-col justify-start gap-1 rounded-none px-0 py-1 font-normal whitespace-normal"
              :class="{
                'bg-muted': !day.inMonth,
                selected: selected === day.key,
                related: preview.some((item) => day.items.includes(item)),
              }"
              :data-date="day.key"
              :tabindex="day.key === cursor.toString() ? 0 : -1"
              :aria-current="day.key === today ? 'date' : undefined"
              :aria-label="
                [dateLabel(day), day.key === today ? '今天' : '', day.description || '沒有日程']
                  .filter(Boolean)
                  .join('，')
              "
              @mouseenter="hovered = day"
              @mouseleave="hovered = undefined"
              @focus="
                focused = day;
                if (day.inMonth) cursor = Temporal.PlainDate.from(day.key);
              "
              @blur="focused = undefined"
              @keydown="navigate($event, day.key)"
            >
              <span
                class="text-small leading-5"
                :class="day.inMonth ? 'font-semibold' : 'text-muted'"
              >
                <PenCircle v-if="day.key === today" class="text-primary">
                  <span class="text-default">{{ day.number }}</span>
                </PenCircle>
                <template v-else>{{ day.number }}</template>
              </span>
              <ScheduleDaySummary :day="day" :names="names" :capacity="capacity" />
            </AppButton>
            <template #content>
              <div
                class="text-small focus-ring max-h-[min(24rem,50dvh)] w-80 overflow-y-auto p-4"
                tabindex="0"
              >
                <h3 class="mb-2 font-semibold">{{ dateLabel(day) }} · {{ day.items.length }} 筆</h3>
                <section v-for="[event, records] in day.details" :key="event" class="mt-3">
                  <h4>
                    <PhaseBadge :phase="ADMISSION_EVENT_PHASE[event]">{{
                      ADMISSION_EVENT_LABELS[event]
                    }}</PhaseBadge>
                  </h4>
                  <ul class="divide-default divide-y">
                    <li v-for="(item, i) in records" :key="i" class="py-2">
                      <p class="font-medium">
                        {{ item.school.name }}
                        <span v-if="item.sequence != null">第 {{ item.sequence }} 梯</span>
                      </p>
                      <p class="text-muted">
                        {{ ADMISSION_TYPE_LABELS[item.admissionType] }} · {{ eventPeriod(item) }}
                      </p>
                      <p v-if="item.location">{{ item.location }}</p>
                    </li>
                  </ul>
                </section>
              </div>
            </template>
          </UPopover>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.month-sheet {
  max-height: calc(100dvh - var(--spacing-nav) - 3rem);
  scroll-padding-top: 6rem;
}
.day {
  min-height: 5.25rem;
  width: 100%;
  min-width: 0;
  font-size: inherit;
  line-height: 1.4;
  outline-offset: -2px;
}
.day.selected,
.day.related {
  background-color: var(--ui-bg-elevated);
  outline: 1px solid var(--ui-primary);
  outline-offset: -1px;
}
.day:focus-visible {
  outline: 2px solid var(--ui-primary);
  outline-offset: -2px;
}
</style>
