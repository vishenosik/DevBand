<script setup lang="ts">
import { computed, inject, ref, h } from 'vue'
import { useRouter } from 'vue-router'
import { NButton, NTag } from 'naive-ui'
import type { DataTableColumns } from 'naive-ui'
import type { RepositoryStats, ServiceType } from '../types'
import type { useDashboard } from '../composables/useDashboard'

const router = useRouter()
const dashboard = inject<ReturnType<typeof useDashboard>>('dashboard')!

const languageFilter = ref<'all' | ServiceType>('all')
const searchQuery = ref('')

const languageOptions = [
  { label: 'Все языки', value: 'all' },
  { label: 'Golang', value: 'golang' },
  { label: 'React', value: 'react' },
]

function formatDate(iso: string) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('ru-RU')
}

function languageLabel(type: RepositoryStats['type']) {
  return type === 'golang' ? 'Golang' : 'React'
}

function tagType(type: RepositoryStats['type']): 'info' | 'success' {
  return type === 'golang' ? 'info' : 'success'
}

function matchesSearch(row: RepositoryStats, query: string) {
  if (!query) return true
  if (row.name.toLowerCase().includes(query)) return true
  if (row.latest_tag && row.latest_tag.toLowerCase().includes(query)) return true
  return false
}

const hasRepositories = computed(() => dashboard.repositories.value.length > 0)

const rows = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  return [...dashboard.repositories.value]
    .filter((row) => languageFilter.value === 'all' || row.type === languageFilter.value)
    .filter((row) => matchesSearch(row, query))
    .sort((a, b) => a.name.localeCompare(b.name))
})

const columns: DataTableColumns<RepositoryStats> = [
  {
    title: 'Имя',
    key: 'name',
    render(row) {
      return h(
        NButton,
        {
          text: true,
          type: 'primary',
          onClick: () => router.push(`/repositories/${encodeURIComponent(row.name)}`),
        },
        { default: () => row.name },
      )
    },
  },
  {
    title: 'Язык',
    key: 'type',
    render(row) {
      return h(NTag, { type: tagType(row.type), size: 'small' }, { default: () => languageLabel(row.type) })
    },
  },
  {
    title: 'Версия',
    key: 'language_version',
    render(row) {
      return row.language_version || '—'
    },
  },
  {
    title: 'Пакет',
    key: 'pkg_version',
    render(row) {
      return row.type === 'golang' ? row.pkg_version || '—' : '—'
    },
  },
  {
    title: 'Теги',
    key: 'latest_tag',
    render(row) {
      return row.latest_tag || '—'
    },
  },
  {
    title: 'Обновлено',
    key: 'last_analyzed_at',
    render(row) {
      return formatDate(row.last_analyzed_at)
    },
  },
]
</script>

<template>
  <div>
    <n-h1 style="margin-bottom: 24px">Репозитории</n-h1>

    <n-space v-if="hasRepositories" vertical :size="16" style="margin-bottom: 24px">
      <n-grid :cols="24" :x-gap="16" responsive="screen" item-responsive>
        <n-gi :span="24" :m="14">
          <n-input v-model:value="searchQuery" placeholder="Имя или тег" clearable />
        </n-gi>
        <n-gi :span="24" :m="10">
          <n-select v-model:value="languageFilter" :options="languageOptions" />
        </n-gi>
      </n-grid>
    </n-space>

    <n-data-table
      v-if="rows.length"
      :columns="columns"
      :data="rows"
      :bordered="false"
      :single-line="false"
    />

    <n-empty
      v-else-if="hasRepositories"
      description="Ничего не найдено по заданным фильтрам."
    />

    <n-empty v-else>
      <template #default>
        Нет репозиториев. Добавьте их в <n-text code>config.yaml</n-text>.
      </template>
    </n-empty>
  </div>
</template>
