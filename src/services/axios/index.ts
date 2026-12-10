import Request from './src/request'

/** 站点数据接口实例（baseURL 走 .env 的 VITE_BASE_API，默认 /api） */
const apiAxios = new Request({
  baseURL: import.meta.env.VITE_BASE_API || '/api',
  timeout: 8000
})

export { apiAxios }
export type { IAxiosResponse } from './src/AxiosType'
