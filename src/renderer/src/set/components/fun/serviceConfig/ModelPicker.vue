<template>
  <div ref='fieldRef' class='model-picker'>
    <el-input
      :model-value='modelValue'
      :placeholder='placeholder'
      clearable
      spellcheck='false'
      @update:model-value='onInput'
      @change='onNativeChange'
    >
      <template #suffix>
        <button
          type='button'
          class='model-picker-caret'
          :class='{ open: open }'
          :aria-expanded='open'
          aria-haspopup='listbox'
          aria-label='展开模型列表'
          title='展开模型列表'
          @mousedown.prevent
          @click='toggle'
        >
          <svg viewBox='0 0 10 6' aria-hidden='true'>
            <path
              d='M1 1l4 4 4-4'
              fill='none'
              stroke='currentColor'
              stroke-width='1.5'
              stroke-linecap='round'
              stroke-linejoin='round'
            />
          </svg>
        </button>
      </template>
    </el-input>

    <teleport to='body'>
      <div v-if='open' ref='popupRef' class='model-picker-popup' :style='popupStyle'>
        <el-input
          ref='searchRef'
          v-model='query'
          class='model-picker-search'
          size='small'
          clearable
          spellcheck='false'
          placeholder='搜索模型…'
          aria-label='搜索模型'
          @keydown='onSearchKeydown'
        />
        <div ref='listRef' class='model-picker-list' role='listbox' aria-label='模型列表' :style='listStyle'>
          <button
            v-for='(entry, index) in filteredEntries'
            :key='entry.id'
            type='button'
            class='model-picker-item'
            :class='{ active: index === activeIndex, current: entry.id === modelValue }'
            role='option'
            :aria-selected='entry.id === modelValue'
            :title='entry.label && entry.label !== entry.id ? entry.id + " · " + entry.label : entry.id'
            @mouseenter='activeIndex = index'
            @click='choose(entry.id)'
          >
            <span class='model-picker-item-id'>{{ entry.id }}</span>
            <span v-if='entry.label && entry.label !== entry.id' class='model-picker-item-label'>
              {{ entry.label }}
            </span>
          </button>
          <div v-if='filteredEntries.length === 0' class='model-picker-empty'>没有匹配的模型</div>
        </div>
      </div>
    </teleport>
  </div>
</template>

<script setup lang='ts'>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { filterModelEntries, ModelEntry } from '../../../../../../common/utils/modelListUtil'

const props = defineProps<{
  modelValue: string
  entries: ModelEntry[]
  placeholder?: string
}>()

/**
 * 列表最大高度 - 超出后滚动
 */
const LIST_MAX_HEIGHT = 210
/**
 * 列表最小高度 - 低于该高度时改为向上展开
 */
const LIST_MIN_HEIGHT = 120

const emit = defineEmits<{
  (event: 'update:modelValue', value: string): void
  (event: 'change', value: string): void
}>()

const fieldRef = ref<HTMLElement | null>(null)
const popupRef = ref<HTMLElement | null>(null)
const listRef = ref<HTMLElement | null>(null)
const searchRef = ref<{ focus: () => void } | null>(null)
const open = ref(false)
const query = ref('')
const activeIndex = ref(-1)
const popupStyle = ref<{ left: string; top: string; width: string }>({
  left: '0px',
  top: '0px',
  width: '0px'
})
const listStyle = ref<{ maxHeight: string }>({ maxHeight: `${LIST_MAX_HEIGHT}px` })

const filteredEntries = computed<ModelEntry[]>(() => filterModelEntries(props.entries, query.value))

/**
 * 弹层定位
 * 优先显示在输入框下方 下方空间不足时再显示在上方
 * 列表高度按可用空间收缩 尽量不遮挡上方的拉取按钮与状态提示
 */
const updatePopupPosition = (): void => {
  const field = fieldRef.value
  if (!field) {
    return
  }
  const rect = field.getBoundingClientRect()
  const width = Math.max(rect.width, 180)
  let left = rect.left
  if (left + width > window.innerWidth - 6) {
    left = window.innerWidth - 6 - width
  }
  left = Math.max(6, left)
  // 弹层除列表外的高度（搜索框与内边距）
  const overhead =
    popupRef.value && listRef.value ? popupRef.value.offsetHeight - listRef.value.offsetHeight : 48
  const contentHeight = listRef.value?.scrollHeight ?? LIST_MAX_HEIGHT
  const spaceBelow = window.innerHeight - rect.bottom - 4 - 6 - overhead
  const spaceAbove = rect.top - 4 - 6 - overhead
  // 下方至少能放下几行时才放到上方
  const placeAbove = spaceBelow < LIST_MIN_HEIGHT && spaceAbove > spaceBelow
  const available = placeAbove ? spaceAbove : spaceBelow
  const listHeight = Math.max(
    LIST_MIN_HEIGHT,
    Math.min(LIST_MAX_HEIGHT, available, contentHeight || LIST_MAX_HEIGHT)
  )
  const popupHeight = overhead + listHeight
  const top = placeAbove ? rect.top - 4 - popupHeight : rect.bottom + 4
  listStyle.value = { maxHeight: `${Math.round(listHeight)}px` }
  popupStyle.value = {
    left: `${Math.round(left)}px`,
    top: `${Math.max(6, Math.round(top))}px`,
    width: `${Math.round(width)}px`
  }
}

/**
 * 高亮项 - 无关键字时优先高亮当前模型 否则高亮第一项
 */
