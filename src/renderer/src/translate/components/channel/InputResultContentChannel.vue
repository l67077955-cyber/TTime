<template>
  <div class="content">
    <div class="content-input-block">
      <button class="content-header-block" :aria-expanded="showResult" @click="showResultFun">
        <div class="content-tools-category">
          <img
            class="content-translate-logo none-select"
            :src="translateServiceThis.serviceInfo.logo"
          />
          <span class="content-translate-name none-select" :title="translateServiceThis.serviceName">
            {{ translateServiceThis.serviceName }}
          </span>
          <img v-show="isResultLoading" class="content-translate-loading" :src="loadingImageSrc" />
        </div>
        <el-icon>
          <ArrowDown v-if="showResult" />
          <ArrowLeft v-else />
        </el-icon>
      </button>
      <el-collapse-transition>
        <div v-show="showResult">
          <el-input
            v-if="showResult"
            ref="translatedResultContentRef"
            v-model="translatedResultContent"
            class="content-input content-input-zero-padding-top"
            :readonly="true"
            spellcheck="false"
            type="textarea"
            :autosize="{ minRows: 1, maxRows: RESULT_MAX_ROWS }"
          />

          <div class="phonetic-layer">
            <div v-show="dictTranslatedResultExpand.isPhonetic" class="phonetic-block">
              <span class="phonetic-type">音标 </span>
              <span class="phonetic">[{{ dictTranslatedResultExpand.phonetic }}]</span>
            </div>
            <div v-show="dictTranslatedResultExpand.isUs" class="phonetic-block">
              <span class="phonetic-type">美 </span>
              <span class="phonetic">[{{ dictTranslatedResultExpand.usPhonetic }}]</span>
              <a
                class="phonetic-function-play cursor-pointer"
                @click="playSpeechByUrl(dictTranslatedResultExpand.usSpeech)"
              >
                <svg-icon icon-class="play" class="phonetic-function-tools-icon" />
              </a>
            </div>
            <div v-show="dictTranslatedResultExpand.isUk" class="phonetic-block">
              <span class="phonetic-type">英 </span>
              <span class="phonetic">[{{ dictTranslatedResultExpand.ukPhonetic }}]</span>
              <a
                class="phonetic-function-play cursor-pointer"
                @click="playSpeechByUrl(dictTranslatedResultExpand.ukSpeech)"
              >
                <svg-icon icon-class="play" class="phonetic-function-tools-icon" />
              </a>
            </div>
          </div>

          <div v-show="dictTranslatedResultExpand.isExplainList" class="explain-layer">
            <span class="explain-title">其他释义</span>
            <div
              v-for="(explain, key) in dictTranslatedResultExpand.explainList"
              :key="key"
              class="explain-block"
            >
              <span class="explain-type">{{ explain.type }}</span>
              <span class="explain-content">{{ explain.content }}</span>
            </div>
          </div>

          <div v-show="dictTranslatedResultExpand.isWfs" class="explain-layer">
            <div
              v-for="(wfs, key) in dictTranslatedResultExpand.wfsList"
              :key="key"
              class="explain-block"
            >
              <span class="explain-type">{{ wfs.wf.name + ' ' }}</span>
              <span class="explain-content">{{ wfs.wf.value }}</span>
            </div>
          </div>

          <div class="function-tools-block">
            <button title="朗读译文" class="function-tools" @click="playSpeech(translatedResultContent)">
              <svg-icon icon-class="play" class="function-tools-icon" />
            </button>
            <button title="复制译文" class="function-tools" @click="textWriteShearPlate(translatedResultContent)">
              <svg-icon icon-class="copy" class="function-tools-icon" />
            </button>
            <el-tooltip
              v-show="copySpecialResultShow && copyCamelCaseResultStatus"
              placement="bottom-start"
            >
              <template #content>复制驼峰命名</template>
              <a
                v-show="copySpecialResultShow && copyCamelCaseResultStatus"
                class="function-tools"
                @click="copyCamelCase(translatedResultContent)"
              >
                <svg-icon icon-class="copy-camel-case" class="function-tools-icon" />
              </a>
            </el-tooltip>
            <el-tooltip
              v-show="copySpecialResultShow && copySnakeCaseResultStatus"
              placement="bottom-start"
            >
              <template #content>复制蛇形命名</template>
              <a
                v-show="copySpecialResultShow && copySnakeCaseResultStatus"
                class="function-tools"
                @click="copySnakeCase(translatedResultContent)"
              >
                <svg-icon icon-class="copy-snake-case" class="function-tools-icon" />
              </a>
            </el-tooltip>
          </div>
        </div>
      </el-collapse-transition>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import loadingImage from '../../../assets/loading.gif'
