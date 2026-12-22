import { ref } from 'vue'

export type AvailabilityChartMode = 'uptime' | 'latency'
export type DateRange = [number, number]

export const CHART_SETTINGS_STORAGE_KEY = 'devband-availability-chart'
const LEGACY_MODE_STORAGE_KEY = 'devband-availability-chart-mode'

export const MIN_RANGE_MS = 60_000
export const MAX_RANGE_MS = 7 * 24 * 60 * 60_000
export const DEFAULT_RANGE_MS = 24 * 60 * 60_000
export const LIVE_REFRESH_INTERVAL_MS = 60_000
const LIVE_RANGE_SLACK_MS = 2 * 60_000

interface StoredChartSettings {
  mode?: AvailabilityChartMode
  rangeKind?: 'live' | 'fixed'
  rangeDurationMs?: number
  rangeFrom?: number
  rangeTo?: number
  selections?: Record<string, string[]>
}

export function defaultRange(): DateRange {
  const to = Date.now()
  return [to - DEFAULT_RANGE_MS, to]
}

export const RANGE_SHORTCUT_IDS = ['lastHour', 'last24Hours', 'last7Days'] as const

export type RangeShortcutId = (typeof RANGE_SHORTCUT_IDS)[number]

export const RANGE_SHORTCUT_FNS: Record<RangeShortcutId, () => DateRange> = {
  lastHour: () => {
    const to = Date.now()
    return [to - 60 * 60_000, to]
  },
  last24Hours: () => {
    const to = Date.now()
    return [to - DEFAULT_RANGE_MS, to]
  },
  last7Days: () => {
    const to = Date.now()
    return [to - MAX_RANGE_MS, to]
  },
}

export function isDateDisabled(ts: number): boolean {
  const now = Date.now()
  return ts > now || ts < now - MAX_RANGE_MS
}

export function clampRange(value: DateRange): DateRange {
  let [from, to] = value
  if (to < from) [from, to] = [to, from]
  const now = Date.now()
  if (to > now) to = now
  if (to - from < MIN_RANGE_MS) from = to - MIN_RANGE_MS
  if (to - from > MAX_RANGE_MS) from = to - MAX_RANGE_MS
  return [from, to]
}

function isChartMode(value: unknown): value is AvailabilityChartMode {
  return value === 'uptime' || value === 'latency'
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function sanitizeSelections(value: unknown): Record<string, string[]> {
  if (!value || typeof value !== 'object') return {}

  const next: Record<string, string[]> = {}
  for (const [scope, ids] of Object.entries(value as Record<string, unknown>)) {
    if (!Array.isArray(ids)) continue
    next[scope] = ids.filter((id): id is string => typeof id === 'string' && id.length > 0)
  }
  return next
}

function rangeFromStored(stored: StoredChartSettings): DateRange {
  if (stored.rangeKind === 'fixed' && isFiniteNumber(stored.rangeFrom) && isFiniteNumber(stored.rangeTo)) {
    return clampRange([stored.rangeFrom, stored.rangeTo])
  }

  if (isFiniteNumber(stored.rangeDurationMs)) {
    const to = Date.now()
    return clampRange([to - stored.rangeDurationMs, to])
  }

  return clampRange(defaultRange())
}

function classifyRange(value: DateRange): Pick<
  StoredChartSettings,
  'rangeKind' | 'rangeDurationMs' | 'rangeFrom' | 'rangeTo'
> {
  const [from, to] = clampRange(value)
  if (Date.now() - to <= LIVE_RANGE_SLACK_MS) {
    return {
      rangeKind: 'live',
      rangeDurationMs: to - from,
    }
  }

  return {
    rangeKind: 'fixed',
    rangeFrom: from,
    rangeTo: to,
  }
}

function loadStoredSettings(): StoredChartSettings {
  const stored = localStorage.getItem(CHART_SETTINGS_STORAGE_KEY)
  if (stored) {
    try {
      return JSON.parse(stored) as StoredChartSettings
    } catch {
      // fall through to legacy mode
    }
  }

  const legacyMode = localStorage.getItem(LEGACY_MODE_STORAGE_KEY)
  return isChartMode(legacyMode) ? { mode: legacyMode } : {}
}

const stored = loadStoredSettings()
const mode = ref<AvailabilityChartMode>(isChartMode(stored.mode) ? stored.mode : 'uptime')
const range = ref<DateRange>(rangeFromStored(stored))
const selections = ref<Record<string, string[]>>(sanitizeSelections(stored.selections))
let rangeKind: 'live' | 'fixed' = stored.rangeKind === 'fixed' ? 'fixed' : 'live'

function persistSettings() {
  const [from, to] = range.value
  const payload: StoredChartSettings = {
    mode: mode.value,
    selections: selections.value,
    rangeKind,
    ...(rangeKind === 'live'
      ? { rangeDurationMs: to - from }
      : { rangeFrom: from, rangeTo: to }),
  }
  localStorage.setItem(CHART_SETTINGS_STORAGE_KEY, JSON.stringify(payload))
  localStorage.removeItem(LEGACY_MODE_STORAGE_KEY)
}

function refreshLiveRange(): boolean {
  if (rangeKind !== 'live') return false
  range.value = rangeFromStored({
    rangeKind: 'live',
    rangeDurationMs: range.value[1] - range.value[0],
  })
  return true
}

export function useAvailabilityChartSettings() {
  refreshLiveRange()

  function setMode(next: string | number) {
    if (!isChartMode(next)) return
    mode.value = next
    persistSettings()
  }

  function setRange(value: DateRange) {
    const next = clampRange(value)
    range.value = next
    rangeKind = classifyRange(next).rangeKind ?? 'live'
    persistSettings()
  }

  function getSelection(scope: string): string[] {
    return selections.value[scope] ?? []
  }

  function setSelection(scope: string, ids: string[]) {
    selections.value = {
      ...selections.value,
      [scope]: [...ids],
    }
    persistSettings()
  }

  return {
    mode,
    range,
    setMode,
    setRange,
    getSelection,
    setSelection,
    refreshLiveRange,
  }
}
