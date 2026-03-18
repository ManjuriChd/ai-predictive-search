import { computed, onBeforeUnmount, onMounted, ref, type Ref } from "vue";

export interface VirtualWindow {
  start: Ref<number>;
  end: Ref<number>;
  topPadPx: Ref<number>;
  bottomPadPx: Ref<number>;
  onScroll: () => void;
}

export function useVirtualWindow(opts: {
  containerEl: Ref<HTMLElement | null>;
  rowHeightPx: number;
  overscan: number;
  totalRows: Ref<number>;
}): VirtualWindow {
  const start = ref(0);
  const end = ref(0);
  const topPadPx = ref(0);
  const bottomPadPx = ref(0);

  let raf = 0;

  const recalc = () => {
    const el = opts.containerEl.value;
    if (!el) return;
    const scrollTop = el.scrollTop;
    const viewport = el.clientHeight;

    const rawStart = Math.floor(scrollTop / opts.rowHeightPx) - opts.overscan;
    const rawEnd =
      Math.ceil((scrollTop + viewport) / opts.rowHeightPx) + opts.overscan;

    const s = Math.max(0, rawStart);
    const e = Math.min(opts.totalRows.value, Math.max(s, rawEnd));

    start.value = s;
    end.value = e;
    topPadPx.value = s * opts.rowHeightPx;
    bottomPadPx.value = Math.max(
      0,
      (opts.totalRows.value - e) * opts.rowHeightPx,
    );
  };

  const onScroll = () => {
    if (raf) return;
    raf = window.requestAnimationFrame(() => {
      raf = 0;
      recalc();
    });
  };

  onMounted(() => {
    recalc();
    opts.containerEl.value?.addEventListener("scroll", onScroll, {
      passive: true,
    });
    window.addEventListener("resize", onScroll, { passive: true });
  });

  onBeforeUnmount(() => {
    if (raf) window.cancelAnimationFrame(raf);
    opts.containerEl.value?.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onScroll);
  });

  // keep bottom padding reactive even if totalRows shrinks
  computed(() => opts.totalRows.value);

  return { start, end, topPadPx, bottomPadPx, onScroll };
}

