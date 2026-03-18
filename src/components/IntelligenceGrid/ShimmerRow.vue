<template>
  <div class="grid grid-cols-6 gap-4 px-3 py-3">
    <div v-for="i in 6" :key="i" class="h-4 rounded bg-white/10">
      <div class="h-full w-full animate-pulse rounded bg-white/10"></div>
    </div>
  </div>
</template>

