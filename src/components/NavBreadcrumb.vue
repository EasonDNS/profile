<template>
  <div ref="barRef" class="nav-breadcrumb" :class="{ 'is-empty': !breadcrumb.length }">
    <div class="bc-track-wrap">
      <div class="bc-track" ref="trackRef">
        <!-- 跟随当前选中块滑动的科技光条 -->
        <span ref="indicatorRef" class="bc-indicator" aria-hidden="true"></span>

        <template v-if="breadcrumb.length">
          <button
            v-for="(item, index) in breadcrumb"
            :key="item.route"
            :ref="(el) => setChipRef(item.route, index, el)"
            type="button"
            class="bc-chip"
            :class="{ 'is-active': isActive(item.route), 'is-last': index === breadcrumb.length - 1 }"
            :data-bc-route="item.route"
            @click="handleChipClick(item.route, $event)"
          >
            <i v-if="item.icon" :class="item.icon" class="bc-icon"></i>
            <span class="bc-label">{{ displayName(item) }}</span>
            <span class="bc-scan" aria-hidden="true"></span>
          </button>
        </template>

        <span v-else class="bc-placeholder">
          <span class="bc-placeholder-dot"></span>
          从左侧菜单选择分类开始浏览
        </span>
      </div>
    </div>

    <button
      v-if="breadcrumb.length > 1"
      type="button"
      class="bc-clear"
      title="清空轨迹"
      @click="handleClear"
    >
      <i class="fa fa-eraser"></i>
    </button>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { gsap } from 'gsap'
import { useNavigationStore, usePublicStore } from '@/stores'
import type { IBreadcrumbItem } from '@/stores/IStoreType'

defineOptions({ name: 'NavBreadcrumb' })

const navStore = useNavigationStore()
const publicStore = usePublicStore()
const router = useRouter()
const route = useRoute()

const { breadcrumb } = storeToRefs(navStore)
const { transName } = publicStore

const barRef = ref<HTMLElement | null>(null)
const trackRef = ref<HTMLElement | null>(null)
const indicatorRef = ref<HTMLElement | null>(null)

/** `${route}-${index}` -> chip 元素 */
const chipMap = new Map<string, HTMLElement>()
let chipOrder: HTMLElement[] = []

/** 上一次处于选中态的 chip，水滴从它这里出发 */
let lastActiveEl: HTMLElement | null = null

const DROP_W = 15
const DROP_H = 19

const setChipRef = (routePath: string, index: number, el: unknown) => {
  const node = el as HTMLElement | { $el?: HTMLElement } | null
  const dom = node instanceof HTMLElement ? node : (node?.$el ?? null)
  if (!dom) return
  chipMap.set(`${routePath}-${index}`, dom)
  chipOrder = chipOrder.filter((item) => item !== dom)
  chipOrder.push(dom)
}

const isActive = (routePath: string) => route.path === routePath

const displayName = (item: IBreadcrumbItem) =>
  transName({ name: item.name, en_name: item.en_name } as never)

const activeKey = () => {
  const index = breadcrumb.value.findIndex((item) => item.route === route.path)
  return index >= 0 ? `${route.path}-${index}` : ''
}

const getChipEl = (routePath: string): HTMLElement | null => {
  const index = breadcrumb.value.findIndex((item) => item.route === routePath)
  if (index < 0) return null
  return chipMap.get(`${routePath}-${index}`) ?? null
}

/** 光条平滑移动到当前选中的 chip */
const moveIndicator = (animated = true) => {
  const indicator = indicatorRef.value
  const track = trackRef.value
  const key = activeKey()
  if (!indicator || !track) return

  const chip = key ? chipMap.get(key) : null
  if (!chip) {
    gsap.to(indicator, { opacity: 0, duration: 0.2 })
    return
  }

  const x = chip.offsetLeft
  const width = chip.offsetWidth

  if (!animated) {
    gsap.set(indicator, { x, width, opacity: 1 })
    return
  }

  gsap.to(indicator, {
    x,
    width,
    opacity: 1,
    duration: 0.45,
    ease: 'power3.out',
    overwrite: true
  })
  gsap.fromTo(
    indicator,
    { filter: 'blur(0px) brightness(1)' },
    {
      filter: 'blur(3px) brightness(1.9)',
      duration: 0.18,
      yoyo: true,
      repeat: 1,
      ease: 'sine.inOut',
      overwrite: 'auto'
    }
  )
}

