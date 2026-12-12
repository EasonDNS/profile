<template>
  <section :id="anchor" class="web-section">
    <h4 class="section-title">
      <i :class="item.icon"></i>
      {{ transName(item) }}
    </h4>

    <div ref="gridWrapRef" class="card-grid-wrap">
      <VueDraggable
        v-model="links"
        class="card-grid"
        :class="{ 'is-editing': editMode, 'is-empty': links.length === 0 }"
        group="site-cards"
        filter=".card-remove"
        :prevent-on-filter="false"
        :animation="0"
        :force-fallback="true"
        ghost-class="card-ghost"
        chosen-class="card-chosen"
        drag-class="card-drag"
        :scroll="true"
        @start="onDragStart"
        @end="onDragEnd"
        @add="onCrossAdd"
      >
        <div v-for="(web, idx) in links" :key="cardKey(web)" class="card-cell">
          <button
            v-if="editMode"
            class="card-remove"
            type="button"
            title="删除这个站点"
            @mousedown.stop
            @click.stop="onRemove(web, $event)"
          >
            <span></span>
          </button>

          <el-tooltip
            :content="web.url"
            placement="top"
            :show-after="500"
            :disabled="dragging || editMode"
          >
            <el-card
              class="site-card"
              shadow="hover"
              :style="jiggleStyle(idx)"
              @click="onCardClick(web, $event)"
              @contextmenu.prevent.stop="onCardContextMenu"
            >
              <div class="site-inner">
                <el-image
                  v-if="web.logo"
                  class="site-logo"
                  :src="asset(web.logo)"
                  fit="contain"
                  lazy
                >
                  <template #error>
                    <div class="logo-fallback">{{ initialOf(web) }}</div>
                  </template>
                </el-image>
                <div v-else class="logo-fallback">{{ initialOf(web) }}</div>

                <div class="site-text">
                  <div class="site-title">{{ web.title }}</div>
                  <div class="site-desc">{{ web.desc }}</div>
                </div>
              </div>
            </el-card>
          </el-tooltip>
        </div>
      </VueDraggable>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { VueDraggable } from 'vue-draggable-plus'
import type { SortableEvent } from 'sortablejs'
import { ElMessage, ElMessageBox } from 'element-plus'
import { gsap } from 'gsap'
import { useNavigationStore, usePublicStore } from '@/stores'
import { useGsap } from '@/composables/useGsap'
import { cardKey } from '@/utils'
import { playCursorOrb } from '@/utils/cursorOrb'
import type { ISiteLink, ISiteSection } from '@/stores/IStoreType'

defineOptions({ name: 'WebItem' })

const props = defineProps<{
  item: ISiteSection
}>()

const emit = defineEmits<{
  edit: [payload: { section: string; link: ISiteLink }]
}>()

const navStore = useNavigationStore()
const publicStore = usePublicStore()
const { transName } = publicStore
const { editMode } = storeToRefs(publicStore)
const { flipState, flipFrom } = useGsap()

const anchor = computed(() => transName(props.item))

const gridWrapRef = ref<HTMLElement | null>(null)
const dragging = ref(false)

/** 可写 computed：拖拽结束由 VueDraggable 回写数组，直接落到 Pinia store */
const links = computed<ISiteLink[]>({
  get: () => props.item.web ?? [],
  set: (value) => navStore.updateLinks(props.item.name, value)
})

