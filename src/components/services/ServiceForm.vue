<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { fallbackError } from '../../i18n'
import { AddOutline, ReorderTwoOutline, TrashOutline } from '@vicons/ionicons5'
import {
  buildUpdateServiceInput,
  createService,
  formatPayloadErrors,
  updateService,
} from '../../api/services'
import GroupFormModal from './GroupFormModal.vue'
import type { useGroups } from '../../composables/useGroups'
import {
  normalizeExpectedHttpStatusCodes,
  type EndpointFormRow,
  type HostFormRow,
  type Service,
  type ServiceEndpointInput,
  type ServiceFormData,
  type ServiceGroup,
  type ServiceHostInput,
} from '../../types/services'

const props = defineProps<{
  service?: Service | null
}>()

const emit = defineEmits<{
  saved: [serviceId: string]
}>()

const { t } = useI18n()
const route = useRoute()
const { groups } = inject<ReturnType<typeof useGroups>>('groups')!

const saving = ref(false)
const formError = ref<string | null>(null)
const showGroupModal = ref(false)
const draggedHostIndex = ref<number | null>(null)
const dragOverHostIndex = ref<number | null>(null)
let hostKeyCounter = 0

type HostFormRowWithKey = HostFormRow & { clientKey: string }

function emptyHostRow(): HostFormRowWithKey {
  hostKeyCounter += 1
  return { value: '', sortOrder: 0, enabled: true, clientKey: `new-host-${hostKeyCounter}` }
}

const HTTP_STATUS_OPTIONS = [200, 201, 204, 301, 302, 401, 403, 404, 500].map((code) => ({
  label: String(code),
  value: code,
}))

const httpStatusOptions = HTTP_STATUS_OPTIONS

function createStatusCodeOption(label: string) {
  const code = Number(label.trim())
  if (!Number.isInteger(code) || code < 100 || code > 599) {
    return null
  }
  return { label: String(code), value: code }
}

function parseStatusCodes(value: Array<string | number> | null | undefined): number[] {
  if (!value?.length) return []
  const codes: number[] = []
  for (const item of value) {
    const code = typeof item === 'number' ? item : Number(item)
    if (!Number.isInteger(code) || code < 100 || code > 599) continue
    if (!codes.includes(code)) codes.push(code)
  }
  return codes
}

function onExpectedCodesUpdate(
  endpoint: EndpointFormRow,
  value: string | number | Array<string | number> | null,
) {
  endpoint.expectedHttpStatusCodes = parseStatusCodes(Array.isArray(value) ? value : null)
}

function emptyEndpointRow(): EndpointFormRow {
  return { name: '', path: '/health', enabled: true, expectedHttpStatusCodes: [] }
}

function mutedUntilFromIso(value: string | null | undefined): number | null {
  if (!value) return null
  const ts = new Date(value).getTime()
  return Number.isNaN(ts) ? null : ts
}

function mutedUntilToIso(value: number | null): string | null {
  if (value == null) return null
  return new Date(value).toISOString()
}

function queryGroupId(): string | null {
  const value = route.query.groupId
  return typeof value === 'string' && value.trim() !== '' ? value : null
}

function emptyForm(): ServiceFormData {
  return {
    name: '',
    description: '',
    enabled: true,
    pingTimeoutMs: 5000,
    pollIntervalSec: 30,
    groupId: queryGroupId(),
    alertsMuted: false,
    alertsMutedUntil: null,
    alertAfterFailures: 1,
    hosts: [emptyHostRow()],
    endpoints: [emptyEndpointRow()],
  }
}

const form = ref<ServiceFormData>(emptyForm())
const originalService = ref<Service | null>(null)

function snapshotService(service: Service): Service {
  return {
    ...service,
    hosts: service.hosts.map((host) => ({ ...host })),
    endpoints: service.endpoints.map((endpoint) => ({ ...endpoint })),
    state: service.state ? { ...service.state } : null,
  }
}

function hostRowKey(host: HostFormRowWithKey) {
  return host.id ?? host.clientKey
}

function syncHostSortOrders() {
  let order = 0
  for (const host of form.value.hosts) {
    if (!host.deleted) {
      host.sortOrder = order
      order += 1
    }
  }
}

