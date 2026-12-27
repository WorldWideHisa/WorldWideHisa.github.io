<template>
  <header>
    <div class="mx-auto flex max-w-[1280px] items-center justify-between px-3 py-3">
      <NuxtLink to="/" class="text-lg font-bold transition-colors hover:text-accent">World Wide Hisa</NuxtLink>
      <div class="flex items-center gap-2">
        <!-- 押しやすいよう 40px 四方にし、-my-2 でヘッダーの高さは変えない -->
        <button
          ref="toggleButton"
          type="button"
          class="-my-2 flex h-10 w-10 items-center justify-center transition-colors hover:text-accent"
          :aria-label="isSearchVisible ? '検索を閉じる' : '記事を検索'"
          :aria-expanded="isSearchVisible"
          @click="toggleSearch"
        >
          <svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path v-if="isSearchVisible" d="M6 6l12 12M18 6L6 18" />
            <path v-else d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </button>
        <NuxtLink to="/about" class="text-sm font-bold tracking-wider transition-colors hover:text-accent">ABOUT</NuxtLink>
      </div>
    </div>

    <!-- 右の余白 (pr-8) は、すぐ下から始まる年月ポインタの操作領域（画面右端 24px）の手前で入力欄を終えるため -->
    <form
      v-if="isSearchVisible"
      role="search"
      class="mx-auto max-w-[1280px] pb-2 pl-3 pr-8"
      @submit.prevent="searchInput?.blur()"
    >
      <!-- 文字を 16px (text-base) 未満にすると、iPhone で入力時に画面が拡大される -->
      <input
        ref="searchInput"
        v-model="query"
        type="search"
        enterkeyhint="search"
        placeholder="キーワードで検索..."
        aria-label="記事をキーワードで検索"
        class="w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-base focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
        @keydown.esc="closeByEscape"
      />
    </form>
  </header>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';

const route = useRoute();
const { isOpen, query, open, close } = useArticleSearch();

const toggleButton = ref<HTMLButtonElement | null>(null);
const searchInput = ref<HTMLInputElement | null>(null);

// 絞り込む対象のタイルはトップにしか無いので、検索欄もトップでだけ出す
const isSearchVisible = computed(() => isOpen.value && route.path === '/');

const toggleSearch = async () => {
  if (isSearchVisible.value) {
    close();
    return;
  }
  open();
  // 他のページで押したときは、トップへ移動して検索欄を開く
  if (route.path !== '/') await navigateTo('/');
};

const closeByEscape = (event: KeyboardEvent) => {
  // 日本語の変換を取り消すための Esc では閉じない
  if (event.isComposing) return;
  close();
  toggleButton.value?.focus();
};

// 検索欄が現れたら、すぐ入力できるようにする
watch(searchInput, (input) => input?.focus());
</script>
