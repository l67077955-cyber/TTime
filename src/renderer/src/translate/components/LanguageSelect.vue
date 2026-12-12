<template>
  <div class="language-select-block">
    <div class="language-select">
      <button
        class="language-block language-block-left none-select"
        :aria-expanded="showLanguageInput"
        :title="inputLanguageSelect.languageName"
        @click="clickSelectInputFun"
      >
        <span>
          {{ inputLanguageSelect.languageName }}
        </span>
        <el-icon class="language-select-icon">
          <ArrowDown v-if="showLanguageInput" />
          <ArrowLeft v-else />
        </el-icon>
      </button>

      <div class="function-tools-block language-exchange-block language-block">
        <button class="function-tools language-icon" title="交换语言" @click="clickLanguageExchange">
          <svg-icon icon-class="substitution" class="function-tools-icon" />
        </button>
      </div>

      <button
        class="language-block language-block-right none-select"
        :aria-expanded="showLanguageResult"
        :title="resultLanguageSelect.languageName"
        @click="clickSelectResultFun"
      >
        <span>
          {{ resultLanguageSelect.languageName }}
        </span>
        <el-icon class="language-select-icon">
          <ArrowDown v-if="showLanguageResult" />
          <ArrowLeft v-else />
        </el-icon>
      </button>
    </div>

    <el-collapse-transition>
      <div v-show="showLanguageInput">
        <div class="language-search">
          <el-input v-model="languageSearchInput" placeholder="输入语言名称" />
        </div>
        <div class="language-list-block none-select function-tools-block">
          <template v-for="(language, index) in languageInputList" :key="index">
            <button
              :aria-pressed="inputLanguageSelect.languageName === language.languageName"
              class="language-block none-select function-tools"
              :class="{
                'language-active': inputLanguageSelect.languageName === language.languageName
              }"
              @click="inputLanguageSelectClick(language)"
            >
              <div class="language-name none-select">{{ language.languageName }}</div>
              <div class="language-logo-block none-select">
                <template v-for="(service, indexTwo) in language.serviceList" :key="indexTwo">
                  <img class="language-logo none-select" :src="service.logo" />
                </template>
              </div>
            </button>
          </template>
        </div>
      </div>
    </el-collapse-transition>

    <el-collapse-transition>
      <div v-show="showLanguageResult">
        <div class="language-search">
          <el-input v-model="languageSearchResult" placeholder="搜索语言或功能" />
        </div>
        <div class="language-list-block none-select function-tools-block">
          <template v-for="language in languageResultList" :key="language.actionId ?? language.languageName">
            <button
              :aria-pressed="isSameSelection(resultLanguageSelect, language)"
              class="language-block none-select function-tools"
              :class="{
                'language-active': isSameSelection(resultLanguageSelect, language)
              }"
              @click="resultLanguageSelectClick(language)"
            >
              <div class="language-name none-select">{{ language.languageName }}</div>
              <div class="language-logo-block none-select">
                <template v-for="(service, indexTwo) in language.serviceList" :key="indexTwo">
                  <img class="language-logo none-select" :src="service.logo" :title="service.name" />
                </template>
              </div>
            </button>
          </template>
        </div>
      </div>
    </el-collapse-transition>
  </div>
</template>

<script setup lang="ts">
import { getCustomResultActions, initLanguageList } from './channel/language/ChannelLanguage'
import { computed, ref } from 'vue'
import { cacheGet, cacheSet } from '../../utils/cacheUtil'
import LanguageEnum from '../../enums/LanguageEnum'
import { OpenAIModelEnum } from '../../../../common/enums/OpenAIModelEnum'

// 用户切换翻译语言或功能时触发 用于清空结果并重新翻译
const emit = defineEmits(['language-change'])

const languageAuto = {
  languageType: LanguageEnum.AUTO,
  languageName: '自动识别'
}
// 初始化语言选择值
if (undefined === cacheGet('inputLanguage')) {
  cacheSet('inputLanguage', languageAuto)
}
if (undefined === cacheGet('resultLanguage')) {
  cacheSet('resultLanguage', languageAuto)
}

const languageList = ref([])
const customActions = ref([])
const showLanguageInput = ref(false)
const showLanguageResult = ref(false)
const languageSearchInput = ref('')
const languageSearchResult = ref('')

// 输入框当前选择的语言 默认为自动识别
const inputLanguageSelect = ref(cacheGet('inputLanguage'))
// 结果框当前选择的语言 默认为自动识别
const resultLanguageSelect = ref(cacheGet('resultLanguage'))

const isSameSelection = (current, option): boolean => {
  if (current.actionId || option.actionId) {
    return current.actionId === option.actionId && current.serviceId === option.serviceId
  }
  return current.languageName === option.languageName
}

const isInputLanguage = (option): boolean =>
  !option.actionId && !OpenAIModelEnum.FUNCTION_LANGUAGE_TYPE_LIST.includes(option.languageName)
const inputOptions = computed(() => languageList.value.filter(isInputLanguage))
const resultOptions = computed(() => [languageAuto, ...customActions.value, ...languageList.value.slice(1)])
const languageInputList = computed(() =>
  inputOptions.value.filter((option) => option.languageName.includes(languageSearchInput.value))
)
const languageResultList = computed(() =>
  resultOptions.value.filter((option) => option.languageName.includes(languageSearchResult.value))
)

