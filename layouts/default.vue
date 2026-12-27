<template>
  <div class="min-h-screen flex flex-col bg-paper text-gray-900">
    <SiteHeader />
    <main class="flex-grow">
      <slot />
    </main>
    <footer class="bg-gray-700 py-3 border-t border-gray-200">
      <nav class="flex justify-center space-x-8">
        <NuxtLink to="/" class="text-gray-300 hover:text-white">Home</NuxtLink>
        <NuxtLink to="/about" class="text-gray-300 hover:text-white">About</NuxtLink>
      </nav>
      <p class="text-center text-sm text-gray-500 mt-3">©2025 World Wide Hisa</p>
    </footer>
  </div>
</template>

<script setup lang="ts">
import SiteHeader from '~/components/ui/SiteHeader.vue';
</script>
