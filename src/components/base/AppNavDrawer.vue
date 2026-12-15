<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  BookOutline,
  CalendarOutline,
  ChevronDownOutline,
  CubeOutline,
  FolderOutline,
  HomeOutline,
  LogInOutline,
  SettingsOutline,
  StatsChartOutline,
} from '@vicons/ionicons5'
import { login, needsLogin } from '../../auth/keycloak'
import DevBandLogo from './DevBandLogo.vue'

const showLogin = needsLogin()

const show = defineModel<boolean>('show', { default: false })

const route = useRoute()
const router = useRouter()

const servicesExpanded = ref(false)

const activeKey = computed(() => {
  if (route.path === '/') return 'home'
  if (route.path.startsWith('/wiki')) return 'wiki'
  if (route.path.startsWith('/duty')) return 'duty'
  if (route.path.startsWith('/settings')) return 'settings'
  if (route.path.startsWith('/services/chart')) return 'services-chart'
  if (route.path.startsWith('/services/groups')) return 'service-groups'
  if (route.path.startsWith('/services')) return 'services'
  return null
})

watch(
  () => route.path,
  (path) => {
    if (path.startsWith('/services')) {
      servicesExpanded.value = true
    }
  },
  { immediate: true },
)

watch(show, (visible) => {
  if (visible && route.path.startsWith('/services')) {
    servicesExpanded.value = true
  }
})

function go(to: string) {
  show.value = false
  if (route.path !== to) {
    void router.replace(to)
  }
}

function toggleServicesExpanded() {
  servicesExpanded.value = !servicesExpanded.value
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
          <DevBandLogo :size="28" class="nav-drawer__logo" />
          <span>DevBand</span>
        </div>
      </template>

      <nav class="nav-drawer__menu" aria-label="Основная навигация">
        <button
          type="button"
          class="nav-item"
          :class="{ 'nav-item--active': activeKey === 'home' }"
          @click="go('/')"
        >
          <n-icon size="20"><HomeOutline /></n-icon>
          <span>Главная</span>
        </button>

        <button
          type="button"
          class="nav-item"
          :class="{ 'nav-item--active': activeKey === 'wiki' }"
          @click="go('/wiki')"
        >
          <n-icon size="20"><BookOutline /></n-icon>
          <span>Вики</span>
        </button>

        <div class="nav-item-group">
          <div
            class="nav-item nav-item--split"
            :class="{
              'nav-item--active': activeKey === 'services',
              'nav-item--child-active':
                activeKey === 'service-groups' || activeKey === 'services-chart',
            }"
          >
            <button
              type="button"
              class="nav-item__main"
              @click="go('/services')"
            >
              <n-icon size="20"><CubeOutline /></n-icon>
              <span>Сервисы</span>
            </button>
            <button
              type="button"
              class="nav-item__expand"
              :aria-expanded="servicesExpanded"
              aria-label="Показать подразделы сервисов"
              @click.stop="toggleServicesExpanded"
            >
              <n-icon
                size="18"
                class="nav-item__chevron"
                :class="{ 'nav-item__chevron--open': servicesExpanded }"
              >
                <ChevronDownOutline />
              </n-icon>
            </button>
          </div>

          <div v-show="servicesExpanded" class="nav-item-children">
            <button
              type="button"
              class="nav-item nav-item--child"
              :class="{ 'nav-item--active': activeKey === 'service-groups' }"
              @click="go('/services/groups')"
            >
              <n-icon size="20"><FolderOutline /></n-icon>
              <span>Группы</span>
            </button>
            <button
              type="button"
              class="nav-item nav-item--child"
              :class="{ 'nav-item--active': activeKey === 'services-chart' }"
              @click="go('/services/chart')"
            >
              <n-icon size="20"><StatsChartOutline /></n-icon>
              <span>График</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          class="nav-item"
          :class="{ 'nav-item--active': activeKey === 'duty' }"
          @click="go('/duty')"
        >
          <n-icon size="20"><CalendarOutline /></n-icon>
          <span>Дежурства</span>
        </button>

        <button
          type="button"
          class="nav-item nav-item--footer"
          :class="{ 'nav-item--active': activeKey === 'settings' }"
          @click="go('/settings')"
        >
          <n-icon size="20"><SettingsOutline /></n-icon>
          <span>Настройки</span>
        </button>

        <button v-if="showLogin" type="button" class="nav-item nav-item--footer" @click="onLogin">
          <n-icon size="20"><LogInOutline /></n-icon>
          <span>Войти</span>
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

.nav-item--split {
  display: flex;
  align-items: stretch;
  gap: 0;
  padding: 0;
  min-height: 44px;
}

.nav-item--split.nav-item--child-active {
  color: var(--n-primary-color);
}

.nav-item__main {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 12px;
  min-width: 0;
  min-height: 44px;
  padding: 0 4px 0 12px;
  border: 0;
  border-radius: var(--radius) 0 0 var(--radius);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.nav-item__expand {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 44px;
  min-height: 44px;
  border: 0;
  border-radius: 0 var(--radius) var(--radius) 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.nav-item__main:hover,
.nav-item__expand:hover {
  background: var(--n-color-hover, color-mix(in srgb, var(--n-primary-color) 8%, transparent));
}

.nav-item--active .nav-item__main,
.nav-item--active .nav-item__expand {
  background: color-mix(in srgb, var(--n-primary-color) 12%, transparent);
}

.nav-item__chevron {
  transition: transform 0.2s ease;
}

.nav-item__chevron--open {
  transform: rotate(180deg);
}

.nav-item-children {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-left: 12px;
}

.nav-item--child {
  padding-left: 28px;
}
</style>
