<script setup lang="ts">
import { computed } from "vue";
import { phaseColors, type AdmissionPhase } from "~/utils/admission-labels";

// Admission event label in its phase colour, drawn like the calendar's event blocks.
const props = defineProps<{ phase: AdmissionPhase }>();
const style = computed(() => {
  const { main, container, onContainer } = phaseColors(props.phase);
  return { borderColor: main, backgroundColor: container, color: onContainer };
});
</script>

<template>
  <AppBadge
    intent="meta"
    size="sm"
    class="border-l-3 text-small whitespace-nowrap ring-0"
    :style="style"
    ><slot
  /></AppBadge>
</template>
