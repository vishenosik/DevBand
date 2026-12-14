<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import { CreateOutline, TrashOutline } from '@vicons/ionicons5'
import { AppToolbarButton } from '@app-toolbar'
import PageLayout from '../components/base/PageLayout.vue'
import GroupFormModal from '../components/services/GroupFormModal.vue'
import { useMobileLayout } from '../composables/useMobileLayout'
import { usePwaMode } from '../composables/usePwaMode'
import type { ServiceGroup } from '../types/services'
import type { useGroups } from '../composables/useGroups'
import type { useServices } from '../composables/useServices'

const { groups, loading, error, deleteGroup } = inject<ReturnType<typeof useGroups>>('groups')!
const { services, refresh: refreshServices } = inject<ReturnType<typeof useServices>>('services')!
const { isPwa } = usePwaMode()
const { isMobile } = useMobileLayout()

const showGroupModal = ref(false)
const editingGroup = ref<ServiceGroup | null>(null)
const showDeleteModal = ref(false)
const deletingGroup = ref<ServiceGroup | null>(null)
const deletingId = ref<string | null>(null)
const actionError = ref<string | null>(null)

const canMutate = computed(() => !isPwa.value && !isMobile.value)
const hasGroups = computed(() => groups.value.length > 0)

const rows = computed(() =>
  [...groups.value]
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'))
    .map((group) => ({
      group,
      serviceCount: services.value.filter((service) => service.group_id === group.id).length,
    })),
)

function serviceCountLabel(count: number) {
  const abs = Math.abs(count) % 100
  const digit = abs % 10
  if (abs > 10 && abs < 20) return `${count} сервисов`
  if (digit === 1) return `${count} сервис`
  if (digit > 1 && digit < 5) return `${count} сервиса`
  return `${count} сервисов`
}

function openCreate() {
  editingGroup.value = null
  actionError.value = null
  showGroupModal.value = true
}

function openEdit(group: ServiceGroup) {
  editingGroup.value = group
  actionError.value = null
  showGroupModal.value = true
}

function onModalShowUpdate(value: boolean) {
  showGroupModal.value = value
  if (!value) editingGroup.value = null
}

function openDelete(group: ServiceGroup) {
  deletingGroup.value = group
  actionError.value = null
  showDeleteModal.value = true
}

function onDeleteModalShowUpdate(value: boolean) {
  if (deletingId.value) {
    showDeleteModal.value = true
    return
  }
  showDeleteModal.value = value
  if (!value) deletingGroup.value = null
}

function closeDelete() {
  onDeleteModalShowUpdate(false)
}

async function onGroupSaved() {
  actionError.value = null
  await refreshServices()
}

async function onConfirmDelete() {
  const group = deletingGroup.value
  if (!group || deletingId.value) return

  deletingId.value = group.id
  actionError.value = null

  try {
    await deleteGroup(group.id)
    showDeleteModal.value = false
    deletingGroup.value = null
    await refreshServices()
  } catch (e) {
    actionError.value = e instanceof Error ? e.message : 'Ошибка удаления группы'
  } finally {
    deletingId.value = null
  }
}
</script>

<template>
  <PageLayout>
    <template #header>
      <n-h1 style="margin: 0">Группы</n-h1>
    </template>

    <template v-if="canMutate" #actions>
      <AppToolbarButton
        aria-label="Новая группа"
        title="Новая группа"
        @click="openCreate"
      >
        <template #icon>
          <n-icon><CreateOutline /></n-icon>
        </template>
      </AppToolbarButton>
    </template>

    <n-alert v-if="actionError || error" type="error" style="margin-bottom: 16px">
      {{ actionError ?? error }}
    </n-alert>

    <n-spin v-if="loading && !hasGroups" style="width: 100%; padding: 48px 0">
      <template #description>Загрузка групп…</template>
    </n-spin>

    <div v-else-if="rows.length" class="group-list">
      <n-card v-for="row in rows" :key="row.group.id" class="group-card">
        <div class="group-card__body">
          <div class="group-card__info">
            <div class="group-card__title">
              <span class="group-card__name">{{ row.group.name }}</span>
              <n-text depth="3">{{ serviceCountLabel(row.serviceCount) }}</n-text>
            </div>
            <n-text v-if="row.group.description" depth="3" class="group-card__description">
              {{ row.group.description }}
            </n-text>
          </div>
          <n-space v-if="canMutate" :size="8" class="group-card__actions">
            <n-button
              circle
              aria-label="Изменить"
              title="Изменить"
              @click="openEdit(row.group)"
            >
              <template #icon>
                <n-icon><CreateOutline /></n-icon>
              </template>
            </n-button>
            <n-button
              circle
              type="error"
              ghost
              :loading="deletingId === row.group.id"
              aria-label="Удалить"
              title="Удалить"
              @click="openDelete(row.group)"
            >
              <template #icon>
                <n-icon><TrashOutline /></n-icon>
              </template>
            </n-button>
          </n-space>
        </div>
      </n-card>
    </div>

    <n-empty v-else description="Нет групп.">
      <template v-if="canMutate" #extra>
        <n-button type="primary" @click="openCreate">Новая группа</n-button>
      </template>
    </n-empty>

    <GroupFormModal
      :show="showGroupModal"
      :group="editingGroup"
      @update:show="onModalShowUpdate"
      @created="onGroupSaved"
      @updated="onGroupSaved"
    />

    <n-modal
      :show="showDeleteModal"
      preset="card"
      title="Удаление группы"
      :bordered="false"
      :mask-closable="!deletingId"
      :closable="!deletingId"
      to="body"
      style="width: 480px; max-width: calc(100vw - 32px)"
      @update:show="onDeleteModalShowUpdate"
    >
      <n-text>
        Удалить группу «{{ deletingGroup?.name }}»? Сервисы из неё останутся без группы.
      </n-text>
      <n-alert v-if="actionError" type="error" style="margin-top: 12px">
        {{ actionError }}
      </n-alert>
      <template #footer>
        <n-space justify="end">
          <n-button :disabled="!!deletingId" @click="closeDelete">Отмена</n-button>
          <n-button type="error" :loading="!!deletingId" @click="onConfirmDelete">
            Удалить
          </n-button>
        </n-space>
      </template>
    </n-modal>
  </PageLayout>
</template>

<style scoped>
.group-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.group-card__body {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.group-card__info {
  min-width: 0;
  flex: 1 1 240px;
}

.group-card__title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}

.group-card__name {
  font-weight: 600;
  font-size: 1rem;
}

.group-card__description {
  display: block;
  margin-top: 6px;
}

.group-card__actions {
  flex: 0 0 auto;
  margin-left: auto;
}

@media (max-width: 639px) {
  .group-card__actions {
    margin-left: 0;
  }
}
</style>
