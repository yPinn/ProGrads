import { DepartmentsResponseSchema } from "@prograds/shared";
import { computed, toValue, type MaybeRefOrGetter } from "vue";

// GET /departments?school=<slug> — departments of one school. Shared with useAdmissionCompare.
export function departmentsQuery(
  api: ReturnType<typeof useNuxtApp>["$api"],
  school: string | undefined,
) {
  return {
    queryKey: ["departments", school] as const,
    queryFn: async () =>
      DepartmentsResponseSchema.parse(await api("/departments", { query: { school } })).data,
    staleTime: 1000 * 60 * 10,
  };
}

// Cascades from the school <select>: stays disabled until a school is chosen; cached per school.
export function useDepartments(school: MaybeRefOrGetter<string | undefined>) {
  const { $api } = useNuxtApp();
  return useApiQuery({
    queryKey: computed(() => departmentsQuery($api, toValue(school)).queryKey),
    enabled: computed(() => !!toValue(school)),
    queryFn: () => departmentsQuery($api, toValue(school)).queryFn(),
    staleTime: departmentsQuery($api, undefined).staleTime,
  });
}
