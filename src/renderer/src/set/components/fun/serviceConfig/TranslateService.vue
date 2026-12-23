<template>
  <div class='translate-service-layer'>
    <div class='translate-service-div-block'>
      <ul class='translate-service-list-block'>
        <el-scrollbar>
          <draggable
            v-model='translateServiceList'
            group='people'
            chosen-class='chosen'
            item-key='id'
            animation='300'
            @change='serviceSortDragChange'
          >
            <template #item='{ element }'>
              <li
                class='translate-service-block cursor-pointer none-select'
                :class='{ active: translateServiceThis.id === element.id }'
                @click='selectTranslateService(element)'
              >
                <a class='translate-service-block none-select translate-service-expansion-block'>
                  <div class='left'>
                    <img
                      class='translate-service-logo none-select'
                      :src='element.serviceInfo.logo'
                    />
                    <span class='translate-service-name none-select' :title='element.serviceName'>{{
                        element.serviceName
                      }}</span>
                  </div>
                  <div class='right'>
                    <el-switch
                      v-model='element.useStatus'
                      @change='serviceUseStatusChange(element)'
                    />
                  </div>
                </a>
              </li>
            </template>
          </draggable>
        </el-scrollbar>
      </ul>
      <div class='translate-service-edit'>
        <div class='translate-service-edit-button'>
          <el-tooltip placement='bottom-start'>
            <template #content>添加翻译源</template>
            <el-dropdown trigger='click' max-height='490px'>
              <el-button :icon='Plus' size='small' />
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item
                    v-for='(translateServiceSelectMenu, key) in translateServiceSelectMenuList'
                    :key='key'
                    :divided='translateServiceSelectMenu.dividedStatus'
                    @click='addTranslateService(translateServiceSelectMenu.type)'
                  >
                    {{ translateServiceSelectMenu.name }}
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </el-tooltip>
        </div>
        <el-tooltip placement='bottom-start'>
          <template #content>删除翻译源</template>
          <div class='translate-service-edit-button'>
            <el-button :icon='Minus' size='small' @click='deleteTranslateService' />
          </div>
        </el-tooltip>

      </div>
    </div>
    <div :key='translateServiceThis.id' class='translate-service-set-block'>
      <div class='translate-service-set'>
        <el-form v-if='!translateServiceThis.isBuiltIn' label-width='80px' label-position='left'>
          <el-form-item label='名称'>
            <el-input
              v-model='translateServiceThis.serviceName'
              type='text'
              spellcheck='false'
              @input='serviceNameInput'
            />
          </el-form-item>

          <el-form-item
            v-if='translateServiceThis.type === TranslateServiceEnum.OPEN_AI'
            class='action-section'
          >
            <div class='action-editor'>
              <div class='action-heading'>
                <strong>自定义功能</strong>
                <el-button v-if='!customActionDraft' plain size='small' @click='addCustomAction'>新增功能</el-button>
              </div>
              <span class='form-switch-span'>启用此翻译源后，功能会按以下顺序显示在翻译窗口右侧的结果菜单中。</span>
              <div v-for='(action, index) in translateServiceThis.customActions' :key='action.id' class='action-row'>
                <span :title='action.name'>{{ action.name }}</span>
                <div class='action-buttons'>
                  <button type='button' title='上移' :disabled='index === 0' @click='moveAction(index, -1)'>↑</button>
                  <button type='button' title='下移' :disabled='index === translateServiceThis.customActions.length - 1' @click='moveAction(index, 1)'>↓</button>
                  <el-button text size='small' :disabled='!!customActionDraft' @click='editAction(action)'>编辑</el-button>
                  <el-button text size='small' :disabled='!!customActionDraft' @click='deleteCustomAction(action.id)'>删除</el-button>
                </div>
              </div>
              <div v-if='customActionDraft' class='action-draft'>
                <el-input
                  ref='actionName'
                  v-model='customActionDraft.name'
                  placeholder='功能名称，例如：提取要点'
                  maxlength='40'
                />
                <label for='action-system'>系统提示词（可选）</label>
                <el-input
                  id='action-system'
                  v-model='customActionDraft.systemPrompt'
                  type='textarea'
                  :autosize='{ minRows: 2, maxRows: 6 }'
                  placeholder='例如：你是专业编辑。留空使用默认指令。'
                  spellcheck='false'
                />
                <label for='action-prompt'>用户提示词</label>
                <el-input
                  id='action-prompt'
                  v-model='customActionDraft.prompt'
                  type='textarea'
                  :autosize='{ minRows: 4, maxRows: 10 }'
                  placeholder='输入提示词'
                  spellcheck='false'
                />
                <span v-pre class='form-switch-span'>
                  {{from}} 代表源语言，{{text}} 代表原文。用户提示词中未使用 {{text}} 时会自动追加原文。
                </span>
                <div>
                  <el-button type='primary' size='small' @click='saveCustomAction'>保存功能</el-button>
                  <el-button text size='small' @click='customActionDraft = null'>取消</el-button>
                </div>
              </div>
            </div>
          </el-form-item>

          <el-form-item
            v-if='translateServiceThis.type === TranslateServiceEnum.OPEN_AI'
            label='请求地址'
          >
            <el-input
              v-model='translateServiceThis.requestUrl'
              type='text'
              placeholder='https://api.openai.com'
              spellcheck='false'
            />
            <span class='form-switch-span'>
              留空默认：https://api.openai.com，支持填写 .../v1 或完整的 .../chat/completions 地址
            </span>
          </el-form-item>
          <el-form-item
            v-if='
              translateServiceThis.type === TranslateServiceEnum.OPEN_AI ||
              translateServiceThis.type === TranslateServiceEnum.AZURE_OPEN_AI
            '
            label='模型'
          >
            <div
              v-if='translateServiceThis.type === TranslateServiceEnum.OPEN_AI'
              class='model-fetch-head'
            >
              <el-button
                size='small'
                plain
                :loading='modelFetchStatus === "loading"'
                @click='fetchModelList'
              >
                {{ modelFetchStatus === 'loading' ? '拉取中…' : '拉取模型列表' }}
              </el-button>
              <span
                class='model-fetch-status'
                :class='modelFetchStatus'
                :title='modelFetchTitle'
                >{{ modelFetchMessage }}</span
              >
            </div>
            <model-picker
              v-if='translateServiceThis.type === TranslateServiceEnum.OPEN_AI'
              v-model='translateServiceThis.model'
              :entries='openAIModelEntries'
              placeholder='可直接输入任意模型名称，如 deepseek-chat'
              @change='openAIAdvancedInfoChange'
            />
            <el-autocomplete
              v-else
              v-model='translateServiceThis.model'
              :fetch-suggestions='openAIModelSuggestions'
              placeholder='可直接输入任意模型名称，如 deepseek-chat'
              clearable
              spellcheck='false'
              style='width: 100%'
              @change='openAIAdvancedInfoChange'
              @select='openAIAdvancedInfoChange'
            />
            <span class='form-switch-span'>
              可直接输入任意模型名称；点击模型框右侧的箭头可从模型列表中搜索选择
            </span>
          </el-form-item>
          <el-form-item
            v-if='translateServiceThis.type === TranslateServiceEnum.OPEN_AI'
            label='思考强度'
          >
            <el-select
              v-model='translateServiceThis.reasoningEffort'
              size='small'
              placeholder='默认（不传递）'
              @change='openAIAdvancedInfoChange'
            >
              <el-option
                v-for='effort in openAIReasoningEffortList'
                :key='effort.value'
                :label='effort.label'
                :value='effort.value'
              />
            </el-select>
            <span class='form-switch-span'>
              对应 reasoning_effort 参数，适用于 OpenAI / Gemini 等，其他服务商请使用下方额外参数
            </span>
          </el-form-item>
          <el-form-item
            v-if='translateServiceThis.type === TranslateServiceEnum.OPEN_AI'
            label='额外参数'
          >
            <el-input
              v-model='translateServiceThis.extraParams'
              type='textarea'
              :autosize='{ minRows: 2, maxRows: 8 }'
              placeholder='JSON 格式，会合并到请求体中，例如：{"thinking": {"type": "disabled"}}'
              spellcheck='false'
              @change='openAIExtraParamsChange'
            />
            <el-dropdown trigger='click' @command='openAIExtraParamsPresetSelect'>
              <el-button size='small' style='margin-top: 5px'>插入常用参数</el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item
                    v-for='(preset, index) in openAIExtraParamsPresetList'
                    :key='index'
                    :command='preset'
                  >
                    {{ preset.label }}
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </el-form-item>
          <el-form-item
            v-if='translateServiceThis.type === TranslateServiceEnum.OPEN_AI'
            label='系统提示词'
          >
            <el-input
              v-model='translateServiceThis.systemPrompt'
              type='textarea'
              :autosize='{ minRows: 2, maxRows: 10 }'
              :placeholder='"留空使用内置提示词：" + OpenAIModelEnum.DEFAULT_SYSTEM_PROMPT'
              spellcheck='false'
              @change='openAIAdvancedInfoChange'
            />
            <el-button
              size='small'
              style='margin-top: 5px'
              @click='openAIPromptFillDefault("systemPrompt", OpenAIModelEnum.DEFAULT_SYSTEM_PROMPT)'
            >
              填入默认提示词
            </el-button>
          </el-form-item>
          <el-form-item
            v-if='translateServiceThis.type === TranslateServiceEnum.OPEN_AI'
            label='用户提示词'
          >
            <el-input
              v-model='translateServiceThis.userPrompt'
              type='textarea'
              :autosize='{ minRows: 2, maxRows: 10 }'
              :placeholder='"留空使用内置提示词，示例：" + OpenAIModelEnum.DEFAULT_USER_PROMPT'
              spellcheck='false'
              @change='openAIAdvancedInfoChange'
            />
            <el-button
              size='small'
              style='margin-top: 5px'
              @click='openAIPromptFillDefault("userPrompt", OpenAIModelEnum.DEFAULT_USER_PROMPT)'
            >
              填入示例模板
            </el-button>
            <span class='form-switch-span'>
              支持变量：{{ '{' + '{from}' + '}' }} 源语言、{{ '{' + '{to}' + '}' }} 目标语言、{{ '{' + '{text}' + '}' }} 待翻译内容（未使用时自动追加到末尾）。
              提示词修改后自动保存，仅作用于翻译，润色 / 总结 / 分析 / 解释代码仍使用内置提示词
            </span>
          </el-form-item>

          <el-form-item
            v-if='
              !TranslateServiceBuilder.getServiceConfigInfo(translateServiceThis.type).isOneAppKey
            '
            label='AppId'
          >
            <el-input
              v-model='translateServiceThis.appId'
              type='password'
              show-password
              placeholder='请输入AppId'
              spellcheck='false'
            />
          </el-form-item>
          <el-form-item label='AppKey'>
            <el-input
              v-model='translateServiceThis.appKey'
              type='password'
              show-password
              placeholder='请输入密钥'
              spellcheck='false'
            />
          </el-form-item>

          <el-form-item
            v-if='translateServiceThis.type === TranslateServiceEnum.AZURE_OPEN_AI'
            label='请求地址'
          >
            <el-input v-model='translateServiceThis.endpoint' type='text' spellcheck='false' />
          </el-form-item>
          <el-form-item
            v-if='translateServiceThis.type === TranslateServiceEnum.AZURE_OPEN_AI'
            label='部署名称'
          >
            <el-input
              v-model='translateServiceThis.deploymentName'
              type='text'
              spellcheck='false'
            />
          </el-form-item>

          <div class='translate-service-set-fun'>
            <div class='translate-service-use-text'>
              <el-tag v-if='checkIngStatus' type='info' effect='dark'> 验证中...</el-tag>
              <el-tag v-else-if='translateServiceThis.checkStatus' type='success' effect='dark'
              >验证成功
              </el-tag>
              <el-tag v-else-if='!translateServiceThis.checkStatus' type='warning' effect='dark'
              >待验证
              </el-tag>
            </div>
            <el-button plain :disabled='checkIngStatus' @click='translateServiceCheckAndSave'
            >验证
            </el-button>
          </div>
          <span class='form-switch-span'> 验证成功后将会保存配置信息 </span>
        </el-form>
        <div v-else>
          <span class='form-switch-span'> 内置翻译源 - 无需配置 </span>
          <div
            v-if='
              translateServiceThis.type === TranslateServiceEnum.BING ||
              translateServiceThis.type === TranslateServiceEnum.BING_DICT
            '
            class='translate-service-bing-msg-block'
          >
            <el-divider />
            <span class='translate-service-bing-msg-title'>建议：</span>
            <span class='translate-service-bing-msg'>开启了Bing字典翻译源就不用再开启Bing翻译</span>
            <span class='translate-service-bing-msg'>Bing翻译 = Bing翻译</span>
            <span class='translate-service-bing-msg'>Bing字典 = Bing翻译 + Bing字典</span>
          </div>
          <div
            v-else-if='translateServiceThis.type === TranslateServiceEnum.EC_DICT'
            class='translate-service-bing-msg-block'
          >
            <el-divider />
            <span class='translate-service-bing-msg-title'>注意：在使用前需要先导入离线库</span>
            <span class='translate-service-bing-msg'>导入教程请查看官网：</span>
            <span class='translate-service-bing-msg'>翻译源申请 -> 简明英汉词典(离线)</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
