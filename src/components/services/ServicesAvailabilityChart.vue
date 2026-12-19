<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  TimeScale,
  Tooltip,
  type ChartData,
  type ChartOptions,
  type TooltipItem,
} from 'chart.js'
import 'chartjs-adapter-date-fns'
import { ru } from 'date-fns/locale'
import { Line } from 'vue-chartjs'
import { dateRuRU, ruRU } from 'naive-ui'
import { AppToolbarBar, AppToolbarGroup } from '@app-toolbar'
import { fetchServicesAvailability } from '../../api/services'
import {
  DEFAULT_RANGE_MS,
  LIVE_REFRESH_INTERVAL_MS,
  MAX_RANGE_MS,
  defaultRange,
  useAvailabilityChartSettings,
  type DateRange,
} from '../../composables/useAvailabilityChartSettings'
import { useTheme } from '../../composables/useTheme'
import { DEFAULT_SEMANTIC_COLORS } from '../../theme/palettes'
import type { ServiceAvailability, ServiceListItem } from '../../types/services'

ChartJS.register(TimeScale, LinearScale, PointElement, LineElement, Tooltip, Legend)

const props = defineProps<{
  services: ServiceListItem[]
  scopeKey?: string
}>()

const FETCH_DEBOUNCE_MS = 300

const SERIES_COLORS = [
  '#2080f0',
  '#18a058',
  '#f0a020',
  '#d03050',
  '#7c3aed',
  '#0d9488',
  '#e11d48',
  '#ca8a04',
  '#6366f1',
  '#0891b2',
]

const { themeMode, activeColors } = useTheme()
const { mode, range, setMode, setRange, getSelection, setSelection, refreshLiveRange } =
  useAvailabilityChartSettings()

const selectedServiceIds = ref<string[]>([])
const series = ref<ServiceAvailability[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
let activeScope = ''

let fetchTimer: ReturnType<typeof setTimeout> | null = null
let liveRefreshTimer: ReturnType<typeof setInterval> | null = null
let fetchSeq = 0

interface ChartService {
  id: string
  name: string
  group_id: string | null
  groupName: string | null
}

function catalogSignature(services: ServiceListItem[]) {
  return services
    .map(
      (service) =>
        `${service.id}:${service.name}:${service.group_id ?? ''}:${service.group?.name ?? ''}`,
    )
    .join('|')
}

const chartServices = ref<ChartService[]>([])

watch(
  () => catalogSignature(props.services),
  (signature, previous) => {
    if (signature === previous) return
    chartServices.value = props.services.map((service) => ({
      id: service.id,
      name: service.name,
      group_id: service.group_id,
      groupName: service.group?.name ?? null,
    }))
  },
  { immediate: true },
)

const rangeShortcuts = {
  'Последний час': () => {
    const to = Date.now()
    return [to - 60 * 60_000, to] as DateRange
  },
  '24 часа': () => {
    const to = Date.now()
    return [to - DEFAULT_RANGE_MS, to] as DateRange
  },
  '7 дней': () => {
    const to = Date.now()
    return [to - MAX_RANGE_MS, to] as DateRange
  },
}

const UNGROUPED_KEY = 'group:ungrouped'

type ServiceTreeOption = {
  label: string
  key: string
  children?: ServiceTreeOption[]
}

function compareByName(a: { name: string }, b: { name: string }) {
  return a.name.localeCompare(b.name, 'ru')
}

function serviceLeaf(service: { id: string; name: string }): ServiceTreeOption {
  return { label: service.name, key: service.id }
}

const allowedServiceIds = computed(() => new Set(chartServices.value.map((service) => service.id)))

const serviceTreeOptions = computed<ServiceTreeOption[]>(() => {
  const grouped = new Map<string, { name: string; services: ChartService[] }>()
  const ungrouped: ChartService[] = []

  for (const service of chartServices.value) {
    if (!service.group_id) {
      ungrouped.push(service)
      continue
    }
    const existing = grouped.get(service.group_id)
    if (existing) {
      existing.services.push(service)
      continue
    }
    grouped.set(service.group_id, {
      name: service.groupName ?? 'Группа',
      services: [service],
    })
  }

  const options = [...grouped.entries()]
    .sort((a, b) => a[1].name.localeCompare(b[1].name, 'ru'))
    .map(([id, bucket]) => ({
      label: bucket.name,
      key: `group:${id}`,
      children: [...bucket.services].sort(compareByName).map(serviceLeaf),
    }))

  if (ungrouped.length) {
    options.push({
      label: 'Без группы',
      key: UNGROUPED_KEY,
      children: [...ungrouped].sort(compareByName).map(serviceLeaf),
    })
  }

  return options
})

const selectedServices = computed(() => {
  const byId = new Map(chartServices.value.map((service) => [service.id, service]))
  return selectedServiceIds.value
    .map((id) => byId.get(id))
    .filter((service): service is ChartService => service !== undefined)
})

const palette = computed(() => {
  const colors = activeColors.value ?? DEFAULT_SEMANTIC_COLORS
  const unique = [colors.info, colors.success, colors.warning, colors.error, colors.primary]
  return [...new Set(unique), ...SERIES_COLORS]
})

function seriesColor(index: number): string {
  const colors = palette.value
  return colors[index % colors.length] ?? '#2080f0'
}

function bucketValue(bucket: ServiceAvailability['buckets'][number]): number | null {
  if (mode.value === 'uptime') {
    if (bucket.run_count <= 0) return null
    return (bucket.healthy_count / bucket.run_count) * 100
  }
  return bucket.latency_ms_avg
}

const isDark = computed(() => themeMode.value === 'dark')

const axisColor = computed(() => (isDark.value ? '#c2c2c8' : '#4b4b52'))
const gridColor = computed(() =>
  isDark.value ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)',
)

