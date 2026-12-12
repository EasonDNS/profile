import { vi } from 'vitest'

/** jsdom 缺的一批浏览器 API，补齐后才能跑组件与 GSAP */

if (!window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    })
  })
}

// window.open 在 jsdom 里会抛 "Not implemented"
Object.defineProperty(window, 'open', { writable: true, value: vi.fn(() => null) })

class FakeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return []
  }
}

// @ts-expect-error jsdom 环境补丁
window.ResizeObserver = window.ResizeObserver ?? FakeObserver
// @ts-expect-error jsdom 环境补丁
window.IntersectionObserver = window.IntersectionObserver ?? FakeObserver
// @ts-expect-error jsdom 环境补丁
global.ResizeObserver = global.ResizeObserver ?? FakeObserver
// @ts-expect-error jsdom 环境补丁
global.IntersectionObserver = global.IntersectionObserver ?? FakeObserver

Element.prototype.scrollIntoView = Element.prototype.scrollIntoView ?? vi.fn()
// @ts-expect-error jsdom 环境补丁
Element.prototype.scrollTo = Element.prototype.scrollTo ?? vi.fn()
window.scrollTo = window.scrollTo ?? (vi.fn() as unknown as typeof window.scrollTo)

// GSAP 在 jsdom 里拿不到真实布局，关掉警告噪音
const originalWarn = console.warn
console.warn = (...args: unknown[]) => {
  const text = String(args[0] ?? '')
  if (text.includes('GSAP') || text.includes('[useGsap]')) return
  originalWarn(...args)
}
