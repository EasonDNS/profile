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
      <el-main v-loading="loading" class="main-content">
        <template v-for="(item, idx) in sections" :key="`sec-${idx}`">
          <WebItem v-if="item.web" :item="item" />
          <template v-else>
            <WebItem
              v-for="(subItem, subIdx) in item.children"
              :key="`sec-${idx}-${subIdx}`"
              :item="subItem"
            />
          </template>
        </template>

        <SiteFooter />
      </el-main>
    </el-container>

    <el-backtop :right="24" :bottom="24" />
  </el-container>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import WebItem from '@/components/WebItem.vue'
import SiteFooter from '@/components/Footer.vue'
import { useNavigationStore, usePublicStore } from '@/stores'
import { useGsap } from '@/composables/useGsap'
import type { LangKey } from '@/stores/IStoreType'

defineOptions({ name: 'Index' })

const navStore = useNavigationStore()
const publicStore = usePublicStore()

const { sections, activeAnchor, loading, source } = storeToRefs(navStore)
const { collapsed, sidebarOpen, currentLang, langList } = storeToRefs(publicStore)
const { transName } = publicStore

const router = useRouter()
const route = useRoute()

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
  handleResize()

  await navStore.loadSections()
  await nextTick()
  initAnimation()
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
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
</style>
