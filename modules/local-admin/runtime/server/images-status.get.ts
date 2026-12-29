import { defineEventHandler } from "h3";
import { missingImageConfig } from "./_images";
import { assertLocalRequest } from "./_shared";

/** 画像アップロードの準備ができているか（R2 の設定がそろっているか）を返す */
export default defineEventHandler((event) => {
  assertLocalRequest(event);
  return { missingConfig: missingImageConfig() };
});
