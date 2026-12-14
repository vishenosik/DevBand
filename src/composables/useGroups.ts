import { onMounted, ref } from 'vue'
import {
  createServiceGroup,
  deleteServiceGroup,
  fetchServiceGroup,
  fetchServiceGroups,
  formatPayloadErrors,
  updateServiceGroup,
} from '../api/groups'
import type {
  CreateServiceGroupInput,
  ServiceGroup,
  UpdateServiceGroupInput,
} from '../types/services'

export function useGroups() {
  const groups = ref<ServiceGroup[]>([])
  const loading = ref(true)
  const error = ref<string | null>(null)

  function upsertGroup(group: ServiceGroup) {
    const idx = groups.value.findIndex((item) => item.id === group.id)
    if (idx >= 0) {
      const next = groups.value.slice()
      next[idx] = group
      groups.value = next
    } else {
      groups.value = [...groups.value, group]
    }
  }

  async function refresh() {
    try {
      groups.value = await fetchServiceGroups()
      error.value = null
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Не удалось загрузить группы'
      console.error('Failed to load service groups', err)
    } finally {
      loading.value = false
    }
  }

  async function loadGroup(id: string): Promise<ServiceGroup | null> {
    const cached = groups.value.find((group) => group.id === id)
    if (cached) return cached

    try {
      const group = await fetchServiceGroup(id)
      if (group) upsertGroup(group)
      return group
    } catch (err) {
      console.error('Failed to load service group', err)
      throw err
    }
  }

  function removeGroup(id: string) {
    groups.value = groups.value.filter((group) => group.id !== id)
  }

  async function createGroup(input: CreateServiceGroupInput): Promise<ServiceGroup> {
    const result = await createServiceGroup(input)
    if (result.errors.length) {
      throw new Error(formatPayloadErrors(result.errors))
    }
    if (!result.group) {
      throw new Error('Группа не была создана')
    }
    upsertGroup(result.group)
    error.value = null
    await refresh()
    return result.group
  }

  async function updateGroup(input: UpdateServiceGroupInput): Promise<ServiceGroup> {
    const result = await updateServiceGroup(input)
    if (result.errors.length) {
      throw new Error(formatPayloadErrors(result.errors))
    }
    if (!result.group) {
      throw new Error('Группа не была обновлена')
    }
    upsertGroup(result.group)
    error.value = null
    return result.group
  }

  async function deleteGroup(id: string): Promise<void> {
    const result = await deleteServiceGroup(id)
    if (result.errors.length) {
      throw new Error(formatPayloadErrors(result.errors))
    }
    if (!result.success) {
      throw new Error('Не удалось удалить группу')
    }
    removeGroup(id)
    error.value = null
  }

  onMounted(() => {
    void refresh()
  })

  return {
    groups,
    loading,
    error,
    refresh,
    loadGroup,
    createGroup,
    updateGroup,
    deleteGroup,
  }
}