import translate from '../../../utils/translate'
import TranslateServiceEnum from '../../../../../common/enums/TranslateServiceEnum'
import { isNull } from '../../../../../common/utils/validate'
import { OpenAIStatusEnum } from '../../../../../common/enums/OpenAIStatusEnum'
import { updateTranslateRecord } from '../../../utils/translateRecordUtil'
import { deliverResult } from '../../../utils/resultDelivery'
import { isEnglish } from '../../../utils/languageUtil'
import { cacheGet } from '../../../utils/cacheUtil'
import { YesNoEnum } from '../../../../../common/enums/YesNoEnum'

// 翻译内容框内容
const props = defineProps<{
  translateService: object
}>()

/**
 * 获取翻译服务回调方法名称
 *
 * @param translateService 翻译服务信息
 */
const getTranslateServiceBackEventName = (translateService): string => {
  return translateService.type.toLowerCase() + 'ApiTranslateCallbackEvent'
}

/**
 * 监听 props.translateService 数据变化
 *
 * 此处不监听的情况下 translateServiceThis 不会更新
 */
watch(
  () => props.translateService,
  (newTranslateService) => {
    translateServiceThis.value = newTranslateService
  }
)
// 加载loading
const loadingImageSrc = ref(loadingImage)
// 翻译结果框最大行数 超出后在结果框内滚动
const RESULT_MAX_ROWS = 10
const translateServiceThis = ref(props.translateService)

// 翻译结果
const translatedResultContent = ref('')
const dictTranslatedResultExpand = ref({})
// 是否正在加载翻译结果
const isResultLoading = ref(false)
// 显示翻译结果
const showResult = ref(false)
// 翻译结果内容容器
const translatedResultContentRef = ref('')
// 复制驼峰命名按钮显示
const copyCamelCaseResultStatus = ref(cacheGet('copyCamelCaseResultStatus') === YesNoEnum.Y)
// 复制下划线命名按钮显示
const copySnakeCaseResultStatus = ref(cacheGet('copySnakeCaseResultStatus') === YesNoEnum.Y)
// 复制特殊结果显示
const copySpecialResultShow = ref(false)
// 当前翻译请求ID
let currentRequestId: string | undefined

/**
 * 显示翻译结果
 */
const showResultFun = (): void => {
  if (isNull(translatedResultContent.value)) {
    // 如果翻译结果内容为空则不执行
    return
  }
  showResult.value = !showResult.value
}

/**
 * 播放语音
 *
 * @param url 播放语音服务
 */
const playSpeechByUrl = (url): void => {
  translate.playSpeechNewAudio(url)
}

/**
 * 播放语音
 *
 * @param text 播放的文字
 */
const playSpeech = (text): void => {
  translate.playSpeech(text)
}

/**
 * 文字写入到剪贴板
 */
const textWriteShearPlate = (text): void => {
  translate.textWriteShearPlate(text)
}

/**
 * 文字写入到剪贴板 - 驼峰格式
 */
const copyCamelCase = (text): void => {
  translate.copyCamelCase(text)
}

/**
 * 文字写入到剪贴板 - 下划线格式
 */
