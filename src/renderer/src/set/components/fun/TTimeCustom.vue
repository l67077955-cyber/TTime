<template>
  <div class="custom-actions-page">
    <header class="page-heading">
      <div>
        <h1>TTime 自定义</h1>
        <p>集中管理自定义功能；启用翻译源后，功能会按列表顺序显示在结果菜单中。</p>
      </div>
      <el-button type="primary" :disabled="services.length === 0" @click="requestNew"
        >新增功能</el-button
      >
    </header>

    <div class="custom-actions-grid">
      <section class="action-list-panel" aria-label="功能列表">
        <div class="list-heading">
          <span>功能</span>
          <span>{{ rows.length }} 项</span>
        </div>
        <el-scrollbar class="action-list-scroll">
          <div v-if="rows.length" class="action-list">
            <div
              v-for="row in rows"
              :key="row.key"
              class="action-list-item"
              :class="{ active: currentKey === row.key && !isNew }"
            >
              <button
                type="button"
                class="action-select"
                :aria-label="`编辑功能 ${row.action.name}`"
                @click="requestSelect(row)"
              >
                <span class="action-name" :title="row.action.name">{{ row.action.name }}</span>
                <span class="action-source" :title="row.serviceName">
                  {{ row.serviceName }} · {{ row.serviceEnabled ? '已启用' : '未启用' }}
                </span>
              </button>
              <div class="sort-buttons">
                <button
                  type="button"
                  title="上移"
                  :aria-label="`上移 ${row.action.name}`"
                  :disabled="row.index === 0 || isDirty"
                  @click="moveAction(row, -1)"
                >
                  ↑
                </button>
                <button
                  type="button"
                  title="下移"
                  :aria-label="`下移 ${row.action.name}`"
                  :disabled="row.index === row.actionCount - 1 || isDirty"
                  @click="moveAction(row, 1)"
                >
                  ↓
                </button>
              </div>
            </div>
          </div>
          <div v-else class="list-empty">
            <strong>还没有自定义功能</strong>
            <span v-if="services.length">点击“新增功能”开始创建</span>
            <span v-else>请先在翻译源设置中添加 OpenAI 翻译源</span>
          </div>
        </el-scrollbar>
        <div class="list-footer">
          <el-button size="small" :disabled="services.length === 0" @click="requestNew"
            >＋ 新增</el-button
          >
          <el-button size="small" type="danger" plain :disabled="!draft" @click="deleteCurrent">
            删除当前
          </el-button>
        </div>
      </section>

      <section v-if="draft" class="action-editor" aria-label="功能详情">
        <div class="editor-heading">
          <h2>{{ draft.name.trim() || '未命名功能' }}</h2>
          <el-tag v-if="isDirty" size="small" type="warning" effect="plain">未保存</el-tag>
          <span v-else class="saved-label">已保存</span>
        </div>

        <el-scrollbar class="editor-scroll">
          <el-form label-position="top" class="editor-form" @submit.prevent>
            <div class="basic-fields">
              <el-form-item label="功能名称" for="custom-action-name" required :error="nameError">
                <el-input
                  id="custom-action-name"
                  ref="actionNameInput"
                  v-model="draft.name"
                  maxlength="40"
                  placeholder="例如：提取要点"
                  spellcheck="false"
                  @input="nameError = ''"
                />
              </el-form-item>
              <el-form-item label="所属翻译源" for="custom-action-service">
                <el-select id="custom-action-service" v-model="draft.serviceId" style="width: 100%">
                  <el-option
                    v-for="service in services"
                    :key="service.id"
                    :label="service.serviceName"
                    :value="service.id"
                  />
                </el-select>
              </el-form-item>
            </div>

            <el-form-item label="系统提示词（可选）" for="custom-action-system">
              <el-input
                id="custom-action-system"
                v-model="draft.systemPrompt"
                type="textarea"
                :autosize="{ minRows: 3, maxRows: 6 }"
                placeholder="例如：你是专业编辑。留空使用默认指令。"
                spellcheck="false"
              />
            </el-form-item>

            <el-form-item
              label="用户提示词"
              for="custom-action-prompt"
              required
              :error="promptError"
            >
              <el-input
                id="custom-action-prompt"
                v-model="draft.prompt"
                type="textarea"
                :autosize="{ minRows: 6, maxRows: 12 }"
                placeholder="输入提示词"
                spellcheck="false"
                @input="promptError = ''"
              />
            </el-form-item>

            <div class="variable-tools">
              <span>插入变量</span>
              <button type="button" @click="insertVariable('{{text}}')">
                <code>{{ '{' + '{text}' + '}' }}</code> 原文
              </button>
              <button type="button" @click="insertVariable('{{from}}')">
                <code>{{ '{' + '{from}' + '}' }}</code> 源语言
              </button>
              <button type="button" @click="insertVariable('{{to}}')">
                <code>{{ '{' + '{to}' + '}' }}</code> 功能名称
              </button>
            </div>
            <p class="variable-hint">
              用户提示词中未使用 {{ '{' + '{text}' + '}' }} 时会自动追加原文。自定义功能中的
              {{ '{' + '{to}' + '}' }} 会替换为功能名称，不是目标语言。
            </p>
          </el-form>
        </el-scrollbar>

        <div class="editor-footer">
          <span class="editor-status">{{ isDirty ? '修改将在保存后生效' : '所有修改已保存' }}</span>
          <el-button type="primary" @click="saveAction">保存功能</el-button>
          <el-button :disabled="!isDirty" @click="cancelEdit">取消</el-button>
          <el-button type="danger" plain @click="deleteCurrent">删除功能</el-button>
        </div>
      </section>

      <section v-else class="action-editor editor-empty" aria-label="功能详情">
        <strong>{{ services.length ? '选择或新增一个功能' : '暂无可用的 OpenAI 翻译源' }}</strong>
        <span>{{
          services.length ? '在左侧选择功能进行编辑。' : '添加翻译源后，即可在这里创建自定义功能。'
        }}</span>
        <el-button v-if="services.length" type="primary" @click="requestNew">新增功能</el-button>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { ElMessageBox } from 'element-plus'
