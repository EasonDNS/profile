interface IAxiosResponse<T = unknown> {
  code: number
  message: string
  data: T
}

export type { IAxiosResponse }
