<script setup lang="ts">
withDefaults(
  defineProps<{
    role?: 'toolbar' | 'group'
    ariaLabel?: string
    /** Pill (icon actions) or embedded (wider controls inside the same chrome). */
    variant?: 'pill' | 'embedded'
  }>(),
  {
    role: 'group',
    ariaLabel: undefined,
    variant: 'pill',
  },
)

defineOptions({ name: 'AppToolbarGroup' })
</script>

<template>
  <div
    class="app-toolbar__group"
    :class="{ 'app-toolbar__group--embedded': variant === 'embedded' }"
    :role="role"
    :aria-label="ariaLabel"
  >
    <slot />
  </div>
</template>

<style scoped>
.app-toolbar__group {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  gap: 2px;
  flex-wrap: nowrap;
  padding: 4px;
  border-radius: 22px;
  background: color-mix(in srgb, var(--app-toolbar-surface, var(--n-card-color)) 92%, transparent);
  border: 1px solid color-mix(in srgb, var(--app-toolbar-border, var(--n-divider-color)) 80%, transparent);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}

.app-toolbar__group:has(.app-toolbar-expand-enter-active, .app-toolbar-expand-leave-active) {
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}

.app-toolbar__group--embedded {
  gap: 8px;
  padding: 6px 10px;
  border-radius: 18px;
}

.app-toolbar__group :deep(.app-toolbar-reveal) {
  display: inline-flex;
  flex-shrink: 0;
  vertical-align: top;
}

.app-toolbar__group :deep(.app-toolbar__btn) {
  --n-height: 36px;
  --n-width: 36px;
  --n-padding: 0;
  --n-icon-margin: 0;
  --n-border-radius: 50%;
  width: 36px;
  min-width: 36px;
  height: 36px;
  min-height: 36px;
  padding: 0;
  border-radius: 50%;
}

.app-toolbar__group :deep(.app-toolbar__btn .n-button__state-border),
.app-toolbar__group :deep(.app-toolbar__btn .n-button__border),
.app-toolbar__group :deep(.app-toolbar__btn .n-base-wave) {
  border-radius: 50%;
}

.app-toolbar__group :deep(.n-button.n-button--circle-type) {
  --n-height: 36px;
  --n-width: 36px;
  --n-padding: 0;
  --n-icon-margin: 0;
  --n-border-radius: 50%;
  width: 36px;
  min-width: 36px;
  height: 36px;
  min-height: 36px;
  padding: 0;
  border-radius: 50%;
}

.app-toolbar__group :deep(.n-button.n-button--circle-type .n-button__state-border),
.app-toolbar__group :deep(.n-button.n-button--circle-type .n-button__border),
.app-toolbar__group :deep(.n-button.n-button--circle-type .n-base-wave) {
  border-radius: 50%;
}
</style>