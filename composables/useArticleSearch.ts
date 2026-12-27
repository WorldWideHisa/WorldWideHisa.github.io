/**
 * 記事検索の状態（検索欄が開いているか・入力中のキーワード）。
 * 検索欄はヘッダー、絞り込まれるタイルはトップと、置き場所が分かれているので共有する。
 */
export const useArticleSearch = () => {
  const isOpen = useState("article-search-open", () => false);
  const query = useState("article-search-query", () => "");

  const open = () => {
    isOpen.value = true;
  };

  /** 検索欄を閉じて、全記事の表示に戻す */
  const close = () => {
    isOpen.value = false;
    query.value = "";
  };

  return { isOpen, query, open, close };
};
