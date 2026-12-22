<script setup lang="ts">
import type { Component } from 'vue'
import { useI18n } from 'vue-i18n'

export type SettingsSectionId = 'notifications' | 'telegram' | 'appearance' | 'language' | 'account'

export interface SettingsNavItem {
  id: SettingsSectionId
  label: string
  icon: Component
}

defineProps<{
  items: SettingsNavItem[]
  activeId: SettingsSectionId
}>()

const emit = defineEmits<{
  select: [id: SettingsSectionId]
}>()

const { t } = useI18n()
</script>

<template>
  <nav class="settings-nav" :aria-label="t('settings.navAria')">
    <button
      v-for="item in items"
      :key="item.id"
      type="button"
      class="settings-nav__row"
      :class="{ 'settings-nav__row--active': activeId === item.id }"
      :aria-current="activeId === item.id ? 'page' : undefined"
      @click="emit('select', item.id)"
    >
      <span class="settings-nav__main">
        <n-icon size="18" class="settings-nav__icon">
          <component :is="item.icon" />
        </n-icon>
        <span class="settings-nav__title">{{ item.label }}</span>
      </span>
    </button>
  </nav>
</template>

<style scoped>
.settings-nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.settings-nav__row {
  display: flex;
  align-items: center;
  min-height: 36px;
  width: 100%;
  padding: 0;
  border: 0;
  border-radius: var(--radius);
  background: transparent;
  color: var(--settings-text, inherit);
  font: inherit;
  text-align: left;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.settings-nav__row:hover {
  background: color-mix(in srgb, var(--settings-primary, var(--n-primary-color)) 8%, transparent);
}

.settings-nav__row--active {
  color: var(--settings-primary, var(--n-primary-color));
  background: color-mix(in srgb, var(--settings-primary, var(--n-primary-color)) 12%, transparent);
}

.settings-nav__main {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 36px;
  padding: 0 10px;
}

.settings-nav__icon {
  flex-shrink: 0;
  opacity: 0.85;
  color: inherit;
}

.settings-nav__title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>