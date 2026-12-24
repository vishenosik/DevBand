<script setup lang="ts">
import { computed, h, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { NIcon } from 'naive-ui'
import {
  BookOutline,
  CalendarOutline,
  CubeOutline,
  LogInOutline,
  SettingsOutline,
} from '@vicons/ionicons5'
import { login, needsLogin } from '../../auth'
import type { MenuOption } from 'naive-ui'
import { useBrandingState } from '../../composables/useBranding'
import { usePermissionsState } from '../../composables/usePermissions'
import DevBandLogo from './DevBandLogo.vue'

const COLLAPSED_WIDTH = 60
const LOGO_SIZE = 28
/** Shared by expanded + collapsed menu and footer; change here to resize icons. */
const MENU_ICON_SIZE = 22
/** Left inset for logo; kept constant so the mark does not shift on collapse. */
const MENU_ROOT_INDENT = 16
/** Icon left inset (expanded + collapsed): centers under the logo, never moves. */
const menuIconPad = MENU_ROOT_INDENT + (LOGO_SIZE - MENU_ICON_SIZE) / 2
const menuIconPadPx = `${menuIconPad}px`
const menuRootIndentPx = `${MENU_ROOT_INDENT}px`

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const collapsed = ref(false)
/** Ignore n-menu update events fired during initial render (avoids redirect off deep wiki routes). */
const menuReady = ref(false)
const showLogin = needsLogin()
const { serviceName, activeLogoUrl } = useBrandingState()
const { loaded: permissionsLoaded, canViewWiki, canViewServices, canViewDuty } =
  usePermissionsState()

const activeKey = computed(() => {
  if (route.path.startsWith('/settings')) return 'settings'
  if (route.path.startsWith('/wiki')) return 'wiki'
  if (route.path.startsWith('/duty')) return 'duty'
  if (route.path.startsWith('/services')) return 'services'
  return null
})

const menuOptions = computed<MenuOption[]>(() => {
  const items: MenuOption[] = []
  if (canViewWiki.value) {
    items.push({
      label: t('nav.wiki'),
      key: 'wiki',
      icon: () => h(NIcon, null, { default: () => h(BookOutline) }),
    })
  }
  if (canViewServices.value) {
    items.push({
      label: t('nav.services'),
      key: 'services',
      icon: () => h(NIcon, null, { default: () => h(CubeOutline) }),
    })
  }
  if (canViewDuty.value) {
    items.push({
      label: t('nav.duty'),
      key: 'duty',
      icon: () => h(NIcon, null, { default: () => h(CalendarOutline) }),
    })
  }
  return items
})

const footerMenuOptions = computed<MenuOption[]>(() => {
  const items: MenuOption[] = [
    {
      label: t('nav.settings'),
      key: 'settings',
      icon: () => h(NIcon, null, { default: () => h(SettingsOutline) }),
    },
  ]
  if (showLogin) {
    items.push({
      label: t('nav.login'),
      key: 'login',
      icon: () => h(NIcon, null, { default: () => h(LogInOutline) }),
    })
  }
  return items
})

function goToSectionRoot(path: string) {
  if (route.path === path) return
  if (route.path.startsWith(`${path}/`)) {
    void router.replace(path)
    return
  }
  if (!route.path.startsWith(path)) {
    void router.replace(path)
  }
}

function handleMenuUpdate(key: string) {
  if (!menuReady.value) return
  if (key === 'services') {
    goToSectionRoot('/services')
    return
  }
  if (key === 'wiki') {
    goToSectionRoot('/wiki')
    return
  }
  if (key === 'duty') {
    goToSectionRoot('/duty')
    return
  }
  if (key === 'settings') {
    goToSectionRoot('/settings')
    return
  }
  if (key === 'login') {
    login()
  }
}

watch(
  () => permissionsLoaded.value,
  async (ready) => {
    if (!ready) {
      menuReady.value = false
      return
    }
    await nextTick()
    requestAnimationFrame(() => {
      menuReady.value = true
    })
  },
  { immediate: true },
)
</script>

<template>
  <n-layout-sider
    bordered
    collapse-mode="width"
    :collapsed-width="COLLAPSED_WIDTH"
    :width="240"
    :collapsed="collapsed"
    show-trigger="arrow-circle"
    class="app-sidebar"
    :native-scrollbar="false"
    @collapse="collapsed = true"
    @expand="collapsed = false"
  >
    <div class="sidebar-inner">
      <div class="sidebar-header">
        <router-link to="/" class="sidebar-logo" :class="{ 'sidebar-logo--collapsed': collapsed }">
          <DevBandLogo
            :size="LOGO_SIZE"
            :src="activeLogoUrl"
            :name="serviceName"
            class="sidebar-logo-icon"
          />
          <span class="sidebar-logo-text" :aria-hidden="collapsed">{{ serviceName }}</span>
        </router-link>
      </div>

      <n-menu
        :value="activeKey"
        :collapsed="collapsed"
        :collapsed-width="COLLAPSED_WIDTH"
        :icon-size="MENU_ICON_SIZE"
        :collapsed-icon-size="MENU_ICON_SIZE"
        :root-indent="menuIconPad"
        :indent="MENU_ROOT_INDENT"
        :options="menuOptions"
        class="sidebar-menu"
        @update:value="handleMenuUpdate"
      />

      <div class="sidebar-footer">
        <n-menu
          :value="activeKey"
          :collapsed="collapsed"
          :collapsed-width="COLLAPSED_WIDTH"
          :icon-size="MENU_ICON_SIZE"
          :collapsed-icon-size="MENU_ICON_SIZE"
          :root-indent="menuIconPad"
          :options="footerMenuOptions"
          class="sidebar-menu"
          @update:value="handleMenuUpdate"
        />
      </div>
    </div>
  </n-layout-sider>
</template>

<style scoped>
.app-sidebar {
  height: 100%;
}

.app-sidebar :deep(.n-layout-sider-scroll-container),
.app-sidebar :deep(.n-scrollbar),
.app-sidebar :deep(.n-scrollbar-container),
.app-sidebar :deep(.n-scrollbar-content) {
  height: 100%;
}

.app-sidebar :deep(.n-scrollbar-container) {
  overflow: hidden;
}

.sidebar-inner {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 100%;
}

.sidebar-header {
  display: flex;
  align-items: center;
  height: 64px;
  padding: 0 v-bind(menuRootIndentPx);
  flex-shrink: 0;
  overflow: hidden;
}

.sidebar-logo {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 600;
  font-size: 1rem;
  text-decoration: none;
  color: var(--n-text-color);
  transition: color 0.2s ease;
  overflow: hidden;
  min-width: 0;
}

.sidebar-logo:hover,
.sidebar-logo.router-link-active,
.sidebar-logo.router-link-exact-active {
  color: var(--n-primary-color);
}

.sidebar-logo-icon {
  display: block;
  flex-shrink: 0;
  color: var(--n-primary-color);
  transition: color 0.2s ease;
}

.sidebar-logo:hover .sidebar-logo-icon {
  color: var(--n-primary-color-hover);
}

.sidebar-logo-text {
  line-height: 1.2;
  white-space: nowrap;
  opacity: 1;
  transition: opacity 0.3s var(--n-bezier, cubic-bezier(0.4, 0, 0.2, 1));
}

.sidebar-logo--collapsed .sidebar-logo-text {
  opacity: 0;
  pointer-events: none;
}

.sidebar-menu {
  flex-shrink: 0;
}

.app-sidebar :deep(.sidebar-menu) {
  --n-item-height: 44px !important;
}

.app-sidebar :deep(.sidebar-menu .n-menu-item-content::before) {
  border-radius: var(--radius);
}

/* Keep icon inset fixed across collapse so padding-left transition does not shift icons. */
.app-sidebar :deep(.sidebar-menu > .n-menu-item > .n-menu-item-content),
.app-sidebar :deep(.sidebar-menu > .n-submenu > .n-menu-item > .n-menu-item-content),
.app-sidebar :deep(.sidebar-menu.n-menu--collapsed .n-menu-item-content) {
  padding-left: v-bind(menuIconPadPx) !important;
}

.app-sidebar :deep(.sidebar-menu .n-menu-item-content) {
  transition:
    background-color 0.3s var(--n-bezier, cubic-bezier(0.4, 0, 0.2, 1)),
    border-color 0.3s var(--n-bezier, cubic-bezier(0.4, 0, 0.2, 1));
}

.app-sidebar :deep(.sidebar-menu.n-menu--collapsed .n-menu-item-content) {
  padding-right: v-bind(menuIconPadPx) !important;
  justify-items: start;
}

.app-sidebar :deep(.sidebar-menu.n-menu--collapsed .n-menu-item-content-header),
.app-sidebar :deep(.sidebar-menu.n-menu--collapsed .n-menu-item-content__arrow) {
  pointer-events: none;
}

.app-sidebar :deep(.sidebar-menu .n-menu-item-content__icon) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-right: 8px !important;
}

.app-sidebar :deep(.sidebar-menu.n-menu--collapsed .n-menu-item-content__icon) {
  margin-right: 0 !important;
}

.sidebar-footer {
  margin-top: auto;
  flex-shrink: 0;
  padding-bottom: 2px;
}
</style>