const asset = (path: string): string => {
  if (!path) return ''
  if (/^(https?:)?\/\//.test(path) || path.startsWith('data:')) return path
  return '/' + path.replace(/^\.?\//, '')
}

const initialOf = (web: ISiteLink): string => (web.title || '?').charAt(0)

/** 编辑态每张卡片错开抖动，避免整齐得像广播体操 */
const jiggleStyle = (index: number): Record<string, string> | undefined => {
  if (!editMode.value) return undefined
  return { animationDelay: `${(index % 7) * 0.055}s` }
}

let flipSnapshot: ReturnType<typeof flipState> | null = null
let draggedCard: HTMLElement | null = null
let dragEndedAt = 0
let dragScrollTop = 0
let cleanupTimer = 0

/* ------------------------------------------------------------------
 * 拖动时的「抓起来」效果：
 *   卡片变形成圆形 → 圆心精确贴住鼠标 → 移动中不断随机变形
 * ------------------------------------------------------------------ */
let grabbedEl: HTMLElement | null = null
let rafId = 0
let lastPointer: { x: number; y: number } | null = null

/** 抓取动画状态：transform 全由我们自己逐帧写，避免和 GSAP 抢同一个属性 */
const grab = {
  x: 0,
  y: 0,
  scaleX: 1,
  scaleY: 1,
  rotate: 0,
  skew: 0,
  targetScaleX: 1,
  targetScaleY: 1,
  targetRotate: 0,
  targetSkew: 0,
  radius: '50%',
  nextMorphAt: 0
}

const rand = (min: number, max: number) => min + Math.random() * (max - min)

const resetGrab = () => {
  grab.x = 0
  grab.y = 0
  grab.scaleX = 1
  grab.scaleY = 1
  grab.rotate = 0
  grab.skew = 0
  grab.targetScaleX = 1
  grab.targetScaleY = 1
  grab.targetRotate = 0
  grab.targetSkew = 0
  grab.radius = '50%'
  grab.nextMorphAt = 0
}

/** 取指针坐标（鼠标或触摸） */
const pointerOf = (event: SortableEvent): { x: number; y: number } | null => {
  // SortableEvent 的类型定义里没有 originalEvent，运行时是有的
  const raw = (event as unknown as { originalEvent?: MouseEvent | TouchEvent }).originalEvent
  if (!raw) return null
  if ('clientX' in raw && typeof raw.clientX === 'number') {
    return { x: raw.clientX, y: raw.clientY }
  }
  const touch = (raw as TouchEvent).touches?.[0] ?? (raw as TouchEvent).changedTouches?.[0]
  return touch ? { x: touch.clientX, y: touch.clientY } : null
}

/** 从任意事件里取出指针坐标（鼠标 / 触摸都兼容） */
const pointerFromEvent = (event: Event): { x: number; y: number } | null => {
  const pointer = event as PointerEvent & MouseEvent
  if (typeof pointer.clientX === 'number' && typeof pointer.clientY === 'number') {
    return { x: pointer.clientX, y: pointer.clientY }
  }
  const touchEvent = event as TouchEvent
  const touch = touchEvent.touches?.[0] ?? touchEvent.changedTouches?.[0]
  return touch ? { x: touch.clientX, y: touch.clientY } : null
}

/**
 * iOS Safari 在 Sortable 拖动时经常不派发 pointermove，
 * 所以 pointermove / mousemove / touchmove 三个都监听，只用来更新「最新指针位置」，
 * 真正的定位交给下面的 rAF 逐帧循环。
 */
const onFollowEvent = (event: Event) => {
  const point = pointerFromEvent(event)
  if (point) lastPointer = point
}

/** 随机捏一次的目标值（保持圆形，只做有机形变） */
const rollMorphTargets = () => {
  grab.targetScaleX = rand(0.9, 1.1)
  grab.targetScaleY = rand(0.9, 1.1)
  grab.targetRotate = rand(-11, 11)
  grab.targetSkew = rand(-3, 3)
  const r = () => Math.round(rand(46, 54))
  grab.radius = `${r()}% ${r()}% ${r()}% ${r()}% / ${r()}% ${r()}% ${r()}% ${r()}%`
}

/**
 * 逐帧循环 —— 唯一写 transform 的地方：
 *   1. 读真实渲染位置，把「圆心 − 指针」的残差补进位移 → 圆心永远压在指针上
 *   2. 缓动逼近随机目标 → 像被捏住的水球，一直在变形
 */
const followLoop = () => {
  if (!grabbedEl) {
    rafId = 0
    return
  }
  const el = grabbedEl

  // 1) 中心校正：先量后写，一帧内收敛
  if (lastPointer) {
    const rect = el.getBoundingClientRect()
    const dx = lastPointer.x - (rect.left + rect.width / 2)
    const dy = lastPointer.y - (rect.top + rect.height / 2)
    if (Math.abs(dx) > 0.15 || Math.abs(dy) > 0.15) {
      grab.x += dx
      grab.y += dy
    }
  }

  // 2) 到点换一组随机目标
  const now = performance.now()
  if (!grab.nextMorphAt) {
    grab.nextMorphAt = now + 260
  } else if (now >= grab.nextMorphAt) {
    grab.nextMorphAt = now + 300
    rollMorphTargets()
  }

  // 3) 缓动逼近
  const k = 0.18
  grab.scaleX += (grab.targetScaleX - grab.scaleX) * k
  grab.scaleY += (grab.targetScaleY - grab.scaleY) * k
  grab.rotate += (grab.targetRotate - grab.rotate) * k
  grab.skew += (grab.targetSkew - grab.skew) * k

  // 4) 一次性写入
  el.style.transformOrigin = 'center center'
  el.style.transform =
    `translate3d(${grab.x.toFixed(2)}px, ${grab.y.toFixed(2)}px, 0) ` +
    `rotate(${grab.rotate.toFixed(2)}deg) ` +
    `scale(${grab.scaleX.toFixed(3)}, ${grab.scaleY.toFixed(3)}) ` +
    `skewX(${grab.skew.toFixed(2)}deg)`
  el.style.borderRadius = grab.radius

  rafId = requestAnimationFrame(followLoop)
}

const detachFollow = () => {
  window.removeEventListener('pointermove', onFollowEvent, true)
  window.removeEventListener('mousemove', onFollowEvent, true)
  window.removeEventListener('touchmove', onFollowEvent, true)
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
}

const attachFollow = () => {
  detachFollow()
  const options: AddEventListenerOptions = { passive: true, capture: true }
  window.addEventListener('pointermove', onFollowEvent, options)
  window.addEventListener('mousemove', onFollowEvent, options)
  window.addEventListener('touchmove', onFollowEvent, options)
  rafId = requestAnimationFrame(followLoop)
}

/** 停掉抓取效果并清干净内联样式 */
const stopGrabEffect = () => {
  detachFollow()
  if (grabbedEl) {
    const el = grabbedEl
    grabbedEl = null
    el.classList.remove('is-grabbed-circle')
    el.style.transform = ''
    el.style.transformOrigin = ''
    el.style.borderRadius = ''
  }
  resetGrab()
}

/** 拖动开始时：变圆形 + 圆心贴指针 + 随机变形 */
const startGrabEffect = (event: SortableEvent) => {
  stopGrabEffect()

  const pointer = pointerOf(event)
  lastPointer = pointer

  // Sortable 的 fallback 副本是异步插进 body 的，等两帧再取
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const wrap = document.querySelector<HTMLElement>('.card-drag')
      const el = wrap?.querySelector<HTMLElement>('.site-card') ?? wrap
      if (!el) return

      resetGrab()
      grabbedEl = el
      el.classList.add('is-grabbed-circle')

      // 先摆到指针位置，避免第一帧从原卡片位置「闪」过来
      if (pointer) {
        const rect = el.getBoundingClientRect()
        grab.x = pointer.x - (rect.left + rect.width / 2)
        grab.y = pointer.y - (rect.top + rect.height / 2)
        el.style.transformOrigin = 'center center'
        el.style.transform = `translate3d(${grab.x.toFixed(2)}px, ${grab.y.toFixed(2)}px, 0)`
      }

      attachFollow()
    })
  )
}

