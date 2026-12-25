<template>
  <div class="content-block">
    <div class="content">
      <div class="content-input-block">
        <div v-show="isScreenshotEnd" class="content-input-placeholder">
          <span class="content-input-screenshot-text">文字识别中</span>
          <img class="content-input-screenshot-loading" :src="loadingImageSrc" />
        </div>
        <el-input
          v-show="!isScreenshotEnd"
          ref="translateContentInputRef"
          v-model="translateContent"
          class="content-input"
          spellcheck="false"
          type="textarea"
          :autosize="{ minRows: 2, maxRows: 10 }"
          placeholder="请输入单词或文字"
          @input="translateContentInputEvent"
          @keydown="translateChange"
          @paste="translateContentPasteEvent"
          @focus="translateContentFocus"
        >
        </el-input>
        <div class="function-tools-block">
          <button v-show="!isScreenshotEnd" class="function-tools" title="朗读原文" @click="playSpeech(translateContent)">
            <svg-icon icon-class="play" class="function-tools-icon" />
          </button>
          <button
            title="复制原文"
            v-show="!isScreenshotEnd"
            class="function-tools"
            @click="textWriteShearPlate(translateContent)"
          >
            <svg-icon icon-class="copy" class="function-tools-icon" />
          </button>
          <button v-show="isScreenshotEnd" class="function-tools" title="返回输入" @click="screenshotRestore">
            <svg-icon icon-class="restore" class="function-tools-icon" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { isNotNull, isNull } from '../../../../common/utils/validate'
import LanguageEnum from '../../enums/LanguageEnum'

import loadingImage from '../../assets/loading.gif'
import translate from '../../utils/translate'
import {
  getTranslateServiceMapByUse,
  TranslateServiceBuilder
} from '../../utils/translateServiceUtil'
import { cacheGet, cacheGetByType, cacheSetByType } from '../../utils/cacheUtil'
import ElMessageExtend from '../../utils/messageExtend'
import {
  getLanguageNameConversion,
  getLanguageResultNameConversion
} from '../../utils/languageUtil'
import { YesNoEnum } from '../../../../common/enums/YesNoEnum'
import { findLanguageByLanguageName } from './channel/language/ChannelLanguage'
import TranslateRecordVo from '../../../../common/class/TranslateRecordVo'
import TranslateServiceRecordVo from '../../../../common/class/TranslateServiceRecordVo'
import { StoreTypeEnum } from '../../../../common/enums/StoreTypeEnum'
import { updateTranslateRecordList } from '../../utils/translateRecordUtil'
import { setActiveTranslationRequest, stopActiveTranslation } from '../../channel/ChannelRequest'
import type { OpenAICustomAction } from '../../../../common/channel/translate/info/OpenAIInfo'
import TranslateServiceEnum from '../../../../common/enums/TranslateServiceEnum'
import type { PickedResult } from '../../../../common/utils/FirstResultPicker'
import { cancelResultDelivery, startResultDelivery } from '../../utils/resultDelivery'

// 加载loading
const loadingImageSrc = ref(loadingImage)
// 是否触发屏幕截图
const isScreenshotEnd = ref(false)
// 翻译输入框内容
const translateContent = ref('')
// 翻译输入框ref
const translateContentInputRef = ref()
const emit = defineEmits(['start-request-event', 'clear-result-event'])
// 最近一次发起的翻译请求ID 用于判断等待上一次翻译停止期间是否又发起了新的翻译
let latestRequestId: string | undefined
// 当前翻译所属的划词替换任务ID 普通翻译时为空
let replaceJobId: number | undefined

watch(translateContent, () => {
  // 页面高度改变监听
  window.api.windowHeightChangeMaxEvent()
  // 当翻译内容被改变时则直接关闭截图翻译状态
  // 屏幕截图识别中状态重置
  screenshotRestore()
})

// 截图翻译结束事件
window.api.screenshotEndNotifyEvent(() => {
  isScreenshotEnd.value = true
})

// 监听更新翻译输入内容事件
window.api.updateTranslateContentEvent((content) => {
  translateContent.value = content
  translateFun()
})

// 划词替换 - 按当前选择的语言或功能处理选中的文字
window.api.selectionReplaceStartEvent((jobId, content) => {
  translateContent.value = content
  translateFun(jobId).catch((error) => {
    window.api.logErrorEvent('[划词替换] - 处理异常 : ', error)
    finishReplaceJob({ ok: false, text: '', error: '处理异常，请查看日志' })
  })
})

