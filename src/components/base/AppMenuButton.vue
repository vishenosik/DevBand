<script setup lang="ts">
import { MenuOutline } from '@vicons/ionicons5'

defineProps<{
  label?: string
}>()

const emit = defineEmits<{
  open: []
}>()
</script>

<template>
  <n-button
    quaternary
    circle
    class="app-menu-button"
    :aria-label="label ?? 'Открыть меню'"
    @click="emit('open')"
  >
    <template #icon>
      <n-icon size="22">
        <MenuOutline />
      </n-icon>
    </template>
  </n-button>
</template>
