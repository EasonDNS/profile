import { defineStore } from 'pinia'
import { apiAxios } from '@/services'
import localSections from '@/assets/data.json'
import type { INavigationStateType, ISiteSection } from './IStoreType'

/** 打包进产物的兜底数据（src/assets/data.json） */
const LOCAL_SECTIONS = localSections as unknown as ISiteSection[]

const useNavigationStore = defineStore('navigation', {
  state: (): INavigationStateType => ({
    sections: [],
    activeAnchor: '',
    loading: false,
    source: 'local'
  }),

  getters: {
    /** 所有分区（含子分区）拍平，用于统计/搜索 */
    flatSections(state): ISiteSection[] {
      return state.sections.flatMap((section) =>
        section.children ? [section, ...section.children] : [section]
      )
    },

    /** 站点总数 */
    siteCount(): number {
      return this.flatSections.reduce((total, section) => total + (section.web?.length ?? 0), 0)
    }
  },

  actions: {
    /**
     * 加载站点数据
     * VITE_USE_API=true 时走后端接口（axios），失败或未开启时回退本地 data.json
     */
    async loadSections() {
      this.loading = true
      try {
        if (import.meta.env.VITE_USE_API === 'true') {
          this.sections = await apiAxios.get<ISiteSection[]>('/navigation')
          this.source = 'api'
        } else {
          this.sections = LOCAL_SECTIONS
          this.source = 'local'
        }
      } catch (error) {
        console.warn('[navigation] 接口获取失败，回退到本地数据：', error)
        this.sections = LOCAL_SECTIONS
        this.source = 'local'
      } finally {
        this.loading = false
      }
    },

    setActiveAnchor(anchor: string) {
      this.activeAnchor = anchor
    }
  }
})

export { useNavigationStore }