// 划词替换 - 放弃正在处理的任务
window.api.selectionReplaceAbandonEvent((jobId) => {
  if (replaceJobId !== jobId) return
  replaceJobId = undefined
  cancelTranslate()
  emit('clear-result-event')
})

/**
 * 返回划词替换的处理结果
 */
const finishReplaceJob = (result: PickedResult): void => {
  if (replaceJobId === undefined) return
  window.api.selectionReplaceResult(replaceJobId, result)
  replaceJobId = undefined
}

/**
 * 一次翻译选出最终结果后的处理
 */
const resultPickedEvent = (result: PickedResult): void => {
  if (replaceJobId !== undefined) {
    // 划词替换由主进程写入剪贴板并粘贴
    finishReplaceJob(result)
    return
  }
  if (result.ok && cacheGet('autoCopyResultStatus') === YesNoEnum.Y) {
    window.api.textWriteShearPlateEvent(result.text)
    ElMessageExtend.success('已自动复制')
  }
}

/**
 * 翻译内容获取焦点事件
 */
const translateContentFocus = (): void => {
  // 当获取焦点时触发 窗口高度更改最大事件
  window.api.windowHeightChangeMaxEvent()
}

// 窗口显示事件 当窗口显示时触发
window.api.winShowEvent(() => {
  nextTick(() => {
    translateContentInputRef.value.focus()
  })
})

/**
 * 屏幕截图识别中状态重置
 */
const screenshotRestore = (): void => {
  isScreenshotEnd.value = false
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
 * 翻译触发
 */
const translateChange = (event: KeyboardEvent): void => {
  // 按键先于粘贴事件触发 清除上次未写入内容的粘贴标记（如剪贴板为空）
  pasteTranslatePending = false
  if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229) return
  event.preventDefault()
  if (event.repeat) return
  if (event.ctrlKey || event.metaKey) {
    insertLineBreakAtCursor(event.target)
    return
  }

  if (isContentNull(translateContent.value)) {
    ElMessageExtend.warning('内容不能为空')
    return
  }
  translateFun()
}

/**
 * 翻译
 *
 * @param jobId 划词替换任务ID 普通翻译时为空
 */
