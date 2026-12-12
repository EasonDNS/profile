import { gsap } from 'gsap'

/**
 * 点中卡片时的「圆形跟随鼠标」动画。
 *
 * 流程：
 *   1. 在卡片原来的位置生成一个与卡片同尺寸的浮层
 *   2. 缩放 + 圆角过渡成圆形，圆心精确落在鼠标点上（鼠标始终在正中间）
 *   3. 短暂跟随鼠标移动（gsap.quickTo，带阻尼，比直接 set 更顺滑）
 *   4. 沿右上方向飞走、旋转、溶解
 *
 * 全程 pointer-events: none，不影响页面其它交互。
 */

export interface ICursorOrbOptions {
  /** 被点击卡片的矩形（起点） */
  fromRect: DOMRect
  /** 鼠标点击坐标（圆心落点） */
  x: number
  y: number
  /** 圆里显示的文字，一般是站点首字 */
  label?: string
  /** 跟随鼠标的时长（毫秒） */
  followDuration?: number
}

const ORB_CLASS = 'cursor-orb'
const ORB_SIZE = 66

/** 用户系统开了「减少动态效果」就只做一次轻微脉冲 */
const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

export function playCursorOrb(options: ICursorOrbOptions): void {
  const { fromRect, x, y, label, followDuration = 620 } = options

  if (typeof document === 'undefined') return

  // 同一个时刻只留一个圆形，避免连点时堆叠
  document.querySelectorAll(`.${ORB_CLASS}`).forEach((el) => el.remove())

  const orb = document.createElement('div')
  orb.className = ORB_CLASS

  const text = document.createElement('span')
  text.className = 'cursor-orb-label'
  text.textContent = (label ?? '').slice(0, 1).toUpperCase()
  orb.appendChild(text)

  const ring = document.createElement('span')
  ring.className = 'cursor-orb-ring'
  orb.appendChild(ring)

  document.body.appendChild(orb)

  if (prefersReducedMotion()) {
    gsap.set(orb, {
      width: 40,
      height: 40,
      x: x - 20,
      y: y - 20,
      borderRadius: '50%',
      opacity: 0
    })
    gsap.to(orb, { opacity: 0.9, duration: 0.15, yoyo: true, repeat: 1, onComplete: () => orb.remove() })
    return
  }

  // 1. 起点：与卡片完全重合
  gsap.set(orb, {
    position: 'fixed',
    left: 0,
    top: 0,
    width: fromRect.width,
    height: fromRect.height,
    x: fromRect.left,
    y: fromRect.top,
    borderRadius: 14,
    opacity: 0.95,
    scale: 1,
    rotate: 0,
    transformOrigin: 'center center'
  })

  const follow = { x, y }
  let following = true
  let quickX: ((value: number) => void) | null = null
  let quickY: ((value: number) => void) | null = null

  const onMouseMove = (event: MouseEvent) => {
    if (!following) return
    follow.x = event.clientX
    follow.y = event.clientY
    quickX?.(follow.x - ORB_SIZE / 2)
    quickY?.(follow.y - ORB_SIZE / 2)
  }

  // 2. 卡片 → 圆形，圆心对准鼠标
  gsap.to(orb, {
    width: ORB_SIZE,
    height: ORB_SIZE,
    borderRadius: '50%',
    x: x - ORB_SIZE / 2,
    y: y - ORB_SIZE / 2,
    duration: 0.44,
    ease: 'power3.inOut',
    onComplete: () => {
      // 3. 跟随鼠标
      quickX = gsap.quickTo(orb, 'x', { duration: 0.32, ease: 'power3.out' })
      quickY = gsap.quickTo(orb, 'y', { duration: 0.32, ease: 'power3.out' })
      window.addEventListener('mousemove', onMouseMove, { passive: true })

      gsap.fromTo(
        orb,
        { boxShadow: '0 0 0 0 rgba(94, 231, 255, 0.55)' },
        {
          boxShadow: '0 0 0 22px rgba(94, 231, 255, 0)',
          duration: 0.9,
          repeat: 1,
          ease: 'power2.out'
        }
      )

      window.setTimeout(() => {
        following = false
        window.removeEventListener('mousemove', onMouseMove)
        // 4. 飞走 + 溶解
        gsap.to(orb, {
          x: window.innerWidth + 90,
          y: -110,
          scale: 0.28,
          rotate: 260,
          opacity: 0,
          duration: 0.62,
          ease: 'power2.in',
          onComplete: () => orb.remove()
        })
      }, followDuration)
    }
  })
}

export default playCursorOrb
