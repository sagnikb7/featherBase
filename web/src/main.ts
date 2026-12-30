import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import { routes } from 'vue-router/auto-routes'
import App from './App.vue'
import { initPwaListeners } from './composables/pwaInstall'
import { initPwaUpdates } from './composables/pwaUpdate'

import '@unocss/reset/tailwind.css'
import './styles/main.css'
import 'virtual:uno.css'

initPwaListeners()
void initPwaUpdates()

const app = createApp(App)
const router = createRouter({
  routes,
  history: createWebHistory(import.meta.env.BASE_URL),
})
app.use(router)
router.isReady().then(() => app.mount('#app'))