import { getTranslateServiceMap, setTranslateServiceMap } from '../../../utils/translateServiceUtil'
import TranslateServiceEnum from '../../../../../common/enums/TranslateServiceEnum'
import type { OpenAICustomAction } from '../../../../../common/channel/translate/info/OpenAIInfo'
import { random } from '../../../../../common/utils/strUtil'
import ElMessageExtend from '../../../utils/messageExtend'

interface OpenAIService {
  id: string
  serviceName: string
  useStatus?: boolean
  customActions?: OpenAICustomAction[]
}

interface ActionRow {
  key: string
  serviceId: string
  serviceName: string
  serviceEnabled: boolean
  action: OpenAICustomAction
  index: number
  actionCount: number
}

interface CustomActionDraft extends OpenAICustomAction {
  serviceId: string
}

const loadServices = (): OpenAIService[] => {
  const result: OpenAIService[] = []
  for (const service of getTranslateServiceMap().values()) {
    if (service.type === TranslateServiceEnum.OPEN_AI) result.push(service)
  }
  return result
}

const services = ref<OpenAIService[]>(loadServices())
const rows = computed<ActionRow[]>(() =>
  services.value.flatMap((service) => {
    const actions = service.customActions ?? []
    return actions.map((action, index) => ({
      key: `${service.id}:${action.id}`,
      serviceId: service.id,
      serviceName: service.serviceName,
      serviceEnabled: !!service.useStatus,
      action,
      index,
      actionCount: actions.length
    }))
  })
)

const draft = ref<CustomActionDraft | null>(null)
const selectedServiceId = ref('')
const selectedActionId = ref('')
const isNew = ref(false)
const nameError = ref('')
const promptError = ref('')
const actionNameInput = ref()

const currentKey = computed(() => `${selectedServiceId.value}:${selectedActionId.value}`)
const currentRow = computed(() => rows.value.find((row) => row.key === currentKey.value))
const isDirty = computed(() => {
  if (!draft.value) return false
  if (isNew.value) return true
  const original = currentRow.value?.action
  if (!original) return true
  return (
    draft.value.serviceId !== selectedServiceId.value ||
    draft.value.name !== original.name ||
    draft.value.prompt !== original.prompt ||
    (draft.value.systemPrompt ?? '') !== (original.systemPrompt ?? '')
  )
})

const notifyChanged = (): void => {
  window.api.updateTranslateServiceNotify()
}

const refreshServices = (): void => {
  services.value = loadServices()
}

const selectRow = (row: ActionRow): void => {
  selectedServiceId.value = row.serviceId
  selectedActionId.value = row.action.id
  draft.value = { ...row.action, serviceId: row.serviceId }
  isNew.value = false
  nameError.value = ''
  promptError.value = ''
}

const selectFirst = (): void => {
  const first = rows.value[0]
  if (first) {
    selectRow(first)
  } else {
    draft.value = null
    selectedServiceId.value = ''
    selectedActionId.value = ''
    isNew.value = false
  }
}

const beginNew = (): void => {
  const serviceId = draft.value?.serviceId || selectedServiceId.value || services.value[0]?.id
  if (!serviceId) {
    ElMessageExtend.warning('请先在翻译源设置中添加 OpenAI 翻译源')
    return
  }
  const id = random()
  draft.value = { id, serviceId, name: '', prompt: '', systemPrompt: '' }
  selectedServiceId.value = serviceId
  selectedActionId.value = id
  isNew.value = true
  nameError.value = ''
  promptError.value = ''
  nextTick(() => actionNameInput.value?.focus())
}

