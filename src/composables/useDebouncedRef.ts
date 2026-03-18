import { onBeforeUnmount, ref, watch, type Ref } from "vue";

export function useDebouncedRef<T>(source: Ref<T>, delayMs: number) {
  const debounced = ref(source.value) as Ref<T>;
  let t: number | undefined;

  const stop = watch(
    source,
    (v) => {
      if (t) window.clearTimeout(t);
      t = window.setTimeout(() => {
        debounced.value = v;
      }, delayMs);
    },
    { immediate: true },
  );

  onBeforeUnmount(() => {
    stop();
    if (t) window.clearTimeout(t);
  });

  return debounced;
}

