import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],

  // 相对路径：产物可以放在任意子目录（如 https://nas.easondns.top/TH/dist/）
  base: './',

  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
    extensions: ['.mjs', '.js', '.ts', '.jsx', '.tsx', '.vue', '.json', '.css']
  },

  server: {
    host: true,
    port: 8080,
    proxy: {
      // 与 img 项目一致：/api -> 本地后端，rewrite 去掉前缀
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, '')
      },
      // koadb 的静态资源（上传的 logo 等）挂在 3000 的 /file 下
      '/file': {
        target: 'http://localhost:3000',
        changeOrigin: true
      }
    }
  },

  preview: {
    host: true,
    port: 8080
  },

  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks: (id: string) => {
          if (!id.includes('node_modules')) return
          if (id.includes('element-plus')) return 'element-plus'
          if (id.includes('gsap')) return 'gsap'
          if (id.includes('vue') || id.includes('pinia')) return 'vue-vendor'
          return 'vendor'
        }
      }
    }
  }
})
