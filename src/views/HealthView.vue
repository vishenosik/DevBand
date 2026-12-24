<script setup lang="ts">
import { computed, inject, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { onClickOutside, useEventListener } from '@vueuse/core'
import { useThemeVars } from 'naive-ui'
import { fallbackError } from '../i18n'
import { collatorLocale, dateTimePickerFormat } from '../i18n/dates'
import {
  ChevronDownOutline,
  ChevronForwardOutline,
  CreateOutline,
  FolderOutline,
  FunnelOutline,
  RefreshOutline,
  TrashOutline,
} from '@vicons/ionicons5'
import { AppToolbarButton } from '@app-toolbar'
import PageLayout from '../components/base/PageLayout.vue'
import GroupFormModal from '../components/services/GroupFormModal.vue'
import ServicesAvailabilityChart from '../components/services/ServicesAvailabilityChart.vue'
import { useMobileLayout } from '../composables/useMobileLayout'
import { usePermissionsState } from '../composables/usePermissions'
import { usePwaMode } from '../composables/usePwaMode'
import {
  RANGE_SHORTCUT_FNS,
  defaultRange,
  isDateDisabled,
  useAvailabilityChartSettings,
  type DateRange,
} from '../composables/useAvailabilityChartSettings'
import type { ServiceGroup, ServiceListItem, ServiceStatus } from '../types/services'
import { isServiceAlertsMuted } from '../types/services'
import type { useGroups } from '../composables/useGroups'
import type { useServices } from '../composables/useServices'
import { formatDate } from '../utils/formatDate'

const ALL_STANDS = 'all'
const UNGROUPED_SCOPE = 'ungrouped'

const { t, locale } = useI18n()
const rangeShortcuts = computed(() => ({
  [t('health.range.lastHour')]: RANGE_SHORTCUT_FNS.lastHour,
  [t('health.range.last24Hours')]: RANGE_SHORTCUT_FNS.last24Hours,
  [t('health.range.last7Days')]: RANGE_SHORTCUT_FNS.last7Days,
}))
const pickerFormat = computed(() => {
  void locale.value
  return dateTimePickerFormat()
})
const route = useRoute()
const router = useRouter()
const { services, loading, refresh: refreshServices } =
  inject<ReturnType<typeof useServices>>('services')!
const { groups, error: groupsError, deleteGroup } = inject<ReturnType<typeof useGroups>>('groups')!

const showGroupModal = ref(false)
const editingGroup = ref<ServiceGroup | null>(null)
const showDeleteGroupModal = ref(false)
const deletingGroup = ref<ServiceGroup | null>(null)
const deletingGroupId = ref<string | null>(null)
const groupActionError = ref<string | null>(null)
const { isPwa } = usePwaMode()
const { isMobile } = useMobileLayout()
const { loaded, canViewServices } = usePermissionsState()
const themeVars = useThemeVars()

const groupShellStyle = computed(() => ({
  borderColor: themeVars.value.dividerColor,
  backgroundColor: themeVars.value.cardColor,
  '--service-group-divider': themeVars.value.dividerColor,
}))

type SortMode = 'name' | 'active-first' | 'inactive-first'

const searchQuery = ref('')
const sortMode = ref<SortMode>('name')
const standFilter = ref<string>(ALL_STANDS)
const filtersOpen = ref(false)
const { mode: chartMode, range: chartRange, setMode: setChartMode, setRange: setChartRange } =
  useAvailabilityChartSettings()
const expandedKeys = ref<string[]>([])
const initializedKeys = new Set<string>()

const sortOptions = computed(() => [
  { label: t('health.sortByName'), value: 'name' },
  { label: t('health.activeFirst'), value: 'active-first' },
  { label: t('health.inactiveFirst'), value: 'inactive-first' },
])

const statusOrder: Record<ServiceStatus, number> = {
  HEALTHY: 0,
  DEGRADED: 1,
  UNKNOWN: 2,
  DOWN: 3,
}

const inactiveFirstOrder: Record<ServiceStatus, number> = {
  DOWN: 0,
  UNKNOWN: 1,
  DEGRADED: 2,
  HEALTHY: 3,
}

function standFromQuery(): string {
  const value = route.query.group
  return typeof value === 'string' && value ? value : ALL_STANDS
}

watch(
  () => route.query.group,
  () => {
    standFilter.value = standFromQuery()
  },
  { immediate: true },
)

function onStandFilter(value: string | number | null) {
  const next = value == null ? ALL_STANDS : String(value)
  standFilter.value = next
  const query = { ...route.query }
  if (next === ALL_STANDS) {
    delete query.group
  } else {
    query.group = next
  }
  void router.replace({ path: '/services', query })
}

const standOptions = computed(() => {
  const options = [
    { label: t('health.allGroups'), value: ALL_STANDS },
    ...[...groups.value]
      .sort((a, b) => a.name.localeCompare(b.name, collatorLocale()))
      .map((group) => ({
        label: group.name,
        value: group.id,
      })),
  ]
  if (services.value.some((svc) => !svc.group_id)) {
    options.push({ label: t('health.ungrouped'), value: UNGROUPED_SCOPE })
  }
  return options
})

function serviceStatus(service: ServiceListItem): ServiceStatus {
  if (!service.enabled) return 'DOWN'
  return service.state?.status ?? 'UNKNOWN'
}

function compareByName(a: ServiceListItem, b: ServiceListItem) {
  return a.name.localeCompare(b.name, collatorLocale())
}

function sortServices(list: ServiceListItem[]) {
  const sorted = [...list]
  switch (sortMode.value) {
    case 'active-first':
      return sorted.sort((a, b) => {
        const byStatus = statusOrder[serviceStatus(a)] - statusOrder[serviceStatus(b)]
        return byStatus !== 0 ? byStatus : compareByName(a, b)
      })
    case 'inactive-first':
      return sorted.sort((a, b) => {
        const byStatus = inactiveFirstOrder[serviceStatus(a)] - inactiveFirstOrder[serviceStatus(b)]
        return byStatus !== 0 ? byStatus : compareByName(a, b)
      })
    default:
      return sorted.sort(compareByName)
  }
}

const hasServices = computed(() => services.value.length > 0)

const filteredServices = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  return services.value.filter((svc) => {
    if (standFilter.value === UNGROUPED_SCOPE && svc.group_id) return false
    if (
      standFilter.value !== ALL_STANDS &&
      standFilter.value !== UNGROUPED_SCOPE &&
      svc.group_id !== standFilter.value
    ) {
      return false
    }
    if (!query) return true
    return (
      svc.name.toLowerCase().includes(query) ||
      (svc.description?.toLowerCase().includes(query) ?? false)
    )
  })
})

