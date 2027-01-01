import { useQueries } from "@tanstack/vue-query";
import { computed, toValue, type MaybeRefOrGetter } from "vue";
import { admissionsQuery } from "./useAdmissions";
import { departmentsQuery } from "./useDepartments";

// Loads the departments picked for the side-by-side view. A pick is "school.dept", the form it
// has in the URL.
export function useAdmissionCompare(picks: MaybeRefOrGetter<string[]>) {
  const { $api } = useNuxtApp();
  const pairs = computed(() =>
    toValue(picks).map((id) => {
      const [school = "", dept = ""] = id.split(".");
      return { id, school, dept };
    }),
  );
  const admissions = useQueries({
    queries: computed(() =>
      pairs.value.map(({ school, dept }) => admissionsQuery($api, { school, dept })),
    ),
  });
  // One query per school: several picks often share one.
  const schools = computed(() => [...new Set(pairs.value.map((p) => p.school))]);
  const departments = useQueries({
    queries: computed(() => schools.value.map((school) => departmentsQuery($api, school))),
  });

  return computed(() =>
    pairs.value.map(({ id, school, dept }, i) => {
      const query = admissions.value[i];
      const names = departments.value[schools.value.indexOf(school)]?.data;
      return {
        id,
        school,
        // Falls back to the slug, so a failed name lookup still tells the columns apart.
        deptName: names?.find((d) => d.slug === dept)?.name ?? dept,
        groups: query?.data ?? [],
        pending: query?.isPending ?? true,
        failed: query?.isError ?? false,
        retry: () => query?.refetch(),
      };
    }),
  );
}