/** 命中方块时的水花：一圈扩散的环 + 方块回弹 + 扫光 */
const splash = (target: HTMLElement) => {
  const rect = target.getBoundingClientRect()
  const ring = document.createElement('span')
  ring.className = 'water-splash'
  document.body.appendChild(ring)

  const size = Math.max(rect.width, rect.height)
  gsap.set(ring, {
    position: 'fixed',
    left: rect.left + rect.width / 2 - size / 2,
    top: rect.top + rect.height / 2 - size / 2,
    width: size,
    height: size,
    borderRadius: '50%',
    border: '1px solid rgba(94, 231, 255, 0.75)',
    boxShadow: '0 0 18px rgba(94, 231, 255, 0.55)',
    opacity: 0.9,
    scale: 0.5
  })

  gsap.to(ring, {
    scale: 1.9,
    opacity: 0,
    duration: 0.5,
    ease: 'power2.out',
    onComplete: () => ring.remove()
  })

  gsap.fromTo(
    target,
    { scale: 1 },
    {
      scale: 1.12,
      duration: 0.14,
      yoyo: true,
      repeat: 1,
      ease: 'power2.out',
      clearProps: 'transform'
    }
  )

  const scan = target.querySelector<HTMLElement>('.bc-scan')
  if (scan) {
    gsap.fromTo(
      scan,
      { xPercent: -120, opacity: 0.9 },
      { xPercent: 220, opacity: 0, duration: 0.65, ease: 'power2.inOut' }
    )
  }
}

/**
 * 一滴水从上一次选中的方块（没有则从轨迹起点）飘到当前选中的方块。
 * 途中被拉长/压扁，落点再压扁一次，然后溅出一圈水花。
 */
const playWaterDrop = (target: HTMLElement) => {
  document.querySelectorAll('.water-drop').forEach((el) => el.remove())

  const targetRect = target.getBoundingClientRect()
  const barRect = barRef.value?.getBoundingClientRect()
  const fromRect = lastActiveEl?.getBoundingClientRect() ?? barRect

  const startX = fromRect ? fromRect.left + fromRect.width / 2 : targetRect.left
  const startY = fromRect ? fromRect.top + fromRect.height / 2 : targetRect.top
  const endX = targetRect.left + targetRect.width / 2
  const endY = targetRect.top + targetRect.height / 2

  const drop = document.createElement('span')
  drop.className = 'water-drop'
  document.body.appendChild(drop)

  gsap.set(drop, {
    position: 'fixed',
    left: 0,
    top: 0,
    width: DROP_W,
    height: DROP_H,
    x: startX - DROP_W / 2,
    y: startY - DROP_H / 2,
    scaleX: 0.75,
    scaleY: 1.25,
    opacity: 0.95,
    transformOrigin: 'center center'
  })

  const peakY = Math.min(startY, endY) - 46

  const tl = gsap.timeline({ onComplete: () => drop.remove() })

  // 水平：匀速滑过去
  tl.to(drop, { x: endX - DROP_W / 2, duration: 0.72, ease: 'power1.inOut' }, 0)
  // 垂直：先抛起再落下（一条弧线）
  tl.to(drop, { y: peakY - DROP_H / 2, duration: 0.3, ease: 'power2.out' }, 0)
  tl.to(drop, { y: endY - DROP_H / 2, duration: 0.42, ease: 'power2.in' }, 0.3)
  // 飞行中反复拉长 / 压扁
  tl.to(drop, { scaleX: 1.5, scaleY: 0.74, duration: 0.34, ease: 'sine.inOut' }, 0)
  tl.to(drop, { scaleX: 0.62, scaleY: 1.58, duration: 0.34, ease: 'sine.inOut' }, 0.34)
  // 撞到方块：压扁 → 消失 → 水花
  tl.to(drop, { scaleX: 1.55, scaleY: 0.5, duration: 0.1, ease: 'power2.in' }, 0.68)
  tl.to(drop, { scale: 0, opacity: 0, duration: 0.16, ease: 'power2.in' }, 0.76)
  tl.add(() => splash(target), 0.74)
}

