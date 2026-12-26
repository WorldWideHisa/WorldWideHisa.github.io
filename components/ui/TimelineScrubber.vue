<template>
  <!--
    画面右端の細い領域。ここをドラッグ（またはタップ）すると、その高さに対応する位置へ
    ページがスクロールする。touch-none は、ドラッグ中にブラウザの通常スクロールが
    同時に動かないようにするための指定。
    キーボードや読み上げでは通常のスクロールで足りるので aria-hidden にする。
  -->
  <div
    v-if="isScrollable"
    class="fixed inset-y-0 right-0 z-40 w-6 touch-none select-none"
    aria-hidden="true"
    @pointerdown="startDrag"
    @pointermove="drag"
    @pointerup="endDrag"
    @pointercancel="endDrag"
    @lostpointercapture="endDrag"
  >
    <div
      ref="pill"
      class="absolute right-1.5 top-0 flex h-8 cursor-grab items-center rounded-full bg-accent px-3 font-mono text-sm font-bold text-white shadow-md transition-opacity duration-300 active:cursor-grabbing"
      :class="isVisible && label ? 'opacity-100' : 'pointer-events-none opacity-0'"
      :style="{ transform: `translateY(${pillTop}px)` }"
    >
      {{ label }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';

const props = defineProps<{
  /** 年月（data-year-month）を持つ要素が並んでいる親要素 */
  target: HTMLElement | null;
}>();

const HIDE_DELAY_MS = 900;
const PILL_HEIGHT = 32; // h-8
const TRACK_MARGIN = 12; // 画面の上下に空ける余白
const REFERENCE_Y = 80; // 画面上端からこの高さにある記事の年月を表示する

const pill = ref<HTMLElement | null>(null);
const isScrollable = ref(false);
const isVisible = ref(false);
const label = ref('');
const pillTop = ref(TRACK_MARGIN);

let activePointerId: number | null = null;
let grabOffset = 0; // ポインタの中心から、つかんだ位置までのずれ
let frameId = 0;
let hideTimer: ReturnType<typeof setTimeout> | undefined;
let resizeObserver: ResizeObserver | undefined;

const maxScroll = () =>
  document.documentElement.scrollHeight - window.innerHeight;
const trackLength = () => window.innerHeight - TRACK_MARGIN * 2 - PILL_HEIGHT;
const clampRatio = (value: number) => Math.min(1, Math.max(0, value));

// 画面上部付近にある記事の年月。一覧を通り過ぎていたら最後の記事のものを使う
const findYearMonth = (): string => {
  const items =
    props.target?.querySelectorAll<HTMLElement>('[data-year-month]') ?? [];
  let yearMonth = '';
  for (const item of items) {
    yearMonth = item.dataset.yearMonth ?? '';
    if (item.getBoundingClientRect().bottom > REFERENCE_Y) break;
  }
  return yearMonth;
};

const update = () => {
  const max = maxScroll();
  isScrollable.value = max > 1;
  if (!isScrollable.value) return;
  pillTop.value =
    TRACK_MARGIN + clampRatio(window.scrollY / max) * trackLength();
  label.value = findYearMonth();
};

// スクロールは 1 フレームに何度も通知されるので、更新は 1 フレームに 1 回にまとめる
const scheduleUpdate = () => {
  if (frameId) return;
  frameId = requestAnimationFrame(() => {
    frameId = 0;
    update();
  });
};

const show = () => {
  isVisible.value = true;
  clearTimeout(hideTimer);
  // ドラッグ中は、指を止めていても表示したままにする
  if (activePointerId !== null) return;
  hideTimer = setTimeout(() => {
    isVisible.value = false;
  }, HIDE_DELAY_MS);
};

const handleScroll = () => {
  scheduleUpdate();
  show();
};

const scrollToPointer = (clientY: number) => {
  const center = clientY - grabOffset;
  const ratio = clampRatio(
    (center - TRACK_MARGIN - PILL_HEIGHT / 2) / trackLength(),
  );
  window.scrollTo({ top: ratio * maxScroll(), behavior: 'instant' });
};

const startDrag = (event: PointerEvent) => {
  if (activePointerId !== null || event.button !== 0) return;
  event.preventDefault();
  activePointerId = event.pointerId;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);

  // ポインタ自体をつかんだときは、つかんだ瞬間に位置が飛ばないようずれを覚えておく
  const isOnPill = pill.value?.contains(event.target as Node) ?? false;
  grabOffset = isOnPill
    ? event.clientY - (pillTop.value + PILL_HEIGHT / 2)
    : 0;
  if (!isOnPill) scrollToPointer(event.clientY);
  show();
};

const drag = (event: PointerEvent) => {
  if (event.pointerId === activePointerId) scrollToPointer(event.clientY);
};

const endDrag = (event: PointerEvent) => {
  if (event.pointerId !== activePointerId) return;
  activePointerId = null;
  show(); // ここから消えるまでの時間を数え始める
};

onMounted(() => {
  update();
  window.addEventListener('scroll', handleScroll, { passive: true });
  window.addEventListener('resize', scheduleUpdate);
  // 検索の絞り込みなどでページの高さが変わったときにも追随する
  resizeObserver = new ResizeObserver(scheduleUpdate);
  resizeObserver.observe(document.body);
});

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll);
  window.removeEventListener('resize', scheduleUpdate);
  resizeObserver?.disconnect();
  cancelAnimationFrame(frameId);
  clearTimeout(hideTimer);
});
</script>