const chartData = computed<ChartData<'line', { x: number; y: number | null }[]>>(() => ({
  datasets: selectedServices.value.map((service, index) => {
    const color = seriesColor(index)
    const availability = series.value.find((item) => item.service_id === service.id)
    return {
      label: service.name,
      data:
        availability?.buckets.map((bucket) => ({
          x: new Date(bucket.started_at).getTime(),
          y: bucketValue(bucket),
        })) ?? [],
      borderColor: color,
      backgroundColor: color,
      tension: 0.25,
      spanGaps: true,
      pointRadius: 0,
      pointHoverRadius: 4,
      borderWidth: 2,
    }
  }),
}))

const chartRenderKey = computed(
  () =>
    `${mode.value}:${themeMode.value}:${series.value
      .map((item) => `${item.service_id}:${item.buckets.length}`)
      .join('|')}`,
)

const yTitle = computed(() => (mode.value === 'uptime' ? 'Доступность, %' : 'Задержка, мс'))

const chartOptions = computed<ChartOptions<'line'>>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  interaction: {
    mode: 'index',
    intersect: false,
  },
  plugins: {
    legend: {
      position: 'top',
      labels: {
        color: axisColor.value,
        boxWidth: 12,
        usePointStyle: false,
        padding: 12,
      },
    },
    tooltip: {
      callbacks: {
        title(items) {
          const raw = items[0]?.parsed.x
          if (typeof raw !== 'number') return ''
          return new Date(raw).toLocaleString('ru-RU')
        },
        label(item: TooltipItem<'line'>) {
          const value = item.parsed.y
          if (value == null) return `${item.dataset.label ?? ''}: —`
          if (mode.value === 'uptime') {
            return `${item.dataset.label ?? ''}: ${value.toFixed(1)} %`
          }
          return `${item.dataset.label ?? ''}: ${Math.round(value)} мс`
        },
      },
    },
  },
  scales: {
    x: {
      type: 'time',
      adapters: {
        date: { locale: ru },
      },
      ticks: {
        color: axisColor.value,
        maxRotation: 0,
        autoSkip: true,
        maxTicksLimit: 8,
      },
      grid: {
        color: gridColor.value,
      },
      time: {
        tooltipFormat: 'dd.MM.yyyy HH:mm',
        displayFormats: {
          minute: 'HH:mm',
          hour: 'HH:mm',
          day: 'dd.MM',
        },
      },
    },
    y: {
      beginAtZero: true,
      suggestedMax: mode.value === 'uptime' ? 100 : undefined,
      ticks: {
        color: axisColor.value,
      },
      grid: {
        color: gridColor.value,
      },
      title: {
        display: true,
        text: yTitle.value,
        color: axisColor.value,
      },
    },
  },
}))

