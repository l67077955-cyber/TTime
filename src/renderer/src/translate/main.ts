import { createApp } from 'vue'
import App from './Translate.vue'
import '../css/css-light-vars.css'
import '../css/css-dark-vars.css'
import { installElementPlus } from '../plugins/elementPlus'

const app = createApp(App)
installElementPlus(app)
app.mount('#app')
