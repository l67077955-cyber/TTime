import { FirstResultPicker, PickedResult } from '../../../common/utils/FirstResultPicker'

// 当前翻译的结果选取 新的翻译开始后旧的翻译结果不再处理
let current: { requestId: string; picker: FirstResultPicker } | undefined

/**
 * 开始等待一次翻译的最终结果
 *
 * @param requestId  翻译请求ID
 * @param serviceIds 参与翻译的翻译源ID 按显示顺序排列
 * @param onPicked   选出结果后的回调
 */
export const startResultDelivery = (
  requestId: string,
  serviceIds: string[],
  onPicked: (result: PickedResult) => void
): void => {
  current = { requestId, picker: new FirstResultPicker(serviceIds, onPicked) }
}

/**
 * 不再等待当前翻译的结果
 */
export const cancelResultDelivery = (): void => {
  current = undefined
}

/**
 * 某个翻译源返回了最终结果
 *
 * @param data    翻译结果信息
 * @param content 完整的译文 失败时为失败原因
 */
export const deliverResult = (
  data: { requestId: string; translateServiceId: string; failed?: boolean },
  content: string
): void => {
  if (current?.requestId !== data.requestId) return
  current.picker.report(data.translateServiceId, Boolean(data.failed), content)
}
