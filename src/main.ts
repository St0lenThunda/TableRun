/**
 * @file main.ts
 * @description Application entry point for TableRun.
 * Mounts Vue 3, Pinia state store, registers PWA Service Worker, and global styles.
 */

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './style.css'
import App from './App.vue'
import { i18n } from './i18n'
import { usePwaStore } from './stores/pwaStore'
import { initGlobalErrorReporter } from './utils/errorReporter'
import { registerSW } from 'virtual:pwa-register'

const app = createApp(App)
const pinia = createPinia()

initGlobalErrorReporter(app)
app.use(pinia)
app.use(i18n)
app.mount('#app')

// Initialize PWA store for offline network listening and installation triggers
const pwaStore = usePwaStore(pinia)
pwaStore.init()

// Register Workbox Service Worker for offline pool hall resilience
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      pwaStore.setSwCallbacks({ needRefresh: true, updateServiceWorker: updateSW })
    },
    onOfflineReady() {
      pwaStore.setSwCallbacks({ offlineReady: true })
    },
  })
}
