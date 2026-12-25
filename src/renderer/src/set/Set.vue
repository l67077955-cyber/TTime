<template>
  <div class="block">
    <Header />

    <el-container class="settings-body">
      <el-aside width="clamp(142px, 20vw, 180px)">
        <el-scrollbar>
          <el-menu :default-active="menuIndex" @select="menuSelect">
            <el-menu-item index="basiInfo">
              <span class="none-select">偏好设置</span>
            </el-menu-item>
            <el-menu-item index="advancedInfo">
              <span class="none-select">高级设置</span>
            </el-menu-item>
            <el-menu-item index="shortcutKey">
              <span class="none-select">全局快捷键设置</span>
            </el-menu-item>
            <el-menu-item index="translateHistory">
              <span class="none-select">翻译记录</span>
            </el-menu-item>
            <el-menu-item index="translateServiceConfig">
              <span class="none-select">翻译源设置</span>
            </el-menu-item>
            <el-menu-item index="ttimeCustom">
              <span class="none-select">TTime 自定义</span>
            </el-menu-item>
            <el-menu-item index="experimental">
              <span class="none-select">实验性功能</span>
            </el-menu-item>
            <el-menu-item index="networkSet">
              <span class="none-select">网络设置</span>
            </el-menu-item>
            <el-menu-item index="configFile">
              <span class="none-select">配置文件设置</span>
            </el-menu-item>
            <el-menu-item index="about">
              <span class="none-select">关于</span>
            </el-menu-item>
          </el-menu>
        </el-scrollbar>
      </el-aside>

      <el-container>
        <el-main class="main">
          <el-scrollbar ref="pageScroll">
            <basi-info v-if="menuIndex === 'basiInfo'" />
            <advanced-info v-else-if="menuIndex === 'advancedInfo'" />
            <shortcut-key v-else-if="menuIndex === 'shortcutKey'" />
            <translate-history v-else-if="menuIndex === 'translateHistory'" />
            <translate-service-config v-else-if="menuIndex === 'translateServiceConfig'" />
            <t-time-custom v-else-if="menuIndex === 'ttimeCustom'" />
            <experimental v-else-if="menuIndex === 'experimental'" />
            <network-set v-else-if="menuIndex === 'networkSet'" />
            <config-file v-else-if="menuIndex === 'configFile'" />
            <about v-else-if="menuIndex === 'about'" />
          </el-scrollbar>
        </el-main>
      </el-container>
    </el-container>
  </div>
</template>

<script lang="ts" setup>
import Header from './components/Header.vue'
import BasiInfo from './components/fun/BasiInfo.vue'
import AdvancedInfo from './components/fun/AdvancedInfo.vue'
import ShortcutKey from './components/fun/ShortcutKey.vue'
import TranslateHistory from './components/fun/TranslateHistory.vue'
import TranslateServiceConfig from './components/fun/TranslateServiceConfig.vue'
import TTimeCustom from './components/fun/TTimeCustom.vue'
import Experimental from './components/fun/Experimental.vue'
import NetworkSet from './components/fun/NetworkSet.vue'
import ConfigFile from './components/fun/ConfigFile.vue'
import About from './components/fun/About.vue'

import { ref, watch } from 'vue'
import { initTheme } from '../utils/themeUtil'
import { cacheDelete, cacheGet } from '../utils/cacheUtil'
import { isNull } from '../../../common/utils/validate'

initTheme()
const pageScroll = ref()

/**
 * 设置页面菜单索引
 */
const getPageMenuIndex = (): string => {
  // 设置页面菜单索引
  const setPageMenuIndex = cacheGet('setPageMenuIndex')
  // 读取后缓存数据
  cacheDelete('setPageMenuIndex')
  // 如果菜单索引为空则默认展示偏好设置
  return isNull(setPageMenuIndex) || setPageMenuIndex === 'myInfo' ? 'basiInfo' : setPageMenuIndex
}

/**
 * 当前选择的菜单索引
 */
const menuIndex = ref(getPageMenuIndex())
watch(menuIndex, () => pageScroll.value?.setScrollTop(0))

/**
 * 菜单选择事件
 *
 * @param index 菜单key
 */
const menuSelect = (index): void => {
  menuIndex.value = index
}

// 窗口显示事件 当窗口显示时触发
window.api.winShowEvent(() => {
  const setPageMenuIndex = cacheGet('setPageMenuIndex')
  if(isNull(setPageMenuIndex)) {
    return
  }
  // 设置页面菜单索引
  menuSelect(getPageMenuIndex())
})
</script>

<style lang="scss" scoped>
@import '../css/global.scss';
@import '../css/set.scss';

.block {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  height: 100vh;
  font-family: system-ui, sans-serif;
  margin-left: 10px;
  margin-right: 10px;
  border-radius: 8px;
  background-color: var(--ttime-color-background);
  box-shadow: 1px 1px 4px -1px var(--ttime-box-shadow-color);
  border: solid 1px var(--ttime-translate-border-color);

  .settings-body {
    min-height: 0;
  }

  .el-menu {
    padding: 0 8px;
    border: 0;
  }

  .el-menu-item {
    height: 42px;
    margin-bottom: 4px;
    border-radius: 7px;
    padding: 0 14px;

    &.is-active {
      color: var(--ttime-text-color);
      font-weight: 600;
      background: var(--ttime-translate-service-block-active-background);
      box-shadow: inset 3px 0 var(--el-color-primary);
    }
  }
}

.main {
  min-width: 0;
  border-left: 1px solid var(--ttime-translate-border-color);
  padding-left: 16px;
  margin-left: 0;
  overflow-wrap: anywhere;
}

.main > .el-scrollbar > :deep(.el-scrollbar__wrap > .el-scrollbar__view) {
  padding: 2px 12px 10px 0;
}

:deep(.el-form-item__content) {
  min-width: 0;
  row-gap: 5px;
}

:deep(.form-switch-span) {
  line-height: 1.6;
  max-width: 100%;
  overflow-wrap: anywhere;
}
</style>
