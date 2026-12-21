<script setup lang="ts">
import { computed, provide, ref, watch } from 'vue'
import { dateEnUS, dateRuRU, enUS, ruRU } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import AppNavDrawer from './components/base/AppNavDrawer.vue'
import AppSidebar from './components/base/AppSidebar.vue'
import { useDuty } from './composables/useDuty'
import { useGroups } from './composables/useGroups'
import { useMobileLayout } from './composables/useMobileLayout'
import { usePermissions } from './composables/usePermissions'
import { usePwaMode } from './composables/usePwaMode'
import { useServices } from './composables/useServices'
import { useTheme } from './composables/useTheme'

const { locale } = useI18n()
const servicesState = useServices()
const groupsState = useGroups()
const permissionsState = usePermissions()
const dutyState = useDuty()
const { naiveTheme, themeOverrides, themeMode } = useTheme()
const naiveLocale = computed(() => (locale.value === 'ru' ? ruRU : enUS))
const naiveDateLocale = computed(() => (locale.value === 'ru' ? dateRuRU : dateEnUS))
const { isMobile } = useMobileLayout()
const { isPwa } = usePwaMode()
const route = useRoute()

const navOpen = ref(false)
const isChatRoute = computed(() => route.name === 'home')
const fillMain = computed(() => isChatRoute.value)
const useChatFirstShell = computed(() => isPwa.value || isMobile.value)

provide('services', servicesState)
provide('groups', groupsState)
provide('permissions', permissionsState)
provide('duty', dutyState)

void permissionsState.refresh()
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
    <template v-if="useChatFirstShell">
      <div class="app-shell app-shell--chat-first" :class="{ 'app-shell--chat': fillMain }">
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
        <div class="app-main__inner" :class="{ 'app-main__inner--chat': fillMain }">
          <RouterView />
        </div>
      </n-layout-content>
    </n-layout>
  </n-config-provider>
</template>

<style scoped>
.app-root {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background-color: inherit;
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

.app-shell--chat .app-main--chat-first {
  overflow: hidden;
}

.app-main :deep(.n-scrollbar-container),
.app-main :deep(.n-scrollbar) {
  height: 100%;
}

.app-main__inner {
  min-height: 100%;
  box-sizing: border-box;
}

.app-main__inner--chat {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.app-main:has(.app-main__inner--chat) :deep(.n-scrollbar-container),
.app-main:has(.app-main__inner--chat) :deep(.n-scrollbar-content) {
  height: 100%;
}

.app-shell--chat .app-main__inner {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}
</style>
