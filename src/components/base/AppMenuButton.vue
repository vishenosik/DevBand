<script setup lang="ts">
import { MenuOutline } from '@vicons/ionicons5'
import { useI18n } from 'vue-i18n'

defineProps<{
  label?: string
}>()

const { t } = useI18n()

const emit = defineEmits<{
  open: []
}>()
</script>

<template>
  <n-button
    quaternary
    circle
    class="app-menu-button"
    :aria-label="label ?? t('nav.openMenu')"
    @click="emit('open')"
  >
    <template #icon>
      <n-icon size="22">
        <MenuOutline />
      </n-icon>
    </template>
  </n-button>
</template>
