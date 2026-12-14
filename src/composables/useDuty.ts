import { onMounted, ref } from 'vue'
import {
  clearDuty as clearDutyRequest,
  clearDutyWeek as clearDutyWeekRequest,
  clearHoliday as clearHolidayRequest,
  clearVacation as clearVacationRequest,
  createDutyMember as createDutyMemberRequest,
  deleteDutyMember as deleteDutyMemberRequest,
  fetchDutyMembers,
  fetchDutyToday,
  formatPayloadErrors,
  setDuty as setDutyRequest,
  setDutyWeek as setDutyWeekRequest,
  setHoliday as setHolidayRequest,
  setVacation as setVacationRequest,
  swapDuties as swapDutiesRequest,
  updateDutyMember as updateDutyMemberRequest,
} from '../api/duty'
import type {
  ClearDutyInput,
  ClearDutyWeekInput,
  ClearVacationInput,
  CreateDutyMemberInput,
  DutyMember,
  DutyToday,
  SetDutyInput,
  SetDutyWeekInput,
  SetHolidayInput,
  SetVacationInput,
  SwapDutiesInput,
  UpdateDutyMemberInput,
} from '../types/duty'

async function withRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn()
    } catch (err) {
      lastError = err
      if (i < attempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, 300 * (i + 1)))
      }
    }
  }
  throw lastError
}

export function useDuty() {
  const members = ref<DutyMember[]>([])
  const today = ref<DutyToday | null>(null)
  const loading = ref(true)
  const error = ref<string | null>(null)

  function upsertMember(member: DutyMember) {
    const idx = members.value.findIndex((item) => item.id === member.id)
    if (idx >= 0) {
      const next = members.value.slice()
      next[idx] = member
      members.value = next
      return
    }
    members.value = [...members.value, member]
  }

  async function refreshMembers() {
    members.value = await withRetry(fetchDutyMembers)
  }

  async function refreshToday() {
    today.value = await fetchDutyToday()
  }

  async function refresh() {
    loading.value = true
    try {
      const [nextMembers, nextToday] = await withRetry(() =>
        Promise.all([fetchDutyMembers(), fetchDutyToday()]),
      )
      members.value = nextMembers
      today.value = nextToday
      error.value = null
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Не удалось загрузить график дежурств'
      console.error('Failed to load duty schedule', err)
    } finally {
      loading.value = false
    }
  }

  async function createMember(input: CreateDutyMemberInput): Promise<DutyMember> {
    const result = await createDutyMemberRequest(input)
    if (result.errors.length) {
      throw new Error(formatPayloadErrors(result.errors))
    }
    if (!result.member) {
      throw new Error('Сотрудник не был создан')
    }
    upsertMember(result.member)
    error.value = null
    return result.member
  }

  async function updateMember(input: UpdateDutyMemberInput): Promise<DutyMember> {
    const result = await updateDutyMemberRequest(input)
    if (result.errors.length) {
      throw new Error(formatPayloadErrors(result.errors))
    }
    if (!result.member) {
      throw new Error('Сотрудник не был обновлён')
    }
    upsertMember(result.member)
    error.value = null
    await refreshToday()
    return result.member
  }

  async function deleteMember(id: string): Promise<void> {
    const result = await deleteDutyMemberRequest(id)
    if (result.errors.length) {
      throw new Error(formatPayloadErrors(result.errors))
    }
    if (!result.success) {
      throw new Error('Не удалось удалить сотрудника')
    }
    members.value = members.value.filter((item) => item.id !== id)
    error.value = null
    await refreshToday()
  }

  async function setDuty(input: SetDutyInput) {
    const result = await setDutyRequest(input)
    if (result.errors.length) {
      throw new Error(formatPayloadErrors(result.errors))
    }
    if (!result.day) {
      throw new Error('Не удалось назначить дежурство')
    }
    error.value = null
    await refreshToday()
    return result.day
  }

  async function clearDuty(input: ClearDutyInput) {
    const result = await clearDutyRequest(input)
    if (result.errors.length) {
      throw new Error(formatPayloadErrors(result.errors))
    }
    if (!result.day) {
      throw new Error('Не удалось снять дежурство')
    }
    error.value = null
    await refreshToday()
    return result.day
  }

  async function setDutyWeek(input: SetDutyWeekInput) {
    const result = await setDutyWeekRequest(input)
    if (result.errors.length) {
      throw new Error(formatPayloadErrors(result.errors))
    }
    if (!result.calendar) {
      throw new Error('Не удалось назначить дежурство на неделю')
    }
    error.value = null
    await refreshToday()
    return result.calendar
  }

  async function clearDutyWeek(input: ClearDutyWeekInput) {
    const result = await clearDutyWeekRequest(input)
    if (result.errors.length) {
      throw new Error(formatPayloadErrors(result.errors))
    }
    if (!result.calendar) {
      throw new Error('Не удалось снять дежурство на неделю')
    }
    error.value = null
    await refreshToday()
    return result.calendar
  }

  async function swapDuties(input: SwapDutiesInput) {
    const result = await swapDutiesRequest(input)
    if (result.errors.length) {
      throw new Error(formatPayloadErrors(result.errors))
    }
    if (!result.calendar) {
      throw new Error('Не удалось поменять дежурства')
    }
    error.value = null
    await refreshToday()
    return result.calendar
  }

  async function setVacation(input: SetVacationInput) {
    const result = await setVacationRequest(input)
    if (result.errors.length) {
      throw new Error(formatPayloadErrors(result.errors))
    }
    if (!result.calendar) {
      throw new Error('Не удалось сохранить отпуск')
    }
    error.value = null
    await refreshToday()
    return result.calendar
  }

  async function clearVacation(input: ClearVacationInput) {
    const result = await clearVacationRequest(input)
    if (result.errors.length) {
      throw new Error(formatPayloadErrors(result.errors))
    }
    if (!result.calendar) {
      throw new Error('Не удалось снять отпуск')
    }
    error.value = null
    await refreshToday()
    return result.calendar
  }

  async function setHoliday(input: SetHolidayInput) {
    const result = await setHolidayRequest(input)
    if (result.errors.length) {
      throw new Error(formatPayloadErrors(result.errors))
    }
    if (!result.day) {
      throw new Error('Не удалось отметить праздник')
    }
    error.value = null
    await refreshToday()
    return result.day
  }

  async function clearHoliday(date: string) {
    const result = await clearHolidayRequest(date)
    if (result.errors.length) {
      throw new Error(formatPayloadErrors(result.errors))
    }
    if (!result.day) {
      throw new Error('Не удалось снять праздник')
    }
    error.value = null
    await refreshToday()
    return result.day
  }

  onMounted(() => {
    void refresh()
  })

  return {
    members,
    today,
    loading,
    error,
    refresh,
    refreshMembers,
    refreshToday,
    createMember,
    updateMember,
    deleteMember,
    setDuty,
    setDutyWeek,
    clearDuty,
    clearDutyWeek,
    swapDuties,
    setVacation,
    clearVacation,
    setHoliday,
    clearHoliday,
  }
}
