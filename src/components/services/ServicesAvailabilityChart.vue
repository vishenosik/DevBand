<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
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
import { chartTimeFormats, dateFnsLocale, intlLocale } from '../../i18n/dates'
import { fallbackError } from '../../i18n'
import { Line } from 'vue-chartjs'
import { useThemeVars } from 'naive-ui'
import { ChevronForwardOutline } from '@vicons/ionicons5'
import { fetchServicesAvailability } from '../../api/services'
import {
  LIVE_REFRESH_INTERVAL_MS,
  useAvailabilityChartSettings,
} from '../../composables/useAvailabilityChartSettings'
import { useTheme } from '../../composables/useTheme'
import { DEFAULT_SEMANTIC_COLORS } from '../../theme/palettes'
import type { ServiceAvailability, ServiceListItem } from '../../types/services'

ChartJS.register(TimeScale, LinearScale, PointElement, LineElement, Tooltip, Legend)

const props = defineProps<{
  services: ServiceListItem[]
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

const { t } = useI18n()
const { themeMode, activeColors } = useTheme()
const themeVars = useThemeVars()
const { mode, range, refreshLiveRange } = useAvailabilityChartSettings()

const expanded = ref(false)

const shellStyle = computed(() => ({
  borderColor: themeVars.value.dividerColor,
  backgroundColor: themeVars.value.cardColor,
  '--availability-card-divider': themeVars.value.dividerColor,
}))

function toggleExpanded() {
  expanded.value = !expanded.value
}

const series = ref<ServiceAvailability[]>([])
const loading = ref(false)
const error = ref<string | null>(null)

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

const selectedServiceIds = computed(() => chartServices.value.map((service) => service.id))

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
  datasets: chartServices.value.map((service, index) => {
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

const yTitle = computed(() => (mode.value === 'uptime' ? t('chart.yUptime') : t('chart.yLatency')))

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
          return new Date(raw).toLocaleString(intlLocale())
        },
        label(item: TooltipItem<'line'>) {
          const value = item.parsed.y
          if (value == null) return `${item.dataset.label ?? ''}: —`
          if (mode.value === 'uptime') {
            return `${item.dataset.label ?? ''}: ${value.toFixed(1)} %`
          }
          return t('chart.latencyValue', {
            label: item.dataset.label ?? '',
            value: Math.round(value),
          })
        },
      },
    },
  },
  scales: {
    x: {
      type: 'time',
      adapters: {
        date: { locale: dateFnsLocale() },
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
      time: chartTimeFormats(),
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
    error.value = fallbackError(e, 'chart.loadError')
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

watch([selectedServiceIds, range, expanded], () => {
  if (!expanded.value) return
  scheduleFetch()
}, { deep: true, immediate: true })

onMounted(() => {
  liveRefreshTimer = setInterval(() => {
    if (!expanded.value) return
    refreshLiveRange()
  }, LIVE_REFRESH_INTERVAL_MS)
})

onUnmounted(() => {
  if (fetchTimer) clearTimeout(fetchTimer)
  if (liveRefreshTimer) clearInterval(liveRefreshTimer)
  fetchSeq += 1
})
</script>

<template>
  <section class="availability-card" :style="shellStyle">
    <button
      type="button"
      class="availability-card__header"
      :aria-expanded="expanded"
      @click="toggleExpanded"
    >
      <n-icon
        class="availability-card__chevron"
        :class="{ 'availability-card__chevron--open': expanded }"
        size="18"
      >
        <ChevronForwardOutline />
      </n-icon>
      <span class="availability-card__title">{{ $t('chart.title') }}</span>
    </button>

    <div
      class="availability-card__collapse"
      :class="{ 'availability-card__collapse--open': expanded }"
    >
      <div class="availability-card__collapse-inner" :inert="!expanded">
        <div class="availability-card__body">
          <n-alert v-if="error" type="error" style="margin-bottom: 12px">
            {{ error }}
          </n-alert>

          <n-empty
            v-if="!selectedServiceIds.length"
            :description="$t('chart.empty')"
          />
          <n-spin v-else :show="loading">
            <div class="availability-chart">
              <Line :key="chartRenderKey" :data="chartData" :options="chartOptions" />
            </div>
          </n-spin>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.availability-card {
  margin-bottom: 0;
  border: 1px solid;
  border-radius: var(--radius);
  overflow: hidden;
}

.availability-card__header {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  column-gap: 8px;
  row-gap: 8px;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  padding: 12px 16px;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.availability-card__header:hover {
  background-color: var(--n-close-color-hover, rgba(255, 255, 255, 0.04));
}

.availability-card__chevron {
  flex: 0 0 auto;
  transition: transform 0.2s ease;
}

.availability-card__chevron--open {
  transform: rotate(90deg);
}

.availability-card__title {
  flex: 0 0 auto;
  white-space: nowrap;
  font-weight: 600;
  font-size: 0.95rem;
}

.availability-card__collapse {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.28s ease;
}

.availability-card__collapse--open {
  grid-template-rows: 1fr;
}

.availability-card__collapse-inner {
  overflow: hidden;
  min-height: 0;
}

.availability-card__body {
  padding: 12px 16px 16px;
  border-top: 1px solid var(--availability-card-divider);
  opacity: 0;
  transition: opacity 0.2s ease;
}

.availability-card__collapse--open .availability-card__body {
  opacity: 1;
  transition-delay: 0.04s;
}

.availability-chart {
  position: relative;
  height: 280px;
  width: 100%;
}

@media (max-width: 768px) {
  .availability-chart {
    height: 260px;
  }
}
</style>
