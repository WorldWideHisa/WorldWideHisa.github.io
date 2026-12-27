<template>
  <li
    class="relative overflow-hidden rounded-md bg-gray-300"
    :data-year-month="formatYearMonth(article.date || '') || undefined"
  >
    <component
      :is="article._path ? NuxtLink : 'div'"
      :to="article._path"
      class="group block h-full w-full focus-visible:outline focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-accent"
    >
      <!-- タイトルを文字で重ねているので、画像の alt は空にする（読み上げの重複を防ぐ） -->
      <img
        :src="resolveThumbnail(article.thumbnail) ?? NO_IMAGE_SRC"
        alt=""
        :loading="featured ? 'eager' : 'lazy'"
        decoding="async"
        class="h-full w-full object-cover transition-opacity duration-200 group-hover:opacity-90"
      />
      <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-2.5 pb-2 pt-16 text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.7)] md:px-3 md:pb-3">
        <h2 class="line-clamp-3 text-sm font-bold leading-snug md:text-base md:leading-snug">
          {{ article.title }}
        </h2>
        <!--
          本文検索で一致したときの抜粋。Pagefind が本文をエスケープしたうえで
          一致語を <mark> で囲んだ HTML なので、v-html で表示する
        -->
        <p
          v-if="excerpt"
          class="mt-1 line-clamp-2 text-xs [&_mark]:bg-transparent [&_mark]:font-bold [&_mark]:text-orange-300"
          v-html="excerpt"
        />
        <p v-if="article.date" class="mt-1 font-mono text-[11px] leading-none md:text-xs md:leading-none">
          {{ formatDate(article.date) }}
        </p>
      </div>
    </component>
  </li>
</template>

<script setup lang="ts">
import { NuxtLink } from '#components';
import type { ArticleSummary } from '~/composables/useArticleList';
import { formatDate, formatYearMonth } from '../utils/DateFormatter';
import { NO_IMAGE_SRC, resolveThumbnail } from '../utils/thumbnail';

defineProps<{
  article: ArticleSummary;
  /** 最新記事（1 行まるごと）のタイルかどうか */
  featured?: boolean;
  /** 本文検索で一致したときの抜粋（HTML） */
  excerpt?: string;
}>();
</script>
