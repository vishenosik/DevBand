<script setup lang="ts">
import { computed, inject, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowBackOutline } from '@vicons/ionicons5'
import type { useDashboard } from '../composables/useDashboard'

const route = useRoute()
const router = useRouter()
const dashboard = inject<ReturnType<typeof useDashboard>>('dashboard')!
const refreshing = ref(false)
const loading = ref(true)

const name = computed(() => route.params.name as string)

const repo = computed(() => dashboard.repositories.value.find((r) => r.name === name.value))

watch(name, () => {
  if (!repo.value) void fetchOne()
})

onMounted(() => {
  if (!repo.value) void fetchOne()
  else loading.value = false
})

async function fetchOne() {
  loading.value = true
  try {
    const res = await fetch(`/api/v1/repositories/${encodeURIComponent(name.value)}`)
    if (res.ok) {
      const stat = await res.json()
      const idx = dashboard.repositories.value.findIndex((r) => r.name === name.value)
      if (idx >= 0) dashboard.repositories.value[idx] = stat
      else dashboard.repositories.value.push(stat)
    }
  } finally {
    loading.value = false
  }
}

async function refresh() {
  refreshing.value = true
  try {
    await dashboard.refreshRepo(name.value)
  } finally {
    refreshing.value = false
  }
}

function formatDate(iso: string) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('ru-RU')
}
</script>

<template>
  <div>
    <n-space justify="space-between" align="center" style="margin-bottom: 24px" wrap>
      <n-h1 style="margin: 0">{{ name }}</n-h1>
      <n-button @click="router.push('/repositories')">
        <template #icon>
          <n-icon><ArrowBackOutline /></n-icon>
        </template>
        Назад к списку
      </n-button>
    </n-space>

    <n-spin v-if="loading" style="width: 100%; padding: 48px 0">
      <template #description>Загрузка…</template>
    </n-spin>

    <template v-else-if="repo">
      <n-card title="Информация о репозитории" style="margin-bottom: 24px">
        <n-descriptions :column="1" label-placement="left" bordered>
          <n-descriptions-item label="URL">
            <n-text class="mono">{{ repo.url }}</n-text>
          </n-descriptions-item>
          <n-descriptions-item label="Ветка">
            {{ repo.branch }}
          </n-descriptions-item>
          <n-descriptions-item label="Язык">
            <n-tag :type="repo.type === 'golang' ? 'info' : 'success'" size="small">
              {{ repo.type === 'golang' ? 'Golang' : 'React' }}
            </n-tag>
          </n-descriptions-item>
          <n-descriptions-item label="Версия">
            {{ repo.language_version || '—' }}
          </n-descriptions-item>
          <n-descriptions-item v-if="repo.type === 'golang'" label="Пакет">
            <n-text class="mono">{{ repo.pkg_version || '—' }}</n-text>
          </n-descriptions-item>
          <n-descriptions-item label="Последний тег">
            <n-text class="mono">{{ repo.latest_tag || '—' }}</n-text>
          </n-descriptions-item>
          <n-descriptions-item label="Последний анализ">
            {{ formatDate(repo.last_analyzed_at) }}
          </n-descriptions-item>
          <n-descriptions-item v-if="repo.error" label="Ошибка">
            <n-text type="error">{{ repo.error }}</n-text>
          </n-descriptions-item>
        </n-descriptions>
      </n-card>

      <n-button type="primary" :loading="refreshing" @click="refresh">
        Обновить анализ
      </n-button>
    </template>

    <n-empty v-else description="Репозиторий не найден." />
  </div>
</template>
