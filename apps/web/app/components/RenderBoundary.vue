<script setup lang="ts">
// Component-level error boundary for heavy third-party render trees (Schedule-X calendar,
// MDC/KaTeX markdown). error.vue only catches fatal/SSR errors and replaces the whole app; a
// *client* render crash inside one of these widgets would otherwise blank the page. This isolates
// the crash to its own subtree, so the rest of the page — nav, other content — survives.
// `label` names the failed region in the fallback (e.g. "行事曆", "題幹").
withDefaults(defineProps<{ label?: string }>(), { label: "此區塊" });

// Dev-only diagnostics: the user-facing fallback stays generic so raw JS/stack messages never
// leak.
function logError(error: Error) {
  if (import.meta.dev) console.error(error);
}
</script>

<template>
  <NuxtErrorBoundary @error="logError">
    <slot />
    <template #error="{ clearError }">
      <ErrorState
        :title="`${label}無法顯示`"
        description="請稍後重試，若持續發生請回報。"
        @retry="clearError()"
      />
    </template>
  </NuxtErrorBoundary>
</template>
