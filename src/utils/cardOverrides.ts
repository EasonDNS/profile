import type { ISiteLink, ISiteSection } from '@/stores/IStoreType'

/**
 * 卡片编辑覆盖层
 * 数据源（data.json / koadb）是只读的，编辑、删除、跨分区移动都记在 localStorage，
 * 加载后按 uid 回放，避免直接改 JSON 模块或依赖后端写接口。
 */
interface ICardOverride {
  title?: string
  url?: string
  desc?: string
  logo?: string
  /** 被移动到的新分区名 */
  section?: string
  /** 软删除标记 */
  deleted?: boolean
}

type CardOverrideMap = Record<string, ICardOverride>

const STORAGE_KEY = 'webstack:card-overrides'

const readMap = (): CardOverrideMap => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as CardOverrideMap) : {}
  } catch {
    return {}
  }
}

const writeMap = (map: CardOverrideMap) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  } catch {
    /* 隐私模式 / 容量满：忽略即可，不影响本次页面 */
  }
}

/** 批量保存覆盖字段，只读写一次 localStorage */
const saveCardOverrides = (entries: Record<string, ICardOverride>) => {
  const map = readMap()
  let changed = false

  Object.entries(entries).forEach(([uid, patch]) => {
    if (!uid) return
    const next: ICardOverride = { ...map[uid] }
    Object.entries(patch).forEach(([key, value]) => {
      if (value === undefined) return
      if (key === 'deleted' && value === false) {
        delete next.deleted
        return
      }
      next[key as keyof ICardOverride] = value
    })
    map[uid] = next
    changed = true
  })

  if (changed) writeMap(map)
}

/** 保存单张卡片的覆盖字段；undefined 字段不会写进去 */
const saveCardOverride = (uid: string, patch: ICardOverride) => {
  if (!uid) return
  saveCardOverrides({ [uid]: patch })
}

const collectSections = (sections: ISiteSection[], result: ISiteSection[] = []) => {
  sections.forEach((section) => {
    result.push(section)
    if (section.children?.length) collectSections(section.children, result)
  })
  return result
}

/**
 * 把 localStorage 里的覆盖应用到分区数据：
 * 先改字段/软删除，再处理跨分区移动，最后由 store 统一重排顺序。
 */
const applyCardOverrides = (sections: ISiteSection[]) => {
  const overrides = readMap()
  const allSections = collectSections(sections)

  const moves: Array<{ link: ISiteLink; source: ISiteSection; targetName: string }> = []

  allSections.forEach((section) => {
    if (!Array.isArray(section.web)) return

    section.web = section.web.filter((link) => {
      const override = link.uid ? overrides[link.uid] : undefined
      if (!override) return true
      if (override.deleted) return false

      if (override.title !== undefined) link.title = override.title
      if (override.url !== undefined) link.url = override.url
      if (override.desc !== undefined) link.desc = override.desc
      if (override.logo !== undefined) link.logo = override.logo

      if (override.section && override.section !== section.name) {
        moves.push({ link, source: section, targetName: override.section })
      }
      return true
    })
  })

  moves.forEach(({ link, source, targetName }) => {
    const target = allSections.find(
      (section) => section.name === targetName && !section.children?.length
    )
    if (!target || target === source) return

    const index = source.web?.indexOf(link) ?? -1
    if (index >= 0) source.web!.splice(index, 1)

    if (!Array.isArray(target.web)) target.web = []
    target.web.push(link)
    link.category = targetName
  })
}

export { applyCardOverrides, saveCardOverride, saveCardOverrides }
export type { ICardOverride }