const guardUnsaved = async (operation: () => void): Promise<void> => {
  if (!isDirty.value) {
    operation()
    return
  }
  try {
    await ElMessageBox.confirm('当前功能有未保存的修改，继续操作将丢失这些修改。', '放弃修改？', {
      confirmButtonText: '放弃修改',
      cancelButtonText: '继续编辑',
      type: 'warning'
    })
    operation()
  } catch {
    // 用户选择继续编辑，保留当前草稿。
  }
}

const requestSelect = async (row: ActionRow): Promise<void> => {
  if (row.key === currentKey.value && !isNew.value) return
  await guardUnsaved(() => selectRow(row))
}

const requestNew = async (): Promise<void> => {
  await guardUnsaved(beginNew)
}

const saveAction = (): void => {
  const value = draft.value
  if (!value) return
  const name = value.name.trim()
  const prompt = value.prompt.trim()
  nameError.value = name ? '' : '请输入功能名称'
  promptError.value = prompt ? '' : '请输入用户提示词'
  if (!name || !prompt) return

  const translateServiceMap = getTranslateServiceMap()
  const destination = translateServiceMap.get(value.serviceId)
  if (!destination || destination.type !== TranslateServiceEnum.OPEN_AI) {
    ElMessageExtend.warning('所属翻译源已不存在，请重新选择')
    refreshServices()
    return
  }
  const destinationActions: OpenAICustomAction[] = destination.customActions ?? []
  if (destinationActions.some((action) => action.id !== value.id && action.name === name)) {
    nameError.value = '此翻译源下已存在同名功能'
    return
  }

  if (!isNew.value && selectedServiceId.value !== value.serviceId) {
    const previous = translateServiceMap.get(selectedServiceId.value)
    if (previous) {
      previous.customActions = (previous.customActions ?? []).filter(
        (action: OpenAICustomAction) => action.id !== value.id
      )
    }
  }

  const action: OpenAICustomAction = {
    id: value.id,
    name,
    prompt,
    systemPrompt: value.systemPrompt?.trim() || undefined
  }
  const existingIndex = destinationActions.findIndex((item) => item.id === action.id)
  const nextActions = destinationActions.filter((item) => item.id !== action.id)
  nextActions.splice(existingIndex < 0 ? nextActions.length : existingIndex, 0, action)
  destination.customActions = nextActions
  selectedServiceId.value = destination.id
  selectedActionId.value = action.id
  isNew.value = false
  setTranslateServiceMap(translateServiceMap)
  notifyChanged()
  refreshServices()
  const savedRow = rows.value.find((row) => row.key === currentKey.value)
  if (savedRow) selectRow(savedRow)
  ElMessageExtend.success(`已保存「${name}」`)
}

const cancelEdit = (): void => {
  if (isNew.value) {
    selectFirst()
  } else if (currentRow.value) {
    selectRow(currentRow.value)
  }
}

const deleteCurrent = async (): Promise<void> => {
  const value = draft.value
  if (!value) return
  try {
    await ElMessageBox.confirm(`确定删除“${value.name.trim() || '未命名功能'}”吗？`, '删除功能', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
      confirmButtonClass: 'el-button--danger'
    })
  } catch {
    return
  }
  if (!isNew.value) {
    const translateServiceMap = getTranslateServiceMap()
    const service = translateServiceMap.get(selectedServiceId.value)
    if (service) {
      service.customActions = (service.customActions ?? []).filter(
        (action: OpenAICustomAction) => action.id !== selectedActionId.value
      )
      setTranslateServiceMap(translateServiceMap)
      notifyChanged()
    }
  }
  refreshServices()
  selectFirst()
  ElMessageExtend.success('已删除功能')
}

const moveAction = (row: ActionRow, offset: number): void => {
  if (isDirty.value) return
  const translateServiceMap = getTranslateServiceMap()
  const service = translateServiceMap.get(row.serviceId)
  const actions: OpenAICustomAction[] = service?.customActions ?? []
  const targetIndex = row.index + offset
  if (targetIndex < 0 || targetIndex >= actions.length) return
  const [action] = actions.splice(row.index, 1)
  actions.splice(targetIndex, 0, action)
  service.customActions = actions
  setTranslateServiceMap(translateServiceMap)
  notifyChanged()
  refreshServices()
}

