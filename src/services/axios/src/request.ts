import axios from 'axios'
import type {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig
} from 'axios'
import { ElMessage } from 'element-plus'
import { usePublicStore } from '@/stores/public.store'
import type { IAxiosResponse } from './AxiosType'

/** 业务成功码（0 和 200 都视为成功） */
const SUCCESS_CODES = [0, 200]

class Request {
  private instance: AxiosInstance

  constructor(config: AxiosRequestConfig) {
    this.instance = axios.create(config)

    // 请求拦截：统一带上 token
    this.instance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
      const publicStore = usePublicStore()
      const token = (publicStore.$state as { token?: string }).token
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      }
      return config
    })

    // 响应拦截：拆包 + 统一错误提示
    this.instance.interceptors.response.use(
      (response: AxiosResponse<IAxiosResponse>) => {
        const res = response.data
        if (SUCCESS_CODES.includes(res.code)) {
          return { ...response, data: res.data }
        }
        if (res.code === 401) {
          ElMessage.error(res.message || '请重新登录')
          return Promise.reject(new Error(res.message))
        }
        ElMessage.error(res.message || '请求失败')
        return { ...response, data: res }
      },
      (error) => {
        if (error.response) {
          const { status, data } = error.response as {
            status: number
            data?: { message?: string }
          }
          switch (status) {
            case 400:
              ElMessage.error(data?.message || '请求参数错误')
              break
            case 403:
              ElMessage.error('没有权限访问')
              break
            case 404:
              ElMessage.error('请求资源不存在')
              break
            case 500:
              ElMessage.error('服务器内部错误')
              break
            default:
              ElMessage.error(data?.message || '请求失败')
          }
        } else if (error.request) {
          ElMessage.error('网络异常，请检查网络连接')
        } else {
          ElMessage.error('请求配置错误')
        }
        return Promise.reject(error)
      }
    )
  }

  /**
   * 统一请求入口
   * 响应拦截器已把 response.data 替换为业务数据，这里直接取出来
   */
  async request<T = unknown>(config: AxiosRequestConfig): Promise<T> {
    const response = await this.instance.request<IAxiosResponse<T>>(config)
    return (response as unknown as { data: T }).data
  }

  get<T = unknown>(url: string, params?: Record<string, unknown>) {
    return this.request<T>({ method: 'GET', url, params })
  }

  post<T = unknown>(url: string, data?: unknown) {
    return this.request<T>({ method: 'POST', url, data })
  }

  put<T = unknown>(url: string, data?: unknown) {
    return this.request<T>({ method: 'PUT', url, data })
  }

  patch<T = unknown>(url: string, data?: unknown) {
    return this.request<T>({ method: 'PATCH', url, data })
  }

  delete<T = unknown>(url: string, data?: unknown) {
    return this.request<T>({ method: 'DELETE', url, data })
  }
}

export default Request