const isEditing = computed(() => !!props.service?.id)
const visibleHosts = computed(() =>
  form.value.hosts.filter((h) => !h.deleted) as HostFormRowWithKey[],
)
const visibleEndpoints = computed(() => form.value.endpoints.filter((e) => !e.deleted))
const UNGROUPED_VALUE = ''

const groupOptions = computed(() => [
  { label: t('services.noGroup'), value: UNGROUPED_VALUE },
  ...groups.value.map((group) => ({
    label: group.name,
    value: group.id,
  })),
])

function groupSelectValue(groupId: string | null): string {
  return groupId ?? UNGROUPED_VALUE
}

function onGroupSelect(value: string | number | null) {
  const next = value == null ? UNGROUPED_VALUE : String(value)
  form.value.groupId = next === UNGROUPED_VALUE ? null : next
}

function serviceToForm(service: Service): ServiceFormData {
  return {
    id: service.id,
    name: service.name,
    description: service.description ?? '',
    enabled: service.enabled,
    pingTimeoutMs: service.ping_timeout_ms,
    pollIntervalSec: service.poll_interval_sec,
    groupId: service.group_id ?? null,
    alertsMuted: service.alerts_muted ?? false,
    alertsMutedUntil: mutedUntilFromIso(service.alerts_muted_until),
    alertAfterFailures: service.alert_after_failures ?? 1,
    hosts: service.hosts.length
      ? [...service.hosts]
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((h) => ({
            id: h.id,
            value: h.value,
            sortOrder: h.sort_order,
            enabled: h.enabled,
            clientKey: h.id,
          }))
      : [emptyHostRow()],
    endpoints: service.endpoints.length
      ? service.endpoints.map((e) => ({
          id: e.id,
          name: e.name,
          path: e.path,
          enabled: e.enabled,
          expectedHttpStatusCodes: e.expected_http_status_codes ?? [],
        }))
      : [emptyEndpointRow()],
  }
}

watch(
  () => props.service?.id ?? null,
  (serviceId, previousServiceId) => {
    formError.value = null

    if (!serviceId) {
      originalService.value = null
      form.value = emptyForm()
      syncHostSortOrders()
      return
    }

    if (serviceId !== previousServiceId) {
      const service = props.service
      if (service) {
        originalService.value = snapshotService(service)
        form.value = serviceToForm(service)
        syncHostSortOrders()
      }
    }
  },
  { immediate: true },
)

watch(
  () => queryGroupId(),
  (id) => {
    if (props.service?.id || !id) return
    form.value.groupId = id
  },
)

function addHostRow() {
  form.value.hosts.push(emptyHostRow())
  syncHostSortOrders()
}

function removeHostRow(index: number) {
  const row = visibleHosts.value[index]
  if (!row) return
  const realIndex = form.value.hosts.indexOf(row)
  if (realIndex < 0) return
  const host = form.value.hosts[realIndex]
  if (!host) return
  if (row.id) {
    host.deleted = true
  } else if (form.value.hosts.length <= 1) {
    form.value.hosts[realIndex] = emptyHostRow()
  } else {
    form.value.hosts.splice(realIndex, 1)
  }
  syncHostSortOrders()
}

function reorderHosts(fromVisibleIndex: number, toVisibleIndex: number) {
  if (fromVisibleIndex === toVisibleIndex) return

  const fromHost = visibleHosts.value[fromVisibleIndex]
  const toHost = visibleHosts.value[toVisibleIndex]
  if (!fromHost || !toHost) return

  const fromRealIndex = form.value.hosts.indexOf(fromHost)
  const toRealIndex = form.value.hosts.indexOf(toHost)
  if (fromRealIndex < 0 || toRealIndex < 0) return

  const [moved] = form.value.hosts.splice(fromRealIndex, 1)
  if (!moved) return
  form.value.hosts.splice(toRealIndex, 0, moved)
  syncHostSortOrders()
}

function onHostDragStart(index: number, event: DragEvent) {
  draggedHostIndex.value = index
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(index))
  }
}

