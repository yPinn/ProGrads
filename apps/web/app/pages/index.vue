<script setup lang="ts">
import { computed, ref } from "vue";
import { useDepartments } from "~/composables/useDepartments";
import { useQuestionFacets } from "~/composables/useQuestionFacets";
import { useSchools } from "~/composables/useSchools";
import { useUpcomingSchedules } from "~/composables/useUpcomingSchedules";
import { ADMISSION_EVENT_LABELS } from "~/utils/admission-labels";
import { formatMonthDay } from "~/utils/format";
import { icons } from "~/utils/icons";
import { toSchoolItems, toSelectItems } from "~/utils/select";

useSeoMeta({
  title: "研究所備考",
  description:
    "練習台灣各校研究所歷屆考古題，查詢系所招生名額、採計考科、報名與考試日期，以及師資研究方向。",
});

const { data: schools, isLoading: schoolsLoading } = useSchools();
const school = ref<string>();
const { data: depts, isLoading: deptsLoading } = useDepartments(school);
function openDept(dept?: string) {
  if (dept) void navigateTo({ path: "/admissions", query: { school: school.value, dept } });
}

const { data: facets } = useQuestionFacets();
const subjects = computed(() =>
  [...(facets.value?.subjects ?? [])].sort((a, b) => b.paperCount - a.paperCount).slice(0, 6),
);

const { data: upcoming } = useUpcomingSchedules(6);
</script>

<template>
  <UContainer class="py-8 lg:py-14">
    <div class="grid items-stretch gap-10 lg:grid-cols-2 lg:gap-8">
      <div class="flex min-w-0 flex-col justify-between gap-8 lg:pr-8">
        <h1 class="font-serif text-title-lg tracking-tight select-none sm:text-display">
          研究所考古題，<br />一題一題練
        </h1>

        <section aria-labelledby="home-lookup">
          <h2 id="home-lookup" class="mb-2 font-semibold select-none">查一個系所</h2>
          <div class="grid gap-2 sm:grid-cols-2">
            <AppSelectMenu
              v-model="school"
              :items="toSchoolItems(schools, 'full')"
              :loading="schoolsLoading"
              label="學校"
              placeholder="選擇學校"
              size="lg"
              class="w-full"
            />
            <AppSelectMenu
              :items="toSelectItems(depts)"
              :disabled="!school"
              :loading="deptsLoading"
              label="系所"
              placeholder="選擇系所"
              size="lg"
              class="w-full"
              @update:model-value="openDept"
            />
          </div>
        </section>

        <section aria-labelledby="home-subjects">
          <h2 id="home-subjects" class="mb-2 font-semibold select-none">練一個考科</h2>
          <ul v-if="subjects.length" class="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <li v-for="s in subjects" :key="s.slug">
              <AppButton
                intent="secondary"
                size="lg"
                block
                class="h-full justify-between"
                :to="`/questions?subject=${s.slug}`"
              >
                {{ s.name
                }}<span class="text-muted text-small shrink-0 font-normal tabular-nums"
                  >{{ s.paperCount }} 份</span
                >
              </AppButton>
            </li>
          </ul>
          <AppButton v-else to="/questions" size="lg" :trailing-icon="icons.next">
            瀏覽考古題
          </AppButton>
        </section>
      </div>

      <HomeQuestionPreview />
    </div>

    <section v-if="upcoming?.length" aria-labelledby="home-dates" class="mt-section">
      <div class="mb-2 flex items-baseline justify-between select-none">
        <SectionHeading id="home-dates">近期招生日程</SectionHeading>
        <AppLink to="/schedules" class="text-muted text-small">查看完整日程</AppLink>
      </div>
      <!-- Phones show the next three; the full page is one tap away. -->
      <ol class="border-accented grid gap-x-8 border-t sm:grid-cols-3 lg:grid-cols-6">
        <li
          v-for="item in upcoming"
          :key="`${item.school.slug}-${item.event}-${item.at}`"
          class="border-default py-3 max-sm:flex max-sm:items-baseline max-sm:gap-4 max-sm:border-b max-sm:nth-[n+4]:hidden"
        >
          <time
            :datetime="item.at"
            class="text-title-sm font-semibold tabular-nums max-sm:w-14 max-sm:shrink-0 sm:text-figure"
            >{{ formatMonthDay(item.at) }}</time
          >
          <p>
            <span aria-hidden="true">{{ item.school.shortName ?? item.school.name }}</span>
            <span class="sr-only">{{ item.school.name }}</span>
          </p>
          <p class="text-muted text-small max-sm:ml-auto max-sm:shrink-0">
            {{ ADMISSION_EVENT_LABELS[item.event] }}
          </p>
        </li>
      </ol>
    </section>
  </UContainer>
</template>