/**
 * 显示选择输入翻译语言
 */
const clickSelectInputFun = (): void => {
  if (showLanguageResult.value) {
    showLanguageResult.value = !showLanguageResult.value
  }
  showLanguageInput.value = !showLanguageInput.value
}

/**
 * 显示选择结果翻译语言
 */
const clickSelectResultFun = (): void => {
  if (showLanguageInput.value) {
    showLanguageInput.value = !showLanguageInput.value
  }
  showLanguageResult.value = !showLanguageResult.value
}

const setInputLanguage = (language): void => {
  cacheSet('inputLanguage', language)
  inputLanguageSelect.value = language
}

const setResultLanguage = (language): void => {
  cacheSet('resultLanguage', language)
  resultLanguageSelect.value = language
}

/**
 * 输入 - 翻译语言选择点击事件
 */
const inputLanguageSelectClick = (language): void => {
  if (isSameSelection(inputLanguageSelect.value, language)) return
  setInputLanguage(language)
  emit('language-change')
}

/**
 * 结果 - 翻译语言选择点击事件
 */
const resultLanguageSelectClick = (language): void => {
  if (isSameSelection(resultLanguageSelect.value, language)) return
  setResultLanguage(language)
  emit('language-change')
}

/**
 * 翻译语言转换点击事件
 */
const clickLanguageExchange = (): void => {
  const inputLanguageSelect = cacheGet('inputLanguage')
  const resultLanguageSelect = cacheGet('resultLanguage')
  if (!isInputLanguage(resultLanguageSelect)) return
  if (isSameSelection(inputLanguageSelect, resultLanguageSelect)) return
  setInputLanguage(resultLanguageSelect)
  setResultLanguage(inputLanguageSelect)
  emit('language-change')
}

/**
 * 更新翻译服务事件
 */
const refreshLanguageOptions = (): void => {
  languageList.value = [languageAuto, ...initLanguageList()]
  customActions.value = getCustomResultActions()
  setInputLanguage(
    inputOptions.value.find((option) => isSameSelection(inputLanguageSelect.value, option)) ?? languageAuto
  )
  setResultLanguage(
    resultOptions.value.find((option) => isSameSelection(resultLanguageSelect.value, option)) ?? languageAuto
  )
}
refreshLanguageOptions()
window.api.updateTranslateServiceEvent(refreshLanguageOptions)
</script>

<style lang="scss" scoped>
@import '../../css/translate.scss';

.language-select-block {
  margin: 0 12px 12px 12px;
  border-radius: 7px;
  background: var(--ttime-translate-input-color-background);
  text-align: center;

  .language-select {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    padding: 3px;
    align-items: center;
  }

  .language-block {
    display: inline-block;
    font-size: 13px;
    color: var(--ttime-text-color);
  }

  .language-select-icon {
    flex-shrink: 0;
    margin-left: 10px;
  }

  .language-block-left,
  .language-block-right {
    display: flex;
    align-items: center;
    min-height: 32px;
    min-width: 0;
    justify-content: center;

    span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    &:hover,
    &[aria-expanded='true'] {
      background: $input-tools-activity-color;
    }
  }

  .language-exchange-block {
    padding: 0 4px;

    .language-icon {
      padding: 6px 9px;
    }
  }
}

:deep(.language-search) {
  margin: 5px;
  padding-top: 5px;
  border-top: 1px solid var(--ttime-translate-language-list-block-border-top);

  .el-input__inner {
    background-color: var(--ttime-translate-input-color-background);
    box-shadow: 0 0 0 0;
    border: 0;
    resize: none;
    padding: 5px;
    width: 98%;
  }

  .el-input__wrapper {
    display: inline-flex;
    flex-grow: 1;
    align-items: center;
    justify-content: center;
    padding: 1px 11px;
    background-color: var(--ttime-translate-input-color-background, var(--el-fill-color-blank));
    background-image: none;
    border-radius: var(--el-input-border-radius, var(--el-border-radius-base));
    transition: var(--el-transition-box-shadow);
    box-shadow: 0 0 0 1px var(--ttime-translate-input-color-background, var(--el-border-color))
      inset;
  }
}

.language-list-block {
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-wrap: wrap;
  overflow-x: hidden;
  max-height: 150px;

  padding: 0;
  line-height: 0;
  justify-content: left;

  .language-block {
    display: flex;
    justify-content: space-around;
    align-items: center;
    min-height: 30px;
    max-width: calc(100% - 10px);
    align-items: center;
    background: var(--ttime-translate-language-background);
    margin: 5px;
    border-radius: 5px;

    .language-name {
      padding: 5px;
      min-width: 0;
      overflow-wrap: anywhere;
      line-height: 1.4;
    }

    .language-logo-block {
      display: flex;
      flex-wrap: wrap;
      align-items: center;

      .language-logo {
        width: 15px;
        margin-left: 5px;
      }
    }
  }

  .language-active {
    box-shadow: inset 0 0 0 1px var(--el-color-primary);
    background: var(--ttime-translate-language-active-background);
  }
}

.language-list-block::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

.language-list-block::-webkit-scrollbar-thumb {
  border-radius: 3px;
  -moz-border-radius: 3px;
  -webkit-border-radius: 3px;
  background-color: #c3c3c3;
}

.language-list-block::-webkit-scrollbar-track {
  background-color: transparent;
}
</style>
