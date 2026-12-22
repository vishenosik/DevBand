<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useThemeVars } from 'naive-ui'
import { useRoute, useRouter } from 'vue-router'
import { BookOutline, CalendarOutline, CubeOutline, HomeOutline, SettingsOutline } from '@vicons/ionicons5'
import { usePermissionsState } from '../../composables/usePermissions'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const themeVars = useThemeVars()
const { canViewWiki, canViewServices, canViewDuty } = usePermissionsState()

const navStyle = computed(() => ({
  '--nav-bg': themeVars.value.bodyColor,
  '--nav-border': themeVars.value.dividerColor,
  '--nav-text': themeVars.value.textColor3,
  '--nav-text-active': themeVars.value.primaryColor,
}))

const items = computed(() => {
  const all = [
    {
      key: 'home',
      label: t('nav.home'),
      to: '/',
      icon: HomeOutline,
      isActive: (path: string) => path === '/',
      visible: true,
    },
    {
      key: 'wiki',
      label: t('nav.wiki'),
      to: '/wiki',
      icon: BookOutline,
      isActive: (path: string) => path.startsWith('/wiki'),
      visible: canViewWiki.value,
    },
    {
      key: 'services',
      label: t('nav.services'),
      to: '/services',
      icon: CubeOutline,
      isActive: (path: string) => path.startsWith('/services'),
      visible: canViewServices.value,
    },
    {
      key: 'duty',
      label: t('nav.duty'),
      to: '/duty',
      icon: CalendarOutline,
      isActive: (path: string) => path.startsWith('/duty'),
      visible: canViewDuty.value,
    },
    {
      key: 'settings',
      label: t('nav.settings'),
      to: '/settings',
      icon: SettingsOutline,
      isActive: (path: string) => path.startsWith('/settings'),
      visible: true,
    },
  ]
  return all.filter((item) => item.visible)
})

const activeKey = computed(() => {
  const match = items.value.find((item) => item.isActive(route.path))
  return match?.key ?? null
})

function navigate(to: string) {
  if (route.path !== to) {
    router.replace(to)
  }
}
</script>

<template>
  <nav class="app-bottom-nav" :aria-label="$t('nav.main')" :style="navStyle">
    <button
      v-for="item in items"
      :key="item.key"
      type="button"
      class="app-bottom-nav__item"
      :class="{ 'app-bottom-nav__item--active': activeKey === item.key }"
      :aria-current="activeKey === item.key ? 'page' : undefined"
      @click="navigate(item.to)"
    >
      <n-icon size="22">
        <component :is="item.icon" />
      </n-icon>
      <span class="app-bottom-nav__label">{{ item.label }}</span>
    </button>
  </nav>
</template>

<style scoped>
.app-bottom-nav {
  position: fixed;
  inset-inline: 0;
  bottom: 0;
  z-index: 100;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  background-color: var(--nav-bg);
  border-top: 1px solid var(--nav-border);
}

.app-bottom-nav__item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  box-sizing: border-box;
  height: var(--app-bottom-nav-height, 48px);
  padding: 0 8px;
  border: 0;
  background: transparent;
  color: var(--nav-text);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
  transition: color 0.2s ease;
}

.app-bottom-nav__item--active {
  color: var(--nav-text-active);
}

.app-bottom-nav__label {
  font-size: 11px;
  line-height: 1.2;
  font-weight: 500;
}
</style>
