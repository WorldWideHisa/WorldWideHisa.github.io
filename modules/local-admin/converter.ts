import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { useLogger } from "@nuxt/kit";
import type { Nuxt } from "@nuxt/schema";

/**
 * 画像の変換に使う hisa-compress（Docker）を、`npm run dev` と一緒に起動・停止する。
 *
 * - 開発サーバーの起動は待たせない（裏で起動する。その間も記事の編集はできる）
 * - ブログの隣にある hisa-compress のリポジトリから `docker build` する。
 *   変更が無ければ Docker のキャッシュが効くので数秒で終わる。初回だけ数分かかる
 * - `npm run dev` を止めたら、自分で起動したコンテナだけを消す（`--rm` 付きで起動している）。
 *   手で起動していた hisa-compress には触らない
 * - メモリは 1GB まで（万一メモリを食い続けても PC 全体には響かないように）
 *
 * 設定（.env、どれも書かなくてよい）
 * - HISA_COMPRESS_URL       既定 http://localhost:8000（このポートで起動する）
 * - HISA_COMPRESS_DIR       既定 ../hisa-compress（ブログのリポジトリから見た場所）
 * - HISA_COMPRESS_AUTOSTART false にすると、自動で起動しない
 */
const CONTAINER = "hisa-compress";
const IMAGE = "hisa-compress";
/** このラベルが付いたコンテナは「npm run dev が起動したもの」として、終わるときに消す */
const OWNER_LABEL = "net.worldwidehisa.started-by=local-admin";
const MEMORY_LIMIT = "1g";

const logger = useLogger("hisa-compress");

// Nuxt は設定ファイルの変更などで再起動するとモジュールを読み直すので、状態はプロセスに 1 つだけ持つ
interface State {
  /** 終わるときに消すコンテナがあるか */
  owned: boolean;
  /** Nuxt の再起動中（このときはコンテナを残し、再起動後に引き継ぐ） */
  restarting: boolean;
  exitHandlersInstalled: boolean;
}
const STATE_KEY = Symbol.for("local-admin:hisa-compress");
const holder = globalThis as Record<symbol, State | undefined>;
holder[STATE_KEY] ??= {
  owned: false,
  restarting: false,
  exitHandlersInstalled: false,
};
const state = holder[STATE_KEY] as State;

export function setupConverter(nuxt: Nuxt) {
  if (process.env.HISA_COMPRESS_AUTOSTART === "false") return;

  installExitHandlers();
  nuxt.hook("restart", () => {
    state.restarting = true;
  });

  // 開発サーバーの起動を待たせないよう、await しない
  startConverter(nuxt.options.rootDir).catch((e) => {
    logger.warn(`起動できませんでした: ${e instanceof Error ? e.message : e}`);
  });
}

function converterUrl() {
  return (process.env.HISA_COMPRESS_URL || "http://localhost:8000").replace(
    /\/+$/,
    "",
  );
}

async function isUp() {
  try {
    const res = await fetch(`${converterUrl()}/`, {
      signal: AbortSignal.timeout(1500),
    });
    await res.body?.cancel();
    return res.ok;
  } catch {
    return false;
  }
}

function docker(args: string[]) {
  const result = spawnSync("docker", args, { encoding: "utf8" });
  return {
    ok: result.status === 0,
    out: `${result.stdout ?? ""}${result.stderr ?? ""}`.trim(),
  };
}

/** コンテナがあればそのラベルの持ち主を返す。無ければ undefined */
function containerOwner() {
  // イメージも同じ名前なので、コンテナだけを調べる
  const res = docker([
    "container",
    "inspect",
    "--format",
    `{{index .Config.Labels "${OWNER_LABEL.split("=")[0]}"}}`,
    CONTAINER,
  ]);
  if (!res.ok) return undefined;
  return res.out === OWNER_LABEL.split("=")[1] ? "local-admin" : "other";
}

