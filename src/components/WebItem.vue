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
              @click="onCardClick(web)"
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

/** 清掉 GSAP / Sortable 写在卡片上的内联动画样式，避免覆盖 CSS（如编辑态抖动） */
const clearInlineAnimationStyles = () => {
  document.querySelectorAll<HTMLElement>('.site-card').forEach((el) => {
    el.style.transform = ''
    el.style.opacity = ''
    el.style.removeProperty('translate')
    el.style.removeProperty('rotate')
    el.style.removeProperty('scale')
  })
}

const cleanupDragState = () => {
  window.clearTimeout(cleanupTimer)
  cleanupTimer = 0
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

const onCardClick = (web: ISiteLink) => {
  // 刚拖完就松手会触发 click，这里忽略掉
  if (Date.now() - dragEndedAt < 250) return
  if (editMode.value) {
    emit('edit', { section: props.item.name, link: web })
    return
  }
  window.open(web.url, '_blank', 'noopener')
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
