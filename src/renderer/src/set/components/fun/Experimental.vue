<template>
  <el-form label-width="120px">
    <span class="group-title-span none-select"> 实验性功能 </span>
    <el-divider />
    <p class="page-tips none-select">以下功能仍在试验中，默认关闭，可随时开启或关闭。</p>

    <el-form-item class="none-select" label="划词替换">
      <el-switch
        v-model="selectionReplaceStatus"
        aria-label="划词替换"
        :before-change="changeSelectionReplaceStatus"
      />
      <span class="form-switch-span switch-tips">
        选中文字后按快捷键，直接替换为处理后的内容
      </span>
      <div class="feature-detail">
        <el-input
          :model-value="selectionReplaceShortcutKey"
          class="shortcut-key-input"
          aria-label="划词替换快捷键"
          placeholder="请设置快捷键"
          readonly
          @keydown="shortcutKeydownEvent"
        />
        <ul class="form-switch-span feature-tips">
          <li>处理方式与翻译窗口当前选择的语言或自定义功能一致</li>
          <li>开启多个翻译源时，使用排在最前面的可用结果</li>
          <li>处理失败，或等待时点击、按键，原文不会改动</li>
          <li>开启后此快捷键在其他软件中的原有作用会失效，例如浏览器的 Alt + D</li>
        </ul>
      </div>
    </el-form-item>

    <el-form-item class="none-select" label="自动复制结果">
      <el-switch
        v-model="autoCopyResultStatus"
        aria-label="自动复制结果"
        @change="autoCopyResultStatusEvent"
      />
      <span class="form-switch-span switch-tips">
        翻译完成后自动写入剪贴板，无需点击复制图标
      </span>
      <div class="feature-detail">
        <ul class="form-switch-span feature-tips">
          <li>开启多个翻译源时，复制排在最前面的可用结果</li>
          <li>会覆盖剪贴板中的原有内容</li>
        </ul>
      </div>
    </el-form-item>
  </el-form>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import R from '../../../../../common/class/R'
import { YesNoEnum } from '../../../../../common/enums/YesNoEnum'
import { cacheGet, cacheSet } from '../../../utils/cacheUtil'
import ElMessageExtend from '../../../utils/messageExtend'
import { getShortcutKey } from '../../../utils/shortcutKeyUtil'

const selectionReplaceStatus = ref(cacheGet('selectionReplaceStatus') === YesNoEnum.Y)
const selectionReplaceShortcutKey = ref(cacheGet('selectionReplaceShortcutKey'))
const autoCopyResultStatus = ref(cacheGet('autoCopyResultStatus') === YesNoEnum.Y)

/**
 * 保存划词替换设置 失败时提示原因
 *
 * @param enabled     是否开启
 * @param shortcutKey 快捷键
 * @return 是否保存成功
 */
const saveSelectionReplace = (enabled: boolean, shortcutKey: string): boolean => {
  const res = window.api.updateSelectionReplace(enabled, shortcutKey)
  if (res.code !== R.SUCCESS) {
    ElMessageExtend.error(res.msg)
    return false
  }
  return true
}

/**
 * 划词替换开关切换前保存 保存失败时开关保持不变
 */
const changeSelectionReplaceStatus = (): boolean => {
  return saveSelectionReplace(!selectionReplaceStatus.value, selectionReplaceShortcutKey.value)
}

/**
 * 按下新的快捷键
 */
const shortcutKeydownEvent = (event: KeyboardEvent): void => {
  // 中文输入法下按键会触发 229 Tab 用于切换焦点
  if (event.keyCode === 229 || event.key === 'Tab') return
  const shortcutKey = getShortcutKey(event)?.replaceAll('+', ' + ')
  if (!shortcutKey || shortcutKey === selectionReplaceShortcutKey.value) return
  if (!/\+|^F\d+$/.test(shortcutKey)) {
    ElMessageExtend.warning('请搭配 Alt、Ctrl 或 Shift 使用，否则会影响正常输入')
    return
  }
  if (!saveSelectionReplace(selectionReplaceStatus.value, shortcutKey)) return
  selectionReplaceShortcutKey.value = shortcutKey
  ElMessageExtend.success('设置成功')
}

/**
 * 自动复制翻译结果开关
 */
const autoCopyResultStatusEvent = (enabled): void => {
  cacheSet('autoCopyResultStatus', enabled ? YesNoEnum.Y : YesNoEnum.N)
}
</script>

<style lang="scss" scoped>
@import '../../../css/set.scss';

.group-title-span {
  margin-left: 5px;
  font-size: 13px;
  color: var(--el-menu-text-color);
}

:deep(.el-divider--horizontal) {
  margin: 15px 0;
}

.page-tips {
  margin: 0 0 14px 5px;
  font-size: 12px;
  color: var(--ttime-tips-text-color);
}

.switch-tips {
  margin-left: 10px;
}

.feature-detail {
  width: 100%;
}

.shortcut-key-input {
  width: 220px;
  margin-top: 4px;
}

.feature-tips {
  margin: 6px 0 0;
  padding-left: 16px;
  line-height: 1.8;
}
</style>
