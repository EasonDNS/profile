<template>
  <el-container ref="layoutRef" class="layout">
    <!-- 侧边栏 -->
    <el-aside
      class="sidebar"
      :class="{ 'is-collapsed': collapsed, 'is-open': sidebarOpen }"
      :width="collapsed ? '64px' : '250px'"
    >
      <header class="logo-env">
        <a href="javascript:void(0)" class="logo" @click="goHome">
          <img class="logo-full" src="../assets/images/logo@2x.png" alt="WebStack" />
          <img class="logo-mini" src="../assets/images/logo-collapsed@2x.png" alt="WebStack" />
        </a>
      </header>

      <div class="sidebar-scroll">
        <el-menu
          class="sidebar-menu"
          :collapse="collapsed"
          :collapse-transition="false"
          :default-active="activeAnchor"
          background-color="#1b1e24"
          text-color="#9aa2ab"
          active-text-color="#ffffff"
          @select="handleSelect"
        >
          <template v-for="(menu, idx) in sections" :key="`menu-${idx}`">
            <!-- 有子分类 -->
            <el-sub-menu v-if="menu.children" :index="`group-${idx}`">
              <template #title>
                <i :class="menu.icon"></i>
                <span>{{ transName(menu) }}</span>
              </template>
              <el-menu-item
                v-for="(submenu, subIdx) in menu.children"
                :key="`sub-${subIdx}`"
                :index="transName(submenu)"
              >
                {{ transName(submenu) }}
              </el-menu-item>
            </el-sub-menu>

            <!-- 普通分类 -->
            <el-menu-item v-else :index="transName(menu)">
              <i :class="menu.icon"></i>
              <template #title>{{ transName(menu) }}</template>
            </el-menu-item>
          </template>
        </el-menu>
      </div>

      <div class="sidebar-footer">
        <router-link to="/about" class="about-link">
          <i class="linecons-heart"></i>
          <span class="about-label">关于本站</span>
          <el-tag size="small" type="danger" effect="dark">♥︎</el-tag>
        </router-link>
      </div>
    </el-aside>

    <!-- 移动端遮罩 -->
    <div v-if="sidebarOpen" class="sidebar-mask" @click="publicStore.setSidebarOpen(false)"></div>

    <el-container class="layout-body">
      <!-- 顶栏 -->
      <el-header class="topbar" height="60px">
        <div class="topbar-left">
          <el-button class="desktop-only" text @click="publicStore.toggleCollapsed()">
            <el-icon :size="18">
              <Expand v-if="collapsed" />
              <Fold v-else />
            </el-icon>
          </el-button>
          <el-button class="mobile-only" text @click="publicStore.setSidebarOpen(!sidebarOpen)">
            <el-icon :size="18"><Menu /></el-icon>
          </el-button>
          <span class="page-title">设计师网址导航</span>
        </div>

        <div class="topbar-right">
          <el-tag
            class="data-source"
            size="small"
            effect="plain"
            :type="source === 'api' ? 'success' : 'info'"
          >
            {{ source === 'api' ? '接口数据' : '本地数据' }}
          </el-tag>

          <el-dropdown trigger="click" @command="handleLangCommand">
            <span class="lang-trigger">
              <img :src="currentLang.flag" alt="" />
              {{ currentLang.name }}
              <el-icon><ArrowDown /></el-icon>
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item
                  v-for="langItem in langList"
                  :key="langItem.key"
                  :command="langItem.key"
                  :disabled="langItem.key === currentLang.key"
                >
                  <span class="lang-item">
                    <img :src="langItem.flag" alt="" />
                    {{ langItem.name }}
                  </span>
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>

          <a href="https://github.com/Anjaxs/WebStack-vue" target="_blank" rel="noopener">
            <i class="fa fa-github"></i> GitHub
          </a>
        </div>
      </el-header>

      <!-- 内容区 -->
      <el-main
        v-loading="loading"
        class="main-content"
        :class="{ 'is-editing': editMode }"
        @contextmenu.prevent="enterEditMode"
      >
        <template v-for="(item, idx) in sections" :key="`sec-${idx}`">
          <WebItem v-if="item.web" :item="item" @edit="handleCardEdit" />
          <template v-else>
            <WebItem
              v-for="(subItem, subIdx) in item.children"
              :key="`sec-${idx}-${subIdx}`"
              :item="subItem"
              @edit="handleCardEdit"
            />
          </template>
        </template>

        <SiteFooter />
      </el-main>
    </el-container>

    <el-backtop :right="24" :bottom="24" />

    <!-- 编辑模式工具条：悬浮在顶栏中间，不挤压卡片 -->
    <Teleport to="body">
      <Transition name="edit-bar">
        <div v-if="editMode" class="edit-toolbar">
          <span class="edit-toolbar-dot"></span>
          <div class="edit-toolbar-text">
            <strong>编辑模式</strong>
            <span>拖拽跨分区排序 · 点击卡片修改 · Esc / 完成退出</span>
          </div>
          <button type="button" class="edit-toolbar-done" @click="exitEditMode">完成</button>
        </div>
      </Transition>
    </Teleport>

    <!-- 卡片编辑器 -->
    <CardEditor
      v-if="editing"
      :link="editing.link"
      :section-name="editing.section"
      :sections="sectionOptions"
      @close="editing = null"
      @save="handleCardSave"
    />
  </el-container>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import WebItem from '@/components/WebItem.vue'