const copySnakeCase = (text): void => {
  translate.copySnakeCase(text)
}

/**
 * 翻译回调 - 异步处理
 */
const removeResultListener = window.api[getTranslateServiceBackEventName(props.translateService)]((res) => {
  const data = res.data
  if (
    !currentRequestId ||
    data?.requestId !== currentRequestId ||
    data.translateServiceId !== props.translateService['id']
  ) {
    return
  }
  const translateList = data['translateList']
  const translatedResultContentTemp = translateList.join('\n')
  if (isStreamTranslateService()) {
    if (res.code === OpenAIStatusEnum.START) {
      return
    }
    if (res.code === OpenAIStatusEnum.END) {
      translatedResultContent.value += translatedResultContentTemp
      showResult.value = true
      isResultLoading.value = false
      copySpecialResultShow.value = isEnglish(translatedResultContent.value)
      data.translateList = [translatedResultContent.value]
      // 更新翻译记录
      updateTranslateRecord(data)
      deliverResult(data, data.failed ? translatedResultContentTemp : translatedResultContent.value)
      // 在流式翻译结束后重新计算翻译结果容器高度
      adjustTextareaHeight()
      return
    }
    translatedResultContent.value += translatedResultContentTemp
    showResult.value = true
    return
  }
  translatedResultContent.value = translatedResultContentTemp
  showResult.value = true
  isResultLoading.value = false

  copySpecialResultShow.value = isEnglish(translatedResultContentTemp)
  copyCamelCaseResultStatus.value = cacheGet('copyCamelCaseResultStatus') === YesNoEnum.Y
  copySnakeCaseResultStatus.value = cacheGet('copySnakeCaseResultStatus') === YesNoEnum.Y
  // 更新翻译记录
  updateTranslateRecord(data)
  deliverResult(data, translatedResultContentTemp)

  let explainListDeal = []
  if (!isNull(data?.explains)) {
    explainListDeal = data.explains.map((explain) => {
      const regex = /^(\w+\.)\s*(.*)$/
      const matches = explain.match(regex)
      if (matches) {
        return {
          type: matches[1] + ' ',
          content: matches[2]
        }
      }
      // 处理没有词性的情况
      return {
        content: explain
      }
    })
  }

  const isPhonetic = !isNull(data?.['phonetic'])
  const isUs = !isNull(data?.['usPhonetic'])
  const isUk = !isNull(data?.['ukPhonetic'])
  const isExplainList = explainListDeal?.length > 0
  const isWfs = !isNull(data?.['wfs']) && data['wfs']?.length > 0
  dictTranslatedResultExpand.value = {
    isUs,
    isUk,
    isPhonetic,
    isExplainList,
    isWfs,
    phonetic: data['phonetic'],
    usPhonetic: data['usPhonetic'],
    ukPhonetic: data['ukPhonetic'],
    usSpeech: data['usSpeech'],
    ukSpeech: data['ukSpeech'],
    wfsList: data['wfs'],
    explainList: explainListDeal
  }
})
onUnmounted(removeResultListener)

/**
 * 重置结果并开始当前翻译请求
 */
const startRequest = (requestId?: string): void => {
  currentRequestId = requestId
  isResultLoading.value = Boolean(requestId)
  showResult.value = false
  translatedResultContent.value = ''
  dictTranslatedResultExpand.value = {}
  copySpecialResultShow.value = false
}

/**
 * 清空翻译结果内容事件
 */
const clearTranslatedResultContentEvent = (): void => {
  startRequest()
}

/**
 * 校准翻译结果容器高度
 * 高度由 el-input autosize 计算 这里只在其计算偏小（内容超出）时补足 避免结果尾部被遮挡
 * 补足后的高度不超过 RESULT_MAX_ROWS 行 超出部分由结果框自身的滚动条滚动查看
 */
