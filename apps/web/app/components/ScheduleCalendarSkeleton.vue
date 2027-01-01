<template>
  <div
    aria-hidden="true"
    class="border-accented rounded-card bg-(--surface-card) hidden border lg:block"
  >
    <div class="flex h-20 items-center justify-between px-4">
      <USkeleton class="h-5 w-28" />
      <USkeleton class="h-7 w-32" />
    </div>
    <div class="grid grid-cols-7">
      <div v-for="n in 35" :key="n" class="border-default flex h-21 justify-center border-t pt-2">
        <USkeleton class="size-4" />
      </div>
    </div>
  </div>
</template>