interface ServiceGroupSection {
  key: string
  name: string
  description: string | null
  services: ServiceListItem[]
  healthyCount: number
  degradedCount: number
  downCount: number
}

function groupDescription(description: string | null | undefined) {
  const value = description?.trim()
  return value || null
}

function countStatuses(list: ServiceListItem[]) {
  let healthyCount = 0
  let degradedCount = 0
  let downCount = 0
  for (const svc of list) {
    if (!svc.enabled) continue
    const status = svc.state?.status ?? 'UNKNOWN'
    if (status === 'HEALTHY') healthyCount += 1
    else if (status === 'DEGRADED') degradedCount += 1
    else if (status === 'DOWN') downCount += 1
  }
  return { healthyCount, degradedCount, downCount }
}

const groupedSections = computed<ServiceGroupSection[]>(() => {
  const grouped = new Map<string, ServiceListItem[]>()
  const ungrouped: ServiceListItem[] = []

  for (const svc of filteredServices.value) {
    if (!svc.group_id) {
      ungrouped.push(svc)
      continue
    }
    const list = grouped.get(svc.group_id)
    if (list) list.push(svc)
    else grouped.set(svc.group_id, [svc])
  }

  const sections: ServiceGroupSection[] = []
  const knownIds = new Set<string>()

  for (const group of [...groups.value].sort((a, b) => a.name.localeCompare(b.name, collatorLocale()))) {
    knownIds.add(group.id)
    const list = grouped.get(group.id)
    if (!list?.length) continue
    sections.push({
      key: group.id,
      name: group.name,
      description: groupDescription(group.description),
      services: sortServices(list),
      ...countStatuses(list),
    })
  }

  const leftover = [...grouped.entries()]
    .filter(([id]) => !knownIds.has(id))
    .sort((a, b) => {
      const nameA = a[1][0]?.group?.name ?? a[0]
      const nameB = b[1][0]?.group?.name ?? b[0]
      return nameA.localeCompare(nameB, collatorLocale())
    })

  for (const [id, list] of leftover) {
    sections.push({
      key: id,
      name: list[0]?.group?.name ?? t('health.groupFallback'),
      description: groupDescription(list[0]?.group?.description),
      services: sortServices(list),
      ...countStatuses(list),
    })
  }

  if (
    standFilter.value === ALL_STANDS &&
    !searchQuery.value.trim()
  ) {
    const listedKeys = new Set(sections.map((section) => section.key))
    for (const group of [...groups.value].sort((a, b) => a.name.localeCompare(b.name, collatorLocale()))) {
      if (listedKeys.has(group.id)) continue
      sections.push({
        key: group.id,
        name: group.name,
        description: groupDescription(group.description),
        services: [],
        healthyCount: 0,
        degradedCount: 0,
        downCount: 0,
      })
    }
  }

  if (ungrouped.length) {
    sections.push({
      key: UNGROUPED_SCOPE,
      name: t('health.ungrouped'),
      description: null,
      services: sortServices(ungrouped),
      ...countStatuses(ungrouped),
    })
  }

  if (
    standFilter.value !== ALL_STANDS &&
    standFilter.value !== UNGROUPED_SCOPE &&
    !sections.some((section) => section.key === standFilter.value)
  ) {
    const group = groups.value.find((item) => item.id === standFilter.value)
    if (group) {
      sections.push({
        key: group.id,
        name: group.name,
        description: groupDescription(group.description),
        services: [],
        healthyCount: 0,
        degradedCount: 0,
        downCount: 0,
      })
    }
  }

  return sections
})

