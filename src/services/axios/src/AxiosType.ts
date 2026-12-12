import 'axios'

interface IAxiosResponse<T = unknown> {
  code: number
  message: string
  data: T
}

declare module 'axios' {
  interface AxiosRequestConfig {
    /** 静默请求：失败时不弹 ElMessage（用于可自动降级的请求，如首页数据加载） */
    silent?: boolean
  }
}

export type { IAxiosResponse }
