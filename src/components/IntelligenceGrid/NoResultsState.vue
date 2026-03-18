<template>
  <div
    class="flex flex-col items-center justify-center gap-3 rounded-xl border border-[var(--ig-border)] bg-[var(--ig-card)] p-10 text-center"
  >
    <div
      class="grid size-12 place-items-center rounded-full border border-[var(--ig-border)] bg-[var(--ig-card-2)]"
      aria-hidden="true"
    >
      <svg
        class="size-6 text-[var(--ig-muted)]"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
      >
        <path d="M10 10h.01" />
        <path d="M14 10h.01" />
        <path d="M9 16c1.5-1 4.5-1 6 0" />
        <path
          d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
        />
      </svg>
    </div>
    <div class="text-base font-medium">No matching data discovered</div>
    <div class="max-w-md text-sm text-[var(--ig-muted)]">
      Try a different query, or use the suggestions dropdown to correct typos.
    </div>
  </div>
</template>

