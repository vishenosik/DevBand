<script setup lang="ts">
defineOptions({ name: 'AppToolbarBar' })
</script>

<template>
  <div class="app-toolbar-bar">
    <slot />
  </div>
</template>

<style scoped>
.app-toolbar-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  padding: 10px 12px;
  border-radius: 20px;
  background: color-mix(in srgb, var(--app-toolbar-surface, var(--n-card-color)) 88%, transparent);
  border: 1px solid color-mix(in srgb, var(--app-toolbar-border, var(--n-divider-color)) 75%, transparent);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}
</style>