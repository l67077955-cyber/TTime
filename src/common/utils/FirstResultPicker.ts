/**
 * 一次翻译最终采用的结果
 */
export interface PickedResult {
  ok: boolean
  /** 采用的译文 失败时为空 */
  text: string
  /** 失败原因 成功时为空 */
  error: string
}

/**
 * 从同一次翻译的多个翻译源中选出一个结果
 *
 * 按翻译源的排列顺序取第一个成功的结果 排在前面的翻译源还没有返回时会继续等待
 * 全部失败时采用排在最前面的失败原因 只会回调一次
 */
export class FirstResultPicker {
  private readonly serviceIds: string[]
  private readonly onPicked: (result: PickedResult) => void
  private readonly reports = new Map<string, PickedResult>()
  private picked = false

  constructor(serviceIds: string[], onPicked: (result: PickedResult) => void) {
    this.serviceIds = serviceIds
    this.onPicked = onPicked
    this.pick()
  }

  /**
   * 记录某个翻译源的最终结果
   *
   * @param serviceId 翻译源ID
   * @param failed    是否失败
   * @param content   译文 失败时为失败原因
   */
  report(serviceId: string, failed: boolean, content: string): void {
    if (this.picked || this.reports.has(serviceId)) return
    const ok = !failed && content.trim() !== ''
    this.reports.set(serviceId, {
      ok,
      text: ok ? content : '',
      error: ok ? '' : (failed && content.trim()) || '翻译结果为空'
    })
    this.pick()
  }

  private pick(): void {
    let firstError: PickedResult | undefined
    for (const serviceId of this.serviceIds) {
      const report = this.reports.get(serviceId)
      if (!report) return
      if (report.ok) {
        this.finish(report)
        return
      }
      firstError = firstError ?? report
    }
    this.finish(firstError ?? { ok: false, text: '', error: '没有可用的翻译源' })
  }

  private finish(result: PickedResult): void {
    this.picked = true
    this.onPicked(result)
  }
}