const sectionKeys = computed(() => groupedSections.value.map((section) => section.key))

watch(
  sectionKeys,
  (keys) => {
    for (const key of keys) {
      if (initializedKeys.has(key)) continue
      initializedKeys.add(key)
      if (!expandedKeys.value.includes(key)) {
        expandedKeys.value = [...expandedKeys.value, key]
      }
    }
  },
  { immediate: true },
)

function isExpanded(key: string) {
  return expandedKeys.value.includes(key)
}

function toggleSection(key: string) {
  expandedKeys.value = isExpanded(key)
    ? expandedKeys.value.filter((item) => item !== key)
    : [...expandedKeys.value, key]
}

function expandAll() {
  expandedKeys.value = [...sectionKeys.value]
}

function collapseAll() {
  expandedKeys.value = []
}

const allExpanded = computed(
  () =>
    sectionKeys.value.length > 0 &&
    sectionKeys.value.every((key) => expandedKeys.value.includes(key)),
)

function toggleAllGroups() {
  if (allExpanded.value) collapseAll()
  else expandAll()
}

function serviceCountLabel(count: number) {
  return t('health.serviceCount', count)
}

function statusTagType(status: ServiceStatus): 'success' | 'error' | 'warning' | 'default' {
  if (status === 'HEALTHY') return 'success'
  if (status === 'DOWN') return 'error'
  if (status === 'DEGRADED') return 'warning'
  return 'default'
}