function onHostDragOver(index: number, event: DragEvent) {
  event.preventDefault()
  dragOverHostIndex.value = index
}

function onHostDrop(index: number, event: DragEvent) {
  event.preventDefault()
  if (draggedHostIndex.value === null) return
  reorderHosts(draggedHostIndex.value, index)
  draggedHostIndex.value = null
  dragOverHostIndex.value = null
}

function onHostDragEnd() {
  draggedHostIndex.value = null
  dragOverHostIndex.value = null
}

function addEndpointRow() {
  form.value.endpoints.push(emptyEndpointRow())
}

function removeEndpointRow(index: number) {
  const row = visibleEndpoints.value[index]
  if (!row) return
  const realIndex = form.value.endpoints.indexOf(row)
  if (realIndex < 0) return
  const endpoint = form.value.endpoints[realIndex]
  if (!endpoint) return
  if (row.id) {
    endpoint.deleted = true
  } else if (form.value.endpoints.length <= 1) {
    form.value.endpoints[realIndex] = emptyEndpointRow()
  } else {
    form.value.endpoints.splice(realIndex, 1)
  }
}

const formValid = computed(() => {
  const f = form.value
  if (!f.name.trim()) return false
  if (f.pingTimeoutMs <= 0 || f.pollIntervalSec <= 0) return false
  if (f.alertAfterFailures < 1) return false
  const hosts = visibleHosts.value.filter((h) => h.value.trim())
  const endpoints = visibleEndpoints.value.filter((e) => e.name.trim() && e.path.trim())
  const statusCodesOk = visibleEndpoints.value.every((e) =>
    e.expectedHttpStatusCodes.every((code) => code >= 100 && code <= 599),
  )
  return hosts.length > 0 && endpoints.length > 0 && statusCodesOk
})

function assertNoErrors(errors: { message: string; field?: string | null }[], label: string) {
  if (errors.length) {
    throw new Error(`${label}: ${formatPayloadErrors(errors)}`)
  }
}

function toHostInputs(): ServiceHostInput[] {
  syncHostSortOrders()
  return visibleHosts.value
    .filter((h) => h.value.trim())
    .map((h) => ({
      ...(h.id ? { id: h.id } : {}),
      value: h.value.trim(),
      sort_order: h.sortOrder,
      enabled: h.enabled,
    }))
}

function toEndpointInputs(): ServiceEndpointInput[] {
  return visibleEndpoints.value
    .filter((e) => e.name.trim() && e.path.trim())
    .map((e) => ({
      ...(e.id ? { id: e.id } : {}),
      name: e.name.trim(),
      path: e.path.trim(),
      enabled: e.enabled,
      expected_http_status_codes: normalizeExpectedHttpStatusCodes(e.expectedHttpStatusCodes),
    }))
}

async function onSubmit() {
  if (!formValid.value || saving.value) return

  saving.value = true
  formError.value = null

  try {
    const f = form.value
    const description = f.description.trim() || null
    const hosts = toHostInputs()
    const endpoints = toEndpointInputs()
    let serviceId = f.id

    if (serviceId) {
      const original = originalService.value
      if (!original) {
        throw new Error(String(t('services.loadSourceError')))
      }
      const input = buildUpdateServiceInput(original, {
        name: f.name.trim(),
        description,
        enabled: f.enabled,
        ping_timeout_ms: f.pingTimeoutMs,
        poll_interval_sec: f.pollIntervalSec,
        group_id: f.groupId,
        alerts_muted: f.alertsMuted,
        alerts_muted_until: mutedUntilToIso(f.alertsMutedUntil),
        alert_after_failures: f.alertAfterFailures,
        hosts,
        endpoints,
      })
      if (input) {
        const result = await updateService(input)
        assertNoErrors(result.errors, t('services.entity'))
      }
    } else {
      const result = await createService({
        name: f.name.trim(),
        description,
        enabled: f.enabled,
        ping_timeout_ms: f.pingTimeoutMs,
        poll_interval_sec: f.pollIntervalSec,
        ...(f.groupId ? { group_id: f.groupId } : {}),
        alerts_muted: f.alertsMuted,
        ...(f.alertsMutedUntil ? { alerts_muted_until: mutedUntilToIso(f.alertsMutedUntil) } : {}),
        alert_after_failures: f.alertAfterFailures,
        hosts,
        endpoints,
      })
      assertNoErrors(result.errors, t('services.entity'))
      if (!result.service) {
        throw new Error(String(t('services.notCreated')))
      }
      serviceId = result.service.id
    }

    emit('saved', serviceId)
  } catch (e) {
    formError.value = fallbackError(e, 'services.saveError')
  } finally {
    saving.value = false
  }
}

