<template>
  <section :id="anchor" class="web-section">
    <h4 class="section-title">
      <i :class="item.icon"></i>
      {{ transName(item) }}
    </h4>

    <el-row :gutter="12">
      <el-col v-for="(web, idx) in links" :key="idx" :xs="24" :sm="12" :md="8" :lg="6" :xl="4">
        <el-tooltip :content="web.url" placement="top" :show-after="500">
          <el-card class="site-card" shadow="hover" @click="openweb(web.url)">
            <div class="site-inner">
              <el-image class="site-logo" :src="asset(web.logo)" fit="contain" lazy>
                <template #error>
                  <div class="logo-fallback">{{ (web.title || '?').charAt(0) }}</div>
                </template>
              </el-image>
              <div class="site-text">
                <div class="site-title">{{ web.title }}</div>
                <div class="site-desc">{{ web.desc }}</div>
              </div>
            </div>
          </el-card>
        </el-tooltip>
      </el-col>
    </el-row>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { usePublicStore } from '@/stores'
import type { ISiteLink, ISiteSection } from '@/stores/IStoreType'

defineOptions({ name: 'WebItem' })

const props = defineProps<{
  item: ISiteSection
}>()

const publicStore = usePublicStore()
const { transName } = publicStore

const links = computed<ISiteLink[]>(() => props.item.web ?? [])

const anchor = computed(() => transName(props.item))

/** data.json 里的 logo 是 public 下的相对路径，统一转成根路径 */
const asset = (path: string): string => {
  if (!path) return ''
  if (/^(https?:)?\/\//.test(path) || path.startsWith('data:')) return path
  return '/' + path.replace(/^\.?\//, '')
}

const openweb = (url: string) => {
  window.open(url, '_blank', 'noopener')
}
</script>
