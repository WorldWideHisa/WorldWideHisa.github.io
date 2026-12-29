import {
  createError,
  defineEventHandler,
  getRequestHeader,
  readMultipartFormData,
} from "h3";
import {
  getImageUploadConfig,
  imagePrefixForArticle,
  publicUrlForKey,
} from "./_images";
import { type S3Config, listObjects, objectExists, putObject } from "./_s3";
import { assertLocalRequest, resolveArticlePath } from "./_shared";

// 変換後の WebP（幅 1600px 以下）の上限。ふつうは数百 KB なので、これを超えたら何かおかしい
const MAX_WEBP_BYTES = 10 * 1024 * 1024;
// 画像以外（multipart の区切りや記事名）の分の余裕
const MAX_REQUEST_BYTES = MAX_WEBP_BYTES + 64 * 1024;
// ファイル名は毎回新しいので、ブラウザや Cloudflare に 1 年間キャッシュしてもらう
const CACHE_CONTROL = "public, max-age=31536000, immutable";

/**
 * 連番の決定〜アップロードを 1 枚ずつ順番に行うための鎖。
 * 複数枚を同時にドロップすると、何もしなければ同じ番号を取り合って
 * 後から保存した画像で上書きしてしまうため、この部分だけは並べて実行しない。
 */
let saveQueue: Promise<unknown> = Promise.resolve();
function runInOrder<T>(task: () => Promise<T>): Promise<T> {
  const result = saveQueue.then(task);
  saveQueue = result.catch(() => {});
  return result;
}

/**
 * ブラウザで変換済みの WebP（runtime/image/convert.ts）を受け取り、R2 にアップロードする。
 *   1. 本当に WebP か、大きすぎないか、位置情報などのメタ情報が残っていないかを確かめる
 *   2. 記事ごとのフォルダ（articles/<記事>/）で次の連番を決める
 *   3. 同じ名前が無いことを確かめてからアップロード（上書きしない）
 */
export default defineEventHandler(async (event) => {
  assertLocalRequest(event);
  const config = getImageUploadConfig();

  const length = Number(getRequestHeader(event, "content-length") ?? 0);
  if (length > MAX_REQUEST_BYTES) throw tooLarge();

  const parts = (await readMultipartFormData(event)) ?? [];
  const image = parts.find((p) => p.name === "image");
  const articleField = parts.find((p) => p.name === "file");

  // 1. 受け取ったものの確認
  if (!image) {
    throw createError({ statusCode: 400, statusMessage: "image is required" });
  }
  if (image.data.byteLength > MAX_WEBP_BYTES) throw tooLarge();
  assertCleanWebp(image.data);
  const { relative: articleFile } = resolveArticlePath(
    articleField?.data.toString("utf8"),
  );

  // 2〜3 は 1 枚ずつ順番に行う（同時に同じ番号を使わないように）
  const prefix = imagePrefixForArticle(articleFile);
  const key = await runInOrder(() =>
    saveWithNextNumber(config.s3, prefix, image.data),
  );

  return {
    key,
    url: publicUrlForKey(config.publicBaseUrl, key),
    size: image.data.byteLength,
  };
});

async function saveWithNextNumber(
  s3: S3Config,
  prefix: string,
  webp: Uint8Array,
) {
  // 2. 連番を決める（一覧の取得は Class A 操作 1 回）
  const existing = await listObjects(s3, prefix);
  let next =
    existing.reduce((max, obj) => {
      const m = obj.key.slice(prefix.length).match(/^(\d+)\.[a-z0-9]+$/i);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 0) + 1;

  // 3. 念のため存在確認をしてからアップロード（上書き防止）
  let key = "";
  for (let i = 0; i < 5; i++, next++) {
    const candidate = `${prefix}${String(next).padStart(2, "0")}.webp`;
    if (!(await objectExists(s3, candidate))) {
      key = candidate;
      break;
    }
  }
  if (!key) {
    throw createError({
      statusCode: 409,
      statusMessage: "空いているファイル名が見つかりませんでした",
    });
  }
  await putObject(s3, key, webp, "image/webp", CACHE_CONTROL);
  return key;
}

function tooLarge() {
  return createError({
    statusCode: 413,
    statusMessage: "変換後の画像が大きすぎます（10MB まで）",
  });
}

/**
 * WebP として正しい形か、メタ情報が入っていないかを確かめる。
 * WebP は「RIFF + 全体の長さ + WEBP」の後に、「4 文字の名前 + 長さ + 中身」のかたまりが並ぶ形をしている。
 */
function assertCleanWebp(data: Buffer) {
  const invalid = () =>
    createError({
      statusCode: 400,
      statusMessage: "WebP に変換された画像ではないため、保存しませんでした",
    });
  if (
    data.byteLength < 20 ||
    data.toString("latin1", 0, 4) !== "RIFF" ||
    data.toString("latin1", 8, 12) !== "WEBP" ||
    data.readUInt32LE(4) + 8 !== data.byteLength
  ) {
    throw invalid();
  }

  let hasImage = false;
  let offset = 12;
  while (offset + 8 <= data.byteLength) {
    const name = data.toString("latin1", offset, offset + 4);
    if (name === "EXIF" || name === "XMP ") {
      throw createError({
        statusCode: 400,
        statusMessage:
          "画像に位置情報などのメタ情報が残っているため、保存しませんでした",
      });
    }
    if (name === "VP8 " || name === "VP8L") hasImage = true;
    // 中身の長さが奇数のときは、1 バイトの詰め物が入る
    const size = data.readUInt32LE(offset + 4);
    offset += 8 + size + (size % 2);
  }
  if (!hasImage || offset !== data.byteLength) throw invalid();
}
