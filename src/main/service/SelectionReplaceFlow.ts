import type { PickedResult } from '../../common/utils/FirstResultPicker'

/**
 * 划词替换流程依赖的外部操作
 */
export interface SelectionReplaceDeps {
  /** 等待用户松开快捷键 */
  waitForKeysReleased: () => Promise<void>
  /** 复制当前选中的文字 */
  copySelection: () => Promise<string>
  /** 请求处理文字 结果通过 receive 返回 */
  requestResult: (jobId: number, text: string) => void
  /** 放弃正在处理的请求 */
  abandonResult: (jobId: number) => void
  /** 用新的文字覆盖当前选中的文字 */
  pasteText: (text: string) => Promise<void>
  /** 监听用户的点击与按键 返回取消监听的方法 */
  watchUserInput: (onInput: () => void) => () => void
  /** 提示用户 */
  notify: (message: string) => void
  /** 等待结果的最长时间 */
  timeout: number
}

interface Job {
  id: number
  finish?: (outcome: Outcome) => void
}

interface Outcome extends PickedResult {
  abandoned?: boolean
}

const abandoned = (error: string): Outcome => ({ ok: false, text: '', error, abandoned: true })

/**
 * 划词替换流程
 *
 * 只有拿到成功的结果 并且等待期间用户没有点击或按键时才会覆盖选中的文字
 */
export class SelectionReplaceFlow {
  private readonly deps: SelectionReplaceDeps
  private job: Job | undefined
  private lastJobId = 0

  constructor(deps: SelectionReplaceDeps) {
    this.deps = deps
  }

  /**
   * 开始一次划词替换 上一次还没有结束时忽略
   */
  async start(): Promise<void> {
    if (this.job) return
    const job: Job = { id: ++this.lastJobId }
    this.job = job
    try {
      await this.deps.waitForKeysReleased()
      const selected = await this.deps.copySelection()
      const content = selected.trim()
      if (!content) {
        this.deps.notify('没有读取到选中的文字')
        return
      }
      const outcome = await this.waitForResult(job, content)
      if (outcome.abandoned) this.deps.abandonResult(job.id)
      if (!outcome.ok) {
        this.deps.notify('原文未改动：' + outcome.error)
        return
      }
      await this.deps.pasteText(SelectionReplaceFlow.fitSelection(selected, outcome.text))
    } catch (error) {
      this.deps.notify('原文未改动：' + (error instanceof Error ? error.message : String(error)))
    } finally {
      this.job = undefined
    }
  }

  /**
   * 接收处理结果 已经结束或放弃的请求会被忽略
   */
  receive(jobId: number, result: PickedResult): void {
    if (this.job?.id === jobId) this.job.finish?.(result)
  }

  private async waitForResult(job: Job, content: string): Promise<Outcome> {
    let timer: ReturnType<typeof setTimeout> | undefined
    let unwatch: (() => void) | undefined
    try {
      return await new Promise<Outcome>((resolve) => {
        job.finish = resolve
        timer = setTimeout(() => resolve(abandoned('等待结果超时')), this.deps.timeout)
        unwatch = this.deps.watchUserInput(() =>
          resolve(abandoned('等待结果时检测到点击或按键，已取消替换'))
        )
        this.deps.requestResult(job.id, content)
      })
    } finally {
      job.finish = undefined
      clearTimeout(timer)
      unwatch?.()
    }
  }

  /**
   * 保留选中文字首尾的空白与换行格式
   */
  static fitSelection(selected: string, result: string): string {
    const start = selected.length - selected.trimStart().length
    const end = selected.trimEnd().length
    let text = result.trim()
    if (selected.includes('\r\n')) text = text.replace(/\r?\n/g, '\r\n')
    return selected.slice(0, start) + text + selected.slice(end)
  }
}
