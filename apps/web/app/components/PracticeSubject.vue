<script setup lang="ts">
import type { Subject } from "@prograds/shared";

// An exam subject, linked to its question bank only when it has questions, so nobody lands on an
// empty page.
defineProps<{ subject: Pick<Subject, "slug" | "name">; practicable: boolean }>();
</script>

<template>
  <AppLink
    v-if="practicable"
    :to="`/questions?subject=${subject.slug}`"
    inline
    :aria-label="`練習考科：${subject.name}`"
    >{{ subject.name }}</AppLink
  >
  <span v-else>{{ subject.name }}</span>
</template>
