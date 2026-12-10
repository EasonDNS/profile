// ------------------------------------------------------------------
// 站点数据
// ------------------------------------------------------------------
interface ISiteLink {
  url: string
  logo: string
  title: string
  desc: string
}

interface ISiteSection {
  name: string
  en_name: string
  icon: string
  web?: ISiteLink[]
  children?: ISiteSection[]
}

// ------------------------------------------------------------------
// 语言
// ------------------------------------------------------------------
type LangKey = 'zh' | 'en'

interface ILangOption {
  key: LangKey
  name: string
  flag: string
}

// ------------------------------------------------------------------
// public store
// ------------------------------------------------------------------
interface IPublicStateType {
  /** 当前语言 */
  lang: LangKey
  /** 桌面端侧边栏是否折叠 */
  collapsed: boolean
  /** 移动端侧边栏抽屉是否打开 */
  sidebarOpen: boolean
}

// ------------------------------------------------------------------
// navigation store
// ------------------------------------------------------------------
type DataSource = 'local' | 'api'

interface INavigationStateType {
  /** 全部站点分区 */
  sections: ISiteSection[]
  /** 当前高亮的侧边栏锚点 */
  activeAnchor: string
  loading: boolean
  /** 数据来源：本地 data.json 或后端接口 */
  source: DataSource
}

// ------------------------------------------------------------------
// 接口返回结构
// ------------------------------------------------------------------
interface IResponseType<T = unknown> {
  code: number
  message: string
  data: T
}

export type {
  ISiteLink,
  ISiteSection,
  LangKey,
  ILangOption,
  IPublicStateType,
  INavigationStateType,
  DataSource,
  IResponseType
}
