import type { ConvertResponse, ConvertedImage } from "./convert.worker";

const MAX_INPUT_BYTES = 30 * 1024 * 1024; // iPhone の写真でも十分な上限
const TIMEOUT_MS = 120_000;

/**
 * 大きい写真は 1 枚でも数百 MB のメモリを使うので、変換は 1 枚ずつ順番に行う。
 * 1 枚が失敗しても、次の画像の変換は続ける。
 */
let queue: Promise<unknown> = Promise.resolve();

/** 画像をブラウザの中で WebP（幅 1600px 以下・メタ情報なし）に変換する */
export function convertImage(file: File): Promise<ConvertedImage> {
  if (file.size > MAX_INPUT_BYTES) {
    return Promise.reject(new Error("画像が大きすぎます（30MB まで）"));
  }
  const result = queue.then(() => runWorker(file));
  queue = result.catch(() => {});
  return result;
}

/** Worker は 1 枚ごとに作って終わったら捨てる（使ったメモリを確実に返すため） */
function runWorker(file: File) {
  const worker = new Worker(new URL("./convert.worker.ts", import.meta.url), {
    type: "module",
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  return new Promise<ConvertedImage>((resolve, reject) => {
    timer = setTimeout(
      () => reject(new Error("画像の変換に時間がかかりすぎたため中止しました")),
      TIMEOUT_MS,
    );
    worker.onmessage = ({ data }: MessageEvent<ConvertResponse>) => {
      if (data.ok) resolve(data.image);
      else reject(new Error(data.error));
    };
    worker.onerror = (event) =>
      reject(
        new Error(
          `画像の変換に失敗しました: ${event.message || "不明なエラー"}`,
        ),
      );
    worker.postMessage(file);
  }).finally(() => {
    clearTimeout(timer);
    worker.terminate();
  });
}