async function startConverter(rootDir: string) {
  const url = converterUrl();

  if (await isUp()) {
    // 前回の npm run dev が強制終了などで残したものなら引き継いで、終わるときに消す
    if (containerOwner() === "local-admin") state.owned = true;
    state.restarting = false;
    logger.info(`起動済みのものを使います（${url}）`);
    return;
  }

  if (!docker(["info"]).ok) {
    logger.warn(
      [
        "Docker が動いていないため、hisa-compress を起動できませんでした（画像のアップロード以外は使えます）。",
        "  WSL2 に Docker CE を入れている場合: sudo service docker start を実行してから、npm run dev をやり直してください",
      ].join("\n"),
    );
    return;
  }

  // 同じ名前のコンテナが応答しないまま残っている
  const owner = containerOwner();
  if (owner === "local-admin") {
    docker(["rm", "-f", CONTAINER]);
  } else if (owner === "other") {
    logger.warn(
      `${CONTAINER} という名前のコンテナがすでにあります。手で作ったものなら docker start ${CONTAINER} で起動するか、docker rm ${CONTAINER} で消してから npm run dev をやり直してください`,
    );
    return;
  }

  if (!(await buildImage(rootDir))) return;

  const port = new URL(url).port || "8000";
  const run = docker([
    "run",
    "-d",
    "--rm",
    // Deno に停止の合図を正しく届けるため
    "--init",
    "--name",
    CONTAINER,
    "--label",
    OWNER_LABEL,
    "--memory",
    MEMORY_LIMIT,
    // このパソコンからだけ使えるように 127.0.0.1 にだけ公開する
    "-p",
    `127.0.0.1:${port}:8000`,
    IMAGE,
  ]);
  if (!run.ok) {
    logger.warn(`コンテナを起動できませんでした: ${run.out}`);
    return;
  }
  state.owned = true;
  state.restarting = false;

  for (let i = 0; i < 30; i++) {
    if (await isUp()) {
      logger.success(
        `起動しました（${url}）。npm run dev を止めると、一緒に止まります`,
      );
      return;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  logger.warn(
    `起動を確認できませんでした。docker logs ${CONTAINER} で様子を見てください`,
  );
}

/**
 * hisa-compress のリポジトリからイメージを作る。
 * 変更が無ければ Docker のキャッシュで数秒で終わるので、毎回実行して最新のソースに合わせる。
 */
async function buildImage(rootDir: string) {
  const dir = resolve(
    rootDir,
    process.env.HISA_COMPRESS_DIR || resolve(rootDir, "..", "hisa-compress"),
  );
  const hasImage = docker(["image", "inspect", IMAGE]).ok;

  if (!existsSync(resolve(dir, "Dockerfile"))) {
    if (hasImage) return true;
    logger.warn(
      [
        `hisa-compress のリポジトリが見つかりません（${dir}）。`,
        "  ブログのリポジトリの隣に clone するか、.env の HISA_COMPRESS_DIR に場所を書いてください",
      ].join("\n"),
    );
    return false;
  }

  if (!hasImage) {
    logger.start(
      "hisa-compress のイメージを作っています（初回だけ数分かかります。その間も記事の編集はできます）",
    );
  }
  const result = await new Promise<{ ok: boolean; out: string }>((done) => {
    const child = spawn("docker", ["build", "-t", IMAGE, dir], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    child.stdout.on("data", (chunk) => {
      out += chunk;
    });
    child.stderr.on("data", (chunk) => {
      out += chunk;
    });
    child.on("error", (e) => done({ ok: false, out: String(e) }));
    child.on("close", (code) => done({ ok: code === 0, out }));
  });
  if (result.ok) return true;

  const tail = result.out.trim().split("\n").slice(-15).join("\n");
  if (hasImage) {
    logger.warn(
      `イメージを作り直せなかったので、前に作ったイメージを使います:\n${tail}`,
    );
    return true;
  }
  logger.warn(`イメージを作れませんでした:\n${tail}`);
  return false;
}

/** npm run dev を止めたとき（Ctrl+C やターミナルを閉じたとき）に、自分で起動したコンテナを消す */
function installExitHandlers() {
  if (state.exitHandlersInstalled) return;
  state.exitHandlersInstalled = true;

  const stopContainer = () => {
    if (!state.owned || state.restarting) return;
    state.owned = false;
    // --rm 付きで起動しているので、止めればコンテナも消える。変換ツールは何も保存しないので強制で止めてよい
    spawnSync("docker", ["rm", "-f", CONTAINER], { stdio: "ignore" });
  };

  process.once("exit", stopContainer);
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
    const onSignal = () => {
      stopContainer();
      process.off(signal, onSignal);
      // ほかに受け取る処理が無ければ、本来どおりプロセスを終わらせる
      if (process.listenerCount(signal) === 0)
        process.kill(process.pid, signal);
    };
    process.on(signal, onSignal);
  }
}
