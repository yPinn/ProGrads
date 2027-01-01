import { SchoolsResponseSchema } from "@prograds/shared";

// Refresh stale school data embedded in the home page at build time on arrival.
export function useSchools() {
  const { $api } = useNuxtApp();
  return useApiQuery({
    queryKey: ["schools"] as const,
    queryFn: async () => SchoolsResponseSchema.parse(await $api("/schools")).data,
    staleTime: 1000 * 60 * 10,
  });
}
