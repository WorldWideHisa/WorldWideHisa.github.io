<template>
  <!--
    左右と下の余白は、カード間の余白（下の --gap: 12px / 24px）と揃える。
    上の余白はヘッダーとの間隔。スマホは控えめ（32px）、PC は広め（56px）
  -->
  <div class="mx-auto max-w-[1280px] px-3 pb-3 pt-8 md:px-6 md:pb-6 md:pt-14">
    <div class="tile-container">
      <ul ref="tileGrid" class="tile-grid">
        <!-- 最新記事だけ 2 列分に広げ、その行はそこで終わらせる（検索で絞り込んでいる間は全部同じ大きさ） -->
        <ArticleListItem
          v-for="(article, index) in filteredArticles"
          :key="article._path || index"
          :article="article"
          :featured="index === 0 && !trimmedQuery"
          :class="{ 'latest-tile': index === 0 && !trimmedQuery }"
          :excerpt="excerptFor(article)"
        />
      </ul>
    </div>

    <!-- 検索しても1件も無いとき（本文検索の結果待ちの間は出さない） -->
    <p
      v-if="trimmedQuery && filteredArticles.length === 0 && !isBodySearching"
      class="px-1 py-4 text-sm text-gray-600"
    >
      「{{ trimmedQuery }}」に一致する記事は見つかりませんでした。
    </p>

    <TimelineScrubber :target="tileGrid" />
  </div>
</template>

<script setup lang="ts">
import ArticleListItem from './ArticleListItem.vue';
import TimelineScrubber from '../ui/TimelineScrubber.vue';
import type { ArticleSummary } from '~/composables/useArticleList';
import { ref, computed, onUnmounted, watch } from 'vue';

const props = defineProps<{
  articles: ArticleSummary[];
}>();

const tileGrid = ref<HTMLElement | null>(null);

// 検索関連（入力欄はヘッダーの SiteHeader にある）
const { query: searchQuery, close: closeSearch } = useArticleSearch();
const trimmedQuery = computed(() => searchQuery.value.trim());

/*
 * 本文の全文検索（Pagefind）
 * - 入力のたびに Pagefind で本文も検索し、一致した記事のパスと抜粋を覚えておく
 * - 結果は「どのキーワードの結果か」と一緒に持ち、今の入力と同じときだけ使う
 *   （入力を変えた直後に、前のキーワードの結果が混ざらないようにするため）
 * - `npm run dev` など検索インデックスが無い環境では読み込みに失敗するので、
 *   以降は本文検索をやめて、タイトル・タグ・年の絞り込みだけで動かす
 */
const { search } = usePagefind();
const bodyResult = ref<{ term: string; excerpts: Map<string, string> } | null>(null);
const bodySearchingTerm = ref('');
let isPagefindAvailable = true;

const isBodySearching = computed(
  () => bodySearchingTerm.value !== '' && bodySearchingTerm.value === trimmedQuery.value,
);

const bodyMatches = computed(() =>
  bodyResult.value && bodyResult.value.term === trimmedQuery.value
    ? bodyResult.value.excerpts
    : null,
);

watch(trimmedQuery, async (term) => {
  if (!term || !isPagefindAvailable) {
    bodySearchingTerm.value = '';
    return;
  }

  bodySearchingTerm.value = term;
  try {
    const result = await search(term);
    // 入力が続いて新しい検索に置き換わったときは何もしない
    if (result === null || term !== trimmedQuery.value) return;
    bodyResult.value = {
      term,
      excerpts: new Map(result.items.map((item) => [item.path, item.excerpt])),
    };
  } catch (error) {
    isPagefindAvailable = false;
    console.info('[search] 検索インデックスが無いため、タイトル・タグ・年での絞り込みのみ行います', error);
  } finally {
    if (bodySearchingTerm.value === term) bodySearchingTerm.value = '';
  }
});

// 本文検索で一致した記事には、一致箇所の抜粋を表示する
const excerptFor = (article: ArticleSummary): string | undefined =>
  article._path ? bodyMatches.value?.get(article._path) : undefined;

// キーワードでフィルタリングされた記事（タイトル、タグ、年、本文で検索）
const filteredArticles = computed(() => {
  if (!trimmedQuery.value) {
    return props.articles;
  }

  const query = trimmedQuery.value.toLowerCase();

  return props.articles.filter(article => {
    // タイトル検索
    const titleMatch = article.title.toLowerCase().includes(query);

    // タグ検索
    const tagMatch = article.tags &&
      article.tags.some(tag => tag.toLowerCase().includes(query));

    // 年検索（日付から年を抽出）
    const yearMatch = article.date && article.date.includes(query);

    // 本文検索（Pagefind）で一致
    const bodyMatch = !!article._path && !!bodyMatches.value?.has(article._path);

    return titleMatch || tagMatch || yearMatch || bodyMatch;
  });
});

// 一覧から離れたら検索を終える（次にトップを開いたときは全記事を表示する）
onUnmounted(closeSearch);
</script>

<style scoped>
/*
 * タイルを正方形にするため、1 行の高さを 1 列の幅と同じ値にする。
 * 100cqw は .tile-container の幅。最新記事は 2 列分の幅になっても高さは 1 行分のままになる。
 */
.tile-container {
  container-type: inline-size;
}

.tile-grid {
  --columns: 2;
  --gap: 12px;
  display: grid;
  grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
  grid-auto-rows: calc((100cqw - var(--gap) * (var(--columns) - 1)) / var(--columns));
  gap: var(--gap);
}

@media (min-width: 768px) {
  .tile-grid {
    --columns: 4;
    --gap: 24px;
  }
}

/* 最新記事は 2 列分。スマホは 2 列なので 1 行まるごと、PC は 4 列なので左半分になる */
.latest-tile {
  grid-column: 1 / span 2;
}

/* 2 件目は必ず次の行の先頭から始める（PC で最新記事の右側を空けておくため） */
.latest-tile + * {
  grid-column-start: 1;
}
</style>