<script setup lang='ts'>
import { computed, nextTick, ref, watch } from 'vue'
import draggable from 'vuedraggable'
import { Minus, Plus } from '@element-plus/icons-vue'
import ModelPicker from './ModelPicker.vue'

import {
  buildTranslateService,
  getTranslateServiceMap,
  setTranslateServiceMap,
  TranslateServiceBuilder
} from '../../../../utils/translateServiceUtil'
import { isNotNull, isNotUrl, isNull } from '../../../../../../common/utils/validate'
import TranslateServiceEnum from '../../../../../../common/enums/TranslateServiceEnum'
import ElMessageExtend from '../../../../utils/messageExtend'
import { REnum } from '../../../../enums/REnum'
import {
  OpenAIExtraParamsPresetList,
  OpenAIModelEnum,
  OpenAIReasoningEffortList
} from '../../../../../../common/enums/OpenAIModelEnum'
import type { OpenAICustomAction } from '../../../../../../common/channel/translate/info/OpenAIInfo'
import { mergeModelEntries, ModelEntry } from '../../../../../../common/utils/modelListUtil'
import { random } from '../../../../../../common/utils/strUtil'

// 翻译服务验证状态
const checkIngStatus = ref(false)

// 可添加的翻译源列表 先把 values 格式转换为数组
// TTimeAI 翻译源依赖会员登录 已不再提供
const translateServiceSelectMenuListTemp = Array.from(
  TranslateServiceBuilder.getServiceList().values()
).filter((service) => service.type !== TranslateServiceEnum.TTIME_AI)
// 这里获取翻译源对应的内置翻译源状态
translateServiceSelectMenuListTemp.forEach((service) => {
  service['isBuiltIn'] = buildTranslateService(service.type)?.['isBuiltIn']
})
// 根据内置状态进行排序分组
translateServiceSelectMenuListTemp.sort((a, b) => a['isBuiltIn'] - b['isBuiltIn'])
// 因为是否内置翻译源只有两种状态 是 与 否
// 获取第一条数据的内置状态
const lastIsBuiltIn = translateServiceSelectMenuListTemp[0]['isBuiltIn']
// 然后这里跳过第一条数据 往后开始寻找 与第一条内置状态不一致的则说明可以设置 分割状态标记了
for (let i = 1; i < translateServiceSelectMenuListTemp.length; i++) {
  if (translateServiceSelectMenuListTemp[i]['isBuiltIn'] !== lastIsBuiltIn) {
    // 因为需要对数据集进行内置与非内置的翻译源分组 所以这里需要对数据进行处理
    translateServiceSelectMenuListTemp[i]['dividedStatus'] = true
    break
  }
}

