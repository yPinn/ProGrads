<script setup lang="ts">
// 題組(閱讀/克漏字)共用篇章. Prose colours come from --ui-* (components.css), which flip with the
// theme, so no prose-invert is needed.
defineProps<{ value: string }>();
</script>

<template>
  <section class="border-default bg-elevated rounded-card border p-card">
    <h2 class="text-muted text-caption mb-2 font-semibold">題組共用篇章</h2>
    <RenderBoundary label="題組篇章">
      <MDC :value="value" class="font-serif prose prose-sm max-w-none" />
    </RenderBoundary>
  </section>
</template>
