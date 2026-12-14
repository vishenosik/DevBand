<script setup lang="ts">
withDefaults(
  defineProps<{
    hostId?: string
    hideWhenEmpty?: boolean
  }>(),
  {
    hostId: undefined,
    hideWhenEmpty: true,
  },
)

defineOptions({ name: 'AppToolbarHost' })
</script>

<template>
  <div
    :id="hostId"
    class="app-toolbar-host"
    :class="{ 'app-toolbar-host--hide-empty': hideWhenEmpty }"
  >
    <slot />
  </div>
</template>

<style scoped>
.app-toolbar-host {
  display: flex;
  align-items: center;
  min-width: 0;
}

.app-toolbar-host--hide-empty:not(:has(.app-toolbar-reveal)) {
  display: none;
}
</style>