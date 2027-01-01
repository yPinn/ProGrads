export type SelectItem = { label: string; value: string; alias?: string };

export const selectFilterFields: (keyof SelectItem)[] = ["label", "alias", "value"];

// The trigger's aria-label replaces its text, including every selected school.
export function selectAriaLabel(
  label: string,
  items: SelectItem[],
  value: string | string[] | undefined,
): string {
  const values = Array.isArray(value) ? value : [value];
  const names = values.flatMap((slug) => {
    const item = items.find((i) => i.value === slug);
    if (!item) return [];
    return [item.alias ? `${item.label}（${item.alias}）` : item.label];
  });
  return [label, ...names].join("，");
}

// Keep the other name searchable without changing the slug used in routes and API requests.
export function toSchoolItems(
  schools: { slug: string; name: string; shortName?: string | null }[] | undefined,
  display: "short" | "full",
): SelectItem[] {
  return (schools ?? []).map(({ slug, name, shortName }) => {
    if (!shortName || shortName === name) return { label: name, value: slug };
    return display === "short"
      ? { label: shortName, value: slug, alias: name }
      : { label: name, value: slug, alias: shortName };
  });
}

export function toSelectItems<T extends { slug: string; name: string }>(
  rows: T[] | undefined,
): { label: string; value: string }[] {
  return (rows ?? []).map((r) => ({ label: r.name, value: r.slug }));
}
