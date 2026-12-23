import { ipcMain } from 'electron'
import axios from 'axios'
import R from '../../common/class/R'
import log from '../utils/log'
import { injectAgent } from '../utils/RequestUtil'
import { buildModelsUrl, ModelEntry, parseModelList } from '../../common/utils/modelListUtil'
import { isNull } from '../../common/utils/validate'

/**
 * 拉取模型列表的超时时间
 */
const FETCH_TIMEOUT = 15000

/**
 * 从响应内容中取出错误信息
 *
 * @param body 响应内容
 */
const readErrorMessage = (body: unknown): string => {
  if (typeof body === 'string') {
    return body.slice(0, 200)
  }
  if (body === null || typeof body !== 'object') {
    return ''
  }
  const source = body as Record<string, unknown>
  const error = source['error']
  if (typeof error === 'string') {
    return error.slice(0, 200)
  }
  if (error !== null && typeof error === 'object') {
    const message = (error as Record<string, unknown>)['message']
    if (typeof message === 'string') {
      return message.slice(0, 200)
    }
  }
  for (const key of ['message', 'msg']) {
    const message = source[key]
    if (typeof message === 'string') {
      return message.slice(0, 200)
    }
  }
  return ''
}

/**
 * 隐藏错误信息中的密钥 - 避免密钥被写入日志或回传给页面
 *
 * @param message 错误信息
 * @param appKey  密钥
 */
const hideAppKey = (message: string, appKey: string): string => {
  if (isNull(appKey) || message.indexOf(appKey) === -1) {
    return message
  }
  return message.split(appKey).join('******')
}

/**
 * 拉取模型列表
 * 使用页面上尚未保存的请求地址与密钥 请求该地址的 /models 接口
 * 只把排序去重后的模型 ID 回传给页面 不回传密钥
 *
 * @param requestUrl 请求地址
 * @param appKey     密钥
 */
ipcMain.handle(
  'api-fetch-model-list',
  async (_event, requestUrl: string, appKey: string): Promise<R> => {
    if (isNull(appKey)) {
      return R.error('请先填写 AppKey 后再拉取模型列表')
    }
    const url = buildModelsUrl(requestUrl)
    log.info('[模型列表拉取] - 开始 : ', url)
    const requestInfo = {
      url,
      method: 'GET',
      timeout: FETCH_TIMEOUT,
      // 状态码统一在下方处理 便于把服务商的错误信息原样提示给用户
      validateStatus: (): boolean => true,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${appKey}`
      }
    }
    try {
      await injectAgent(requestInfo)
      const response = await axios(requestInfo)
      if (response.status !== 200) {
        const message = hideAppKey(readErrorMessage(response.data), appKey)
        log.error('[模型列表拉取] - 失败 : ', { url, status: response.status, message })
        return R.error(
          `拉取模型列表失败 [${response.status}]${message === '' ? '' : '：' + message}`
        )
      }
      const models: ModelEntry[] = parseModelList(response.data)
      if (models.length === 0) {
        log.error('[模型列表拉取] - 返回内容缺少模型列表 : ', url)
        return R.error('拉取模型列表失败：返回内容中没有模型列表')
      }
      log.info('[模型列表拉取] - 成功 : ', { url, count: models.length })
      return R.okD({ url, models })
    } catch (err) {
      const message = hideAppKey(
        err instanceof Error ? err.message.slice(0, 200) : String(err).slice(0, 200),
        appKey
      )
      log.error('[模型列表拉取] - 异常 : ', { url, message })
      return R.error(`拉取模型列表失败：${message}`)
    }
  }
)
