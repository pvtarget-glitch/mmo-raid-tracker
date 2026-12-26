import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/inter/900.css'
import '@fontsource/space-mono/400.css'
import '@fontsource/space-mono/700.css'
import './assets/main.css'

import { t } from './locale'
const app = createApp(App)
app.config.globalProperties.$t = t
app.config.globalProperties.$version = __APP_VERSION__
app.use(createPinia())
app.use(router)
app.mount('#app')

if (import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('/sw.js').catch(() => {
    // Optional offline/notification support must not crash the dashboard on a proxy or certificate issue.
    console.warn('Service worker registration unavailable')
  })
