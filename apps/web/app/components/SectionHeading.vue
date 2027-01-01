<script setup lang="ts">
// Serif heading for a section, card or result block below the page title. font-normal because the
// serif font ships one weight; anything heavier is faked by the browser.
withDefaults(defineProps<{ as?: "h2" | "h3" }>(), { as: "h2" });
</script>

<template>
  <component :is="as" class="font-serif text-title-sm font-normal tracking-tight"
    ><slot
  /></component>
</template>
