<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CreateOutline, TrashOutline } from '@vicons/ionicons5'
import { AppToolbarButton } from '@app-toolbar'
import PageLayout from '../components/base/PageLayout.vue'
import { deleteService, fetchLatestCheckResults, formatPayloadErrors, updateService } from '../api/services'
import { usePermissionsState } from '../composables/usePermissions'
import { usePwaMode } from '../composables/usePwaMode'
import type { CheckResult, CheckStatus, Service, ServiceStatus } from '../types/services'
import { isServiceAlertsMuted } from '../types/services'
import type { useGroups } from '../composables/useGroups'
import type { useServices } from '../composables/useServices'
import { formatDate } from '../utils/formatDate'

const route = useRoute()
const router = useRouter()
const { services, details, loadService, loadingDetail, refresh } =
  inject<ReturnType<typeof useServices>>('services')!
const { groups } = inject<ReturnType<typeof useGroups>>('groups')!
const { isPwa } = usePwaMode()
const { loaded, canViewServices } = usePermissionsState()

const deleting = ref(false)
const showDeleteModal = ref(false)
const deleteError = ref<string | null>(null)
const loadError = ref<string | null>(null)
const muteLoading = ref(false)
const muteError = ref<string | null>(null)
const checkResults = ref<CheckResult[]>([])
const checksError = ref<string | null>(null)

let loadChecksSeq = 0

const serviceId = computed(() => route.params.id as string)

const service = computed(() => details.value[serviceId.value] ?? null)
const listItem = computed(() => services.value.find((s) => s.id === serviceId.value) ?? null)
const lastCheckAt = computed(() => service.value?.state?.last_check_at ?? null)

const failedChecks = computed(() => {
  const latestRunId = checkResults.value[0]?.check_run_id
  if (!latestRunId) return []
  return checkResults.value.filter((result) => result.check_run_id === latestRunId && result.status !== 'OK')
})

const serviceGroup = computed(() => {
  const svc = service.value ?? listItem.value
  if (!svc) return null
  if (svc.group) return svc.group
  if (!svc.group_id) return null
  return groups.value.find((group) => group.id === svc.group_id) ?? null
})

watch(
  [serviceId, canViewServices],
  async ([id, allowed]) => {
    if (!allowed) return
    loadError.value = null
    try {
      await loadService(id)
    } catch (e) {
      loadError.value = e instanceof Error ? e.message : 'Ошибка загрузки сервиса'
    }
  },
  { immediate: true },
)

watch(
  [serviceId, lastCheckAt],
  async ([id]) => {
    if (!service.value) {
      checkResults.value = []
      checksError.value = null
      return
    }
    await loadCheckResults(id)
  },
  { immediate: true },
)

async function loadCheckResults(id: string) {
  const seq = ++loadChecksSeq
  checksError.value = null
  try {
    const results = await fetchLatestCheckResults(id)
    if (seq !== loadChecksSeq) return
    checkResults.value = results
  } catch (e) {
    if (seq !== loadChecksSeq) return
    checkResults.value = []
    checksError.value = e instanceof Error ? e.message : 'Ошибка загрузки результатов проверки'
  }
}

function serviceStatus(svc: Service): ServiceStatus {
  if (!svc.enabled) return 'DOWN'
  return svc.state?.status ?? 'UNKNOWN'
}

function statusTagType(status: ServiceStatus): 'success' | 'error' | 'warning' | 'default' {
  if (status === 'HEALTHY') return 'success'
  if (status === 'DOWN') return 'error'
  if (status === 'DEGRADED') return 'warning'
  return 'default'
}

function statusLabel(status: ServiceStatus) {
  if (status === 'HEALTHY') return 'Активен'
  if (status === 'DOWN') return 'Недоступен'
  if (status === 'DEGRADED') return 'Деградация'
  return 'Неизвестно'
}

function checkStatusTagType(status: CheckStatus): 'error' | 'warning' | 'default' {
  if (status === 'TIMEOUT') return 'warning'
  if (status === 'ERROR') return 'error'
  return 'default'
}

