/**
 * 日付文字列（YYYY-MM-DD…）を「2026.12.26」形式に変換する。
 * frontmatter の書き方しだいで文字列以外（数値など）も来るので、文字列にそろえてから読む。
 * 閲覧者のタイムゾーンで日付がずれないよう、Date を通さず文字列のまま取り出す。
 */
export const formatDate = (dateString: string): string => {
  if (!dateString) return "";
  const match = String(dateString).match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (!match) return String(dateString);
  const [, year, month, day] = match;
  return `${year}.${month.padStart(2, "0")}.${day.padStart(2, "0")}`;
};

/** 日付文字列を「2026.12」形式の年月に変換する。日付として読めなければ空文字 */
export const formatYearMonth = (dateString: string): string =>
  formatDate(dateString).match(/^\d{4}\.\d{2}(?=\.\d{2}$)/)?.[0] ?? "";