import CardEditor from '@/components/CardEditor.vue'
import SiteFooter from '@/components/Footer.vue'
import { useNavigationStore, usePublicStore } from '@/stores'
import { useGsap } from '@/composables/useGsap'
import type { ISiteLink, LangKey } from '@/stores/IStoreType'

defineOptions({ name: 'Index' })

const navStore = useNavigationStore()
const publicStore = usePublicStore()

const { sections, activeAnchor, loading, source } = storeToRefs(navStore)
const { collapsed, sidebarOpen, currentLang, langList, editMode } = storeToRefs(publicStore)
const { transName } = publicStore

const router = useRouter()
const route = useRoute()

/** 正在编辑的卡片 */
interface IEditingCard {
  section: string
  link: ISiteLink
}

const editing = ref<IEditingCard | null>(null)

/** 编辑器里可选的“所属分区”：只列能直接放卡片的叶子分区 */
const sectionOptions = computed(() =>
  navStore.flatSections
    .filter((section) => Array.isArray(section.web) && !section.children?.length)
    .map((section) => section.name)
)

const enterEditMode = () => {
  publicStore.setEditMode(true)
}

const exitEditMode = () => {
  editing.value = null
  publicStore.setEditMode(false)
}

const handleCardEdit = (payload: IEditingCard) => {
  editing.value = payload
}

const handleCardSave = (payload: {
  title: string
  url: string
  desc: string
  logo: string
  section: string
}) => {
  const current = editing.value
  if (!current?.link.uid) {
    ElMessage.error('卡片标识缺失，无法保存')
    return
  }

  const ok = navStore.updateCard(
    current.link.uid,
    {
      title: payload.title,
      url: payload.url,
      desc: payload.desc,
      logo: payload.logo
    },
    payload.section
  )

  if (ok) {
    ElMessage.success('修改已保存')
  } else {
    ElMessage.error('保存失败，请重试')
  }
}

const onKeydown = (event: KeyboardEvent) => {
  if (event.key !== 'Escape') return
  // 编辑器打开时由 CardEditor 自己处理 Esc；万一编辑器没挂载成功，这里兜底退出
  if (editing.value) {
    if (!document.querySelector('.card-editor')) editing.value = null
    return
  }
  if (editMode.value) exitEditMode()
}

watch(editMode, (value) => {
  if (!value) editing.value = null
})

type RootRef = HTMLElement | { $el: HTMLElement }

const layoutRef = ref<RootRef | null>(null)

/**
 * ref 挂在 el-container（组件）上拿到的是组件实例，不是 DOM 节点，
 * gsap.context 的作用域必须是真实 Element，这里取 $el
 */
const rootEl = computed<HTMLElement | null>(() => {
  const el = layoutRef.value
  if (!el) return null
  return el instanceof HTMLElement ? el : (el.$el ?? null)
})

const { scrollReveal, killAll } = useGsap()

let ctx: ReturnType<typeof gsap.context> | null = null

