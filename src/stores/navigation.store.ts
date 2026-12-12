import { defineStore } from 'pinia'
import { apiAxios } from '@/services'
import { normalizeSections } from '@/services/navigation'
import {
  applyCardOverrides,
  readCardOrder,
  saveCardOrder,
  saveCardOverride,
  saveCardOverrides,
  sortBySavedOrder
} from '@/utils'
import localSections from '@/assets/data.json'
import type {
  IBreadcrumbItem,
  INavigationStateType,
  ISiteLink,
  ISiteSection
} from './IStoreType'

/** 打包进产物的兜底数据（src/assets/data.json） */
const LOCAL_SECTIONS = localSections as unknown as ISiteSection[]

/** 生成稳定的卡片 uid：数据源只读，编辑/移动/删除都靠它回放 */
const makeLinkUid = (sectionName: string, link: ISiteLink): string =>
  `card:${sectionName}|${link.title}|${link.url}`

/** 分区名 → 路由 slug（接口模式下没有 route 字段时兜底生成） */
const slugify = (value: string): string =>
  (value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'section'

/** 给分区里的每张卡片补上 uid / baseSection，并补上唯一 route（含子分区） */
const ensureSectionMeta = (section: ISiteSection, usedRoutes?: Set<string>) => {
  if (!section.route) {
    const base = slugify(section.en_name || section.name)
    let route = `/nav/${base}`
    let i = 2
    while (usedRoutes?.has(route)) {
      route = `/nav/${base}-${i}`
      i += 1
    }
    section.route = route
  }
  usedRoutes?.add(section.route)

  section.web?.forEach((link) => {
    if (!link.uid) link.uid = makeLinkUid(section.name, link)
    if (!link.baseSection) link.baseSection = section.name
  })
  section.children?.forEach((child) => ensureSectionMeta(child, usedRoutes))
}

/** 递归按 localStorage 里保存的顺序重排分区卡片（含子分区） */
const sortSectionBySavedOrder = (section: ISiteSection) => {
  if (section.web?.length) {
    const order = readCardOrder(section.name)
    if (order?.length) section.web = sortBySavedOrder(section.web, order)
  }
  section.children?.forEach(sortSectionBySavedOrder)
}

const useNavigationStore = defineStore('navigation', {
  state: (): INavigationStateType => ({
    sections: [],
    activeAnchor: '',
    loading: false,
    source: 'local',
    breadcrumb: []
  }),

  getters: {
    /** 所有分区（含子分区）拍平，用于统计/搜索 */
    flatSections(state): ISiteSection[] {
      return state.sections.flatMap((section) =>
        section.children ? [section, ...section.children] : [section]
      )
    },

    /** 按路由地址找分区（左侧菜单 / 面包屑跳转都走这里） */
    sectionByRoute(state: INavigationStateType): (route: string) => ISiteSection | undefined {
      const all: ISiteSection[] = state.sections.flatMap((section: ISiteSection) =>
        section.children ? [section, ...section.children] : [section]
      )
      return (route: string) => all.find((section: ISiteSection) => section.route === route)
    },

    /** 站点总数 */
    siteCount(): number {
      return this.flatSections.reduce((total, section) => total + (section.web?.length ?? 0), 0)
    }
  },

  actions: {
    /**
     * 加载站点数据
     * VITE_USE_API=true 时走后端 koadb 的 GET /navigation。
     * 该接口返回的是 navigation 表的扁平行，需要 normalizeSections 转成分区结构；
     * 接口不可用、返回空数据或格式不符时回退本地 data.json。
     */
    async loadSections() {
      this.loading = true
      try {
        if (import.meta.env.VITE_USE_API === 'true') {
          try {
            const payload = await apiAxios.get<unknown>('/navigation', undefined, {
              silent: true,
              timeout: 3000
            })
            const sections = normalizeSections(payload)
            if (sections.length === 0) {
              throw new Error('接口返回的数据为空或格式不符')
            }
            this.sections = sections
            this.prepareSections()
            this.source = 'api'
            return
          } catch (error) {
            console.warn('[navigation] 接口获取失败，回退到本地数据：', error)
          }
        }
        this.loadLocalSections()
      } finally {
        this.applySavedOrder()
        this.loading = false
      }
    },

    /** 深拷贝本地 data.json（拖拽排序会直接改数组，不能污染 JSON 模块） */
    loadLocalSections() {
      const data = JSON.parse(JSON.stringify(LOCAL_SECTIONS)) as ISiteSection[]
      this.sections = Array.isArray(data) ? data : []
      this.prepareSections()
      this.source = 'local'
    },

    /** 补 uid / baseSection / route，并回放本机保存的编辑、删除、跨分区移动 */
    prepareSections() {
      const usedRoutes = new Set<string>()
      this.sections.forEach((section) => ensureSectionMeta(section, usedRoutes))
      applyCardOverrides(this.sections)
    },

    setActiveAnchor(anchor: string) {
      this.activeAnchor = anchor
    },

    /**
     * 把一个分区压进面包屑轨迹。
     * - 轨迹里已有同一个路由 → 不重复添加（保持原位置，只做高亮）
     * - 与最后一条相同 → 忽略
     * - 超过 maxLength 时丢掉最早的一条
     */
    pushBreadcrumb(section: ISiteSection | undefined, maxLength = 12) {
      if (!section?.route) return

      // 不能重复：已存在就直接返回
      if (this.breadcrumb.some((item) => item.route === section.route)) return

      const last = this.breadcrumb[this.breadcrumb.length - 1]
      if (last?.route === section.route) return

      const item: IBreadcrumbItem = {
        route: section.route,
        name: section.name,
        en_name: section.en_name,
        icon: section.icon
      }
      this.breadcrumb.push(item)
      if (this.breadcrumb.length > maxLength) {
        this.breadcrumb.splice(0, this.breadcrumb.length - maxLength)
      }
    },

    /** 清空面包屑轨迹 */
    clearBreadcrumb() {
      this.breadcrumb = []
    },

    /** 用 localStorage 里保存的顺序重排各分区的卡片（含子分区） */
    applySavedOrder() {
      if (!Array.isArray(this.sections)) {
        this.sections = []
        return
      }
      this.sections.forEach(sortSectionBySavedOrder)
    },

    /** 拖拽排序后写回分区卡片顺序，并持久化（子分区同样支持） */
    updateLinks(sectionName: string, links: ISiteLink[]) {
      const section = this.flatSections.find((item) => item.name === sectionName)
      if (!section) return
      section.web = links

      const patches: Record<string, Parameters<typeof saveCardOverride>[1]> = {}
      links.forEach((link) => {
        if (!link.uid) link.uid = makeLinkUid(sectionName, link)
        if (!link.baseSection) link.baseSection = sectionName
        link.category = sectionName
        // 记录当前所在分区：跨分区移动后刷新页面才能还原
        if (link.uid) patches[link.uid] = { section: sectionName }
      })
      saveCardOverrides(patches)
      saveCardOrder(sectionName, links)
    },

    /** 编辑单张卡片（标题/链接/描述/Logo/所属分区），并写入本机覆盖层 */
    updateCard(
      uid: string,
      patch: Partial<Pick<ISiteLink, 'title' | 'url' | 'desc' | 'logo'>>,
      targetSection?: string
    ) {
      const allSections = this.flatSections
      const source = allSections.find((section) => section.web?.some((link) => link.uid === uid))
      const link = source?.web?.find((item) => item.uid === uid)
      if (!source || !link || !source.web) return false

      Object.assign(link, patch)

      let destination = source
      if (targetSection && targetSection !== source.name) {
        const target = allSections.find(
          (section) =>
            section.name === targetSection &&
            Array.isArray(section.web) &&
            !section.children?.length
        )
        if (target?.web) {
          source.web = source.web.filter((item) => item.uid !== uid)
          target.web.push(link)
          link.category = target.name
          destination = target
        }
      }

      saveCardOverride(uid, {
        title: patch.title,
        url: patch.url,
        desc: patch.desc,
        logo: patch.logo,
        section: destination.name
      })
      saveCardOrder(source.name, source.web)
      if (destination !== source) saveCardOrder(destination.name, destination.web ?? [])
      return true
    },

    /** 删除卡片：仅写本机覆盖层，不改 data.json / 数据库 */
    removeCard(uid: string) {
      const source = this.flatSections.find((section) =>
        section.web?.some((link) => link.uid === uid)
      )
      if (!source?.web) return false

      source.web = source.web.filter((link) => link.uid !== uid)
      saveCardOverride(uid, { deleted: true })
      saveCardOrder(source.name, source.web)
      return true
    }
  }
})

export { useNavigationStore }
