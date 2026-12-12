import { ref, type Ref } from 'vue'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Flip } from 'gsap/Flip'

// 插件只注册一次
gsap.registerPlugin(ScrollTrigger, Flip)

// 开发环境挂到 window，便于排查滚动触发器
if (import.meta.env.DEV) {
  ;(window as unknown as Record<string, unknown>).__gsap = gsap
  ;(window as unknown as Record<string, unknown>).__ST = ScrollTrigger
}

type Timeline = gsap.core.Timeline
type TweenVars = gsap.TweenVars
type TimelineVars = gsap.TimelineVars

/**
 * GSAP 动画组合式函数
 * 统一收口：时间线管理、滚动触发、销毁清理
 */
export function useGsap() {
  const timelines = ref<Map<string, Timeline>>(new Map())

  const resolveElement = (
    target: string | HTMLElement | Ref<HTMLElement | null | undefined>
  ): HTMLElement | null => {
    if (typeof target === 'string') return document.querySelector<HTMLElement>(target)
    if (target instanceof HTMLElement) return target
    return target.value ?? null
  }

  /** 淡入上移 */
  const fadeIn = (
    target: string | HTMLElement | Ref<HTMLElement | null | undefined>,
    options?: TweenVars
  ) => {
    const element = resolveElement(target)
    if (!element) return

    return gsap.fromTo(
      element,
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out', ...options }
    )
  }

  /** 子元素逐个淡入 */
  const staggerChildren = (selector: string, options?: TweenVars) => {
    const elements = document.querySelectorAll<HTMLElement>(selector)
    if (!elements.length) return

    return gsap.from(elements, {
      opacity: 0,
      y: 30,
      stagger: 0.1,
      duration: 0.6,
      ease: 'power2.out',
      ...options
    })
  }

  /** 创建具名时间线 */
  const createTimeline = (name: string, options?: TimelineVars) => {
    const tl = gsap.timeline(options)
    timelines.value.set(name, tl)
    return tl
  }

  const getTimeline = (name: string) => timelines.value.get(name)

  const killTimeline = (name: string) => {
    const tl = timelines.value.get(name)
    if (tl) {
      tl.kill()
      timelines.value.delete(name)
    }
  }

  /**
   * 滚动进入视口时逐个显现（支持自定义滚动容器）
   * @param selector 目标元素选择器
   * @param scroller 滚动容器（元素或选择器），默认 window
   * @note ScrollTrigger.batch 的 scroller 必须是 DOM 元素，传字符串会抛
   *       "Cannot read properties of undefined (reading '_gsap')"
   */
  const scrollReveal = (selector: string, scroller?: string | HTMLElement | null) => {
    const targets = document.querySelectorAll<HTMLElement>(selector)
    if (!targets.length) return

    const scrollerEl =
      typeof scroller === 'string'
        ? document.querySelector<HTMLElement>(scroller)
        : (scroller ?? undefined)

    gsap.set(targets, { opacity: 0, y: 24 })

    try {
      return ScrollTrigger.batch(targets, {
        scroller: scrollerEl,
        start: 'top 92%',
        once: true,
        onEnter: (batch) =>
          gsap.to(batch, {
            opacity: 1,
            y: 0,
            duration: 0.5,
            stagger: 0.06,
            overwrite: true,
            clearProps: 'transform,opacity'
          })
      })
    } catch (error) {
      // 兜底：动画初始化失败也不能让内容不可见
      console.warn('[useGsap] scrollReveal 初始化失败，已恢复默认可见状态：', error)
      gsap.set(targets, { clearProps: 'all' })
    }
  }

  /** 单元素滚动视差 */
  const parallax = (selector: string, strength = 50, scroller?: string | HTMLElement | null) => {
    const element = document.querySelector<HTMLElement>(selector)
    if (!element) return

    const scrollerEl =
      typeof scroller === 'string'
        ? document.querySelector<HTMLElement>(scroller)
        : (scroller ?? undefined)

    return ScrollTrigger.create({
      trigger: element,
      scroller: scrollerEl,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: (self) => {
        gsap.set(element, { y: (1 - self.progress) * strength })
      }
    })
  }

  /**
   * 记录一组元素的当前布局（FLIP 的 First 阶段）
   * 元素重排后调用 flipFrom()，即可得到位置 + 尺寸平滑过渡的动画
   */
  const flipState = (targets: Element[] | string) => {
    return Flip.getState(targets)
  }

  /** 播放 FLIP 动画（Last / Invert / Play） */
  const flipFrom = (state: Flip.FlipState, vars?: Flip.FromToVars) => {
    return Flip.from(state, {
      duration: 0.45,
      ease: 'power3.out',
      absolute: true,
      scale: true,
      ...vars
    })
  }

  /** 清理全部动画与滚动触发器 */
  const killAll = () => {
    timelines.value.forEach((tl) => tl.kill())
    timelines.value.clear()
    ScrollTrigger.getAll().forEach((st) => st.kill())
  }

  return {
    fadeIn,
    staggerChildren,
    createTimeline,
    getTimeline,
    killTimeline,
    scrollReveal,
    parallax,
    flipState,
    flipFrom,
    killAll
  }
}
