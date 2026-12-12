import type { ISiteLink } from '@/stores/IStoreType'

/** 卡片顺序在 localStorage 里的存储结构：{ 分区名: [卡片 key, ...] } */
type CardOrderMap = Record<string, string[]>

const STORAGE_KEY = 'webstack:card-order'

/** 卡片唯一 key（title + url，避免同名站点冲突） */
export const cardKey = (link: ISiteLink): string => `${link.title}__${link.url}`

const readMap = (): CardOrderMap => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as CardOrderMap) : {}
  } catch {
    return {}
  }
}

const writeMap = (map: CardOrderMap) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  } catch {
    /* 隐私模式 / 容量满：忽略即可，不影响页面 */
  }
}

/** 读取某个分区保存的顺序 */
export const readCardOrder = (sectionName: string): string[] | null => {
  return readMap()[sectionName] ?? null
}

/** 保存某个分区的顺序 */
export const saveCardOrder = (sectionName: string, links: ISiteLink[]) => {
  const map = readMap()
  map[sectionName] = links.map(cardKey)
  writeMap(map)
}

/** 按保存的 key 顺序重排（未记录的卡片保持原相对顺序，排在后面） */
export const sortBySavedOrder = (links: ISiteLink[], order: string[]): ISiteLink[] => {
  const weight = new Map(order.map((key, index) => [key, index]))
  return [...links].sort((a, b) => {
    const wa = weight.get(cardKey(a)) ?? Number.MAX_SAFE_INTEGER
    const wb = weight.get(cardKey(b)) ?? Number.MAX_SAFE_INTEGER
    return wa - wb
  })
}
