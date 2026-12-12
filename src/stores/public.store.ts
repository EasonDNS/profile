import { defineStore } from 'pinia'
import type { ILangOption, IPublicStateType, ISiteSection, LangKey } from './IStoreType'

/** 支持的语言列表 */
const LANG_LIST: ILangOption[] = [
  {
    key: 'zh',
    name: '简体中文',
    flag: '/assets/images/flags/flag-cn.png'
  },
  {
    key: 'en',
    name: 'English',
    flag: '/assets/images/flags/flag-us.png'
  }
]

const usePublicStore = defineStore('public', {
  state: (): IPublicStateType => ({
    lang: 'zh',
    collapsed: false,
    sidebarOpen: false,
    editMode: false
  }),

  getters: {
    langList: (): ILangOption[] => LANG_LIST,

    /** 当前语言对象（含国旗、显示名） */
    currentLang(state): ILangOption {
      return LANG_LIST.find((item) => item.key === state.lang) ?? LANG_LIST[0]
    },

    /** 取站点名称：中文取 name，英文取 en_name（缺失回退 name） */
    transName: (state) => {
      return (item?: Pick<ISiteSection, 'name' | 'en_name'> | null): string => {
        if (!item) return ''
        return state.lang === 'en' ? item.en_name || item.name : item.name
      }
    }
  },

  actions: {
    setLang(key: LangKey) {
      if (LANG_LIST.some((item) => item.key === key)) {
        this.lang = key
      }
    },

    toggleCollapsed() {
      this.collapsed = !this.collapsed
    },

    setSidebarOpen(open: boolean) {
      this.sidebarOpen = open
    },

    setEditMode(value: boolean) {
      this.editMode = value
    },

    toggleEditMode() {
      this.editMode = !this.editMode
    }
  }
})

export { usePublicStore, LANG_LIST }
