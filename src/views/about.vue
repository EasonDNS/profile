<template>
  <div ref="pageRef" class="about-page">
    <nav class="about-navbar">
      <router-link to="/" class="brand">
        <img src="../assets/images/logo_dark@2x.png" alt="WebStack" />
      </router-link>
      <div style="flex: 1"></div>
      <el-button text @click="router.push('/')">
        <el-icon><Back /></el-icon>
        返回首页
      </el-button>
    </nav>

    <div class="about-container">
      <el-card class="about-card" shadow="never">
        <template #header>关于网站</template>
        <blockquote class="about-quote">
          <p>
            有一段时间我发现我的收藏夹越来越多，很难找到某个不常用的网站。
            所以就有了这个网站，这里收集的基本都是我自己浏览器收藏夹里的网站，我平时用的相对比较多的一些都在这里。
          </p>
          <p>如果你也是设计师，如果你也正好喜欢设计，那希望这个网站能给你带来一些作用。</p>
          <p>闲聊或者有任何建议都可以加 QQ 群交流：304584722</p>
        </blockquote>
      </el-card>

      <el-card class="about-card" shadow="never">
        <template #header>关于站长</template>
        <el-row :gutter="20">
          <el-col :xs="24" :md="8">
            <el-card class="author-card" shadow="hover" @click="openAuthor">
              <div class="author-inner">
                <el-avatar :size="48" :src="authorImg">V</el-avatar>
                <div>
                  <div class="author-name">Designer. Viggo.</div>
                  <div class="author-desc">
                    Full-time UI designer with an enduring interest in Coding.
                  </div>
                </div>
              </div>
            </el-card>
          </el-col>
          <el-col :xs="24" :md="16">
            <blockquote class="about-quote">
              <p>
                这是一个公益项目，而且是
                <el-link
                  type="primary"
                  href="https://github.com/WebStackPage/WebStackPage.github.io"
                  target="_blank"
                  rel="noopener"
                  >开源</el-link
                >
                的。你也可以拿来制作自己的网址导航。
              </p>
              <p>
                如果你有更好的想法，可以通过个人网站
                <el-tooltip content="Hello I am a Tooltip" placement="top">
                  <el-link
                    type="primary"
                    href="http://www.viggoz.com"
                    target="_blank"
                    rel="noopener"
                    >viggoz.com</el-link
                  >
                </el-tooltip>
                中的联系方式找到我，欢迎与我交流分享。
              </p>
              <p>
                <el-tag type="info" size="small">Vue 3</el-tag>
                <el-tag type="success" size="small" style="margin-left: 6px">Element Plus</el-tag>
                <el-tag type="warning" size="small" style="margin-left: 6px">Vite</el-tag>
                <el-tag type="danger" size="small" style="margin-left: 6px">Pinia</el-tag>
                <el-tag size="small" style="margin-left: 6px">GSAP</el-tag>
              </p>
            </blockquote>
          </el-col>
        </el-row>
      </el-card>

      <SiteFooter />
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { gsap } from 'gsap'
import SiteFooter from '@/components/Footer.vue'

defineOptions({ name: 'About' })

const router = useRouter()

const authorImg = '/assets/images/logos/viggoz.png'

const pageRef = ref<HTMLElement | null>(null)

let ctx: ReturnType<typeof gsap.context> | null = null

const openAuthor = () => {
  window.open('http://www.viggoz.com/', '_blank', 'noopener')
}

onMounted(() => {
  if (!pageRef.value) return
  ctx = gsap.context(() => {
    const tl = gsap.timeline({ defaults: { ease: 'power2.out' } })
    tl.from('.about-navbar', { y: -20, opacity: 0, duration: 0.45 }).from(
      '.about-card',
      { opacity: 0, y: 24, duration: 0.5, stagger: 0.12 },
      '-=0.2'
    )
  }, pageRef.value)
})

onBeforeUnmount(() => {
  ctx?.revert()
})
</script>