const resetActiveIndex = (): void => {
  const list = filteredEntries.value
  if (list.length === 0) {
    activeIndex.value = -1
    return
  }
  const currentIndex = list.findIndex((entry) => entry.id === props.modelValue)
  activeIndex.value = query.value.trim() === '' && currentIndex !== -1 ? currentIndex : 0
}

/**
 * 让高亮项滚动到可见区域
 */
const scrollActiveIntoView = (): void => {
  const item = listRef.value?.querySelectorAll('.model-picker-item')[activeIndex.value] as
    | HTMLElement
    | undefined
  item?.scrollIntoView({ block: 'nearest' })
}

const openPopup = async (): Promise<void> => {
  open.value = true
  query.value = ''
  resetActiveIndex()
  await nextTick()
  updatePopupPosition()
  // 列表高度变化后再滚动 保证当前模型完整可见
  await nextTick()
  scrollActiveIntoView()
  searchRef.value?.focus()
}

const closePopup = (): void => {
  open.value = false
  query.value = ''
  activeIndex.value = -1
}

const toggle = (): void => {
  if (open.value) {
    closePopup()
    return
  }
  openPopup()
}

/**
 * 选择列表中的模型
 *
 * @param id 模型 ID
 */
const choose = (id: string): void => {
  emit('update:modelValue', id)
  emit('change', id)
  closePopup()
}

/**
 * 手动输入模型名称
 *
 * @param value 输入内容
 */
const onInput = (value: string): void => {
  emit('update:modelValue', value)
}

/**
 * 输入框失焦或回车时保存
 *
 * @param value 输入内容
 */
const onNativeChange = (value: string): void => {
  emit('change', value)
}

/**
 * 搜索框键盘操作 - ↑ / ↓ 移动高亮 回车选择 Esc 关闭
 *
 * @param event 键盘事件
 */
const onSearchKeydown = (event: KeyboardEvent): void => {
  // 输入法组合中的按键不处理
  if (event.isComposing || event.keyCode === 229) {
    return
  }
  const list = filteredEntries.value
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    if (list.length === 0) {
      return
    }
    const step = event.key === 'ArrowDown' ? 1 : -1
    activeIndex.value = (activeIndex.value + step + list.length) % list.length
    scrollActiveIntoView()
    return
  }
  if (event.key === 'Enter') {
    event.preventDefault()
    const entry = list[activeIndex.value] ?? list[0]
    if (entry) {
      choose(entry.id)
    }
    return
  }
  if (event.key === 'Escape') {
    event.preventDefault()
    closePopup()
  }
}

watch(query, async () => {
  resetActiveIndex()
  await nextTick()
  if (listRef.value) {
    listRef.value.scrollTop = 0
  }
  updatePopupPosition()
})

watch(
  () => props.entries,
  async () => {
    if (!open.value) {
      return
    }
    resetActiveIndex()
    await nextTick()
    updatePopupPosition()
  }
)

const onDocumentMousedown = (event: MouseEvent): void => {
  if (!open.value) {
    return
  }
  const target = event.target as Node | null
  if (target && (popupRef.value?.contains(target) || fieldRef.value?.contains(target))) {
    return
  }
  closePopup()
}

const onWindowChange = (): void => {
  if (open.value) {
    updatePopupPosition()
  }
}

document.addEventListener('mousedown', onDocumentMousedown, true)
window.addEventListener('resize', onWindowChange)
window.addEventListener('scroll', onWindowChange, true)

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDocumentMousedown, true)
  window.removeEventListener('resize', onWindowChange)
  window.removeEventListener('scroll', onWindowChange, true)
})
</script>

<style lang='scss'>
.model-picker {
  width: 100%;
  min-width: 0;
}

.model-picker-caret {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--ttime-tips-text-color);
  cursor: pointer;
  transition: transform 0.18s, color 0.2s;

  svg {
    width: 10px;
    height: 6px;
  }

  &:hover {
    color: var(--el-color-primary);
  }

  &.open {
    transform: rotate(180deg);
    color: var(--el-color-primary);
  }
}

.model-picker-popup {
  position: fixed;
  z-index: 3000;
  box-sizing: border-box;
  padding: 6px;
  border: 1px solid var(--ttime-translate-border-color);
  border-radius: 8px;
  background: var(--ttime-translate-color-background);
  box-shadow: 0 6px 18px var(--ttime-box-shadow-color);
}

.model-picker-search {
  width: 100%;
}

.model-picker-list {
  display: flex;
  flex-direction: column;
  gap: 1px;
  max-height: 210px;
  margin-top: 5px;
  overflow-y: auto;
  overscroll-behavior: contain;

  &::-webkit-scrollbar {
    width: 6px;
  }

  &::-webkit-scrollbar-thumb {
    background: var(--ttime-translate-border-color);
    border-radius: 3px;
  }
}

.model-picker-item {
  display: flex;
  align-items: baseline;
  gap: 6px;
  flex: none;
  width: 100%;
  padding: 5px 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ttime-text-color);
  font-size: 13px;
  line-height: 1.35;
  text-align: left;
  cursor: pointer;

  &:hover,
  &.active {
    background: var(--ttime-translate-service-block-active-background);
  }

  &.current .model-picker-item-id {
    font-weight: 700;
    color: var(--el-color-primary);
  }
}

.model-picker-item-id {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.model-picker-item-label {
  flex: none;
  max-width: 45%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--ttime-tips-text-color);
}

.model-picker-empty {
  padding: 10px 4px;
  font-size: 12px;
  color: var(--ttime-tips-text-color);
  text-align: center;
}
</style>