function statusLabel(status: ServiceStatus) {
  if (status === 'HEALTHY') return t('status.healthy')
  if (status === 'DOWN') return t('status.down')
  if (status === 'DEGRADED') return t('status.degraded')
  return t('status.unknown')
}

function openService(service: ServiceListItem) {
  router.push(`/services/${service.id}`)
}

function openCreatePage() {
  if (standFilter.value !== ALL_STANDS && standFilter.value !== UNGROUPED_SCOPE) {
    router.push({ path: '/services/new', query: { groupId: standFilter.value } })
    return
  }
  router.push('/services/new')
}

const showMutatingActions = computed(() => !isPwa.value && !isMobile.value)
const showGroupToolbar = computed(() => groupedSections.value.length > 0)

function groupForSection(sectionKey: string): ServiceGroup | null {
  if (sectionKey === UNGROUPED_SCOPE) return null
  return groups.value.find((group) => group.id === sectionKey) ?? null
}

function openGroupCreate() {
  editingGroup.value = null
  groupActionError.value = null
  showGroupModal.value = true
}

function openGroupEdit(group: ServiceGroup, event: Event) {
  event.stopPropagation()
  editingGroup.value = group
  groupActionError.value = null
  showGroupModal.value = true
}

function onGroupModalShowUpdate(value: boolean) {
  showGroupModal.value = value
  if (!value) editingGroup.value = null
}

function openGroupDelete(group: ServiceGroup, event: Event) {
  event.stopPropagation()
  deletingGroup.value = group
  groupActionError.value = null
  showDeleteGroupModal.value = true
}

function onDeleteGroupModalShowUpdate(value: boolean) {
  if (deletingGroupId.value) {
    showDeleteGroupModal.value = true
    return
  }
  showDeleteGroupModal.value = value
  if (!value) deletingGroup.value = null
}

function closeGroupDelete() {
  onDeleteGroupModalShowUpdate(false)
}

async function onGroupSaved() {
  groupActionError.value = null
  await refreshServices()
}

async function onConfirmGroupDelete() {
  const group = deletingGroup.value
  if (!group || deletingGroupId.value) return

  deletingGroupId.value = group.id
  groupActionError.value = null

  try {
    await deleteGroup(group.id)
    showDeleteGroupModal.value = false
    deletingGroup.value = null
    if (standFilter.value === group.id) {
      onStandFilter(ALL_STANDS)
    }
    await refreshServices()
  } catch (e) {
    groupActionError.value = fallbackError(e, 'health.groupDeleteError')
  } finally {
    deletingGroupId.value = null
  }
}

const activeFilterCount = computed(() => {
  let count = 0
  if (searchQuery.value.trim()) count += 1
  if (standFilter.value !== ALL_STANDS) count += 1
  if (sortMode.value !== 'name') count += 1
  return count
})

const filterCountLabel = computed(() =>
  activeFilterCount.value > 9 ? '9+' : String(activeFilterCount.value),
)

const filtersAnchorRef = ref<HTMLElement | null>(null)
const filtersPanelRef = ref<HTMLElement | null>(null)
const filtersPanelStyle = ref<Record<string, string>>({})

function updateFiltersPanelPosition() {
  const anchor = filtersAnchorRef.value
  if (!anchor) return

  const header = anchor.closest('.page-header') as HTMLElement | null
  const anchorRect = anchor.getBoundingClientRect()

  let left: number
  let right: number
  if (header) {
    const headerRect = header.getBoundingClientRect()
    const styles = getComputedStyle(header)
    const padLeft = Number.parseFloat(styles.paddingLeft) || 0
    const padRight = Number.parseFloat(styles.paddingRight) || 0
    left = headerRect.left + padLeft
    right = window.innerWidth - headerRect.right + padRight
  } else {
    const inset = Math.max(16, window.innerWidth - anchorRect.right)
    left = inset
    right = inset
  }

  filtersPanelStyle.value = {
    top: `${anchorRect.bottom + 8}px`,
    left: `${left}px`,
    right: `${right}px`,
    width: 'auto',
    backgroundColor: themeVars.value.cardColor,
    borderColor: themeVars.value.dividerColor,
    boxShadow: themeVars.value.boxShadow3,
  }
}

