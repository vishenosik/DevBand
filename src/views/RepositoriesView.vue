<script setup lang="ts">
import { computed, inject, ref, h } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { formatDate } from '../utils/formatDate'
import { NButton, NTag } from 'naive-ui'
import type { DataTableColumns } from 'naive-ui'
import type { RepositoryStats, ServiceType } from '../types'
import type { useDashboard } from '../composables/useDashboard'

const { t } = useI18n()
const router = useRouter()
const dashboard = inject<ReturnType<typeof useDashboard>>('dashboard')!

const languageFilter = ref<'all' | ServiceType>('all')
const searchQuery = ref('')

const languageOptions = computed(() => [
  { label: t('repos.allLanguages'), value: 'all' },
  { label: 'Golang', value: 'golang' },
  { label: 'React', value: 'react' },
])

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

const columns = computed<DataTableColumns<RepositoryStats>>(() => [
  {
    title: t('common.name'),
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
    title: t('repos.language'),
    key: 'type',
    render(row) {
      return h(NTag, { type: tagType(row.type), size: 'small' }, { default: () => languageLabel(row.type) })
    },
  },
  {
    title: t('repos.version'),
    key: 'language_version',
    render(row) {
      return row.language_version || '—'
    },
  },
  {
    title: t('repos.package'),
    key: 'pkg_version',
    render(row) {
      return row.type === 'golang' ? row.pkg_version || '—' : '—'
    },
  },
  {
    title: t('repos.tags'),
    key: 'latest_tag',
    render(row) {
      return row.latest_tag || '—'
    },
  },
  {
    title: t('repos.updated'),
    key: 'last_analyzed_at',
    render(row) {
      return formatDate(row.last_analyzed_at)
    },
  },
])
</script>

<template>
  <div>
    <n-h1 style="margin-bottom: 24px">{{ $t('repos.title') }}</n-h1>

    <n-space v-if="hasRepositories" vertical :size="16" style="margin-bottom: 24px">
      <n-grid :cols="24" :x-gap="16" responsive="screen" item-responsive>
        <n-gi :span="24" :m="14">
          <n-input v-model:value="searchQuery" :placeholder="$t('repos.searchPlaceholder')" clearable />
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
      :description="$t('repos.emptyFiltered')"
    />

    <n-empty v-else>
      <template #default>
        <i18n-t keypath="repos.empty" tag="span">
          <template #file>
            <n-text code>config.yaml</n-text>
          </template>
        </i18n-t>
      </template>
    </n-empty>
  </div>
</template>