function isDateDisabled(ts: number): boolean {
  const now = Date.now()
  return ts > now || ts < now - MAX_RANGE_MS
}

function onRangeUpdate(value: DateRange | null) {
  setRange(value ?? defaultRange())
}

async function loadAvailability() {
  const ids = selectedServiceIds.value
  if (!ids.length) {
    series.value = []
    loading.value = false
    error.value = null
    return
  }

  const seq = ++fetchSeq
  const showSpinner = series.value.length === 0
  if (showSpinner) loading.value = true
  error.value = null

  try {
    const [fromMs, toMs] = range.value
    const data = await fetchServicesAvailability(
      ids,
      new Date(fromMs).toISOString(),
      new Date(toMs).toISOString(),
    )
    if (seq !== fetchSeq) return
    series.value = data
  } catch (e) {
    if (seq !== fetchSeq) return
    series.value = []
    error.value = e instanceof Error ? e.message : 'Не удалось загрузить график'
  } finally {
    if (seq === fetchSeq) loading.value = false
  }
}

function scheduleFetch() {
  if (fetchTimer) clearTimeout(fetchTimer)
  fetchTimer = setTimeout(() => {
    void loadAvailability()
  }, FETCH_DEBOUNCE_MS)
}

function sameIds(left: string[], right: string[]) {
  return left.length === right.length && left.every((id, index) => id === right[index])
}

function assignSelectedIds(next: string[]) {
  if (sameIds(selectedServiceIds.value, next)) return
  selectedServiceIds.value = next
}

function currentScope() {
  return props.scopeKey || 'ungrouped'
}

function onlyServiceIds(ids: Array<string | number> | null | undefined): string[] {
  const allowed = allowedServiceIds.value
  if (!ids?.length) return []
  return ids.map(String).filter((id) => allowed.has(id))
}

function persistCurrentSelection() {
  if (!activeScope) return
  setSelection(activeScope, selectedServiceIds.value)
}

function onServicesUpdate(value: string | number | Array<string | number> | null) {
  assignSelectedIds(Array.isArray(value) ? onlyServiceIds(value) : [])
  persistCurrentSelection()
}

function onServiceNodeClick() {
  return 'toggleCheck' as const
}

function syncSelection() {
  const scope = currentScope()

  if (scope !== activeScope) {
    persistCurrentSelection()
    activeScope = scope
    assignSelectedIds(onlyServiceIds(getSelection(scope)))
    return
  }

  assignSelectedIds(onlyServiceIds(selectedServiceIds.value))
  persistCurrentSelection()
}

watch(
  () => [currentScope(), chartServices.value.map((service) => service.id).join(',')],
  syncSelection,
  { immediate: true },
)

watch([selectedServiceIds, range], scheduleFetch, { deep: true, immediate: true })

onMounted(() => {
  liveRefreshTimer = setInterval(() => {
    refreshLiveRange()
  }, LIVE_REFRESH_INTERVAL_MS)
})

onUnmounted(() => {
  if (fetchTimer) clearTimeout(fetchTimer)
  if (liveRefreshTimer) clearInterval(liveRefreshTimer)
  fetchSeq += 1
  persistCurrentSelection()
})
</script>