function resetFilters() {
  searchQuery.value = ''
  sortMode.value = 'name'
  onStandFilter(ALL_STANDS)
}

function onChartRangeUpdate(value: DateRange | null) {
  setChartRange(value ?? defaultRange())
}

function closeFilters() {
  filtersOpen.value = false
}

function toggleFilters(event: Event) {
  event.stopPropagation()
  filtersOpen.value = !filtersOpen.value
}

watch(filtersOpen, async (open) => {
  if (!open) return
  await nextTick()
  updateFiltersPanelPosition()
})

onClickOutside(
  filtersPanelRef,
  () => {
    closeFilters()
  },
  {
    ignore: () => [
      filtersAnchorRef.value,
      '.n-base-select-menu',
      '.n-date-panel',
      '.n-time-picker-panel',
    ],
  },
)

useEventListener(
  window,
  'scroll',
  (event) => {
    if (!filtersOpen.value) return
    const target = event.target
    if (
      target instanceof Element &&
      target.closest('.service-filters, .n-base-select-menu, .n-date-panel, .n-time-picker-panel')
    ) {
      return
    }
    closeFilters()
  },
  { capture: true, passive: true },
)

useEventListener(window, 'resize', () => {
  if (filtersOpen.value) updateFiltersPanelPosition()
})
</script>

