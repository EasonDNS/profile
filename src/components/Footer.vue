<template>
  <footer class="main-footer">
    <div class="footer-inner">
      <span class="footer-text">
        &copy; 2017-{{ year }}
        <a href="javascript:void(0)"><strong>WebStack</strong></a>
        design by
        <a href="http://viggoz.com" target="_blank" rel="noopener"><strong>Viggo</strong></a>
      </span>

      <el-button class="go-up" text @click="goTop">
        <el-icon :size="16"><Top /></el-icon>
      </el-button>
    </div>
  </footer>
</template>

<script setup lang="ts">
defineOptions({ name: 'SiteFooter' })

const year = new Date().getFullYear()

const goTop = () => {
  document.querySelector('.main-content')?.scrollTo({ top: 0, behavior: 'smooth' })
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>