const translateFun = async (jobId?: number): Promise<void> => {
  clearTimeout(translateContentInputTimeout)
  finishReplaceJob({ ok: false, text: '', error: '处理被新的翻译中断' })
  cancelResultDelivery()
  replaceJobId = jobId
  // 翻译内容
  let translateContentDealWith = translateContent.value
  window.api.logInfoEvent('[翻译事件] - 翻译内容 : ', translateContentDealWith)
  // 替换所有换行符、回车符后如果发送的消息还是为空则默认不继续进行操作
  if (isContentNull(translateContentDealWith)) {
    window.api.logInfoEvent('[翻译事件] - 翻译内容过滤后为空')
    translateContent.value = ''
    // 屏幕截图识别中状态重置
    screenshotRestore()
    finishReplaceJob({ ok: false, text: '', error: '没有可处理的文字' })
    ElMessageExtend.warning('识别内容为空')
    return
  }
  // 换行符替换为空格状态
  if (cacheGet('wrapReplaceSpaceStatus') === YesNoEnum.Y) {
    translateContentDealWith = translateContentDealWith.replaceAll('\n', ' ').replaceAll('\r', ' ')
  }
  // 获取当前默认输入文字语言
  let inputLanguage = cacheGet('inputLanguage')
  // 获取当前默认输入文字语言类型
  const languageInputType = inputLanguage.languageType
  if (languageInputType === LanguageEnum.AUTO) {
    // 自动检测输入文字的语言
    const languageName = getLanguageNameConversion(translateContentDealWith)
    inputLanguage = findLanguageByLanguageName(languageName) ?? { languageName }
  }
  // 获取当前默认翻译结果文字语言
  let resultLanguage = cacheGet('resultLanguage')
  // 获取当前默认翻译结果文字语言类型
  const languageResultType = resultLanguage.languageType
  if (languageResultType === LanguageEnum.AUTO) {
    // 自动检测翻译结果文字语言
    // 根据输入的语言类型获取翻译结果的语言
    const languageName = getLanguageResultNameConversion(translateContentDealWith)
    resultLanguage = findLanguageByLanguageName(languageName) ?? { languageName }
  }
  // 构建翻译记录信息
  const translateRecordVo = TranslateRecordVo.build({
    translateContentDealWith,
    inputLanguage,
    resultLanguage
  })
  const requestId = translateRecordVo.requestId
  latestRequestId = requestId
  // 立即清空上一次的翻译结果
  emit('start-request-event', requestId, resultLanguage.serviceId)
  // 等待上一次翻译完全停止后再开始本次翻译
  await stopActiveTranslation()
  // 等待期间又发起了新的翻译或被清空 本次翻译作废
  if (latestRequestId !== requestId) return
  setActiveTranslationRequest(requestId)
  // 应用翻译使用
  window.api.ttimeApiTranslateUse()
  // 获取当前正在使用的翻译源
  const translateServiceMapData = getTranslateServiceMapByUse()
  // 从参与本次翻译的翻译源中选出最终结果 简明英汉词典只返回原词与释义 没有译文可用
  startResultDelivery(
    requestId,
    [...translateServiceMapData.values()]
      .filter((service) => !resultLanguage.serviceId || resultLanguage.serviceId === service.id)
      .filter((service) => service.type !== TranslateServiceEnum.EC_DICT)
      .map((service) => service.id),
    resultPickedEvent
  )
  const requests = []
  // 遍历当前正在使用的翻译源
  for (const translateService of translateServiceMapData.values()) {
    // 翻译源类型
    const type = translateService.type
    if (resultLanguage.serviceId && resultLanguage.serviceId !== translateService.id) continue
    const requestInfo = { requestId, id: translateService.id }
    const action = resultLanguage.actionId
      ? translateService.customActions?.find((item: OpenAICustomAction) => item.id === resultLanguage.actionId)
      : undefined
    // 如果不为自动识别 则从翻译源对应的文字语言中找到对应的语言代码
    const inputServiceLanguage = inputLanguage?.serviceList?.find((service) => {
      return service.type === translateService.type
    })
    if (!action && isNull(inputServiceLanguage)) {
      // 此处校验是用于用户在使用多翻译源情况下 部分翻译源支持某种语言 而部分翻译源不支持
      window.api.apiTranslateResultMsgCallbackEvent(type, requestInfo, '不支持翻译当前语言')
      continue
    }
    // 输入文字语言类型
    const languageInputTypeRequest = inputServiceLanguage?.languageType ?? inputLanguage.languageName

    const resultServiceLanguage = resultLanguage?.serviceList?.find((service) => {
      return service.type === translateService.type
    })
    if (!action && isNull(resultServiceLanguage)) {
      window.api.apiTranslateResultMsgCallbackEvent(type, requestInfo, '不支持翻译当前语言结果')
      continue
    }
    // 翻译结果语言类型
    const languageResultTypeRequest = action?.name ?? resultServiceLanguage.languageType

    const info = {
      ...buildTranslateRequestInfo(translateContentDealWith, languageInputTypeRequest, languageResultTypeRequest),
      ...requestInfo,
      appId: translateService.appId,
      appKey: translateService.appKey,
      customActionPrompt: action?.prompt,
      customActionSystemPrompt: action?.systemPrompt
    }
    const defaultInfo = TranslateServiceBuilder.getServiceConfigInfo(type).defaultInfo
    if (isNotNull(defaultInfo)) {
      Object.keys(defaultInfo).forEach((key) => {
        if (key !== 'customActions') info[key] = translateService[key]
      })
    }
    requests.push({ type, info })
  }
  // 翻译记录状态
  const translateHistoryStatus = cacheGet('translateHistoryStatus') === YesNoEnum.Y
  if (translateHistoryStatus) {
    // 构建翻译记录信息
    const translateServiceRecordList = []
    requests.forEach(({ type, info }) => {
      const serviceRecordVo = new TranslateServiceRecordVo()
      serviceRecordVo.translateServiceType = type
      serviceRecordVo.translateServiceId = info.id
      serviceRecordVo.translateStatus = false
      translateServiceRecordList.push(serviceRecordVo)
    })
    translateRecordVo.translateServiceRecordList = translateServiceRecordList
    let translateRecordList = cacheGetByType(StoreTypeEnum.HISTORY_RECORD, 'translateRecordList')
    translateRecordList = isNull(translateRecordList) ? [] : translateRecordList
    translateRecordList.push(translateRecordVo)
    // 更新翻译记录
    updateTranslateRecordList(translateRecordList)
  }
  // 触发翻译
  requests.forEach(({ type, info }) => {
    // 此处触发之后会异步回调到 *ApiTranslateCallbackEvent 方法中去执行
    window.api.apiUniteTranslate(type, info)
  })
}