// 获取缓存中的翻译服务list
const translateServiceSelectMenuList = ref(translateServiceSelectMenuListTemp)

const openAIModelList = OpenAIModelEnum.MODEL_LIST
const openAIReasoningEffortList = OpenAIReasoningEffortList
const openAIExtraParamsPresetList = OpenAIExtraParamsPresetList

/**
 * 模型输入提示
 *
 * @param queryString 输入内容
 * @param callback    回调
 */
const openAIModelSuggestions = (queryString: string, callback): void => {
  const query = (queryString ?? '').toLowerCase()
  callback(
    openAIModelList.filter((model) => isNull(query) || model.value.toLowerCase().includes(query))
  )
}

/**
 * OpenAI 模型 / 思考强度 / 额外参数修改后直接保存 无需重新验证
 */
const openAIAdvancedInfoChange = (): void => {
  saveService(translateServiceThis.value)
  // 更新翻译源通知
  window.api.updateTranslateServiceNotify()
}

/**
 * 填入默认提示词 - 已有内容时不覆盖
 *
 * @param key    字段
 * @param prompt 默认提示词
 */
const openAIPromptFillDefault = (key: string, prompt: string): void => {
  if (isNotNull(translateServiceThis.value[key]?.trim())) {
    return ElMessageExtend.warning('请先清空当前提示词后再填入')
  }
  translateServiceThis.value[key] = prompt
  openAIAdvancedInfoChange()
}

