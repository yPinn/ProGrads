import { onBeforeUnmount, onMounted, ref } from "vue";

// True from 64rem (Tailwind's `lg`), the one width where the layout changes; see docs/08. For
// features a narrow screen does not offer at all. Plain layout changes use `lg:` classes instead.
// Starts true, because the server cannot know the width.
export function useWideScreen() {
  const wide = ref(true);
  let media: MediaQueryList | undefined;
  const sync = () => {
    wide.value = media?.matches ?? true;
  };

  onMounted(() => {
    media = window.matchMedia("(min-width: 64rem)");
    sync();
    media.addEventListener("change", sync);
  });
  onBeforeUnmount(() => media?.removeEventListener("change", sync));

  return wide;
}