/** 清掉 GSAP / Sortable 写在卡片上的内联动画样式，避免覆盖 CSS（如编辑态抖动） */
const clearInlineAnimationStyles = () => {
  document.querySelectorAll<HTMLElement>('.site-card').forEach((el) => {
    el.style.transform = ''
    el.style.opacity = ''
    el.style.boxShadow = ''
    el.style.removeProperty('translate')
    el.style.removeProperty('rotate')
    el.style.removeProperty('scale')
    el.style.removeProperty('border-radius')
    el.style.removeProperty('skewX')
  })
}

const cleanupDragState = () => {
  window.clearTimeout(cleanupTimer)
  cleanupTimer = 0
  stopGrabEffect()
  clearInlineAnimationStyles()
  document.body.classList.remove('is-dragging')
}

/** 拖拽开始：暂停抖动/hover 位移，记录整页卡片布局，再给占位块做形状动画 */
const onDragStart = (event: SortableEvent) => {
  dragging.value = true
  dragEndedAt = 0
  window.clearTimeout(cleanupTimer)
  cleanupTimer = 0
  draggedCard =
    (event.item as HTMLElement | undefined)?.querySelector<HTMLElement>('.site-card') ?? null
  dragScrollTop = document.querySelector<HTMLElement>('.main-content')?.scrollTop ?? 0

  // 先停掉编辑态的抖动和 hover 缩放，再量布局，保证 Flip 的 First 是干净位置
  document.body.classList.add('is-dragging')
  void document.body.offsetHeight

  const cards = [...document.querySelectorAll<HTMLElement>('.site-card')].filter(
    (el) => el !== draggedCard && !el.closest('.card-drag')
  )
  flipSnapshot = cards.length ? flipState(cards) : null

  // 被抓住的卡片：贴住鼠标中心浮起 + 持续随机变形
  startGrabEffect(event)

  // 占位块（ghost）形状变化动画
  requestAnimationFrame(() => {
    const ghost = document.querySelector<HTMLElement>('.card-ghost .site-card')
    if (!ghost) return
    gsap.fromTo(
      ghost,
      { scaleY: 0.45, scaleX: 0.9, opacity: 0 },
      { scaleY: 1, scaleX: 1, opacity: 1, duration: 0.28, ease: 'back.out(2)' }
    )
  })
}