/**
 * 额外参数修改
 */
const openAIExtraParamsChange = (): void => {
  const extraParams = translateServiceThis.value.extraParams
  if (isNotNull(extraParams) && isNotNull(extraParams.trim())) {
    try {
      const json = JSON.parse(extraParams)
      if (typeof json !== 'object' || Array.isArray(json) || json === null) {
        throw new Error()
      }
    } catch (e) {
      return ElMessageExtend.warning('额外参数需要是 JSON 对象格式，例如：{"thinking": {"type": "disabled"}}')
    }
  }
  openAIAdvancedInfoChange()
}

/**
 * 插入常用额外参数 - 与已填写的参数合并
 *
 * @param preset 常用参数
 */
const openAIExtraParamsPresetSelect = (preset): void => {
  let params = {}
  const extraParams = translateServiceThis.value.extraParams
  if (isNotNull(extraParams) && isNotNull(extraParams.trim())) {
    try {
      params = JSON.parse(extraParams)
    } catch (e) {
      return ElMessageExtend.warning('当前额外参数不是合法的 JSON，请先修正后再插入')
    }
  }
  translateServiceThis.value.extraParams = JSON.stringify({ ...params, ...preset.value }, null, 2)
  openAIAdvancedInfoChange()
}

/**
 * 设置当前选中项默认为第一个翻译服务
 */
