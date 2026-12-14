<script setup lang="ts">
import { computed, inject } from 'vue'
import PageLayout from '../components/base/PageLayout.vue'
import ServicesAvailabilityChart from '../components/services/ServicesAvailabilityChart.vue'
import type { useServices } from '../composables/useServices'

const { services, loading } = inject<ReturnType<typeof useServices>>('services')!

const hasServices = computed(() => services.value.length > 0)
</script>

<template>
  <PageLayout>
    <template #header>
      <n-h1 style="margin: 0">График</n-h1>
    </template>

    <n-spin v-if="loading && !hasServices" style="width: 100%; padding: 48px 0">
      <template #description>Загрузка сервисов…</template>
    </n-spin>

    <n-empty v-else-if="!hasServices" description="Нет настроенных сервисов." />

    <ServicesAvailabilityChart
      v-else
      :services="services"
      scope-key="all"
    />
  </PageLayout>
</template>