<template>
  <AccessDenied v-if="loaded && !canViewServices" />
  <PageLayout v-else>
    <template #header>
      <n-h1 style="margin: 0">{{ $t('health.title') }}</n-h1>
    </template>

    <template #actions>
      <AppToolbarButton
        v-if="showGroupToolbar"
        :aria-expanded="allExpanded"
        :aria-label="allExpanded ? $t('health.collapseAll') : $t('health.expandAll')"
        :title="allExpanded ? $t('health.collapseAll') : $t('health.expandAll')"
        @click="toggleAllGroups"
      >
        <template #icon>
          <n-icon
            class="groups-expand-icon"
            :class="{ 'groups-expand-icon--up': allExpanded }"
          >
            <ChevronDownOutline />
          </n-icon>
        </template>
      </AppToolbarButton>
      <div ref="filtersAnchorRef" class="service-filters-anchor">
        <AppToolbarButton
          :type="filtersOpen ? 'primary' : 'default'"
          :aria-expanded="filtersOpen"
          aria-controls="service-filters"
          :aria-label="activeFilterCount > 0 ? $t('health.filtersWithCount', { count: activeFilterCount }) : $t('health.filters')"
          :title="$t('health.filters')"
          @click="toggleFilters"
        >
          <template #icon>
            <span class="service-filters-icon">
              <Transition name="service-filters-icon">
                <span
                  v-if="activeFilterCount > 0"
                  :key="`count-${filterCountLabel}`"
                  class="service-filters-count"
                >
                  {{ filterCountLabel }}
                </span>
                <n-icon v-else key="funnel"><FunnelOutline /></n-icon>
              </Transition>
            </span>
          </template>
        </AppToolbarButton>
      </div>
      <AppToolbarButton
        v-if="showMutatingActions"
        :aria-label="$t('health.newGroup')"
        :title="$t('health.newGroup')"
        @click="openGroupCreate"
      >
        <template #icon>
          <n-icon><FolderOutline /></n-icon>
        </template>
      </AppToolbarButton>
      <AppToolbarButton
        v-if="showMutatingActions"
        :aria-label="$t('health.newService')"
        :title="$t('health.newService')"
        @click="openCreatePage"
      >
        <template #icon>
          <n-icon><CreateOutline /></n-icon>
        </template>
      </AppToolbarButton>
    </template>

    <Teleport to=".app-root">
      <div
        v-if="filtersOpen"
        id="service-filters"
        ref="filtersPanelRef"
        class="service-filters"
        role="dialog"
        :aria-label="$t('health.filters')"
        :style="filtersPanelStyle"
      >
        <n-input
          v-model:value="searchQuery"
          type="text"
          :placeholder="$t('health.searchPlaceholder')"
          clearable
          class="service-filters__search"
        />
        <div class="service-filters__row">
          <n-select
            :value="standFilter"
            :options="standOptions"
            class="service-filters__stand"
            @update:value="onStandFilter"
          />
          <n-select
            v-model:value="sortMode"
            :options="sortOptions"
            class="service-filters__sort"
          />
        </div>
        <div v-if="hasServices" class="service-filters__range">
          <n-date-picker
            :value="chartRange"
            type="datetimerange"
            :format="pickerFormat"
            input-readonly
            :clearable="false"
            :shortcuts="rangeShortcuts"
            :is-date-disabled="isDateDisabled"
            class="service-filters__range-picker"
            @update:value="onChartRangeUpdate"
          />
        </div>
        <n-radio-group
          v-if="hasServices"
          :value="chartMode"
          class="service-filters__mode"
          @update:value="setChartMode"
        >
          <n-radio-button value="uptime">{{ $t('health.uptime') }}</n-radio-button>
          <n-radio-button value="latency">{{ $t('health.latency') }}</n-radio-button>
        </n-radio-group>
        <div class="service-filters__footer">
          <n-button :disabled="activeFilterCount === 0" @click="resetFilters">
            <template #icon>
              <n-icon><RefreshOutline /></n-icon>
            </template>
            {{ $t('common.reset') }}
          </n-button>
        </div>
      </div>
    </Teleport>

    <n-spin v-if="loading && !hasServices" style="width: 100%; padding: 48px 0">
      <template #description>{{ $t('health.loading') }}</template>
    </n-spin>

    <template v-else>
      <ServicesAvailabilityChart
        v-if="hasServices"
        :services="filteredServices"
        class="services-page-chart"
      />

      <n-alert
        v-if="groupActionError || groupsError"
        type="error"
        style="margin-bottom: 16px"
      >
        {{ groupActionError ?? groupsError }}
      </n-alert>

      <div v-if="groupedSections.length" class="service-groups">
        <section
          v-for="section in groupedSections"
          :key="section.key"
          class="service-group"
          :style="groupShellStyle"
        >
          <button
            type="button"
            class="service-group__header"
            :aria-expanded="isExpanded(section.key)"
            @click="toggleSection(section.key)"
          >
            <n-icon
              class="service-group__chevron"
              :class="{ 'service-group__chevron--open': isExpanded(section.key) }"
              size="18"
            >
              <ChevronForwardOutline />
            </n-icon>
            <span class="service-group__title">
              <span class="service-group__name">{{ section.name }}</span>
              <n-text depth="3" class="service-group__count">
                {{ serviceCountLabel(section.services.length) }}
              </n-text>
            </span>
            <span class="service-group__stats">
              <n-tag v-if="section.healthyCount" type="success" size="small">
                {{ $t('health.activeCount', { count: section.healthyCount }) }}
              </n-tag>
              <n-tag v-if="section.degradedCount" type="warning" size="small">
                {{ $t('health.degradedCount', { count: section.degradedCount }) }}
              </n-tag>
              <n-tag v-if="section.downCount" type="error" size="small">
                {{ $t('health.downCount', { count: section.downCount }) }}
              </n-tag>
            </span>
            <n-space
              v-if="showMutatingActions && groupForSection(section.key)"
              :size="8"
              class="service-group__actions"
              @click.stop
            >
              <n-button
                circle
                size="small"
                :aria-label="$t('health.editGroup', { name: section.name })"
                :title="$t('common.edit')"
                @click="openGroupEdit(groupForSection(section.key)!, $event)"
              >
                <template #icon>
                  <n-icon><CreateOutline /></n-icon>
                </template>
              </n-button>
              <n-button
                circle
                size="small"
                type="error"
                ghost
                :loading="deletingGroupId === section.key"
                :aria-label="$t('health.deleteGroup', { name: section.name })"
                :title="$t('common.delete')"
                @click="openGroupDelete(groupForSection(section.key)!, $event)"
              >
                <template #icon>
                  <n-icon><TrashOutline /></n-icon>
                </template>
              </n-button>
            </n-space>
          </button>

          <div
            class="service-group__collapse"
            :class="{ 'service-group__collapse--open': isExpanded(section.key) }"
          >
            <div class="service-group__collapse-inner">
              <div class="service-group__body">
                <n-text v-if="section.description" depth="3" class="service-group__description">
                  {{ section.description }}
                </n-text>
                <div v-if="section.services.length" class="service-card-grid">
                  <n-card
                    v-for="svc in section.services"
                    :key="svc.id"
                    class="service-card service-card--clickable"
                    :title="svc.name"
                    hoverable
                    @click="openService(svc)"
                  >
                    <template #header-extra>
                      <n-space :size="8">
                        <n-tag v-if="isServiceAlertsMuted(svc)" type="warning" size="small">
                          {{ $t('status.muted') }}
                        </n-tag>
                        <n-tag :type="svc.enabled ? statusTagType(serviceStatus(svc)) : 'default'" size="small">
                          {{ svc.enabled ? statusLabel(serviceStatus(svc)) : $t('status.off') }}
                        </n-tag>
                      </n-space>
                    </template>

                    <n-text depth="3">{{ $t('health.lastCheck', { date: formatDate(svc.state?.last_check_at) }) }}</n-text>
                  </n-card>
                </div>
                <n-empty v-else :description="$t('health.emptyGroup')" />
              </div>
            </div>
          </div>
        </section>
      </div>

      <n-empty v-else-if="hasServices" :description="$t('health.emptyFiltered')" />
      <n-empty v-else :description="$t('health.empty')" />
    </template>

    <GroupFormModal
      :show="showGroupModal"
      :group="editingGroup"
      @update:show="onGroupModalShowUpdate"
      @created="onGroupSaved"
      @updated="onGroupSaved"
    />

    <n-modal
      :show="showDeleteGroupModal"
      preset="card"
      :title="$t('health.deleteGroupTitle')"
      :bordered="false"
      :mask-closable="!deletingGroupId"
      :closable="!deletingGroupId"
      to="body"
      style="width: 480px; max-width: calc(100vw - 32px)"
      @update:show="onDeleteGroupModalShowUpdate"
    >
      <n-text>
        {{ $t('health.deleteGroupConfirm', { name: deletingGroup?.name }) }}
      </n-text>
      <n-alert v-if="groupActionError" type="error" style="margin-top: 12px">
        {{ groupActionError }}
      </n-alert>
      <template #footer>
        <n-space justify="end">
          <n-button :disabled="!!deletingGroupId" @click="closeGroupDelete">{{ $t('common.cancel') }}</n-button>
          <n-button type="error" :loading="!!deletingGroupId" @click="onConfirmGroupDelete">
            {{ $t('common.delete') }}
          </n-button>
        </n-space>
      </template>
    </n-modal>
  </PageLayout>
