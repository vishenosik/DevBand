<script setup lang="ts">
import PageLayout from './PageLayout.vue'

withDefaults(
  defineProps<{
    description?: string
  }>(),
  {
    description: 'У вас нет прав для просмотра этого раздела.',
  },
)
</script>

<template>
  <PageLayout>
    <template #header>
      <n-h1 style="margin: 0">Нет доступа</n-h1>
    </template>
    <n-empty :description="description" />
  </PageLayout>
</template>
