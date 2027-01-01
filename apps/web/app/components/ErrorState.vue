<script setup lang="ts">
import { errorText } from "~/utils/api-error";
import { BUTTON_INTENT } from "~/utils/button-intents";

// Uniform error block with a retry button: failed queries (through QueryState, which passes `error`)
// and crashed widgets (RenderBoundary, which passes its own title and description).
withDefaults(defineProps<{ error?: Error | null; title?: string; description?: string }>(), {
  error: null,
  title: "載入失敗",
  description: undefined,
});
const emit = defineEmits<{ retry: [] }>();
</script>

<template>
  <UAlert
    role="alert"
    color="error"
    variant="subtle"
    :title="title"
    :description="description ?? errorText(error)"
    :actions="[
      { ...BUTTON_INTENT.secondary, size: 'sm', label: '重試', onClick: () => emit('retry') },
    ]"
  />
</template>