defineExpose({
  saving,
  formValid,
  isEditing,
  submit: onSubmit,
})

function onGroupCreated(group: ServiceGroup) {
  form.value.groupId = group.id
}
</script>

<template>
  <n-form label-placement="top" @submit.prevent="onSubmit">
    <n-card :title="$t('services.monitoring')">
      <n-form-item :label="$t('common.name')" required>
        <n-input v-model:value="form.name" placeholder="my-service" />
      </n-form-item>

      <n-form-item :label="$t('common.description')">
        <n-input
          v-model:value="form.description"
          type="textarea"
          :rows="2"
          :placeholder="$t('services.serviceDescriptionPlaceholder')"
        />
      </n-form-item>

      <n-form-item :label="$t('services.detail.group')">
        <div class="group-field">
          <n-select
            :value="groupSelectValue(form.groupId)"
            :options="groupOptions"
            :placeholder="$t('services.noGroup')"
            class="group-field__select"
            @update:value="onGroupSelect"
          />
          <n-button @click="showGroupModal = true">{{ $t('services.newGroup') }}</n-button>
        </div>
      </n-form-item>

      <n-form-item :label="$t('services.monitoringEnabled')">
        <n-switch v-model:value="form.enabled" />
      </n-form-item>

      <n-grid :cols="2" :x-gap="16">
        <n-gi>
          <n-form-item :label="$t('services.pingTimeout')">
            <n-input-number v-model:value="form.pingTimeoutMs" :min="1" style="width: 100%" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item :label="$t('services.pollInterval')">
            <n-input-number v-model:value="form.pollIntervalSec" :min="1" style="width: 100%" />
          </n-form-item>
        </n-gi>
      </n-grid>
    </n-card>

    <n-card :title="$t('services.notifications')" style="margin-top: 16px">
      <n-space vertical :size="12">
        <n-text depth="3">
          {{ $t('services.alertsHint') }}
        </n-text>
        <n-form-item :label="$t('services.mute')">
          <n-switch v-model:value="form.alertsMuted" />
        </n-form-item>
        <n-form-item :label="$t('services.muteUntil')">
          <n-date-picker
            v-model:value="form.alertsMutedUntil"
            type="datetime"
            clearable
            style="width: 100%"
          />
        </n-form-item>
        <n-form-item :label="$t('services.failureThreshold')" required>
          <n-input-number v-model:value="form.alertAfterFailures" :min="1" style="width: 100%" />
        </n-form-item>
      </n-space>
    </n-card>

    <n-card :title="$t('services.hosts')" style="margin-top: 16px">
      <n-space vertical :size="12">
        <n-card
          v-for="(host, index) in visibleHosts"
          :key="hostRowKey(host)"
          size="small"
          class="host-card"
          :class="{
            'host-card--disabled': !host.enabled,
            'host-card--drag-over': dragOverHostIndex === index,
            'host-card--dragging': draggedHostIndex === index,
          }"
          @dragover="onHostDragOver(index, $event)"
          @drop="onHostDrop(index, $event)"
        >
          <div class="host-card-layout">
            <div class="host-card-main">
              <span
                class="host-drag-handle"
                draggable="true"
                :title="$t('services.dragReorder')"
                @dragstart="onHostDragStart(index, $event)"
                @dragend="onHostDragEnd"
              >
                <n-icon size="18"><ReorderTwoOutline /></n-icon>
              </span>
              <n-input
                v-model:value="host.value"
                placeholder="https://example.com"
                class="mono host-card-input"
              />
            </div>

            <div class="host-card-actions">
              <n-switch v-model:value="host.enabled" size="small" />
              <n-button
                quaternary
                type="error"
                size="small"
                :disabled="visibleHosts.length <= 1 && !host.value"
                @click="removeHostRow(index)"
              >
                <template #icon>
                  <n-icon><TrashOutline /></n-icon>
                </template>
              </n-button>
            </div>
          </div>
        </n-card>
      </n-space>

      <n-button dashed block style="margin-top: 16px" @click="addHostRow">
        <template #icon>
          <n-icon><AddOutline /></n-icon>
        </template>
        {{ $t('services.addHost') }}
      </n-button>
    </n-card>

    <n-card :title="$t('services.endpoints')" style="margin-top: 16px">
      <n-space vertical :size="12">
        <n-card
          v-for="(endpoint, index) in visibleEndpoints"
          :key="endpoint.id ?? `new-endpoint-${index}`"
          size="small"
          class="endpoint-card"
          :class="{ 'endpoint-card--disabled': !endpoint.enabled }"
        >
          <div class="endpoint-card-layout">
            <div class="endpoint-card-main">
              <n-input
                v-model:value="endpoint.name"
                placeholder="health"
                class="endpoint-card-name"
              />
              <n-input
                v-model:value="endpoint.path"
                placeholder="/health"
                class="mono endpoint-card-path"
              />
              <n-tooltip trigger="hover">
                <template #trigger>
                  <n-select
                    :value="endpoint.expectedHttpStatusCodes"
                    multiple
                    tag
                    filterable
                    clearable
                    :show-arrow="false"
                    :options="httpStatusOptions"
                    :on-create="createStatusCodeOption"
                    :placeholder="$t('services.expectedCodes')"
                    class="endpoint-card-status"
                    @update:value="(value: string | number | Array<string | number> | null) => onExpectedCodesUpdate(endpoint, value)"
                  />
                </template>
                {{ $t('services.expectedCodesHint') }}
              </n-tooltip>
            </div>

            <div class="endpoint-card-actions">
              <n-switch v-model:value="endpoint.enabled" size="small" />
              <n-button
                quaternary
                type="error"
                size="small"
                :disabled="visibleEndpoints.length <= 1 && !endpoint.name"
                @click="removeEndpointRow(index)"
              >
                <template #icon>
                  <n-icon><TrashOutline /></n-icon>
                </template>
              </n-button>
            </div>
          </div>
        </n-card>
      </n-space>

      <n-button dashed block style="margin-top: 16px" @click="addEndpointRow">
        <template #icon>
          <n-icon><AddOutline /></n-icon>
        </template>
        {{ $t('services.addEndpoint') }}
      </n-button>
    </n-card>

    <n-alert v-if="formError" type="error" style="margin-top: 16px">
      {{ formError }}
    </n-alert>
  </n-form>

  <GroupFormModal v-model:show="showGroupModal" @created="onGroupCreated" />