const selectOneServiceThis = (): void => {
  translateServiceThis.value = translateServiceMap.value.get(
    translateServiceMap.value.entries().next().value[0]
  )
}

// 获取缓存中的翻译服务list
const translateServiceMap = ref(getTranslateServiceMap())
// 获取缓存中的翻译服务list
const translateServiceList = ref([...translateServiceMap.value.values()])
// 当前选择的翻译服务
const translateServiceThis = ref()
// 设置当前选中项默认为第一个翻译服务
selectOneServiceThis()

const actionName = ref()
const customActionDraft = ref<OpenAICustomAction | null>(null)

// 模型列表拉取状态
type ModelFetchStatus = 'idle' | 'loading' | 'ok' | 'error'
const modelFetchStatus = ref<ModelFetchStatus>('idle')
const modelFetchMessage = ref('')
const modelFetchTitle = ref('')
// 每个翻译源已拉取的模型列表 - 切换翻译源后仍然保留
const fetchedModelMap = ref<Record<string, ModelEntry[]>>({})

// 内置模型列表 - 仅在未拉取到列表时作为候选
const openAIBuiltinModelEntries: ModelEntry[] = openAIModelList.map((model) => ({
  id: model.value,
  label: model.label ?? ''
}))

// 当前翻译源可选的模型列表 - 已拉取则优先使用 并始终保留当前已填写的模型
const openAIModelEntries = computed<ModelEntry[]>(() =>
  mergeModelEntries(
    fetchedModelMap.value[translateServiceThis.value?.id],
    openAIBuiltinModelEntries,
    translateServiceThis.value?.model
  )
)

/**
 * 根据已拉取的模型列表刷新状态提示
 */
const refreshModelFetchMessage = (): void => {
  const fetched = fetchedModelMap.value[translateServiceThis.value?.id]
  if (fetched?.length) {
    modelFetchStatus.value = 'ok'
    modelFetchMessage.value = `已拉取 ${fetched.length} 个模型`
    modelFetchTitle.value = '点击模型框右侧的箭头即可搜索并选择模型'
    return
  }
  modelFetchStatus.value = 'idle'
  modelFetchMessage.value = ''
  modelFetchTitle.value = ''
}

/**
 * 拉取当前 OpenAI 翻译源的模型列表
 * 使用页面上尚未保存的请求地址与密钥
 */
