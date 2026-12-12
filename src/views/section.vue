<template>
  <div ref="pageRef" class="section-view">
    <template v-if="section">
      <WebItem
        v-if="section.web && section.web.length"
        :key="section.route"
        :item="section"
        @edit="handleCardEdit"
      />
      <WebItem
        v-for="child in childrenWithCards"
        :key="child.route"
        :item="child"
        @edit="handleCardEdit"
      />
    </template>

    <el-empty v-else-if="!loading" description="这个分类下还没有内容" />

    <SiteFooter />

    <CardEditor
      v-if="editing"
      :link="editing.link"
      :section-name="editing.section"
      :sections="sectionOptions"
      @close="editing = null"
      @save="handleCardSave"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { ElMessage } from 'element-plus'
import { gsap } from 'gsap'
import WebItem from '@/components/WebItem.vue'
import CardEditor from '@/components/CardEditor.vue'
import SiteFooter from '@/components/Footer.vue'
import { useNavigationStore, usePublicStore } from '@/stores'
import type { ISiteLink, ISiteSection } from '@/stores/IStoreType'

defineOptions({ name: 'SectionView' })

const props = defineProps<{
  /** 路由参数 nav/:slug */
  slug?: string
}>()

const navStore = useNavigationStore()
const publicStore = usePublicStore()
const { sections, loading } = storeToRefs(navStore)

const pageRef = ref<HTMLElement | null>(null)

/** 当前路由对应的分区；没有 slug（根路径）时回退到第一个分区 */
const section = computed<ISiteSection | undefined>(() => {
  if (props.slug) {
    const matched = navStore.sectionByRoute(`/nav/${props.slug}`)
    if (matched) return matched
  }
  return sections.value[0]
})

/** 子分区里有卡片的才渲染 */
const childrenWithCards = computed<ISiteSection[]>(() =>
  (section.value?.children ?? []).filter((child) => (child.web?.length ?? 0) > 0)
)

/** 编辑器里可选的“所属分区”：只列能直接放卡片的叶子分区 */
const sectionOptions = computed(() =>
  navStore.flatSections
    .filter((item) => Array.isArray(item.web) && !item.children?.length)
    .map((item) => item.name)
)

interface IEditingCard {
  section: string
  link: ISiteLink
}

const editing = ref<IEditingCard | null>(null)

const handleCardEdit = (payload: IEditingCard) => {
  editing.value = payload
}

const handleCardSave = (payload: {
  title: string
  url: string
  desc: string
  logo: string
  section: string
}) => {
  const current = editing.value
  if (!current?.link.uid) {
    ElMessage.error('卡片标识缺失，无法保存')
    return
  }

  const ok = navStore.updateCard(
    current.link.uid,
    {
      title: payload.title,
      url: payload.url,
      desc: payload.desc,
      logo: payload.logo
    },
    payload.section
  )

  if (ok) {
    ElMessage.success('修改已保存')
  } else {
    ElMessage.error('保存失败，请重试')
  }
}

/** 切换分区时卡片错落入场（很轻，不拖慢切换手感） */
const playEnterAnimation = async () => {
  await nextTick()
  const scope = pageRef.value
  if (!scope) return
  const cards = scope.querySelectorAll<HTMLElement>('.site-card')
  if (!cards.length) return

  gsap.fromTo(
    cards,
    { opacity: 0, y: 18, scale: 0.96 },
    {
      opacity: 1,
      y: 0,
      scale: 1,
      duration: 0.42,
      stagger: 0.025,
      ease: 'power2.out',
      overwrite: true,
      clearProps: 'transform,opacity'
    }
  )

  const titles = scope.querySelectorAll<HTMLElement>('.section-title')
  if (titles.length) {
    gsap.fromTo(
      titles,
      { opacity: 0, x: -12 },
      {
        opacity: 1,
        x: 0,
        duration: 0.35,
        stagger: 0.06,
        ease: 'power2.out',
        overwrite: true,
        clearProps: 'transform,opacity'
      }
    )
  }
}

watch(
  () => section.value?.route,
  async (route) => {
    if (route) {
      const item = navStore.sectionByRoute(route)
      if (item) document.title = `${publicStore.transName(item)} - WebStack.cc`
    }
    await playEnterAnimation()
  }
)

watch(
  () => publicStore.lang,
  async () => {
    await nextTick()
    const route = section.value?.route
    const item = route ? navStore.sectionByRoute(route) : section.value
    if (item) document.title = `${publicStore.transName(item)} - WebStack.cc`
  }
)

onMounted(async () => {
  if (section.value) {
    document.title = `${publicStore.transName(section.value)} - WebStack.cc`
  }
  await playEnterAnimation()
})
</script>

<style scoped>
.section-view {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  padding-bottom: 8px;
}
</style>