/** 新增 chip 的轻入场（主要动效交给水滴） */
const revealChip = (el: HTMLElement) => {
  gsap.fromTo(
    el,
    { opacity: 0, scale: 0.86, filter: 'blur(4px)' },
    {
      opacity: 1,
      scale: 1,
      filter: 'blur(0px)',
      duration: 0.34,
      ease: 'power2.out',
      clearProps: 'transform,filter,opacity'
    }
  )
}

/** 把新加的 chip 滚进可视区 */
const scrollChipIntoView = (el: HTMLElement) => {
  const track = trackRef.value
  if (!track) return
  const left = el.offsetLeft
  const right = left + el.offsetWidth
  const viewLeft = track.scrollLeft
  const viewRight = viewLeft + track.clientWidth

  if (right > viewRight - 8) {
    track.scrollTo({ left: right - track.clientWidth + 16, behavior: 'smooth' })
  } else if (left < viewLeft + 8) {
    track.scrollTo({ left: Math.max(0, left - 16), behavior: 'smooth' })
  }
}

const handleChipClick = (routePath: string, event: MouseEvent) => {
  const chip = (event.currentTarget as HTMLElement | null) ?? getChipEl(routePath)
  if (chip) {
    gsap.fromTo(
      chip,
      { scale: 1 },
      {
        scale: 0.9,
        duration: 0.12,
        yoyo: true,
        repeat: 1,
        ease: 'power2.inOut',
        clearProps: 'transform'
      }
    )
  }
  if (route.path !== routePath) router.push(routePath)
}

const handleClear = () => {
  const chips = [...chipOrder]
  if (chips.length) {
    gsap.to(chips, {
      scale: 0.4,
      opacity: 0,
      y: -8,
      duration: 0.22,
      stagger: 0.02,
      ease: 'power2.in',
      onComplete: () => navStore.clearBreadcrumb()
    })
  } else {
    navStore.clearBreadcrumb()
  }
  lastActiveEl = null
}

/** 轨迹新增：轻入场 + 滚入可视区，光条归位 */
watch(
  () => breadcrumb.value.length,
  async (len, prevLen) => {
    await nextTick()
    if (len > (prevLen ?? 0)) {
      const last = breadcrumb.value[len - 1]
      const el = last ? getChipEl(last.route) : null
      if (el) {
        revealChip(el)
        scrollChipIntoView(el)
      }
    }
    moveIndicator(len > (prevLen ?? 0))
  }
)

/** 路由变化：水滴从上一次选中的方块飘到新的选中方块 */
watch(
  () => route.path,
  async () => {
    await nextTick()
    const target = getChipEl(route.path)
    if (target) {
      playWaterDrop(target)
      lastActiveEl = target
    }
    moveIndicator(true)
  }
)

onBeforeUnmount(() => {
  chipMap.clear()
  chipOrder = []
  lastActiveEl = null
  document.querySelectorAll('.water-drop, .water-splash').forEach((el) => el.remove())
})

defineExpose({ getChipEl, moveIndicator })
</script>

<style scoped>
.nav-breadcrumb {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px 6px;
  border-bottom: 1px solid rgba(94, 231, 255, 0.12);
  background: linear-gradient(180deg, rgba(9, 19, 33, 0.72), rgba(9, 19, 33, 0.28));
  backdrop-filter: blur(10px);
}

.bc-track-wrap {
  flex: 1 1 auto;
  min-width: 0;
}

.bc-track {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  overflow-x: auto;
  overflow-y: hidden;
  padding: 3px 0 9px;
  scrollbar-width: thin;
  scrollbar-color: rgba(94, 231, 255, 0.5) rgba(255, 255, 255, 0.06);
}

