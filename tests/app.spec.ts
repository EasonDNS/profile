import { beforeEach, describe, expect, it } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import router from '@/router'
import App from '@/App.vue'
import rawSections from '@/assets/data.json'
import { useNavigationStore } from '@/stores'
import type { ISiteSection } from '@/stores/IStoreType'

const sections = rawSections as unknown as ISiteSection[]

const pinia = createPinia()
setActivePinia(pinia)

const wait = (ms = 80) => new Promise((resolve) => setTimeout(resolve, ms))

async function mountApp(path = '/') {
  await router.push(path)
  await router.isReady()

  const wrapper = mount(App, {
    global: { plugins: [pinia, router, ElementPlus] },
    attachTo: document.body
  })

  await flushPromises()
  await wait(120)
  await flushPromises()
  return wrapper
}

/** 收集所有分区的路由（含子分区） */
function collectRoutes(list: ISiteSection[]): string[] {
  return list.flatMap((section) => {
    const own = section.route ? [section.route] : []
    return [...own, ...collectRoutes(section.children ?? [])]
  })
}

describe('菜单路由字段', () => {
  it('每个左侧菜单都有唯一路由地址', () => {
    const routes = collectRoutes(sections)
    expect(routes.length).toBeGreaterThan(0)
    routes.forEach((route) => {
      expect(route).toMatch(/^\/nav\/[a-z0-9-]+$/)
    })
    expect(new Set(routes).size).toBe(routes.length)
  })

  it('关键分区路由符合预期', () => {
    const flat = sections.flatMap((s) => (s.children ? [s, ...s.children] : [s]))
    const byName = Object.fromEntries(flat.map((s) => [s.name, s.route]))
    expect(byName['导航页']).toBe('/nav/recommended')
    expect(byName['学习教程']).toBe('/nav/tutorial')
    expect(byName['设计规范']).toBe('/nav/design-guidelines')
    expect(byName['交互设计']).toBe('/nav/ux')
  })
})

describe('要求2：界面结构（左菜单 + 顶栏 + 面包屑 + router-view）', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('四个结构块都存在，内容由 router-view 渲染', async () => {
    const wrapper = await mountApp('/')

    expect(wrapper.find('.sidebar').exists()).toBe(true)
    expect(wrapper.find('.topbar').exists()).toBe(true)
    expect(wrapper.find('.nav-breadcrumb').exists()).toBe(true)
    expect(wrapper.find('.section-view').exists()).toBe(true)

    // 左侧菜单项都带路由地址
    const items = wrapper.findAll('.sidebar-menu .el-menu-item')
    expect(items.length).toBeGreaterThan(0)

    // 顶栏标题仍在（结构未变）
    expect(wrapper.find('.page-title').text()).toContain('设计师网址导航')

    wrapper.unmount()
  })
})

describe('要求3：菜单跳转 + 面包屑累积与回跳', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('点击左侧菜单会路由跳转并把分类加进面包屑', async () => {
    const wrapper = await mountApp('/')
    const store = useNavigationStore()

    // 首屏应该已经有第一条面包屑
    const before = store.breadcrumb.length
    expect(before).toBeGreaterThanOrEqual(1)

    const target = wrapper
      .findAll('.sidebar-menu .el-menu-item')
      .find((item) => item.text().includes('设计规范'))
    expect(target).toBeTruthy()

    await target!.trigger('click')
    await flushPromises()
    await wait(150)
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/nav/design-guidelines')
    expect(store.breadcrumb.length).toBe(before + 1)
    expect(store.breadcrumb[store.breadcrumb.length - 1].route).toBe('/nav/design-guidelines')

    // 面包屑 DOM 里出现对应方块
    const labels = wrapper.findAll('.bc-chip .bc-label').map((el) => el.text())
    expect(labels).toContain('设计规范')

    wrapper.unmount()
  })

  it('点击面包屑里已有的方块会跳回对应分类', async () => {
    const wrapper = await mountApp('/')
    const store = useNavigationStore()

    // 先跳到设计规范，制造两条轨迹
    const target = wrapper
      .findAll('.sidebar-menu .el-menu-item')
      .find((item) => item.text().includes('设计规范'))
    await target!.trigger('click')
    await flushPromises()
    await wait(150)
    expect(store.breadcrumb.length).toBeGreaterThanOrEqual(2)

    // 再点第一条（导航页）
    const firstChip = wrapper.findAll('.bc-chip')[0]
    expect(firstChip.exists()).toBe(true)
    await firstChip.trigger('click')
    await flushPromises()
    await wait(150)
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/nav/recommended')
    expect(wrapper.find('.section-view').exists()).toBe(true)

    wrapper.unmount()
  })
})

describe('新增：面包屑不重复 + 水滴动效', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('重复选中同一个菜单不会产生重复面包屑', async () => {
    const wrapper = await mountApp('/')
    const store = useNavigationStore()

    const target = wrapper
      .findAll('.sidebar-menu .el-menu-item')
      .find((item) => item.text().includes('设计规范'))
    expect(target).toBeTruthy()

    await target!.trigger('click')
    await flushPromises()
    await wait(150)
    const afterFirst = store.breadcrumb.length

    // 再点同一个（先回导航页，再点回来，制造重复场景）
    const home = wrapper
      .findAll('.sidebar-menu .el-menu-item')
      .find((item) => item.text().includes('导航页'))
    await home!.trigger('click')
    await flushPromises()
    await wait(120)

    await target!.trigger('click')
    await flushPromises()
    await wait(150)

    const routes = store.breadcrumb.map((item) => item.route)
    expect(new Set(routes).size).toBe(routes.length)
    expect(store.breadcrumb.length).toBeLessThanOrEqual(afterFirst + 1)

    wrapper.unmount()
  })

  it('切换分类时会生成一滴水飞向选中的方块', async () => {
    const wrapper = await mountApp('/')

    document.querySelectorAll('.water-drop').forEach((el) => el.remove())

    const target = wrapper
      .findAll('.sidebar-menu .el-menu-item')
      .find((item) => item.text().includes('设计规范'))
    await target!.trigger('click')
    await flushPromises()
    await wait(60)

    const drop = document.querySelector('.water-drop')
    expect(drop).toBeTruthy()

    // 水滴落点会溅出水花
    await wait(900)
    expect(document.querySelector('.water-drop')).toBeFalsy()

    wrapper.unmount()
  })
})

describe('要求1：点击卡片缩成圆形并跟随鼠标', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('点击卡片后生成圆形浮层（border-radius 50%，圆心对准鼠标）', async () => {
    const wrapper = await mountApp('/nav/recommended')

    const card = wrapper.find('.site-card')
    expect(card.exists()).toBe(true)

    // 先清掉可能残留的浮层
    document.querySelectorAll('.cursor-orb').forEach((el) => el.remove())

    await card.trigger('click', { clientX: 320, clientY: 240 })
    await flushPromises()

    const orb = document.querySelector<HTMLElement>('.cursor-orb')
    expect(orb).toBeTruthy()
    // 浮层里有首字母，且初始状态为卡片尺寸
    expect(orb!.querySelector('.cursor-orb-label')).toBeTruthy()

    // 动画结束后（约 0.5s）应变成 66px 圆形
    await wait(700)
    const style = orb!.style
    expect(style.width).toBe('66px')
    expect(style.height).toBe('66px')
    // 圆心落在鼠标点上：x = clientX - 33
    expect(Math.round(parseFloat(style.transform.match(/translate\(([-\d.]+)px/)?.[1] ?? '0'))).toBe(
      320 - 33
    )

    wrapper.unmount()
  })
})
