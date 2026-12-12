import type { ISiteLink, ISiteSection } from '@/stores/IStoreType'

/**
 * koadb `GET /navigation` 的扁平行结构（img 项目与本站共用同一张 navigation 表）。
 * 字段和数据库表一致：category 用来分组，ids 用来排序，imgUrl 是 logo。
 */
interface IApiNavigationRow {
  id?: number | string
  ids?: number | string
  name?: string
  en_name?: string
  icon?: string
  url?: string
  imgUrl?: string
  category?: string
  desc?: string
}

const UNCATEGORIZED = '未分类'
const UNCATEGORIZED_EN = 'Uncategorized'
const DEFAULT_ICON = 'linecons-star'

/** 接口里的 ids 可能是数字/字符串/空值，统一转成可比较的数字；缺失的排最后 */
const orderOf = (value: number | string | undefined): number => {
  if (value === undefined || value === null || value === '') return Number.MAX_SAFE_INTEGER
  const num = Number(value)
  return Number.isFinite(num) ? num : Number.MAX_SAFE_INTEGER
}

const normalizeText = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

const isSection = (value: unknown): value is ISiteSection =>
  typeof value === 'object' && value !== null && Array.isArray((value as ISiteSection).web)

/** 已经是分区结构时（未来后端可直接返回），递归补齐缺省字段 */
const cloneSection = (section: ISiteSection): ISiteSection => ({
  ...section,
  en_name: section.en_name || section.name,
  icon: section.icon || DEFAULT_ICON,
  // 有 children 但没有 web 时必须保持 undefined，否则 index.vue 的 v-if="item.web" 会吃掉子分区
  web: Array.isArray(section.web) ? section.web.map((link) => ({ ...link })) : undefined,
  children: Array.isArray(section.children) ? section.children.map(cloneSection) : undefined
})

const toLink = (row: IApiNavigationRow): ISiteLink => ({
  title: normalizeText(row.name) || normalizeText(row.url) || '未命名',
  url: normalizeText(row.url),
  logo: normalizeText(row.imgUrl),
  desc: normalizeText(row.desc),
  id: row.id,
  ids: row.ids,
  category: normalizeText(row.category) || undefined
})

/**
 * 把 koadb 的扁平 navigation 行转换成分区结构：
 * category -> section.name，ids -> 排序，imgUrl -> logo。
 * 无 category 的行归到「未分类」，无 url 的行直接丢弃。
 */
const normalizeSections = (payload: unknown): ISiteSection[] => {
  if (!Array.isArray(payload) || payload.length === 0) return []

  if (payload.some(isSection)) {
    return (payload as ISiteSection[])
      .filter((section) => section && typeof section.name === 'string')
      .map(cloneSection)
  }

  const rows = payload.filter(
    (row): row is IApiNavigationRow => typeof row === 'object' && row !== null
  )
  if (rows.length === 0) return []

  // 先按全局 ids 排序，保证分区首次出现的顺序和卡片顺序都稳定
  const ordered = rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => orderOf(a.row.ids) - orderOf(b.row.ids) || a.index - b.index)

  const groups = new Map<string, ISiteSection>()

  for (const { row } of ordered) {
    const name = normalizeText(row.category) || UNCATEGORIZED
    let section = groups.get(name)
    if (!section) {
      section = {
        name,
        en_name: normalizeText(row.en_name) || (name === UNCATEGORIZED ? UNCATEGORIZED_EN : name),
        icon: normalizeText(row.icon) || DEFAULT_ICON,
        web: []
      }
      groups.set(name, section)
    }

    const link = toLink(row)
    if (link.url) section.web?.push(link)
  }

  return [...groups.values()].filter((section) => (section.web?.length ?? 0) > 0)
}

export { normalizeSections }
export type { IApiNavigationRow }
