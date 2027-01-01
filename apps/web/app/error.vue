<script setup lang="ts">
import type { NuxtError } from "#app";

const props = defineProps<{ error: NuxtError }>();

// Our own messages are Chinese; anything else is the framework's English and is replaced.
const message = computed(() => {
  const { status, statusText } = props.error;
  if (statusText && /\p{Script=Han}/u.test(statusText)) return statusText;
  return status === 404 ? "找不到這個頁面" : "發生錯誤，請稍後再試。";
});

// error.vue replaces app.vue when an error is thrown, so it needs its own UApp.
const handleClear = () => clearError({ redirect: "/" });
</script>

<template>
  <UApp>
    <UContainer class="flex min-h-dvh flex-col items-center justify-center gap-4 text-center">
      <h1 class="font-serif text-title-lg tracking-tight">{{ error.status }}</h1>
      <p class="text-muted text-body">{{ message }}</p>
      <AppButton @click="handleClear">回到首頁</AppButton>
    </UContainer>
  </UApp>
</template>
