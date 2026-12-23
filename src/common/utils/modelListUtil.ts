/**
 * 模型列表拉取相关的纯函数工具
 *
 * 只处理地址拼接 / 响应解析 / 列表合并与过滤 不依赖任何运行环境
 * 主进程拉取与渲染进程展示共用 便于单独测试
 */

/**
 * 模型条目
 */
export interface ModelEntry {
  /**
   * 模型 ID
   */
  id: string
  /**
   * 模型说明 - 可能为空
   */
  label: string
}

/**
 * 默认请求地址 - 与 OpenAI 翻译请求保持一致
 */
const DEFAULT_REQUEST_URL = 'https://api.openai.com'

/**
 * 构建模型列表请求地址
 * 与聊天请求地址的拼接规则保持一致：
 * https://api.openai.com                     -> https://api.openai.com/v1/models
 * https://api.deepseek.com/v1                -> https://api.deepseek.com/v1/models
 * https://ark.cn-beijing.volces.com/api/v3   -> https://ark.cn-beijing.volces.com/api/v3/models
 * https://xxx.com/v1/chat/completions        -> https://xxx.com/v1/models
 * https://xxx.com/v1/models                  -> 原样使用
 *
 * @param requestUrl 请求地址
 */
export const buildModelsUrl = (requestUrl: string): string => {
  let url = requestUrl === undefined || requestUrl === null ? '' : String(requestUrl).trim()
  if (url === '') {
    url = DEFAULT_REQUEST_URL
  }
  url = url.replace(/\/+$/, '')
  if (url.endsWith('/models')) {
    return url
  }
  if (url.endsWith('/chat/completions')) {
    return url.slice(0, -'/chat/completions'.length) + '/models'
  }
  if (/\/v\d+[a-z]*$/i.test(url)) {
    return url + '/models'
  }
  return url + '/v1/models'
}

/**
 * 从模型条目中取出模型 ID
 *
 * @param item 模型条目
 */
const readModelId = (item: unknown): string => {
  if (typeof item === 'string') {
    return item.trim()
  }
  if (item === null || typeof item !== 'object') {
    return ''
  }
  const source = item as Record<string, unknown>
  const candidates = [source['id'], source['name'], source['model']]
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim() !== '') {
      return candidate.trim()
    }
  }
  return ''
}

/**
 * 从模型条目中取出模型说明
 *
 * @param item 模型条目
 */
const readModelLabel = (item: unknown): string => {
  if (item === null || typeof item !== 'object') {
    return ''
  }
  const source = item as Record<string, unknown>
  const candidates = [source['display_name'], source['description']]
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim() !== '') {
      return candidate.trim()
    }
  }
  return ''
}

/**
 * 解析模型列表响应
 * 兼容 OpenAI 标准的 { data: [{ id }] } 、部分服务商的 { models: [{ name }] } 与直接返回数组
 * 结果按模型 ID 去重并排序
 *
 * @param body 响应内容
 */
export const parseModelList = (body: unknown): ModelEntry[] => {
  let items: unknown = null
  if (Array.isArray(body)) {
    items = body
  } else if (body !== null && typeof body === 'object') {
    const source = body as Record<string, unknown>
    if (Array.isArray(source['data'])) {
      items = source['data']
    } else if (Array.isArray(source['models'])) {
      items = source['models']
    }
  }
  if (!Array.isArray(items)) {
    return []
  }
  const entries: ModelEntry[] = []
  const seen = new Set<string>()
  for (const item of items) {
    const id = readModelId(item)
    if (id === '' || seen.has(id)) {
      continue
    }
    seen.add(id)
    entries.push({ id, label: readModelLabel(item) })
  }
  entries.sort((a, b) => a.id.toLowerCase().localeCompare(b.id.toLowerCase()))
  return entries
}

/**
 * 合并模型列表
 * 已拉取到列表时以拉取结果为准 否则使用内置列表
 * 当前已填写的模型始终保留 避免拉取结果里没有时无法显示
 *
 * @param fetched  已拉取的模型列表
 * @param builtin  内置模型列表
 * @param current  当前已填写的模型
 */
export const mergeModelEntries = (
  fetched: ModelEntry[] | null | undefined,
  builtin: ModelEntry[] | null | undefined,
  current: string | null | undefined
): ModelEntry[] => {
  const source = Array.isArray(fetched) && fetched.length > 0 ? fetched : (builtin ?? [])
  const entries: ModelEntry[] = []
  const seen = new Set<string>()
  const add = (entry: ModelEntry | null | undefined): void => {
    if (!entry) {
      return
    }
    const id = typeof entry.id === 'string' ? entry.id.trim() : ''
    if (id === '' || seen.has(id)) {
      return
    }
    seen.add(id)
    entries.push({ id, label: typeof entry.label === 'string' ? entry.label : '' })
  }
  for (const entry of source) {
    add(entry)
  }
  const currentId = typeof current === 'string' ? current.trim() : ''
  if (currentId !== '') {
    add({ id: currentId, label: '' })
  }
  return entries
}

/**
 * 按关键字过滤模型列表 - 大小写不敏感的子串匹配 匹配模型 ID 与说明
 *
 * @param entries 模型列表
 * @param query   关键字
 */
export const filterModelEntries = (
  entries: ModelEntry[] | null | undefined,
  query: string | null | undefined
): ModelEntry[] => {
  const list = entries ?? []
  const keyword = typeof query === 'string' ? query.trim().toLowerCase() : ''
  if (keyword === '') {
    return [...list]
  }
  return list.filter((entry) => {
    const haystack = `${entry.id} ${entry.label ?? ''}`.toLowerCase()
    return haystack.indexOf(keyword) !== -1
  })
}