const doAdjustTextareaHeight = (): void => {
  const textarea = translatedResultContentRef.value?.ref
  if (isNull(textarea)) {
    return
  }
  const style = getComputedStyle(textarea)
  const paddingHeight = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
  const borderHeight = textarea.offsetHeight - textarea.clientHeight
  const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5
  const maxHeight = lineHeight * RESULT_MAX_ROWS + paddingHeight + borderHeight
  const height = Math.min(textarea.scrollHeight + borderHeight, maxHeight)
  if (height > textarea.offsetHeight) {
    textarea.style.height = height + 'px'
  }
}

let adjustFrame = 0
let adjustTimer: ReturnType<typeof setTimeout> | null = null

/**
 * 重新计算翻译结果容器高度
 */
const adjustTextareaHeight = (): void => {
  // 等待 Vue 与 el-input 完成本轮渲染后再校准 同一帧内多次触发只执行一次
  if (!adjustFrame) {
    adjustFrame = requestAnimationFrame(() => {
      adjustFrame = 0
      doAdjustTextareaHeight()
    })
  }
  // 等待 el-collapse-transition 展开动画结束后再次校准高度
  if (adjustTimer) {
    clearTimeout(adjustTimer)
  }
  adjustTimer = setTimeout(() => {
    adjustTimer = null
    doAdjustTextareaHeight()
  }, 330)
}

/**
 * 翻译结果监听
 */
watch(translatedResultContent, () => {
  adjustTextareaHeight()
})

watch(showResult, (val) => {
  if (val) {
    adjustTextareaHeight()
  } else {
    window.api.windowHeightChangeEvent()
  }
})

/**
 * 是否流式翻译服务
 */
const isStreamTranslateService = (): boolean => {
  const type = props.translateService['type']
  return (
    TranslateServiceEnum.OPEN_AI === type ||
    TranslateServiceEnum.AZURE_OPEN_AI === type ||
    TranslateServiceEnum.TTIME_AI === type
  )
}

/**
 * 窗口大小更新
 */
window.api.winSizeUpdate(() => {
  adjustTextareaHeight()
})

defineExpose({
  startRequest,
  clearTranslatedResultContentEvent
})
</script>

<style lang="scss" scoped>
@import '../../../css/translate.scss';
@import '../../../css/translate-input.scss';

.content-header-block {
  width: 100%;
  padding: 8px 14px;
  font-size: 13px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-radius: 7px;
  background-color: var(--ttime-translate-input-header-color-background);

  &:hover {
    background: $input-tools-activity-color;
  }

  .content-tools-category {
    min-width: 0;
    display: flex;
    align-items: center;

    .content-translate-logo {
      height: 15px;
      border-radius: 3px;
    }

    .content-translate-name {
      margin: 0 5px 0 5px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: var(--ttime-translate-name-size);
      color: var(--ttime-text-color);
    }

    .content-translate-loading {
      height: 16px;
    }
  }
}

.phonetic-layer {
  display: flex;
  flex-wrap: wrap;
  overflow-wrap: anywhere;

  .phonetic-block {
    display: flex;
    margin: 5px 15px 5px 15px;

    .phonetic-type {
      margin-right: 5px;
      color: var(--ttime-translate-phonetic-type-color);
      font-size: smaller;
    }

    .phonetic {
      margin-right: 5px;
      color: var(--ttime-translate-phonetic-type-color);
      font-size: smaller;
    }

    .phonetic-function-play {
      .phonetic-function-tools-icon {
      }
    }
  }
}

.explain-layer {
  overflow-wrap: anywhere;
  line-height: 1.6;
  .explain-title {
    color: var(--ttime-translate-explain-title-color);
    font-size: smaller;
    margin-left: 15px;
  }

  .explain-block {
    margin: 5px 20px 5px 20px;

    .explain-type {
      color: var(--ttime-translate-explain-type-color);
      font-size: smaller;
    }

    .explain-content {
      color: var(--ttime-translate-explain-content-color);
      font-size: small;
    }
  }
}
</style>
