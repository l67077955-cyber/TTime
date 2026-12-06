import { createApp } from 'vue'
import Ocr from './Ocr.vue'
import '../css/css-light-vars.css'
import '../css/css-dark-vars.css'
import { installElementPlus } from '../plugins/elementPlus'

const app = createApp(Ocr)
installElementPlus(app)
app.mount('#app')
