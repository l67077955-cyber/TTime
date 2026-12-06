import { AsyncLocalStorage } from 'async_hooks'

/**
 * 翻译请求上下文
 * 同一次翻译（同一 requestId）的所有翻译源共用一个上下文
 */
export interface TranslateRequestContext {
  requestId: string
  controller: AbortController
  pending: Set<Promise<unknown>>
}

export class TranslateRequestControl {
  private readonly storage = new AsyncLocalStorage<TranslateRequestContext>()
  private current: TranslateRequestContext | undefined

  run(requestId: string | undefined, fn: () => void): void {
    if (!requestId) {
      fn()
      return
    }
    if (this.current?.requestId !== requestId) {
      this.current?.controller.abort()
      this.current = { requestId, controller: new AbortController(), pending: new Set() }
    }
    this.storage.run(this.current, fn)
  }

  async stop(): Promise<void> {
    const context = this.current
    this.current = undefined
    if (!context) return
    context.controller.abort()
    await Promise.allSettled([...context.pending])
  }

  getContext(): TranslateRequestContext | undefined {
    return this.storage.getStore()
  }
}

const control = new TranslateRequestControl()

/**
 * 在翻译请求上下文中执行翻译
 * 上下文内通过 request 发起的请求会绑定中止信号 并登记为进行中的请求
 *
 * @param requestId 翻译请求ID
 * @param fn        翻译执行方法
 */
export const runTranslateRequest = (requestId: string | undefined, fn: () => void): void => {
  control.run(requestId, fn)
}

/**
 * 中止当前翻译 并等待进行中的请求全部结束
 */
export const stopTranslateRequest = async (): Promise<void> => {
  await control.stop()
}

/**
 * 获取当前执行所在的翻译请求上下文
 */
export const getTranslateRequestContext = (): TranslateRequestContext | undefined => {
  return control.getContext()
}