/** 首屏入场动画：侧边栏滑入 → 顶栏落下 → 菜单项错落淡入，其余分区交给 ScrollTrigger */
const initAnimation = () => {
  const scope = rootEl.value
  if (!scope) return

  ctx = gsap.context(() => {
    const tl = gsap.timeline({ defaults: { ease: 'power2.out' } })
    // clearProps：动画结束后把内联 transform 交还给 CSS（移动端靠 CSS 做抽屉位移）
    tl.from('.sidebar', { xPercent: -100, duration: 0.55, clearProps: 'transform' })
      .from('.topbar', { y: -24, opacity: 0, duration: 0.45 }, '-=0.25')
      .from(
        '.sidebar-menu .el-menu-item, .sidebar-menu .el-sub-menu__title',
        { opacity: 0, x: -14, duration: 0.3, stagger: 0.04 },
        '-=0.2'
      )

    scrollReveal('.web-section', '.main-content')
  }, scope)

  ScrollTrigger.refresh()
}

const handleSelect = (anchor: string) => {
  navStore.setActiveAnchor(anchor)
  publicStore.setSidebarOpen(false)
  document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const handleLangCommand = (key: string | number | object) => {
  publicStore.setLang(key as LangKey)
}

const handleResize = () => {
  if (window.innerWidth < 992) {
    publicStore.collapsed = false
  }
}

const goHome = () => {
  if (route.path !== '/') {
    router.push('/')
    return
  }
  document.querySelector('.main-content')?.scrollTo({ top: 0, behavior: 'smooth' })
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

/** 切换语言时卡片轻微错落淡入，提示内容已更新 */
watch(
  () => publicStore.lang,
  async () => {
    await nextTick()
    gsap.fromTo(
      '.site-card',
      { opacity: 0.15 },
      { opacity: 1, duration: 0.3, stagger: 0.002, overwrite: true }
    )
    ScrollTrigger.refresh()
  }
)

onMounted(async () => {
  window.addEventListener('resize', handleResize)
  window.addEventListener('keydown', onKeydown)
  handleResize()

  await navStore.loadSections()
  await nextTick()
  initAnimation()
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('keydown', onKeydown)
  publicStore.setEditMode(false)
  ctx?.revert()
  killAll()
})
</script>

<style scoped>
.page-title {
  font-size: 15px;
  font-weight: 600;
  color: #5c6b77;
}

.edit-toolbar {
  position: fixed;
  top: 12px;
  left: 50%;
  z-index: 3200;
  display: flex;
  align-items: center;
  gap: 10px;
  width: auto;
  max-width: min(560px, calc(100vw - 32px));
  box-sizing: border-box;
  padding: 8px 12px;
  border-radius: 12px;
  border: 1px solid rgba(94, 231, 255, 0.28);
  background: linear-gradient(145deg, rgba(9, 19, 33, 0.94), rgba(5, 11, 20, 0.94));
  box-shadow:
    0 18px 44px rgba(0, 0, 0, 0.28),
    0 0 0 1px rgba(94, 231, 255, 0.05) inset,
    0 0 30px rgba(56, 189, 248, 0.1);
  backdrop-filter: blur(14px);
  color: #d9f7ff;
  transform: translateX(-50%);
}

.edit-toolbar-dot {
  width: 7px;
  height: 7px;
  flex: 0 0 7px;
  border-radius: 50%;
  background: #5ee7ff;
  box-shadow: 0 0 12px #5ee7ff;
  animation: edit-dot 1.6s ease-in-out infinite;
}

@keyframes edit-dot {
  0%,
  100% {
    opacity: 0.4;
    transform: scale(0.8);
  }
  50% {
    opacity: 1;
    transform: scale(1.2);
  }
}

.edit-toolbar-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1 1 auto;
}

.edit-toolbar-text strong {
  font-size: 12px;
  letter-spacing: 0.08em;
}

.edit-toolbar-text span {
  font-size: 11px;
  color: #6f8aa6;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.edit-toolbar-done {
  flex: 0 0 auto;
  border: 1px solid rgba(94, 231, 255, 0.5);
  border-radius: 8px;
  padding: 6px 14px;
  background: linear-gradient(120deg, #5ee7ff, #3b82f6);
  color: #04121f;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.edit-toolbar-done:hover {
  transform: translateY(-1px);
  box-shadow: 0 8px 20px rgba(56, 189, 248, 0.35);
}

.edit-bar-enter-active,
.edit-bar-leave-active {
  transition:
    opacity 0.25s ease,
    transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
}

.edit-bar-enter-from,
.edit-bar-leave-to {
  opacity: 0;
  transform: translate(-50%, -10px);
}

@media (max-width: 1199px) {
  .edit-toolbar-text span {
    display: none;
  }
}

@media (max-width: 767px) {
  .edit-toolbar {
    top: 8px;
    max-width: calc(100vw - 24px);
    gap: 8px;
  }
}
</style>