</template>

<style scoped>
.group-field {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  width: 100%;
}

.group-field__select {
  flex: 1 1 200px;
  min-width: 0;
}

.host-card-layout {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.host-card-main {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.host-card-input {
  flex: 1;
  min-width: 0;
}

.host-card-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}

.host-drag-handle {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  cursor: grab;
  color: var(--n-text-color-3);
}

.host-drag-handle:active {
  cursor: grabbing;
}

.host-card--disabled {
  opacity: 0.72;
}

.host-card--dragging {
  opacity: 0.55;
}

.host-card--drag-over {
  outline: 2px dashed var(--n-primary-color);
  outline-offset: 2px;
}

.endpoint-card-layout {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
}

.endpoint-card-main {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.endpoint-card-name {
  flex: 0 1 180px;
  min-width: 96px;
}

.endpoint-card-path {
  flex: 1;
  min-width: 0;
}

.endpoint-card-status {
  flex: 1 1 160px;
  min-width: 140px;
}

.endpoint-card-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex-shrink: 0;
}

.endpoint-card--disabled {
  opacity: 0.72;
}

@media (min-width: 768px) {
  .host-card-layout {
    flex-direction: row;
    align-items: center;
  }

  .host-card-main {
    flex: 1;
  }

  .host-card-actions {
    flex-shrink: 0;
  }
}
</style>