const fetchModelList = async (): Promise<void> => {
  const service = translateServiceThis.value
  if (!service || service.type !== TranslateServiceEnum.OPEN_AI) {
    return
  }
  if (modelFetchStatus.value === 'loading') {
    return
  }
  if (isNull(service.appKey)) {
    modelFetchStatus.value = 'error'
    modelFetchMessage.value = '请先填写 AppKey 后再拉取模型列表'
    modelFetchTitle.value = modelFetchMessage.value
    return
  }
  modelFetchStatus.value = 'loading'
  modelFetchMessage.value = '正在拉取模型列表…'
  modelFetchTitle.value = ''
  try {
    const res = await window.api.apiFetchModelList(service.requestUrl, service.appKey)
    if (res.code === REnum.SUCCESS) {
      const models: ModelEntry[] = res.data?.models ?? []
      fetchedModelMap.value = { ...fetchedModelMap.value, [service.id]: models }
      refreshModelFetchMessage()
      return
    }
    modelFetchStatus.value = 'error'
    modelFetchMessage.value = res.msg || '拉取模型列表失败'
    modelFetchTitle.value = modelFetchMessage.value
  } catch (e) {
    modelFetchStatus.value = 'error'
    modelFetchMessage.value = `拉取模型列表失败：${e instanceof Error ? e.message : String(e)}`
    modelFetchTitle.value = modelFetchMessage.value
  }
}

watch(() => translateServiceThis.value?.id, () => {
  customActionDraft.value = null
  // 切换翻译源时恢复该翻译源已有的拉取结果
  if (modelFetchStatus.value !== 'loading') {
    refreshModelFetchMessage()
  }
})

const editAction = (action: OpenAICustomAction): void => {
  customActionDraft.value = { ...action }
  nextTick(() => actionName.value?.focus())
}

const addCustomAction = (): void => {
  editAction({ id: random(), name: '', prompt: '' })
}

const moveAction = (index: number, offset: number): void => {
  const actions: OpenAICustomAction[] = translateServiceThis.value.customActions
  const [action] = actions.splice(index, 1)
  actions.splice(index + offset, 0, action)
  openAIAdvancedInfoChange()
}

const saveCustomAction = (): void => {
  const draft = customActionDraft.value
  if (!draft) return
  const name = draft.name.trim()
  const prompt = draft.prompt.trim()
  if (!name || !prompt) {
    ElMessageExtend.warning('请输入功能名称和提示词')
    return
  }
  const actions: OpenAICustomAction[] = translateServiceThis.value.customActions ?? []
  if (actions.some((action) => action.id !== draft.id && action.name === name)) {
    ElMessageExtend.warning('此功能名称已存在')
    return
  }
  const action = { id: draft.id, name, prompt, systemPrompt: draft.systemPrompt?.trim() || undefined }
  translateServiceThis.value.customActions = actions.some(({ id }) => id === action.id)
    ? actions.map((previous) => (previous.id === action.id ? action : previous))
    : [...actions, action]
  openAIAdvancedInfoChange()
  customActionDraft.value = null
}

const deleteCustomAction = (id: string): void => {
  translateServiceThis.value.customActions = translateServiceThis.value.customActions.filter(
    (action: OpenAICustomAction) => action.id !== id
  )
  if (customActionDraft.value?.id === id) customActionDraft.value = null
  openAIAdvancedInfoChange()
}

/**
 * 选择翻译服务
 *
 * @param translateService 翻译服务
 */
const selectTranslateService = (translateService: any): void => {
  translateServiceThis.value = translateService
  // 开启翻译服务验证加载状态
  checkIngStatus.value = false
}

/**
 * 新增翻译服务
 *
 * @param type 翻译类型
 */
const addTranslateService = (type: string): void => {
  const insideTranslateServiceMap = getTranslateServiceMap()
  for (const translateService of insideTranslateServiceMap.values()) {
    // 如果已经添加了内置服务 则不允许重复添加
    if (
      !TranslateServiceBuilder.getServiceConfigInfo(type).isKey &&
      type === translateService.type
    ) {
      ElMessageExtend.warning('此服务已存在了，请勿重复添加')
      return
    }
  }
  const service = buildTranslateService(type)
  if (null !== service) {
    saveService(service)
    translateServiceThis.value = service
  }
  // 更新翻译源通知
  window.api.updateTranslateServiceNotify()
}

