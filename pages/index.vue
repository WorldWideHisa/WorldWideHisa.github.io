<template>
  <div>
    <h1 class="sr-only">World Wide Hisa</h1>
    <ArticleList :articles="articles" :show-search="false" />
  </div>
</template>

<script setup lang="ts">
import ArticleList from '~/components/article/ArticleList.vue';

useSeoMeta({
  title: 'World Wide Hisa',
  description: 'WEB技術や趣味のことをひっそりと書いておくところです',
  ogTitle: 'World Wide Hisa',
  ogDescription: 'WEB技術や趣味のことをひっそりと書いておくところです',
  ogUrl: 'https://worldwidehisa.net',
});

const { data: articles } = await useArticleList();
</script>