/** 拖拽结束：等 Vue 写完新顺序，再用 Flip 让整页卡片从旧位置 morph 到新位置 */
const onDragEnd = async (event: SortableEvent) => {
  dragEndedAt = Date.now()
  dragging.value = false
  // 先停掉抓取动画，避免和下面的落位动画抢 transform
  stopGrabEffect()

  await nextTick()

  const movedCard = (event.item as HTMLElement | undefined)?.querySelector<HTMLElement>(
    '.site-card'
  )

  // 兜底：Flip 的 onComplete 万一没触发，别让 body 一直停在拖拽态
  cleanupTimer = window.setTimeout(cleanupDragState, 1400)

  // 拖拽过程中触发自动滚动时，Flip 的 First 是滚动前坐标，硬播会让卡片乱飞，
  // 这种情况直接收尾，让卡片落到新位置即可。
  const mainContent = document.querySelector<HTMLElement>('.main-content')
  const scrolled = Math.abs((mainContent?.scrollTop ?? 0) - dragScrollTop) > 2

  if (flipSnapshot && !scrolled) {
    flipFrom(flipSnapshot, {
      scale: true,
      absolute: false,
      clearProps: 'transform',
      duration: 0.55,
      onComplete: cleanupDragState
    })
    flipSnapshot = null
  } else {
    flipSnapshot = null
    cleanupDragState()
  }

  // 被拖的卡片不在 Flip 快照里，单独做一个“落位”回弹
  if (movedCard) {
    gsap.fromTo(
      movedCard,
      { scale: 1.04, opacity: 0.75 },
      {
        scale: 1,
        opacity: 1,
        duration: 0.32,
        ease: 'power2.out',
        clearProps: 'transform,opacity'
      }
    )
  }

  draggedCard = null
}

/** 跨分区落下的卡片：弹一下，提示“已经放进这个分区” */
const onCrossAdd = (event: SortableEvent) => {
  const card = (event.item as HTMLElement | undefined)?.querySelector<HTMLElement>('.site-card')
  if (!card) return
  gsap.fromTo(
    card,
    { scale: 0.86, opacity: 0.4 },
    { scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(2)', clearProps: 'transform,opacity' }
  )
}

const onCardClick = (web: ISiteLink, event?: MouseEvent) => {
  // 刚拖完就松手会触发 click，这里忽略掉
  if (Date.now() - dragEndedAt < 250) return
  if (editMode.value) {
    emit('edit', { section: props.item.name, link: web })
    return
  }

  // 先同步打开新标签页（放到动画之后会被浏览器判定为弹窗而拦截）
  window.open(web.url, '_blank', 'noopener')

  // 选中的卡片缩成圆形、圆心贴住鼠标并跟随一小段，再飞走
  const anchor = (event?.currentTarget as HTMLElement | null) ?? null
  const rect = anchor?.getBoundingClientRect()
  if (!rect) return
  playCursorOrb({
    fromRect: rect,
    x: event?.clientX ?? rect.left + rect.width / 2,
    y: event?.clientY ?? rect.top + rect.height / 2,
    label: initialOf(web)
  })
}

const onCardContextMenu = () => {
  publicStore.setEditMode(true)
}

/** 编辑态删除：确认后先缩放消失，再从 store 移除（只写本机覆盖层） */
const onRemove = async (web: ISiteLink, event: MouseEvent) => {
  if (!web.uid) return
  // currentTarget 在 await 之后会变成 null，先抓 DOM
  const cell = (event.currentTarget as HTMLElement | null)?.closest<HTMLElement>('.card-cell')
  try {
    await ElMessageBox.confirm(`确定删除「${web.title}」吗？`, '删除卡片', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
      customClass: 'card-delete-confirm'
    })
  } catch {
    return
  }

  if (cell) {
    gsap.to(cell, {
      scale: 0.7,
      opacity: 0,
      duration: 0.24,
      ease: 'back.in(2)',
      onComplete: () => {
        navStore.removeCard(web.uid!)
        ElMessage.success('已删除')
      }
    })
  } else {
    navStore.removeCard(web.uid)
    ElMessage.success('已删除')
  }
}
</script>