</template>

<style scoped>

* :deep(.n-tag) {
  height: 28px;
  border-radius: 14px;
  padding: 0 10px;
}

.service-filters-anchor {
  display: flex;
}

.service-filters-icon {
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
}

.service-filters-icon :deep(.n-icon),
.service-filters-count {
  grid-area: 1 / 1;
}

.service-filters-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  font-size: 15px;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  color: var(--n-text-color);
}

.service-filters-icon-enter-active,
.service-filters-icon-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}

.service-filters-icon-enter-from,
.service-filters-icon-leave-to {
  opacity: 0;
  transform: scale(0.72);
}

.service-filters {
  position: fixed;
  z-index: 4000;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
  border-radius: 10px;
  border: 1px solid;
  background-color: var(--n-card-color, var(--n-body-color, #fff));
}

.service-filters__search,
.service-filters__stand,
.service-filters__sort,
.service-filters__range,
.service-filters__range-picker,
.service-filters__mode {
  width: 100%;
  min-width: 0;
}

.service-filters__row {
  display: flex;
  gap: 12px;
}

.service-filters__stand,
.service-filters__sort {
  flex: 1 1 50%;
}

.service-filters__range-picker :deep(.n-input__input-el) {
  cursor: pointer;
  caret-color: transparent;
}

.service-filters__mode {
  display: flex;
  flex-wrap: nowrap;
}

.service-filters__footer {
  display: flex;
  justify-content: flex-end;
}

@media (max-width: 768px) {
  .service-filters__mode :deep(.n-radio-button) {
    flex: 1;
  }
}

.groups-expand-icon {
  transition: transform 0.2s ease;
}

.groups-expand-icon--up {
  transform: rotate(180deg);
}

.services-page-chart {
  margin-bottom: 24px;
  border-radius: var(--radius);
}

.service-groups {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.service-group {
  border: 1px solid;
  border-radius: var(--radius);
  overflow: hidden;
}

.service-group__header {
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

.service-group__header:hover {
  background-color: var(--n-close-color-hover, rgba(255, 255, 255, 0.04));
}

.service-group__chevron {
  flex: 0 0 auto;
  transition: transform 0.2s ease;
}

.service-group__chevron--open {
  transform: rotate(90deg);
}

.service-group__title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1 0 auto;
}

.service-group__name {
  flex: 0 0 auto;
  white-space: nowrap;
  font-weight: 600;
  font-size: 0.95rem;
}

.service-group__count {
  flex: 0 0 auto;
  white-space: nowrap;
}

.service-group__stats {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: nowrap;
  gap: 8px;
  margin-left: auto;
}

.service-group__actions {
  flex: 0 0 auto;
}

.service-group__collapse {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.28s ease;
}

.service-group__collapse--open {
  grid-template-rows: 1fr;
}

.service-group__collapse-inner {
  overflow: hidden;
  min-height: 0;
}

.service-group__body {
  padding: 12px 16px 16px;
  border-top: 1px solid var(--service-group-divider);
  opacity: 0;
  transition: opacity 0.2s ease;
}

.service-group__collapse--open .service-group__body {
  opacity: 1;
  transition-delay: 0.04s;
}

.service-group__description {
  display: block;
  margin-bottom: 12px;
}

.service-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
  align-items: stretch;
}

.service-card {
  min-width: 0;
  min-height: 132px;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.service-card :deep(.n-card-header) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
}

.service-card :deep(.n-card-header__main) {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.service-card :deep(.n-card-header__extra) {
  flex-shrink: 0;
  margin-left: auto;
}

.service-card :deep(.n-card__content) {
  flex: 1;
}

.service-card--clickable {
  cursor: pointer;
}

@media (max-width: 639px) {
  .service-card-grid {
    grid-template-columns: 1fr;
    gap: 12px;
  }

  .service-card {
    min-height: auto;
  }

  .service-card :deep(.n-card-header__main) {
    font-size: 1.05rem;
    font-weight: 600;
    line-height: 1.35;
  }

  .service-card :deep(.n-card__content) {
    padding-top: 4px;
    font-size: 0.95rem;
    line-height: 1.45;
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
