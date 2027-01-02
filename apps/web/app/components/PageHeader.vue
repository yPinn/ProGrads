<script setup lang="ts">
// Editorial page header: uppercase eyebrow + serif (Ming) title + muted description,
// with an optional right-aligned #actions slot (filters/controls). Shared across list pages.
defineProps<{ eyebrow?: string; title: string; description?: string; lookup?: boolean }>();
</script>

<template>
  <header
    class="mb-header flex select-none flex-col gap-6 sm:flex-row sm:items-end sm:justify-between"
  >
    <div class="space-y-control">
      <p v-if="eyebrow" class="text-muted text-caption font-medium tracking-eyebrow uppercase">
        {{ eyebrow }}
      </p>
      <h1 class="font-serif tracking-tight" :class="lookup ? 'text-figure' : 'text-title-lg'">
        {{ title }}
      </h1>
      <p v-if="description" class="text-muted text-small max-w-prose leading-relaxed">
        {{ description }}
      </p>
    </div>
    <div v-if="$slots.actions" class="shrink-0"><slot name="actions" /></div>
  </header>
</template>
