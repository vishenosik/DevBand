<script setup lang="ts">
import { computed, inject, type Ref } from 'vue'
import { useThemeVars } from 'naive-ui'
import { AppToolbarGroup, AppToolbarRail } from '@app-toolbar'
import AppMenuButton from './AppMenuButton.vue'

withDefaults(
  defineProps<{
    /** No body padding; fills parent height (chat and similar). */
    flush?: boolean
  }>(),
  { flush: false },
)

const isChatFirstShell = inject<Ref<boolean>>(
  'isChatFirstShell',
  computed(() => false),
)
const navOpen = inject<Ref<boolean> | undefined>('navOpen', undefined)
const openNav = inject<() => void>('openNav', () => {})
const themeVars = useThemeVars()
const toolbarStyle = computed(() => ({
  '--app-toolbar-surface': themeVars.value.cardColor,
  '--app-toolbar-border': themeVars.value.dividerColor,
}))
</script>

<template>
  <div
    class="page-layout"
    :class="{
      'page-layout--chat-first': isChatFirstShell,
      'page-layout--flush': flush,
    }"
  >
    <header v-if="$slots.header || $slots.actions" class="page-header" :style="toolbarStyle">
      <div class="page-header__bar">
        <div
          v-if="isChatFirstShell"
          class="page-header__menu-slot"
          :class="{ 'page-header__menu-slot--hidden': navOpen }"
        >
          <AppMenuButton @open="openNav" />
        </div>
        <div class="page-header__content">
          <slot name="header" />
        </div>
        <div v-if="$slots.actions" class="page-header__actions">
          <AppToolbarRail align="end">
            <AppToolbarGroup role="toolbar" :aria-label="$t('common.pageActions')">
              <slot name="actions" />
            </AppToolbarGroup>
          </AppToolbarRail>
        </div>
      </div>
      <div v-if="$slots.extra" class="page-header__extra">
        <slot name="extra" />
      </div>
    </header>
    <div class="page-body">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.page-layout {
  --page-header-height: 4rem;
}

.page-header {
  position: sticky;
  top: 0;
  z-index: 10;
  padding: 8px 16px;
  overflow: visible;
  background-color: transparent;
  border-bottom: none;
}

.page-header::before {
  content: '';
  position: absolute;
  inset-inline: 0;
  top: 0;
  bottom: -4rem;
  pointer-events: none;
  z-index: 0;
  background: linear-gradient(
    to bottom,
    color-mix(in srgb, var(--n-body-color, var(--background)) 32%, transparent) 0%,
    color-mix(in srgb, var(--n-body-color, var(--background)) 16%, transparent) 38%,
    color-mix(in srgb, var(--n-body-color, var(--background)) 6%, transparent) 55%,
    transparent 100%
  );

  backdrop-filter: blur(12px);
  mask-image: linear-gradient(
    to bottom,
    #000 0%,
    #000 28%,
    rgb(0 0 0 / 0.40) 52%,
    rgb(0 0 0 / 0.12) 72%,
    transparent 80%
  );

  /* WebKit */
  -webkit-backdrop-filter: blur(15px);
  -webkit-mask-image: linear-gradient(
    to bottom,
    #000 0%,
    #000 28%,
    rgb(0 0 0 / 0.40) 52%,
    rgb(0 0 0 / 0.12) 72%,
    transparent 100%
  );
}

.page-header__bar {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 8px;
}

.page-header__menu-slot {
  flex-shrink: 0;
  height: 1.875rem;
  display: flex;
  align-items: center;
}

.page-header__menu-slot--hidden {
  visibility: hidden;
}

.page-header__content {
  flex: 1;
  min-width: 0;
}

.page-header__content :deep(.n-h1) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.page-header__actions {
  flex-shrink: 0;
  min-width: 0;
}

.page-header__extra {
  position: relative;
  z-index: 1;
}

.page-body {
  position: relative;
  z-index: 0;
  padding: 24px 32px 32px;
}

.page-layout--flush {
  --page-header-offset: 4.25rem;
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.page-layout--flush .page-header {
  position: absolute;
  inset-inline: 0;
  top: 0;
}

.page-layout--flush .page-body {
  flex: 1;
  min-height: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.page-layout--chat-first {
  --page-header-height: calc(4rem + env(safe-area-inset-top, 0px));
}

.page-layout--chat-first .page-header {
  padding-top: max(12px, env(safe-area-inset-top, 0px));
}

.page-layout--flush.page-layout--chat-first {
  --page-header-offset: calc(4.25rem + env(safe-area-inset-top, 0px));
}

@media (max-width: 768px) {
  .page-layout {
    --page-header-height: 4.25rem;
  }

  .page-header {
    padding: 12px 16px;
  }

  .page-layout--chat-first {
    --page-header-height: calc(4.25rem + env(safe-area-inset-top, 0px));
  }

  .page-layout--chat-first .page-header {
    padding-top: max(12px, env(safe-area-inset-top, 0px));
  }

  .page-layout--flush {
    --page-header-offset: 4.25rem;
  }

  .page-layout--flush.page-layout--chat-first {
    --page-header-offset: calc(4.25rem + env(safe-area-inset-top, 0px));
  }

  .page-header :deep(.n-h1) {
    font-size: 1.35rem;
    line-height: 1.3;
  }

  .page-header__menu-slot {
    height: calc(1.35rem * 1.3);
  }

  .page-body {
    padding: 16px;
  }

  .page-layout--flush .page-body {
    padding: 0;
  }
}
</style>