function checkStatusLabel(status: CheckStatus) {
  if (status === 'TIMEOUT') return 'Таймаут'
  if (status === 'ERROR') return 'Ошибка'
  return status
}

function enabledLabel(enabled: boolean) {
  return enabled ? 'Включён' : 'Отключён'
}

const sortedHosts = computed(() => {
  if (!service.value) return []
  return [...service.value.hosts].sort((a, b) => a.sort_order - b.sort_order)
})

function joinUrl(base: string, path: string) {
  const normalizedBase = base.replace(/\/+$/, '')
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${normalizedBase}${normalizedPath}`
}

function activeUrl(svc: Service): string | null {
  const state = svc.state
  if (!state?.active_host_id || !state.active_endpoint_id) return null

  const host = svc.hosts.find((h) => h.id === state.active_host_id)
  const endpoint = svc.endpoints.find((e) => e.id === state.active_endpoint_id)
  if (!host || !endpoint) return null

  return joinUrl(host.value, endpoint.path)
}

function openDelete() {
  deleteError.value = null
  showDeleteModal.value = true
}

function onDeleteModalShowUpdate(value: boolean) {
  if (deleting.value) {
    showDeleteModal.value = true
    return
  }
  showDeleteModal.value = value
}

function closeDelete() {
  onDeleteModalShowUpdate(false)
}

async function onConfirmDelete() {
  if (!service.value || deleting.value) return

  deleting.value = true
  deleteError.value = null

  try {
    const result = await deleteService(service.value.id)
    if (result.errors.length) {
      throw new Error(formatPayloadErrors(result.errors))
    }
    if (!result.success) {
      throw new Error('Не удалось удалить сервис')
    }
    showDeleteModal.value = false
    await refresh()
    await router.push('/services')
  } catch (e) {
    deleteError.value = e instanceof Error ? e.message : 'Ошибка удаления'
  } finally {
    deleting.value = false
  }
}

function openEditPage() {
  router.push(`/services/${serviceId.value}/edit`)
}

const alertsMuted = computed(() => (service.value ? isServiceAlertsMuted(service.value) : false))

async function onMuteToggle(value: boolean) {
  if (!service.value || muteLoading.value) return
  muteLoading.value = true
  muteError.value = null
  try {
    const result = await updateService({ id: service.value.id, alerts_muted: value })
    if (result.errors.length) {
      throw new Error(formatPayloadErrors(result.errors))
    }
    await loadService(service.value.id)
  } catch (e) {
    muteError.value = e instanceof Error ? e.message : 'Ошибка изменения уведомлений'
  } finally {
    muteLoading.value = false
  }
}
</script>

<template>
  <AccessDenied v-if="loaded && !canViewServices" />
  <PageLayout v-else>
    <template #header>
      <n-space align="center" class="service-detail-header__title">
        <n-h1 class="service-detail-header__name">
          {{ service?.name ?? listItem?.name ?? 'Сервис' }}
        </n-h1>
        <n-tag v-if="alertsMuted" type="warning" size="small">уведомления выключены</n-tag>
      </n-space>
    </template>

    <template v-if="service && !isPwa" #actions>
      <AppToolbarButton
        aria-label="Редактировать"
        title="Редактировать"
        @click="openEditPage"
      >
        <template #icon>
          <n-icon><CreateOutline /></n-icon>
        </template>
      </AppToolbarButton>
      <AppToolbarButton
        type="error"
        :loading="deleting"
        aria-label="Удалить"
        title="Удалить"
        @click="openDelete"
      >
        <template #icon>
          <n-icon><TrashOutline /></n-icon>
        </template>
      </AppToolbarButton>
    </template>

    <n-alert v-if="deleteError || loadError || muteError" type="error" style="margin-bottom: 16px">
      {{ deleteError ?? loadError ?? muteError }}
    </n-alert>

    <n-spin v-if="loadingDetail && !service" style="width: 100%; padding: 48px 0">
      <template #description>Загрузка сервиса…</template>
    </n-spin>

    <template v-else-if="service">
      <n-card title="Статус">
        <n-descriptions :column="1" label-placement="left" bordered>
          <n-descriptions-item label="Состояние">
            <n-tag :type="service.enabled ? statusTagType(serviceStatus(service)) : 'default'" size="small">
              {{ service.enabled ? statusLabel(serviceStatus(service)) : 'Отключён' }}
            </n-tag>
          </n-descriptions-item>
          <n-descriptions-item label="Последняя проверка">
            {{ formatDate(service.state?.last_check_at) }}
          </n-descriptions-item>
          <n-descriptions-item label="Последний успех">
            {{ formatDate(service.state?.last_success_at) }}
          </n-descriptions-item>
          <n-descriptions-item label="Время последней ошибки">
            {{ formatDate(service.state?.last_failure_at) }}
          </n-descriptions-item>
          <n-descriptions-item v-if="service.state?.consecutive_failures" label="Ошибок подряд">
            {{ service.state.consecutive_failures }}
          </n-descriptions-item>
          <n-descriptions-item v-if="activeUrl(service)" label="Активный URL">
            <n-text class="mono">{{ activeUrl(service) }}</n-text>
          </n-descriptions-item>
        </n-descriptions>
      </n-card>

      <n-alert v-if="checksError" type="error" style="margin-top: 16px">
        {{ checksError }}
      </n-alert>

      <n-card v-if="failedChecks.length" title="Ошибки проверки" style="margin-top: 16px">
        <n-table :bordered="true" :single-line="false" class="entity-table checks-table">
          <thead>
            <tr>
              <th>URL</th>
              <th class="entity-table__status">Состояние</th>
              <th class="checks-table__error">Ошибка</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="check in failedChecks" :key="check.id">
              <td>
                <n-text class="mono">{{ check.url }}</n-text>
              </td>
              <td class="entity-table__status">
                <n-tag :type="checkStatusTagType(check.status)" size="small">
                  {{ checkStatusLabel(check.status) }}
                </n-tag>
              </td>
              <td class="checks-table__error">
                <n-text type="error">{{ check.error_message || '—' }}</n-text>
              </td>
            </tr>
          </tbody>
        </n-table>
      </n-card>

      <n-card title="Настройки мониторинга" style="margin-top: 16px">
        <n-descriptions :column="1" label-placement="left" bordered>
          <n-descriptions-item label="Описание">
            {{ service.description || '—' }}
          </n-descriptions-item>
          <n-descriptions-item v-if="serviceGroup" label="Группа">
            <n-button
              text
              type="primary"
              @click="router.push({ path: '/services', query: { group: serviceGroup.id } })"
            >
              {{ serviceGroup.name }}
            </n-button>
          </n-descriptions-item>
          <n-descriptions-item label="Мониторинг">
            {{ service.enabled ? 'Включён' : 'Отключён' }}
          </n-descriptions-item>
          <n-descriptions-item label="Интервал опроса">
            {{ service.poll_interval_sec }} с
          </n-descriptions-item>
          <n-descriptions-item label="Таймаут ping">
            {{ service.ping_timeout_ms }} мс
          </n-descriptions-item>
        </n-descriptions>
      </n-card>

      <n-card title="Уведомления" style="margin-top: 16px">
        <n-space vertical :size="12">
          <n-space align="center" justify="space-between">
            <n-text>Отключить уведомления</n-text>
            <n-switch
              :value="service.alerts_muted"
              :loading="muteLoading"
              @update:value="onMuteToggle"
            />
          </n-space>
          <n-descriptions :column="1" label-placement="left" bordered>
            <n-descriptions-item label="Mute до">
              {{ formatDate(service.alerts_muted_until) }}
            </n-descriptions-item>
            <n-descriptions-item label="Порог ошибок подряд">
              {{ service.alert_after_failures ?? 1 }}
            </n-descriptions-item>
          </n-descriptions>
        </n-space>
      </n-card>

      <n-card title="Хосты" style="margin-top: 16px">
        <n-empty v-if="!sortedHosts.length" description="Хосты не настроены" />
        <n-table v-else :bordered="true" :single-line="false" class="entity-table">
          <thead>
            <tr>
              <th>Адрес</th>
              <th class="entity-table__status">Состояние</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="host in sortedHosts" :key="host.id">
              <td>
                <n-text class="mono">{{ host.value }}</n-text>
              </td>
              <td class="entity-table__status">
                <n-tag :type="host.enabled ? 'success' : 'default'" size="small">
                  {{ enabledLabel(host.enabled) }}
                </n-tag>
              </td>
            </tr>
          </tbody>
        </n-table>
      </n-card>

      <n-card title="Эндпоинты" style="margin-top: 16px">
        <n-empty v-if="!service.endpoints.length" description="Эндпоинты не настроены" />
        <n-table v-else :bordered="true" :single-line="false" class="entity-table">
          <thead>
            <tr>
              <th class="entity-table__name">Имя</th>
              <th>Путь</th>
              <th class="entity-table__code">Коды ответов</th>
              <th class="entity-table__status">Состояние</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="endpoint in service.endpoints" :key="endpoint.id">
              <td class="entity-table__name">{{ endpoint.name }}</td>
              <td>
                <n-text class="mono">{{ endpoint.path }}</n-text>
              </td>
              <td class="entity-table__code">
                <n-text class="mono">{{
                  (endpoint.expected_http_status_codes ?? [200]).join(', ')
                }}</n-text>
              </td>
              <td class="entity-table__status">
                <n-tag :type="endpoint.enabled ? 'success' : 'default'" size="small">
                  {{ enabledLabel(endpoint.enabled) }}
                </n-tag>
              </td>
            </tr>
          </tbody>
        </n-table>
      </n-card>
    </template>

    <n-empty v-else-if="!loadingDetail" description="Сервис не найден.">
      <template #extra>
        <n-button @click="router.push('/services')">К списку сервисов</n-button>
      </template>
    </n-empty>

    <n-modal
      :show="showDeleteModal"
      preset="card"
      title="Удаление сервиса"
      :bordered="false"
      :mask-closable="!deleting"
      :closable="!deleting"
      to="body"
      style="width: 480px; max-width: calc(100vw - 32px)"
      @update:show="onDeleteModalShowUpdate"
    >
      <n-text>
        Удалить сервис «{{ service?.name }}»?
      </n-text>
      <n-alert v-if="deleteError" type="error" style="margin-top: 12px">
        {{ deleteError }}
      </n-alert>
      <template #footer>
        <n-space justify="end">
          <n-button :disabled="deleting" @click="closeDelete">Отмена</n-button>
          <n-button type="error" :loading="deleting" @click="onConfirmDelete">
            Удалить
          </n-button>
        </n-space>
      </template>
    </n-modal>
  </PageLayout>
</template>

<style scoped>
.service-detail-header__title {
  min-width: 0;
}

.service-detail-header__name {
  margin: 0;
  min-width: 0;
}

.entity-table {
  width: 100%;
  table-layout: fixed;
}

.entity-table :deep(th),
.entity-table :deep(td) {
  vertical-align: middle;
}

.entity-table :deep(th.entity-table__code) {
  white-space: normal;
  line-height: 1.25;
}

.entity-table :deep(td:not(.entity-table__status):not(.entity-table__code):not(.checks-table__error)) {
  word-break: break-all;
}

.checks-table__error {
  width: 40%;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.entity-table__name {
  width: 20%;
}

.entity-table__code {
  width: 28%;
  white-space: normal;
  overflow-wrap: break-word;
  word-break: normal;
  line-height: 1.4;
}

.entity-table__code :deep(.n-text) {
  white-space: normal;
}

.entity-table__status {
  width: 22%;
  text-align: left;
  white-space: nowrap;
}

@media (max-width: 768px) {
  .service-detail-header__name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
