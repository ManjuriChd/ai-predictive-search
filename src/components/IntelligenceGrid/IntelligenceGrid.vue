<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { Combobox, ComboboxInput, ComboboxOption, ComboboxOptions } from "@headlessui/vue";
import { useIntelligenceGridStore } from "@/stores/intelligenceGrid";
import type { IntelligenceColumnKey } from "@/types/intelligence";
import type { SuggestionItem } from "@/types/intelligence";
import { useDebouncedRef } from "@/composables/useDebouncedRef";
import { useVirtualWindow } from "@/composables/useVirtualWindow";
import NoResultsState from "./NoResultsState.vue";
import ShimmerRow from "./ShimmerRow.vue";

const store = useIntelligenceGridStore();
const {
  q,
  sortKey,
  sortDir,
  rows,
  total,
  isLoading,
  isLoadingMore,
  error,
  suggestions,
  suggestionsLoading,
  hasMore,
  smartSummary,
} = storeToRefs(store);

const rawSearch = ref(q.value);
const debouncedSearch = useDebouncedRef(rawSearch, 300);
const selectedSuggestion = ref<SuggestionItem | null>(null);

watch(
  debouncedSearch,
  async (v) => {
    q.value = String(v ?? "");
    await store.refresh();
    void store.updateSuggestions(q.value);
  },
  { immediate: true },
);

watch(
  rawSearch,
  (v) => {
    void store.updateSuggestions(String(v ?? ""));
  },
  { flush: "post" },
);

watch(selectedSuggestion, (s) => {
  if (!s) return;
  rawSearch.value = s.value;
  selectedSuggestion.value = null;
});

const columns: { key: IntelligenceColumnKey; label: string; right?: boolean }[] =
  [
    { key: "modelName", label: "Model Name" },
    { key: "provider", label: "Provider" },
    { key: "launchDate", label: "Launch Date" },
    { key: "useCase", label: "Use Case" },
    { key: "globalUsage", label: "Global Usage", right: true },
    { key: "reliabilityScore", label: "Reliability Score", right: true },
  ];

const scrollerEl = ref<HTMLElement | null>(null);
const ROW_H = 44;
const totalRows = computed(() => rows.value.length);
const vw = useVirtualWindow({
  containerEl: scrollerEl,
  rowHeightPx: ROW_H,
  overscan: 10,
  totalRows,
});

const visibleRows = computed(() => rows.value.slice(vw.start.value, vw.end.value));

function sortIndicator(key: IntelligenceColumnKey) {
  if (sortKey.value !== key) return "";
  return sortDir.value === "asc" ? "↑" : "↓";
}

async function onClickSort(key: IntelligenceColumnKey) {
  store.setSort(key);
  await store.refresh();
}

function nearBottom(): boolean {
  const el = scrollerEl.value;
  if (!el) return false;
  const remaining = el.scrollHeight - el.scrollTop - el.clientHeight;
  return remaining < 420;
}

async function maybeLoadMore() {
  if (!hasMore.value) return;
  if (isLoading.value || isLoadingMore.value) return;
  if (!nearBottom()) return;
  await store.fetchNextPage();
}

onMounted(async () => {
  await store.refresh();
  // Ensure virtual window recomputes after first data load.
  vw.onScroll();
});

watch(
  () => [rows.value.length, isLoading.value, isLoadingMore.value],
  () => {
    // Recompute window whenever row count changes (initial load, search, sort, pagination).
    vw.onScroll();
    void maybeLoadMore();
  },
);
</script>

