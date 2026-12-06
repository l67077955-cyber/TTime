import type { App, Component } from 'vue'
import {
  ElAside,
  ElAutocomplete,
  ElButton,
  ElCheckbox,
  ElCol,
  ElCollapseTransition,
  ElContainer,
  ElDivider,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElForm,
  ElFormItem,
  ElIcon,
  ElInput,
  ElInputNumber,
  ElMain,
  ElMenu,
  ElMenuItem,
  ElOption,
  ElPopconfirm,
  ElProgress,
  ElRadio,
  ElRadioButton,
  ElRadioGroup,
  ElResult,
  ElRow,
  ElScrollbar,
  ElSelect,
  ElSwitch,
  ElTag,
  ElTooltip,
  provideGlobalConfig
} from 'element-plus'
import { ArrowDown, ArrowLeft, Promotion, QuestionFilled } from '@element-plus/icons-vue'
import SvgIcon from '../components/SvgIcon/index.vue'
import 'element-plus/dist/index.css'
import 'virtual:svg-icons-register'

const icons = { ArrowDown, ArrowLeft, Promotion, QuestionFilled }

const components = [
  ElAside,
  ElAutocomplete,
  ElButton,
  ElCheckbox,
  ElCol,
  ElCollapseTransition,
  ElContainer,
  ElDivider,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElForm,
  ElFormItem,
  ElIcon,
  ElInput,
  ElInputNumber,
  ElMain,
  ElMenu,
  ElMenuItem,
  ElOption,
  ElPopconfirm,
  ElProgress,
  ElRadio,
  ElRadioButton,
  ElRadioGroup,
  ElResult,
  ElRow,
  ElScrollbar,
  ElSelect,
  ElSwitch,
  ElTag,
  ElTooltip
]

export const installElementPlus = (app: App, locale?: object): void => {
  for (const component of components) app.use(component)
  for (const [name, component] of Object.entries(icons)) app.component(name, component as Component)
  app.component('SvgIcon', SvgIcon)
  if (locale) provideGlobalConfig({ locale }, app, true)
}