/**
 * 删除翻译服务
 */
const deleteTranslateService = (): void => {
  const insideTranslateServiceMap = getTranslateServiceMap()
  if (insideTranslateServiceMap.size <= 1) {
    return ElMessageExtend.warning('不能删除所有翻译源')
  }
  insideTranslateServiceMap.delete(translateServiceThis.value.id)
  setTranslateServiceMap(insideTranslateServiceMap)
  // 更新页面绑定翻译服务数据
  updateThisServiceMap(insideTranslateServiceMap)
  // 设置当前选中项默认为第一个翻译服务
  selectOneServiceThis()
  // 更新翻译源通知
  window.api.updateTranslateServiceNotify()
}

/**
 * 当前选择的翻译服务验证
 * 验证结果会通过调用返回给 apiCheckTranslateCallbackEvent 方法
 */
const translateServiceCheckAndSave = (): void => {
  const value = translateServiceThis.value
  if (
    (isNull(value.appId) &&
      !TranslateServiceBuilder.getServiceConfigInfo(value.type).isOneAppKey) ||
    isNull(value.appKey)
  ) {
    return ElMessageExtend.warning('请输入密钥信息后再进行验证')
  }
  if (TranslateServiceEnum.OPEN_AI === value.type) {
    if (isNotUrl(value.requestUrl)) {
      value.requestUrl = OpenAIModelEnum.REQUEST_URL
    } else {
      // 检查尾部的斜杠
      if (value.requestUrl.endsWith('/')) {
        // 移除尾部的斜杠
        value.requestUrl = value.requestUrl.slice(0, -1)
      }
    }
  }

  const info = {
    id: value.id,
    appId: value.appId,
    appKey: value.appKey
  }
  const defaultInfo = TranslateServiceBuilder.getServiceConfigInfo(value.type).defaultInfo
  if (isNotNull(defaultInfo)) {
    Object.keys(defaultInfo).forEach((key) => {
      info[key] = value[key]
    })
  }
  window.api.apiUniteTranslateCheck(value.type, info)
  // 开启翻译服务验证加载状态
  checkIngStatus.value = true
}

/**
 * 翻译服务验证回调 - translateServiceCheckAndSave 触发后结果回调到这里
 */
window.api.apiCheckTranslateCallbackEvent((type, res) => {
  // 关闭翻译服务验证加载状态
  checkIngStatus.value = false
  let useStatus: boolean
  let checkStatus: boolean
  if (res.code === REnum.SUCCESS) {
    useStatus = true
    checkStatus = true
    ElMessageExtend.success('验证通过 , 自动保存成功')
  } else if (res.code === REnum.ERROR) {
    useStatus = false
    checkStatus = false
    ElMessageExtend.warning(res.msg !== '' ? res.msg : '验证失败，请检查密钥是否可用')
  }
  const insideTranslateServiceMap = getTranslateServiceMap()
  const data = res.data
  const insideTranslateService = insideTranslateServiceMap.get(data.id)
  insideTranslateService.useStatus = useStatus
  insideTranslateService.checkStatus = checkStatus
  insideTranslateService.appId = data.appId
  insideTranslateService.appKey = data.appKey
  // 每个服务可能会有其他附带值 根据配置动态加载
  // 例如：OpenAI 会有模型选择
  const defaultInfo = TranslateServiceBuilder.getServiceConfigInfo(type).defaultInfo
  if (isNotNull(defaultInfo)) {
    Object.keys(defaultInfo).forEach((key) => {
      insideTranslateService[key] = data[key]
    })
  }
  // 验证成功后处理
  if (useStatus && checkStatus) {
    // 关闭其他已开启的相同类型翻译服务
    serviceCloseOtherSameTypesInUse(insideTranslateService)
  }
  saveService(insideTranslateService)
  if (translateServiceThis.value.id === insideTranslateService.id) {
    translateServiceThis.value = insideTranslateService
    // 验证通过后自动拉取一次模型列表 便于直接选择模型
    if (useStatus && checkStatus && type === TranslateServiceEnum.OPEN_AI) {
      fetchModelList()
    }
  }
  // 更新翻译源通知
  window.api.updateTranslateServiceNotify()
})

/**
 * 翻译服务使用状态更改事件
 *
 * @param translateService 更改的翻译源信息
 */
