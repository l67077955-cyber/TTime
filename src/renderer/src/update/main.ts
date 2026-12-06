import { createApp } from 'vue'
import Update from './Update.vue'
import '../css/css-light-vars.css'
import '../css/css-dark-vars.css'
import { installElementPlus } from '../plugins/elementPlus'

const app = createApp(Update)
installElementPlus(app)
app.mount('#app')
