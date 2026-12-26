/** 記事一覧のタイル表示と検索に使う、記事 1 件ぶんのデータ */
export interface ArticleSummary {
  _path?: string;
  title: string;
  date?: string;
  thumbnail?: string;
  tags?: string[];
}

/**
 * すべての記事を、日付の新しい順で取得する。
 * 本文まで取るとページに埋め込まれるデータが大きくなるので、一覧に必要な項目だけに絞る。
 */
export const useArticleList = () =>
  useAsyncData(
    "allArticles",
    () =>
      queryContent("/articles")
        .only(["_path", "title", "date", "thumbnail", "tags"])
        .sort({ date: -1 })
        .find() as Promise<ArticleSummary[]>,
    { default: () => [] as ArticleSummary[] },
  );
