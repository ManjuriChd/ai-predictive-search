import { defineStore } from "pinia";
import { computed, ref } from "vue";
import type {
  IntelligenceColumnKey,
  IntelligenceRow,
  SortDir,
  SuggestionItem,
} from "@/types/intelligence";
import {
  fetchIntelligencePage,
  fetchSuggestions,
  getTotalUniverseSize,
} from "@/services/mockApi";

const PAGE_SIZE = 20;
const MAX_IN_MEMORY = 240; // sliding window cap

export const useIntelligenceGridStore = defineStore("intelligenceGrid", () => {
  const q = ref("");
  const sortKey = ref<IntelligenceColumnKey>("globalUsage");
  const sortDir = ref<SortDir>("desc");

  const rows = ref<IntelligenceRow[]>([]);
  const total = ref(getTotalUniverseSize());
  const isLoading = ref(false);
  const isLoadingMore = ref(false);
  const error = ref<string | null>(null);

  const suggestions = ref<SuggestionItem[]>([]);
  const suggestionsLoading = ref(false);

  const offset = ref(0);
  const hasMore = computed(() => rows.value.length < total.value);

  const smartSummary = computed(() => {
    const viewTotal = total.value;
    const showing = rows.value.length;
    const top =
      rows.value.reduce(
        (best, r) => (!best || r.globalUsage > best.globalUsage ? r : best),
        null as IntelligenceRow | null,
      ) ?? null;
    const topName = top?.modelName ?? "—";
    return `Showing ${showing} of ${viewTotal.toLocaleString()} records: Most popular model in this view is ${topName}.`;
  });

  function setSort(nextKey: IntelligenceColumnKey) {
    if (sortKey.value === nextKey) {
      sortDir.value = sortDir.value === "asc" ? "desc" : "asc";
    } else {
      sortKey.value = nextKey;
      sortDir.value = "asc";
    }
  }

  async function refresh() {
    isLoading.value = true;
    error.value = null;
    offset.value = 0;
    try {
      const page = await fetchIntelligencePage({
        q: q.value,
        sortKey: sortKey.value,
        sortDir: sortDir.value,
        offset: offset.value,
        limit: PAGE_SIZE,
      });
      rows.value = page.rows;
      total.value = page.total;
      offset.value = rows.value.length;
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e);
      rows.value = [];
      total.value = 0;
    } finally {
      isLoading.value = false;
    }
  }

  async function fetchNextPage() {
    if (isLoadingMore.value || isLoading.value) return;
    if (!hasMore.value) return;

    isLoadingMore.value = true;
    error.value = null;
    try {
      const page = await fetchIntelligencePage({
        q: q.value,
        sortKey: sortKey.value,
        sortDir: sortDir.value,
        offset: offset.value,
        limit: PAGE_SIZE,
      });
      const merged = rows.value.concat(page.rows);

      // Keep a sliding window in memory.
      const trimmed =
        merged.length > MAX_IN_MEMORY
          ? merged.slice(merged.length - MAX_IN_MEMORY)
          : merged;
      rows.value = trimmed;
      total.value = page.total;
      offset.value += page.rows.length;
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e);
    } finally {
      isLoadingMore.value = false;
    }
  }

  async function updateSuggestions(nextQ: string) {
    const nq = nextQ.trim();
    if (!nq) {
      suggestions.value = [];
      return;
    }
    suggestionsLoading.value = true;
    try {
      suggestions.value = await fetchSuggestions(nq);
    } finally {
      suggestionsLoading.value = false;
    }
  }

  function applySuggestion(s: SuggestionItem) {
    q.value = s.value;
  }

  return {
    // state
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

    // derived
    smartSummary,

    // actions
    setSort,
    refresh,
    fetchNextPage,
    updateSuggestions,
    applySuggestion,
  };
});

