/**
 * 画像 1 枚を WebP に変換する Web Worker（ブラウザの裏側で動く処理）。
 * 画面と別のスレッドで動くので、変換中も記事の入力が止まらない。
 *
 * 画像をいったん「ただの色の並び」に戻し、Canvas に描いて WebP として書き出し直す。
 * 元ファイルの中身は引き継がれないので、位置情報などのメタ情報は残らない。
 */
const MAX_WIDTH = 1600;
/** 以前使っていた hisa-compress の quality=80 と同じ値（Canvas では 0〜1 で指定する） */
const QUALITY = 0.8;

export interface ConvertedImage {
  blob: Blob;
  width: number;
  height: number;
}
export type ConvertResponse =
  | { ok: true; image: ConvertedImage }
  | { ok: false; error: string };

type Canvas2D = {
  canvas: OffscreenCanvas;
  context: OffscreenCanvasRenderingContext2D;
};

self.onmessage = async (event: MessageEvent<File>) => {
  let response: ConvertResponse;
  try {
    response = { ok: true, image: await convert(event.data) };
  } catch (e) {
    response = { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
  self.postMessage(response);
};

async function convert(file: File): Promise<ConvertedImage> {
  const format = detectFormat(
    new Uint8Array(await file.slice(0, 16).arrayBuffer()),
  );
  if (!format) {
    throw new Error("PNG / JPEG / WebP / HEIC の画像を選んでください");
  }

  const source =
    format === "heic" ? await decodeHeic(file) : await decodeNative(file);

  // 幅が 1600px を超えるときだけ縮小する（拡大はしない）
  const scale = Math.min(1, MAX_WIDTH / source.width);
  const width = Math.round(source.width * scale);
  const height = Math.max(1, Math.round(source.height * scale));
  const { canvas, context } = createCanvas(width, height);
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, width, height);

  const blob = await canvas.convertToBlob({
    type: "image/webp",
    quality: QUALITY,
  });
  // WebP を書き出せないブラウザ（Safari など）は、エラーにならず PNG を返してくる
  if (blob.type !== "image/webp") {
    throw new Error(
      "このブラウザは WebP の書き出しに対応していません。Chrome / Edge / Firefox で開いてください",
    );
  }
  return { blob, width, height };
}

function createCanvas(width: number, height: number): Canvas2D {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("画像を変換する準備ができませんでした");
  return { canvas, context };
}

/** 拡張子や MIME タイプは空や間違いのことがあるので、ファイルの先頭のバイトで形式を見分ける */
function detectFormat(head: Uint8Array): "native" | "heic" | undefined {
  const ascii = (start: number, end: number) =>
    String.fromCharCode(...head.subarray(start, end));
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "native"; // JPEG
  if (ascii(0, 8) === "\x89PNG\r\n\x1a\n") return "native";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "native";
  if (
    ascii(4, 8) === "ftyp" &&
    /^(hei[cxms]|hev[cxms]|mif1|msf1)$/.test(ascii(8, 12))
  ) {
    return "heic";
  }
  return undefined;
}

/** PNG / JPEG / WebP はブラウザの機能で読む。写真の向き（EXIF orientation）もここで反映される */
async function decodeNative(file: File) {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(
      "画像を読み込めませんでした（ファイルが壊れているか、大きすぎる可能性があります）",
    );
  }
}

interface HeifImage {
  get_width(): number;
  get_height(): number;
  is_primary(): boolean;
  /** デコードに失敗すると callback に null が渡る */
  display(
    target: ImageData,
    callback: (result: ImageData | null) => void,
  ): void;
}
interface LibHeif {
  HeifDecoder: new () => { decode(data: Uint8Array): HeifImage[] };
}

/** HEIC は Chrome などが標準で読めないので、libheif（WASM）で読む。向きは libheif が反映する */
async function decodeHeic(file: File) {
  // 2MB ほどあるので、HEIC のときだけ読み込む
  const { default: createLibHeif } = (await import(
    // @ts-ignore 型定義が付いていない
    "libheif-js/libheif-wasm/libheif-bundle.mjs"
  )) as { default: () => LibHeif };

  const data = new Uint8Array(await file.arrayBuffer());
  const images = new (createLibHeif().HeifDecoder)().decode(data);
  const image = images.find((i) => i.is_primary()) ?? images[0];
  if (!image) throw new Error("HEIC を読み込めませんでした");

  const width = image.get_width();
  const height = image.get_height();
  // libheif は色空間を変換しないので、iPhone の写真（Display P3）はそうと伝えないと色がくすむ
  const pixels = new ImageData(width, height, {
    colorSpace: isDisplayP3(data) ? "display-p3" : "srgb",
  });
  await new Promise<void>((resolve, reject) => {
    image.display(pixels, (result) =>
      result ? resolve() : reject(new Error("HEIC を読み込めませんでした")),
    );
  });

  const { canvas, context } = createCanvas(width, height);
  context.putImageData(pixels, 0, 0);
  return canvas;
}

/** HEIC の色情報（colr ボックス）が Display P3 かどうか */
function isDisplayP3(data: Uint8Array) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const COLR = 0x636f6c72;
  const PROF = 0x70726f66; // ICC プロファイル
  const NCLX = 0x6e636c78; // 番号での指定（12 が Display P3）
  // colr は先頭のメタ情報の中にあるので、画像データまで全部は探さない
  const end = Math.min(data.length - 12, 1024 * 1024);
  for (let i = 4; i < end; i++) {
    if (data[i] !== 0x63 || view.getUint32(i) !== COLR) continue;
    const type = view.getUint32(i + 4);
    if (type === NCLX && view.getUint16(i + 8) === 12) return true;
    if (type === PROF) {
      const profile = data.subarray(i + 8, i - 4 + view.getUint32(i - 4));
      // 名前は UTF-16 で入っているので、間の 0 を除いてから探す
      const text = new TextDecoder("latin1").decode(
        profile.filter((byte) => byte !== 0),
      );
      if (text.includes("Display P3")) return true;
    }
  }
  return false;
}
