<template>
  <el-container ref="layoutRef" class="layout">
    <!-- 左侧导航 -->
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
          :default-active="route.path"
          background-color="#1b1e24"
          text-color="#9aa2ab"
          active-text-color="#ffffff"
          @select="handleSelect"
        >
          <template v-for="(menu, idx) in sections" :key="`menu-${idx}`">
            <!-- 只有子分类、自己没有卡片的：折叠组 -->
            <el-sub-menu
              v-if="menu.children?.length && !menu.web?.length"
              :index="`group-${idx}`"
            >
              <template #title>
                <i :class="menu.icon"></i>
                <span>{{ transName(menu) }}</span>
              </template>
              <el-menu-item
                v-for="(child, subIdx) in menu.children"
                :key="`sub-${idx}-${subIdx}`"
                :index="child.route || `child-${idx}-${subIdx}`"
              >
                {{ transName(child) }}
              </el-menu-item>
            </el-sub-menu>

            <!-- 自身可跳转的菜单项，子分区跟在下面（缩进） -->
            <template v-else>
              <el-menu-item :index="menu.route || `top-${idx}`">
                <i :class="menu.icon"></i>
                <template #title>{{ transName(menu) }}</template>
              </el-menu-item>
              <el-menu-item
                v-for="(child, subIdx) in menu.children"
                :key="`flat-${idx}-${subIdx}`"
                class="is-sub-item"
                :index="child.route || `child-${idx}-${subIdx}`"
              >
                <span class="sub-dash"></span>
                <template #title>{{ transName(child) }}</template>
              </el-menu-item>
            </template>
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
      <!-- 顶栏（结构保持原样） -->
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

      <!-- 面包屑导航：选中左侧菜单后在这条轨迹上累积 -->
      <NavBreadcrumb ref="breadcrumbRef" />

      <!-- 内容区：当前选中菜单的视图 -->
      <el-main
        v-loading="loading"
        class="main-content"
        :class="{ 'is-editing': editMode }"
        @contextmenu.prevent="enterEditMode"
      >
        <router-view v-slot="{ Component }">
          <transition name="section-fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </el-main>
    </el-container>

    <el-backtop :right="24" :bottom="24" />

    <!-- 编辑模式工具条 -->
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
  </el-container>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import NavBreadcrumb from '@/components/NavBreadcrumb.vue'
import { useNavigationStore, usePublicStore } from '@/stores'
import type { LangKey } from '@/stores/IStoreType'

defineOptions({ name: 'LayoutShell' })

const navStore = useNavigationStore()
const publicStore = usePublicStore()

const { sections, loading, source } = storeToRefs(navStore)
const { collapsed, sidebarOpen, currentLang, langList, editMode } = storeToRefs(publicStore)
const { transName } = publicStore

const router = useRouter()
const route = useRoute()

const breadcrumbRef = ref<InstanceType<typeof NavBreadcrumb> | null>(null)

const enterEditMode = () => {
  publicStore.setEditMode(true)
}

const exitEditMode = () => {
  publicStore.setEditMode(false)
}

const onKeydown = (event: KeyboardEvent) => {
  if (event.key !== 'Escape') return
  if (editMode.value) exitEditMode()
}

type RootRef = HTMLElement | { $el: HTMLElement }

const layoutRef = ref<RootRef | null>(null)

/** ref 挂在 el-container 上拿到的是组件实例，gsap.context 需要真实 DOM */
const rootEl = computed<HTMLElement | null>(() => {
  const el = layoutRef.value
  if (!el) return null
  return el instanceof HTMLElement ? el : (el.$el ?? null)
})

let ctx: ReturnType<typeof gsap.context> | null = null

/** 首屏入场：侧边栏滑入 → 顶栏落下 → 面包屑 → 菜单项错落淡入 */
const initAnimation = () => {
  const scope = rootEl.value
  if (!scope) return

  ctx = gsap.context(() => {
    const tl = gsap.timeline({ defaults: { ease: 'power2.out' } })
    tl.from('.sidebar', { xPercent: -100, duration: 0.55, clearProps: 'transform' })
      .from('.topbar', { y: -24, opacity: 0, duration: 0.45 }, '-=0.25')
      .from('.nav-breadcrumb', { y: -12, opacity: 0, duration: 0.35 }, '-=0.2')
      .from(
        '.sidebar-menu .el-menu-item, .sidebar-menu .el-sub-menu__title',
        { opacity: 0, x: -14, duration: 0.3, stagger: 0.04 },
        '-=0.2'
      )
  }, scope)

  ScrollTrigger.refresh()
}

/** 菜单点击：跳路由（面包屑由路由 watch 统一压入） */
const handleSelect = (index: string) => {
  publicStore.setSidebarOpen(false)
  if (!index.startsWith('/')) return
  if (route.path !== index) router.push(index)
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
  const first = navStore.sections[0]?.route
  if (first && route.path !== first) {
    router.push(first)
    return
  }
  document.querySelector('.main-content')?.scrollTo({ top: 0, behavior: 'smooth' })
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

/** 路由变化 → 把对应分区压进面包屑（面包屑自己播入场动画） */
watch(
  () => route.path,
  async (path) => {
    await nextTick()
    const matched = navStore.sectionByRoute(path)
    if (matched) navStore.pushBreadcrumb(matched)
    ScrollTrigger.refresh()
  },
  { immediate: true }
)

/** 切换语言时卡片轻微错落淡入 */
watch(
  () => publicStore.lang,
  async () => {
    await nextTick()
    gsap.fromTo(
      '.site-card',
      { opacity: 0.15 },
      { opacity: 1, duration: 0.3, stagger: 0.002, overwrite: true }
    )
  }
)

onMounted(async () => {
  window.addEventListener('resize', handleResize)
  window.addEventListener('keydown', onKeydown)
  handleResize()

  await navStore.loadSections()
  await nextTick()

  // 首次进入：把第一个分区写进面包屑
  const first = navStore.sections[0]
  if (first?.route && route.path === '/') {
    navStore.pushBreadcrumb(first)
  }
  initAnimation()
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('keydown', onKeydown)
  publicStore.setEditMode(false)
  ctx?.revert()
})
</script>

<style scoped>
.page-title {
  font-size: 15px;
  font-weight: 600;
  color: #5c6b77;
}

/* 子菜单项缩进提示 */
.sidebar-menu .is-sub-item {
  padding-left: 38px !important;
  font-size: 13px;
}

.sub-dash {
  display: inline-block;
  width: 8px;
  height: 1px;
  margin-right: 8px;
  background: rgba(154, 162, 171, 0.5);
  vertical-align: middle;
}

/* 视图切换过渡 */
.section-fade-enter-active,
.section-fade-leave-active {
  transition:
    opacity 0.22s ease,
    transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}

.section-fade-enter-from {
  opacity: 0;
  transform: translateY(10px);
}

.section-fade-leave-to {
  opacity: 0;
  transform: translateY(-6px);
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
