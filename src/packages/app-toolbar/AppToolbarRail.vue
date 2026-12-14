<script setup lang="ts">
withDefaults(
  defineProps<{
    /** Absolute center within a relative header (wiki-style). */
    centered?: boolean
    align?: 'start' | 'center' | 'end'
  }>(),
  {
    centered: false,
    align: 'start',
  },
)

defineOptions({ name: 'AppToolbarRail' })
</script>

<template>
  <div
    class="app-toolbar-rail"
    :class="[
      centered && 'app-toolbar-rail--centered',
      align !== 'start' && `app-toolbar-rail--${align}`,
    ]"
  >
    <slot />
  </div>
</template>

<style scoped>
.app-toolbar-rail {
  display: flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: 8px;
  min-width: 0;
}

.app-toolbar-rail--centered {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 2;
}

.app-toolbar-rail--center {
  justify-content: center;
}

.app-toolbar-rail--end {
  justify-content: flex-end;
}
</style>