<template>
  <n-card title="Доступность" class="availability-card">
    <AppToolbarBar class="availability-toolbar">
      <AppToolbarGroup variant="embedded" class="availability-toolbar__range">
      <n-config-provider
        :locale="ruRU"
        :date-locale="dateRuRU"
        class="availability-toolbar__range-inner"
      >
        <n-date-picker
          :value="range"
          type="datetimerange"
          format="dd.MM.yyyy HH:mm"
          input-readonly
          :clearable="false"
          :shortcuts="rangeShortcuts"
          :is-date-disabled="isDateDisabled"
          class="availability-toolbar__range-picker"
          @update:value="onRangeUpdate"
        />
      </n-config-provider>
      </AppToolbarGroup>
      <AppToolbarGroup variant="embedded" class="availability-toolbar__services-wrap">
        <n-tree-select
        :value="selectedServiceIds"
        multiple
        checkable
        cascade
        check-strategy="child"
        filterable
        clearable
        consistent-menu-width
        :options="serviceTreeOptions"
        :override-default-node-click-behavior="onServiceNodeClick"
        placeholder="Выберите сервисы"
        max-tag-count="responsive"
        class="availability-toolbar__services"
        @update:value="onServicesUpdate"
      />
      </AppToolbarGroup>
      <AppToolbarGroup variant="embedded" class="availability-toolbar__mode">
        <n-radio-group :value="mode" class="availability-toolbar__mode-group" @update:value="setMode">
        <n-radio-button value="uptime">Доступность, %</n-radio-button>
        <n-radio-button value="latency">Задержка, мс</n-radio-button>
      </n-radio-group>
      </AppToolbarGroup>
    </AppToolbarBar>

    <n-alert v-if="error" type="error" style="margin-bottom: 12px">
      {{ error }}
    </n-alert>

    <n-empty
      v-if="!selectedServiceIds.length"
      description="Выберите хотя бы один сервис, чтобы построить график."
    />
    <n-spin v-else :show="loading">
      <div class="availability-chart">
        <Line :key="chartRenderKey" :data="chartData" :options="chartOptions" />
      </div>
    </n-spin>
  </n-card>
</template>

<style scoped>

.availability-card :deep(.n-card-content) {
  padding: 12px 16px;
}

.availability-card :deep(.n-card-header) {
  padding: 12px 16px;
}

.availability-card {
  margin-bottom: 0;
}

.availability-toolbar {
  margin-bottom: 16px;
  gap: 8px;
  border: 1px solid var(--border);
  border-radius: 3px;
}

.availability-toolbar__range {
  flex: 1 1 280px;
  min-width: 0;
}

.availability-toolbar__range-inner {
  width: 100%;
}

.availability-toolbar__services-wrap {
  flex: 1 1 220px;
  min-width: 0;
}

.availability-toolbar__range-picker {
  width: 100%;
}

.availability-toolbar__range-picker :deep(.n-input__input-el) {
  cursor: pointer;
  caret-color: transparent;
}

.availability-toolbar__services {
  width: 100%;
}

.availability-toolbar__mode {
  flex: 0 0 auto;
}

.availability-toolbar__mode-group {
  flex-wrap: nowrap;
}

.availability-chart {
  position: relative;
  height: 280px;
  width: 100%;
}

@media (max-width: 768px) {
  .availability-toolbar__range,
  .availability-toolbar__services-wrap,
  .availability-toolbar__mode {
    flex: 1 1 100%;
    width: 100%;
    padding: 0;
  }

  .availability-toolbar__mode-group {
    width: 100%;
  }

  .availability-toolbar__mode-group :deep(.n-radio-button) {
    flex: 1;
  }

  .availability-chart {
    height: 260px;
  }
}
</style>

<style>
.n-date-panel--datetimerange .n-date-panel__vertical-divider,
.n-date-panel--datetimerange .n-date-panel-calendar--end {
  display: none;
}

.n-date-panel--datetimerange .n-date-panel-header {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px 10px;
}

.n-date-panel--datetimerange .n-date-panel-header > * {
  margin-right: 0 !important;
  width: auto !important;
  min-width: 0;
  flex: none !important;
}
</style>
