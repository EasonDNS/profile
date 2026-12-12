// ------------------------------------------------------------------
// 站点数据
// ------------------------------------------------------------------
interface ISiteLink {
  url: string
  logo: string
  title: string
  desc: string
  /** 后端 navigation 表的行 id（接口模式下用于回写排序） */
  id?: number | string
  /** 后端 navigation 表的全局排序值 */
  ids?: number | string
  /** 所属分区（接口模式下来自 category） */
  category?: string
  /** 本地稳定标识：用于保存编辑/删除/跨分区覆盖，由分区名 + title + url 生成 */
  uid?: string
  /** 首次加载时所在的分区，用于判断是否被跨分区移动 */
  baseSection?: string
}

interface ISiteSection {
  name: string
  en_name: string
  icon: string
  /** 该菜单唯一的路由地址，如 /nav/recommended（左侧菜单、面包屑都靠它跳转） */
  route?: string
  web?: ISiteLink[]
  children?: ISiteSection[]
}

/** 面包屑条目：记录用户依次点过的菜单 */
interface IBreadcrumbItem {
  /** 唯一路由地址 */
  route: string
  name: string
  en_name: string
  icon?: string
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
  /** 卡片编辑模式（右键进入：抖动、可点击编辑） */
  editMode: boolean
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
  /** 面包屑轨迹：用户点过的菜单按顺序累积 */
  breadcrumb: IBreadcrumbItem[]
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
  IBreadcrumbItem,
  LangKey,
  ILangOption,
  IPublicStateType,
  INavigationStateType,
  DataSource,
  IResponseType
}