/**
 * 是否内容为空
 *
 * @param content 内容
 */
const isContentNull = (content): boolean => {
  return isNull(content.replaceAll('\n', '').replaceAll('\r', '').replaceAll(' ', ''))
}

// 翻译内容输入事件 - 任务
let translateContentInputTimeout

/**
 * 在光标处插入换行 有选中文字时替换选中内容
 *
 * @param textarea 输入框
 */
const insertLineBreakAtCursor = (textarea): void => {
  const content = translateContent.value
  const start = textarea.selectionStart ?? content.length
  const end = textarea.selectionEnd ?? content.length
  translateContent.value = content.slice(0, start) + '\n' + content.slice(end)
  nextTick(() => {
    textarea.setSelectionRange(start + 1, start + 1)
  })
}

// 粘贴后待翻译标记 粘贴的内容在 input 事件中才写入输入框
let pasteTranslatePending = false

/**
 * 翻译内容粘贴事件
 * 关闭输入自动翻译模式时 粘贴后立即翻译 不区分 Ctrl+V、Shift+Insert 等粘贴方式
 */
const translateContentPasteEvent = (): void => {
  pasteTranslatePending = cacheGet('inputTranslationAutoStatus') === YesNoEnum.N
}

/**
 * 中止翻译 包括待触发的输入自动翻译与进行中的翻译
 */
const cancelTranslate = (): void => {
  clearTimeout(translateContentInputTimeout)
  latestRequestId = undefined
  cancelResultDelivery()
  finishReplaceJob({ ok: false, text: '', error: '处理已被中断' })
  stopActiveTranslation()
}

/**
 * 翻译内容输入事件
 * 输入内容改变时立即清空翻译结果并停止上一次翻译
 */
const translateContentInputEvent = (): void => {
  cancelTranslate()
  emit('clear-result-event')
  if (pasteTranslatePending) {
    pasteTranslatePending = false
    if (isContentNull(translateContent.value)) {
      ElMessageExtend.warning('内容不能为空')
      return
    }
    translateFun()
    return
  }
  if (cacheGet('inputTranslationAutoStatus') === YesNoEnum.Y) {
    clearTimeout(translateContentInputTimeout)
    // 防抖时间为500毫秒
    translateContentInputTimeout = setTimeout(() => {
      if (isContentNull(translateContent.value)) {
        return
      }
      translateFun()
    }, 500)
  }
}

const buildTranslateRequestInfo = (
  translateContentDealWith,
  languageType,
  languageResultType
): {
  channel
  translateContent
  languageType
  languageResultType
} => {
  return {
    channel: 0,
    translateContent: translateContentDealWith,
    languageType: languageType,
    languageResultType: languageResultType
  }
}

/**
 * 获取翻译内容
 */
const getTranslateContent = (): string => {
  return translateContent.value
}

/**
 * 设置翻译内容
 *
 * @param value 翻译内容
 */
const setTranslateContent = (value): void => {
  translateContent.value = value
}

/**
 * 清除翻译内容事件
 */
const clearTranslatedContentEvent = (): void => {
  cancelTranslate()
  setTranslateContent('')
}

/**
 * 切换翻译语言或功能后重新翻译
 * 输入框为空时只中止进行中的翻译
 */
const retranslateEvent = (): void => {
  if (isContentNull(translateContent.value)) {
    cancelTranslate()
    return
  }
  translateFun()
}

defineExpose({
  getTranslateContent,
  retranslateEvent,
  setTranslateContent,
  clearTranslatedContentEvent
})

window.api.winFontSizeNotify(() => {
  document.documentElement.style.setProperty('--input-text-size', cacheGet('winFontSize') + 'px')
})

document.documentElement.style.setProperty('--input-text-size', cacheGet('winFontSize') + 'px')
</script>

<style lang="scss" scoped>
@import '../../css/translate.scss';
@import '../../css/translate-input.scss';

.content-input-block:focus-within {
  box-shadow: 0 0 0 1px var(--el-color-primary);
}

.content-input-placeholder {
  display: flex;
  height: 52px;
  padding: 10px 10px 1px 10px;

  .content-input-screenshot-loading {
    height: 16px;
  }

  .content-input-screenshot-text {
    font-size: 12px;
    color: $input-loading-text-color;
    margin-right: 10px;
  }
}
</style>
