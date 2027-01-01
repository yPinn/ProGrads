<script setup lang="ts">
import type { AdmissionFigure } from "~/utils/admission-summary";

// One quota, applicant count or rate. Unpublished numbers keep the line height, so rows align.
defineProps<{ figure: AdmissionFigure }>();
</script>

<template>
  <span v-if="figure.value" class="text-figure font-semibold tracking-tight tabular-nums">
    {{ figure.value
    }}<span
      v-if="figure.note"
      class="text-muted text-caption ml-1 font-normal tracking-normal select-none"
      >{{ figure.note }}</span
    >
  </span>
  <span v-else class="text-muted text-small leading-9!">未公布</span>
</template>
