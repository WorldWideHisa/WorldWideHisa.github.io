<template>
  <div>
    <h1 class="sr-only">記事一覧</h1>
    <!-- 記事のタイル一覧（検索機能付き） -->
    <ArticleList :articles="articles" />
  </div>
</template>

<script setup lang="ts">
import ArticleList from '~/components/article/ArticleList.vue';

useSeoMeta({
  title: '記事一覧 | World Wide Hisa',
  description: 'World Wide Hisaの記事一覧です',
  ogTitle: '記事一覧 | World Wide Hisa',
  ogDescription: 'World Wide Hisaの記事一覧です',
  ogUrl: 'https://worldwidehisa.net/articles',
});

const { data: articles } = await useArticleList();
</script>