<template>
  <div class="rounded-2xl border border-[var(--ig-border)] bg-[var(--ig-card)]">
    <!-- Search header -->
    <div class="border-b border-[var(--ig-border)] p-4">
      <div class="flex flex-col gap-3">
        <div class="flex items-center justify-between gap-3">
          <div class="text-sm font-medium">Search</div>
          <div class="text-xs text-[var(--ig-muted)]">
            {{ total.toLocaleString() }} rows (server-estimate)
          </div>
        </div>

        <Combobox v-model="selectedSuggestion" nullable>
          <div class="relative">
            <ComboboxInput
              :display-value="() => rawSearch"
              class="w-full rounded-xl border border-[var(--ig-border)] bg-transparent px-3 py-2 text-sm outline-none ring-0 placeholder:text-[var(--ig-muted)] focus:border-[color:var(--ig-accent)]"
              placeholder="Search models or providers (fuzzy typo-tolerant)…"
              @change="rawSearch = ($event.target as HTMLInputElement).value"
            />

            <ComboboxOptions
              v-if="suggestionsLoading || suggestions.length"
              class="absolute z-10 mt-2 max-h-72 w-full overflow-auto rounded-xl border border-[var(--ig-border)] bg-[var(--ig-bg)] shadow-lg empty:invisible"
            >
              <div v-if="suggestionsLoading" class="px-3 py-2 text-xs text-[var(--ig-muted)]">
                Predicting suggestions…
              </div>
              <ComboboxOption
                v-for="s in suggestions"
                :key="s.kind + ':' + s.value"
                :value="s"
                as="template"
                v-slot="{ active }"
              >
                <li
                  class="flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-left text-sm"
                  :class="active ? 'bg-white/10' : 'bg-transparent'"
                >
                  <span class="truncate">
                    <span class="mr-2 text-[10px] uppercase tracking-wide text-[var(--ig-muted)]">
                      {{ s.kind }}
                    </span>
                    {{ s.value }}
                  </span>
                  <span class="text-xs text-[var(--ig-muted)]">Type-ahead</span>
                </li>
              </ComboboxOption>
            </ComboboxOptions>
          </div>
        </Combobox>

        <!-- Smart summary bar -->
        <div
          class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--ig-border)] bg-[var(--ig-card-2)] px-3 py-2"
        >
          <div class="text-xs text-[var(--ig-muted)]">Smart Summary</div>
          <div class="text-sm font-medium">{{ smartSummary }}</div>
        </div>
      </div>
    </div>

    <!-- Table header -->
    <div class="grid grid-cols-6 gap-4 px-3 py-3 text-xs font-semibold text-[var(--ig-muted)]">
      <button
        v-for="c in columns"
        :key="c.key"
        type="button"
        class="flex items-center gap-2 text-left hover:text-[var(--ig-fg)]"
        :class="c.right ? 'justify-end text-right' : ''"
        @click="onClickSort(c.key)"
      >
        <span class="truncate">{{ c.label }}</span>
        <span class="text-[10px]">{{ sortIndicator(c.key) }}</span>
      </button>
    </div>

    <!-- Content -->
    <div class="border-t border-[var(--ig-border)]">
      <div v-if="error" class="p-4 text-sm text-red-200">
        {{ error }}
      </div>

      <div v-else-if="isLoading" class="p-2">
        <ShimmerRow v-for="i in 8" :key="i" />
      </div>

      <div v-else-if="rows.length === 0" class="p-4">
        <NoResultsState />
      </div>

      <div
        v-else
        ref="scrollerEl"
        class="max-h-[520px] overflow-auto"
        @scroll="() => { vw.onScroll(); void maybeLoadMore(); }"
      >
        <div :style="{ height: vw.topPadPx + 'px' }"></div>

        <div
          v-for="r in visibleRows"
          :key="r.id"
          class="grid grid-cols-6 items-center gap-4 border-b border-[var(--ig-border)] px-3 text-sm"
          :style="{ height: ROW_H + 'px' }"
        >
          <div class="truncate font-medium">{{ r.modelName }}</div>
          <div class="truncate text-[var(--ig-muted)]">{{ r.provider }}</div>
          <div class="truncate text-[var(--ig-muted)]">{{ r.launchDate }}</div>
          <div class="truncate text-[var(--ig-muted)]">{{ r.useCase }}</div>
          <div class="text-right tabular-nums">{{ r.globalUsage }}</div>
          <div class="text-right tabular-nums">{{ r.reliabilityScore }}</div>
        </div>

        <div :style="{ height: vw.bottomPadPx + 'px' }"></div>

        <div v-if="isLoadingMore" class="p-2">
          <ShimmerRow v-for="i in 3" :key="i" />
        </div>

        <div
          v-else-if="!hasMore"
          class="px-3 py-4 text-center text-xs text-[var(--ig-muted)]"
        >
          End of results
        </div>
      </div>
    </div>
  </div>
</template>