const insertVariable = (variable: string): void => {
  if (!draft.value) return
  const element = document.getElementById('custom-action-prompt')
  if (!(element instanceof HTMLTextAreaElement)) {
    draft.value.prompt += variable
    return
  }
  const start = element.selectionStart
  const end = element.selectionEnd
  draft.value.prompt = `${draft.value.prompt.slice(0, start)}${variable}${draft.value.prompt.slice(
    end
  )}`
  nextTick(() => {
    element.focus()
    element.setSelectionRange(start + variable.length, start + variable.length)
  })
}

selectFirst()
</script>

<style lang="scss" scoped>
@import '../../../css/set';

.custom-actions-page {
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: calc(100vh - 76px);
  min-height: 0;
}

.page-heading {
  display: flex;
  flex: none;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;

  h1 {
    margin: 0;
    color: var(--ttime-text-color);
    font-size: 16px;
    line-height: 1.5;
  }

  p {
    margin: 2px 0 0;
    color: var(--ttime-tips-text-color);
    font-size: 12px;
    line-height: 1.5;
  }
}

.custom-actions-grid {
  display: grid;
  flex: 1;
  grid-template-columns: 210px minmax(0, 1fr);
  gap: 12px;
  min-height: 0;
}

.action-list-panel,
.action-editor {
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border-radius: 8px;
  background: var(--ttime-translate-service-color-background);
}

.action-list-panel {
  display: flex;
  flex-direction: column;
  padding: 8px;
}

.list-heading {
  display: flex;
  flex: none;
  justify-content: space-between;
  padding: 2px 4px 7px;
  color: var(--ttime-tips-text-color);
  font-size: 12px;
}

.action-list-scroll {
  flex: 1;
  min-height: 0;
}

.action-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-right: 2px;
}

.action-list-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 3px;
  padding: 5px;
  border-radius: 6px;

  &:hover,
  &.active {
    background: var(--ttime-translate-service-block-hover-background);
  }

  &.active {
    box-shadow: inset 3px 0 var(--el-color-primary);
  }
}

.action-select {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
  padding: 2px 4px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.action-name,
.action-source {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.action-name {
  color: var(--ttime-text-color);
  font-size: 13px;
}

.action-source {
  color: var(--ttime-tips-text-color);
  font-size: 11px;
}

.sort-buttons {
  display: flex;
  flex-direction: column;
  gap: 2px;

  button {
    width: 24px;
    height: 22px;
    padding: 0;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: var(--el-text-color-regular);
    cursor: pointer;

    &:hover:not(:disabled) {
      background: var(--ttime-input-tools-activity-color);
    }

    &:disabled {
      opacity: 0.35;
      cursor: default;
    }
  }
}

.list-footer {
  display: flex;
  flex: none;
  gap: 6px;
  padding-top: 8px;

  .el-button {
    flex: 1;
    min-width: 0;
    margin: 0;
    padding-right: 8px;
    padding-left: 8px;
  }
}

.list-empty,
.editor-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 8px;
  height: 100%;
  padding: 20px 10px;
  box-sizing: border-box;
  color: var(--ttime-tips-text-color);
  font-size: 12px;
  text-align: center;

  strong {
    color: var(--el-text-color-regular);
    font-size: 13px;
  }
}

.action-editor {
  display: flex;
  flex-direction: column;
}

.editor-heading {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  padding: 10px 12px 8px;

  h2 {
    overflow: hidden;
    margin: 0;
    color: var(--ttime-text-color);
    font-size: 14px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.saved-label {
  color: var(--ttime-tips-text-color);
  font-size: 12px;
}

.editor-scroll {
  flex: 1;
  min-height: 0;
}

.editor-form {
  padding: 0 12px 12px;

  :deep(.el-form-item) {
    margin-bottom: 12px;
  }

  :deep(.el-form-item__label) {
    margin-bottom: 4px;
    line-height: 1.4;
  }
}

.basic-fields {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 10px;
}

.variable-tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  color: var(--el-text-color-regular);
  font-size: 12px;

  button {
    padding: 3px 8px;
    border: 1px dashed var(--ttime-translate-border-color);
    border-radius: 12px;
    background: transparent;
    color: var(--el-text-color-regular);
    font: inherit;
    cursor: pointer;

    &:hover {
      border-color: var(--el-color-primary);
      color: var(--ttime-text-color);
    }
  }
}

.variable-hint {
  margin: 7px 0 0;
  color: var(--ttime-tips-text-color);
  font-size: 12px;
  line-height: 1.6;
}

.editor-footer {
  display: flex;
  flex: none;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 12px;
  border-top: 1px solid var(--ttime-translate-border-color);

  .el-button {
    margin: 0;
  }
}

.editor-status {
  flex: 1;
  min-width: 100px;
  color: var(--ttime-tips-text-color);
  font-size: 12px;
}

button:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 1px;
}
</style>
