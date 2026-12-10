# EasonDNS / WebStack 设计师网址导航

Vue 3 + TypeScript + Vite 项目，UI 用 Element Plus，状态管理用 Pinia，动效用 GSAP，
接口层用 axios 封装。原始项目为 Vue 2 + vue-cli + Bootstrap + jQuery，已完成整体重写。

## 环境要求

- Node.js >= 20.19（推荐 22 / 24，见 `.nvmrc`）
- 包管理器：yarn 1.x / npm / pnpm

## 常用命令

```bash
yarn install       # 安装依赖
yarn dev           # 开发调试，默认 http://localhost:8080
yarn build         # 类型检查(vue-tsc -b) + 生产构建
yarn preview       # 预览构建产物
yarn type-check    # 只做类型检查
yarn lint          # eslint --fix
yarn lint:check    # 只检查不修改
yarn pt            # prettier 格式化 src 下的 ts / vue
```

## 目录结构

```
├── index.html                # Vite 入口 HTML
├── vite.config.ts            # Vite 配置（别名 @、/api 代理、分包）
├── tsconfig.json             # 项目引用（app / node）
├── tsconfig.app.json         # 应用侧 TS 配置（strict）
├── tsconfig.node.json        # 构建脚本 TS 配置
├── eslint.config.mjs         # ESLint 10 flat config + TS + Vue
├── .env                      # VITE_BASE_API / VITE_USE_API
├── public/                   # 静态资源（logos / flags / favicon）
└── src/
    ├── main.ts               # createApp + Pinia + Router + Element Plus
    ├── App.vue               # router-view + 路由过渡
    ├── env.d.ts              # ImportMetaEnv 类型
    ├── shims-vue.d.ts        # *.vue 模块声明
    ├── router/
    │   └── index.ts          # 路由表（懒加载）+ 标题守卫
    ├── services/
    │   ├── index.ts          # 统一导出 axios 实例
    │   └── axios/
    │       ├── index.ts      # apiAxios 实例（baseURL / timeout）
    │       └── src/
    │           ├── request.ts    # 请求类：拦截器、拆包、错误提示
    │           └── AxiosType.ts  # 接口返回结构
    ├── stores/
    │   ├── index.ts          # 统一导出
    │   ├── IStoreType.ts     # 全部接口 / 类型定义
    │   ├── public.store.ts   # 语言、侧边栏折叠 / 抽屉
    │   └── navigation.store.ts # 站点数据、当前锚点、数据来源
    ├── composables/
    │   └── useGsap.ts        # GSAP 动画组合式函数（含 ScrollTrigger）
    ├── components/           # WebItem.vue / Footer.vue
    ├── views/                # index.vue / about.vue
    └── assets/
        ├── css/              # theme.css + 图标字体
        ├── data.json         # 站点数据（本地兜底）
        └── images/
```

## 状态管理（Pinia）

- `public.store`：`lang`（zh/en）、`collapsed`（桌面折叠）、`sidebarOpen`（移动端抽屉），
  getter `currentLang` / `transName` 负责取当前语言与站点名称。
- `navigation.store`：`sections`、`activeAnchor`、`loading`、`source`，
  action `loadSections()` 负责加载数据（接口优先，失败回退本地）。

## 接口层（axios）

`src/services/axios` 是一个带拦截器的请求类：请求拦截注入 token，响应拦截拆包
`{ code, message, data }` 并按状态码弹 `ElMessage`。

是否走后端由 `.env` 控制：

```env
VITE_BASE_API=/api     # axios baseURL，配合 vite proxy 的 /api 前缀
VITE_USE_API=false     # false: 用 src/assets/data.json；true: GET /api/navigation
```

开启接口模式时，dev server 会把 `/api/*` 代理到 `http://localhost:3000`（见 `vite.config.ts`）。
接口不可用时会自动回退本地数据，并在顶栏标签上显示当前数据来源（本地数据 / 接口数据）。

## 动效（GSAP）

- `composables/useGsap.ts`：`fadeIn` / `staggerChildren` / `scrollReveal` / `parallax` / `killAll`
- 首页入场：侧边栏滑入 → 顶栏落下 → 菜单项错落淡入
- 分区滚动显现：`ScrollTrigger.batch` + 自定义滚动容器 `.main-content`
- 切换语言：卡片错落淡入；路由切换：`<transition name="page">`
- 所有动画都在 `gsap.context` 里创建，组件卸载时 `ctx.revert()` + `killAll()`

> 注意：`ScrollTrigger.batch` 的 `scroller` 必须传 DOM 元素，传选择器字符串会抛
> `Cannot read properties of undefined (reading '_gsap')`。

## 路由

history 模式，部署到静态服务器需把未匹配路径回退到 `index.html`
（Nginx：`try_files $uri $uri/ /index.html;`）。
