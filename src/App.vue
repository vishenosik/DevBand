<script setup lang="ts">
import { computed, provide, ref, watch } from 'vue'
import { dateEnUS, dateRuRU, enUS, ruRU } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import AppNavDrawer from './components/base/AppNavDrawer.vue'
import AppSidebar from './components/base/AppSidebar.vue'
import { useDuty } from './composables/useDuty'
import { useGroups } from './composables/useGroups'
import { useMobileLayout } from './composables/useMobileLayout'
import { useBranding } from './composables/useBranding'
import { usePermissions } from './composables/usePermissions'
import { usePwaMode } from './composables/usePwaMode'
import { useServices } from './composables/useServices'
import { useTheme } from './composables/useTheme'

const { locale } = useI18n()
const servicesState = useServices()
const groupsState = useGroups()
const permissionsState = usePermissions()
const brandingState = useBranding()
const dutyState = useDuty()
const { naiveTheme, themeOverrides, themeMode } = useTheme()
const naiveLocale = computed(() => (locale.value === 'ru' ? ruRU : enUS))
const naiveDateLocale = computed(() => (locale.value === 'ru' ? dateRuRU : dateEnUS))
const { isMobile } = useMobileLayout()
const { isPwa } = usePwaMode()

const navOpen = ref(false)
const useChatFirstShell = computed(() => isPwa.value || isMobile.value)

provide('services', servicesState)
provide('groups', groupsState)
provide('permissions', permissionsState)
provide('branding', brandingState)
provide('duty', dutyState)

void permissionsState.refresh()
void brandingState.refresh()

watch(
  () => permissionsState.loaded.value && permissionsState.canViewServices.value,
  (allowed) => {
    if (!allowed) return
    void servicesState.refresh()
    servicesState.connect()
    void groupsState.refresh()
  },
)

watch(
  () => permissionsState.loaded.value && permissionsState.canViewDuty.value,
  (allowed) => {
    if (!allowed) return
    void dutyState.refresh()
  },
)
provide('navOpen', navOpen)
provide('openNav', () => {
  navOpen.value = true
})
provide('isChatFirstShell', useChatFirstShell)

watch(
  themeMode,
  (mode) => {
    document.documentElement.classList.toggle('dark', mode === 'dark')
  },
  { immediate: true },
)
</script>

<template>
  <n-config-provider
    :theme="naiveTheme"
    :theme-overrides="themeOverrides"
    :locale="naiveLocale"
    :date-locale="naiveDateLocale"
    class="app-root"
    :class="{ 'app-root--chat-first': useChatFirstShell }"
  >
    <n-message-provider>
      <template v-if="useChatFirstShell">
        <div class="app-shell app-shell--chat-first">
          <main class="app-main app-main--chat-first">
            <div class="app-main__inner">
              <RouterView />
            </div>
          </main>
        </div>

        <AppNavDrawer v-model:show="navOpen" />
      </template>

      <n-layout
        v-else
        has-sider
        class="app-shell"
      >
        <AppSidebar />
        <n-layout-content
          class="app-main"
          :native-scrollbar="false"
          content-style="padding: 0; box-sizing: border-box;"
        >
          <div class="app-main__inner">
            <RouterView />
          </div>
        </n-layout-content>
      </n-layout>
    </n-message-provider>
  </n-config-provider>
</template>

<style scoped>
.app-root {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background-color: inherit;
}

.app-root :deep(.n-message-provider) {
  height: 100%;
}

.app-shell {
  height: 100%;
  overflow: hidden;
}

.app-shell--chat-first {
  display: flex;
  flex-direction: column;
}

.app-main {
  height: 100%;
}

.app-main--chat-first {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.app-main :deep(.n-scrollbar-container),
.app-main :deep(.n-scrollbar) {
  height: 100%;
}

.app-main__inner {
  min-height: 100%;
  box-sizing: border-box;
}
</style>
