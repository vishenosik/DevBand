import { createApp } from 'vue'
import { registerSW } from 'virtual:pwa-register'
import App from './App.vue'
import { initAuth } from './auth/keycloak'
import { i18n, t } from './i18n'
import router from './router'
import './styles.css'

registerSW({ immediate: true })

async function bootstrap() {
  await initAuth()
  createApp(App).use(i18n).use(router).mount('#app')
}

void bootstrap().catch((err) => {
  console.error('Failed to start app', err)
  document.body.textContent = String(t('app.loginFailed'))
})
