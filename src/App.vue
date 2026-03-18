<script setup lang="ts">
import IntelligenceGrid from "@/components/IntelligenceGrid/IntelligenceGrid.vue";
</script>

<template>
  <div class="min-h-dvh">
    <div class="mx-auto max-w-6xl px-4 py-8">
      <div class="mb-6">
        <h1 class="text-2xl font-semibold tracking-tight">Intelligence Grid</h1>
        <p class="mt-1 text-sm text-[var(--ig-muted)]">
          Virtualized, server-paginated grid designed for 5M rows.
        </p>
      </div>

      <IntelligenceGrid />
    </div>
  </div>
</template>

