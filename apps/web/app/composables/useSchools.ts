import { SchoolsResponseSchema } from "@prograds/shared";

// GET /schools — full school list (slug + name). Near-static, but the
// home page carries a copy from build time, so an old one is refreshed on arrival. Validated at the boundary (docs/05). Powers the school <select>.
export function useSchools() {
  const { $api } = useNuxtApp();
  return useApiQuery({
    queryKey: ["schools"] as const,
    queryFn: async () => SchoolsResponseSchema.parse(await $api("/schools")).data,
    staleTime: 1000 * 60 * 10,
  });
}
