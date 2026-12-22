<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import {
  BookOutline,
  CalendarOutline,
  CubeOutline,
  HomeOutline,
  LogInOutline,
  SettingsOutline,
} from '@vicons/ionicons5'

import { login, needsLogin } from '../../auth'
import { useBrandingState } from '../../composables/useBranding'
import { usePermissionsState } from '../../composables/usePermissions'
import DevBandLogo from './DevBandLogo.vue'

const { t } = useI18n()
const showLogin = needsLogin()
const { serviceName, activeLogoUrl } = useBrandingState()
const { canViewWiki, canViewServices, canViewDuty } = usePermissionsState()

const show = defineModel<boolean>('show', { default: false })

const route = useRoute()
const router = useRouter()

const activeKey = computed(() => {
  if (route.path === '/') return 'home'
  if (route.path.startsWith('/wiki')) return 'wiki'
  if (route.path.startsWith('/duty')) return 'duty'
  if (route.path.startsWith('/settings')) return 'settings'
  if (route.path.startsWith('/services')) return 'services'
  return null
})

function go(to: string) {
  show.value = false
  if (route.path !== to) {
    void router.replace(to)
  }
}

function onLogin() {
  show.value = false
  login()
}
</script>

<template>
  <n-drawer
    v-model:show="show"
    placement="left"
    :width="300"
    display-directive="show"
    :trap-focus="false"
  >
    <n-drawer-content
      :native-scrollbar="false"
      closable
      class="nav-drawer-content"
      body-content-style="padding: 8px 0 16px; height: 100%; box-sizing: border-box;"
    >
      <template #header>
        <div class="nav-drawer__brand">
          <DevBandLogo :size="28" :src="activeLogoUrl" :name="serviceName" class="nav-drawer__logo" />
          <span>{{ serviceName }}</span>
        </div>
      </template>

      <nav class="nav-drawer__menu" :aria-label="t('nav.main')">
        <button
          type="button"
          class="nav-item"
          :class="{ 'nav-item--active': activeKey === 'home' }"
          @click="go('/')"
        >
          <n-icon size="20"><HomeOutline /></n-icon>
          <span>{{ t('nav.home') }}</span>
        </button>

        <button
          v-if="canViewWiki"
          type="button"
          class="nav-item"
          :class="{ 'nav-item--active': activeKey === 'wiki' }"
          @click="go('/wiki')"
        >
          <n-icon size="20"><BookOutline /></n-icon>
          <span>{{ t('nav.wiki') }}</span>
        </button>

        <button
          v-if="canViewServices"
          type="button"
          class="nav-item"
          :class="{ 'nav-item--active': activeKey === 'services' }"
          @click="go('/services')"
        >
          <n-icon size="20"><CubeOutline /></n-icon>
          <span>{{ t('nav.services') }}</span>
        </button>

        <button
          v-if="canViewDuty"
          type="button"
          class="nav-item"
          :class="{ 'nav-item--active': activeKey === 'duty' }"
          @click="go('/duty')"
        >
          <n-icon size="20"><CalendarOutline /></n-icon>
          <span>{{ t('nav.duty') }}</span>
        </button>

        <button
          type="button"
          class="nav-item nav-item--footer"
          :class="{ 'nav-item--active': activeKey === 'settings' }"
          @click="go('/settings')"
        >
          <n-icon size="20"><SettingsOutline /></n-icon>
          <span>{{ t('nav.settings') }}</span>
        </button>

        <button v-if="showLogin" type="button" class="nav-item nav-item--footer" @click="onLogin">
          <n-icon size="20"><LogInOutline /></n-icon>
          <span>{{ t('nav.login') }}</span>
        </button>
      </nav>
    </n-drawer-content>
  </n-drawer>
</template>

<style scoped>
.nav-drawer-content {
  height: 100%;
}

.nav-drawer-content :deep(.n-drawer-body),
.nav-drawer-content :deep(.n-scrollbar),
.nav-drawer-content :deep(.n-scrollbar-container),
.nav-drawer-content :deep(.n-scrollbar-content) {
  height: 100%;
}

.nav-drawer__brand {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 600;
}

.nav-drawer__logo {
  color: var(--n-primary-color);
}

.nav-drawer__menu {
  display: flex;
  flex-direction: column;
  gap: 2px;
  height: 100%;
  padding: 0 8px;
  box-sizing: border-box;
}

.nav-item--footer {
  margin-top: auto;
  flex-shrink: 0;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 44px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--radius);
  background: transparent;
  color: var(--n-text-color);
  font: inherit;
  text-align: left;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.nav-item:hover {
  background: var(--n-color-hover, color-mix(in srgb, var(--n-primary-color) 8%, transparent));
}

.nav-item--active {
  color: var(--n-primary-color);
  background: color-mix(in srgb, var(--n-primary-color) 12%, transparent);
}
</style>