<template>
  <div class="min-h-screen flex flex-col bg-paper text-gray-900">
    <SiteHeader />
    <main class="flex-grow">
      <slot />
    </main>
    <footer class="border-t-[3px] border-accent bg-[#1d1d1b] py-3">
      <!-- 右の余白 (pr-8) は、画面右端 24px にある年月ポインタの操作領域とリンクが重ならないようにするため -->
      <div class="mx-auto max-w-[1280px] pl-3 pr-8">
        <div class="flex items-center justify-between">
          <p class="font-bold text-white">World Wide Hisa</p>
          <nav class="flex gap-6 text-[#cfccc2]">
            <NuxtLink to="/" class="transition-colors hover:text-white">Home</NuxtLink>
            <NuxtLink to="/about" class="transition-colors hover:text-white">About</NuxtLink>
          </nav>
        </div>
        <p class="mt-3 font-mono text-xs text-[#8a877c]">© 2026 WORLD WIDE HISA</p>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import SiteHeader from '~/components/ui/SiteHeader.vue';
</script>