/* 溢出时下方显示细滚动条 */
.bc-track::-webkit-scrollbar {
  height: 6px;
}

.bc-track::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.06);
  border-radius: 3px;
}

.bc-track::-webkit-scrollbar-thumb {
  background: linear-gradient(90deg, rgba(94, 231, 255, 0.65), rgba(59, 130, 246, 0.55));
  border-radius: 3px;
  box-shadow: 0 0 8px rgba(94, 231, 255, 0.4);
}

.bc-track::-webkit-scrollbar-thumb:hover {
  background: linear-gradient(90deg, rgba(94, 231, 255, 0.9), rgba(59, 130, 246, 0.8));
}

.bc-indicator {
  position: absolute;
  top: 0;
  left: 0;
  width: 0;
  height: calc(100% - 9px);
  border-radius: 11px;
  background: linear-gradient(120deg, rgba(94, 231, 255, 0.32), rgba(59, 130, 246, 0.22));
  box-shadow:
    0 0 0 1px rgba(94, 231, 255, 0.45) inset,
    0 0 18px rgba(94, 231, 255, 0.35);
  opacity: 0;
  pointer-events: none;
}

/* 方块加大 */
.bc-chip {
  position: relative;
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 18px;
  border-radius: 11px;
  border: 1px solid rgba(94, 231, 255, 0.22);
  background: linear-gradient(145deg, rgba(13, 26, 42, 0.92), rgba(8, 16, 28, 0.92));
  color: #9fb6cc;
  font-size: 13.5px;
  font-weight: 500;
  letter-spacing: 0.02em;
  cursor: pointer;
  overflow: hidden;
  transition:
    color 0.22s ease,
    border-color 0.22s ease,
    transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
  clip-path: polygon(7px 0, 100% 0, 100% calc(100% - 7px), calc(100% - 7px) 100%, 0 100%, 0 7px);
}

.bc-chip:hover {
  color: #d9f7ff;
  border-color: rgba(94, 231, 255, 0.55);
  transform: translateY(-1px);
}

.bc-chip.is-active {
  color: #eafcff;
  border-color: rgba(94, 231, 255, 0.85);
  text-shadow: 0 0 10px rgba(94, 231, 255, 0.55);
}

.bc-chip.is-last::after {
  content: '';
  position: absolute;
  right: 4px;
  top: 4px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #5ee7ff;
  box-shadow: 0 0 8px #5ee7ff;
  animation: bc-dot 1.4s ease-in-out infinite;
}

@keyframes bc-dot {
  0%,
  100% {
    opacity: 0.35;
    transform: scale(0.75);
  }
  50% {
    opacity: 1;
    transform: scale(1.15);
  }
}

.bc-icon {
  font-size: 12px;
  opacity: 0.85;
}

.bc-label {
  white-space: nowrap;
}

.bc-scan {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(
    100deg,
    transparent 0%,
    rgba(94, 231, 255, 0.45) 45%,
    rgba(255, 255, 255, 0.75) 50%,
    rgba(94, 231, 255, 0.45) 55%,
    transparent 100%
  );
  opacity: 0;
  transform: translateX(-120%);
}

.bc-placeholder {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: #5c7a94;
  letter-spacing: 0.04em;
}

.bc-placeholder-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: rgba(94, 231, 255, 0.6);
  box-shadow: 0 0 10px rgba(94, 231, 255, 0.8);
  animation: bc-dot 1.6s ease-in-out infinite;
}

.bc-clear {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: 1px solid rgba(94, 231, 255, 0.2);
  background: rgba(9, 19, 33, 0.7);
  color: #6f8aa6;
  cursor: pointer;
  transition:
    color 0.2s ease,
    border-color 0.2s ease,
    transform 0.2s ease;
}

.bc-clear:hover {
  color: #ff8fa3;
  border-color: rgba(255, 143, 163, 0.5);
  transform: rotate(-8deg);
}

@media (max-width: 767px) {
  .nav-breadcrumb {
    padding: 8px 10px 4px;
  }

  .bc-chip {
    padding: 8px 14px;
    font-size: 12.5px;
  }
}
</style>
