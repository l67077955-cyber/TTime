import { createApp } from 'vue'
import Set from './Set.vue'
import '../css/css-light-vars.css'
import '../css/css-dark-vars.css'
import zhCn from 'element-plus/dist/locale/zh-cn.mjs'
import { installElementPlus } from '../plugins/elementPlus'

const app = createApp(Set)
installElementPlus(app, zhCn)
app.mount('#app')
