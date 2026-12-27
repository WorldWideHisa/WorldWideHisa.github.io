/** サムネイルが無い記事の、一覧用の画像 */
export const NO_IMAGE_SRC = "/images/no-image.webp";

/**
 * frontmatter の thumbnail を、画像の URL（またはサイト内のパス）にそろえる。
 * ・http(s):// か / で始まるものはそのまま
 * ・ファイル名だけのものは /images/ の下として扱う
 * ・空なら undefined
 */
export const resolveThumbnail = (thumbnail?: string): string | undefined => {
  const src = thumbnail?.trim();
  if (!src) return undefined;
  return /^(https?:\/\/|\/)/.test(src) ? src : `/images/${src}`;
};
