import { createRouter, createWebHashHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'

/**
 * 结构说明：
 *   /                → views/index.vue   外壳（左侧菜单 + 顶栏 + 面包屑 + <router-view>）
 *     ├─ ''          → views/section.vue 默认展示第一个分区
 *     └─ nav/:slug   → views/section.vue 展示 slug 对应分区的内容
 *   /about           → views/about.vue   独立页面
 */
const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('@/views/index.vue'),
    children: [
      {
        path: '',
        name: 'home',
        component: () => import('@/views/section.vue'),
        meta: {
          title: '设计师网址导航',
          description: '收集国内外优秀设计网站、UI设计资源、灵感创意与素材资源'
        }
      },
      {
        path: 'nav/:slug',
        name: 'nav-section',
        component: () => import('@/views/section.vue'),
        props: true,
        meta: {
          title: '设计师网址导航',
          description: '收集国内外优秀设计网站、UI设计资源、灵感创意与素材资源'
        }
      }
    ]
  },
  {
    path: '/about',
    name: 'about',
    component: () => import('@/views/about.vue'),
    meta: {
      title: '关于本站',
      description: '关于 WebStack 设计师网址导航'
    }
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    redirect: '/'
  }
]

const router = createRouter({
  // hash 模式：静态托管在任意子目录都不会 404，不需要服务器 rewrite
  history: createWebHashHistory(),
  routes,
  scrollBehavior(_to, _from, savedPosition) {
    return savedPosition ?? { top: 0 }
  }
})

router.afterEach((to) => {
  const title = to.meta.title as string | undefined
  document.title = title ? `${title} - WebStack.cc` : 'WebStack.cc - 设计师网址导航'
})

export default router