const serviceUseStatusChange = (translateService): void => {
  if (translateService.useStatus && !translateService.checkStatus) {
    translateService.useStatus = false
    return ElMessageExtend.warning('未验证的服务无法使用')
  }
  // 关闭其他已开启的相同类型翻译服务
  serviceCloseOtherSameTypesInUse(translateService)
  // 保存翻译源更新的信息
  saveService(translateService)
  // 更新翻译源通知
  window.api.updateTranslateServiceNotify()
}

/**
 * 关闭其他已开启的相同类型翻译服务
 *
 * @param translateService 当前开启的服务
 */
const serviceCloseOtherSameTypesInUse = (translateService): void => {
  for (const insideTranslateService of getTranslateServiceMap().values()) {
    if (
      insideTranslateService.type === translateService.type &&
      insideTranslateService.useStatus &&
      translateService.useStatus
    ) {
      insideTranslateService.useStatus = false
      saveService(insideTranslateService)
      break
    }
  }
}

/**
 * 保存翻译源
 *
 * @param translateService 翻译源
 */
const saveService = (translateService): void => {
  const insideTranslateServiceMap = getTranslateServiceMap()
  insideTranslateServiceMap.set(translateService.id, translateService)
  setTranslateServiceMap(insideTranslateServiceMap)
  // 更新页面绑定翻译服务数据
  updateThisServiceMap(insideTranslateServiceMap)
}

/**
 * 服务排序拖动更改
 */
const serviceSortDragChange = (event): void => {
  const moved = event.moved
  // 将 Map 转换为数组
  const entries = Array.from(getTranslateServiceMap().entries())
    // 交换索引位置
  ;[entries[moved.oldIndex], entries[moved.newIndex]] = [
    entries[moved.newIndex],
    entries[moved.oldIndex]
  ]
  // 创建一个新的有序 Map
  const swappedMap = new Map(entries)
  setTranslateServiceMap(swappedMap)
  // 更新页面绑定翻译服务数据
  updateThisServiceMap(swappedMap)
  // 更新翻译源通知
  window.api.updateTranslateServiceNotify()
}

/**
 * 更新页面绑定翻译服务数据
 *
 * @param newTranslateServiceMap 新翻译服务数据
 */
const updateThisServiceMap = (newTranslateServiceMap): void => {
  translateServiceMap.value = newTranslateServiceMap
  translateServiceList.value = [...translateServiceMap.value.values()]
}

/**
 * 服务名称输入监听
 */
const serviceNameInput = (): void => {
  // 保存翻译源更新的信息
  saveService(translateServiceThis.value)
  // 更新翻译源通知
  window.api.updateTranslateServiceNotify()
}
</script>

<style lang='scss' scoped>
@import '../../../../css/set';

.action-section :deep(.el-form-item__content) {
  margin-left: 0 !important;
}

.model-fetch-head {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  margin-bottom: 6px;
}

.model-fetch-status {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  line-height: 1.4;
  color: var(--ttime-tips-text-color);
  overflow-wrap: anywhere;

  &.ok {
    color: var(--el-color-success);
  }

  &.error {
    color: var(--el-color-danger);
  }
}

.action-editor, .action-draft {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  width: 100%;
  font-size: 13px;
  line-height: 1.5;
}

.action-editor {
  padding: 12px;
  box-sizing: border-box;
  background: var(--ttime-color-background);
  border-radius: 8px;
}

.action-heading, .action-row, .action-buttons {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}

.action-row {
  padding-top: 6px;
  border-top: 1px solid var(--ttime-translate-border-color);

  > span {
    flex: 1 1 90px;
    min-width: 0;
  }
}

.action-buttons button {
  margin: 0;
}

.action-buttons button[title] {
  background: transparent;
  border: 0;
  color: inherit;
  cursor: pointer;
  padding: 4px 6px;

  &:disabled {
    opacity: .35;
    cursor: default;
  }
}

@import '../../../../css/service-panel';

.translate-service-bing-msg-block {
  display: flex;
  flex-direction: column;
  font-size: 12px;
  color: var(--ttime-tips-text-color);

  .translate-service-bing-msg-title {
    margin-top: 7px;
    font-weight: 600;
  }

  .translate-service-bing-msg {
    margin: 7px 0 0 10px;
  }
}
</style>
