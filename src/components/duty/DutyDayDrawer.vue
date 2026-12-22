<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { format, parseISO, startOfWeek, addDays } from 'date-fns'
import type { useDuty } from '../../composables/useDuty'
import { useMobileLayout } from '../../composables/useMobileLayout'
import { fallbackError } from '../../i18n'
import { dateFnsLocale, dateTimePickerFormat } from '../../i18n/dates'
import type { DutyDay, DutyMember, DutyMemberRole } from '../../types/duty'
import { DUTY_ROLES, dutyRoleLabel, shortDutyName, telegramHandle } from '../../types/duty'

const props = defineProps<{
  show: boolean
  day: DutyDay | null
  members: DutyMember[]
  canMutate: boolean
  preferWeek?: boolean
}>()

const emit = defineEmits<{
  'update:show': [value: boolean]
  changed: []
}>()

const {
  setDuty,
  setDutyWeek,
  clearDuty,
  clearDutyWeek,
  swapDuties,
  setVacation,
  clearVacation,
  setHoliday,
  clearHoliday,
} = inject<ReturnType<typeof useDuty>>('duty')!

const { t } = useI18n()
const { isMobile } = useMobileLayout()
const datePickerFormat = computed(() => dateTimePickerFormat().replace(' HH:mm', ''))
const drawerWidth = computed(() => (isMobile.value ? '100%' : 420))

const saving = ref(false)
const formError = ref<string | null>(null)
const holidayName = ref('')
const holidayOn = ref(false)
const applyToWeek = ref(false)
const swapDate = ref<number | null>(null)
const vacationMemberId = ref<string | null>(null)
const vacationRange = ref<[number, number] | null>(null)
const roleValue = ref<Record<DutyMemberRole, string | null>>({
  DEV: null,
  QA: null,
})

const title = computed(() => {
  if (!props.day) return t('duty.day')
  const parsed = parseISO(props.day.date)
  return format(parsed, 'd MMMM yyyy, EEEE', { locale: dateFnsLocale() })
})

const weekLabel = computed(() => {
  if (!props.day) return ''
  const monday = startOfWeek(parseISO(props.day.date), { weekStartsOn: 1 })
  const friday = addDays(monday, 4)
  const locale = dateFnsLocale()
  return `${format(monday, 'd MMM', { locale })} — ${format(friday, 'd MMM', { locale })}`
})

function defaultHolidayName() {
  return t('duty.holiday')
}

const enabledMembers = computed(() => props.members.filter((member) => member.enabled))

function memberOptions(role: DutyMemberRole) {
  return enabledMembers.value
    .filter((member) => member.role === role)
    .map((member) => ({
      label: `${shortDutyName(member.display_name)}${telegramHandle(member.telegram_username) ? ` ${telegramHandle(member.telegram_username)}` : ''}`,
      value: member.id,
    }))
}

const vacationOptions = computed(() =>
  enabledMembers.value.map((member) => ({
    label: `${shortDutyName(member.display_name)} · ${dutyRoleLabel(member.role)}`,
    value: member.id,
  })),
)

watch(
  () => [props.show, props.day] as const,
  ([open, day]) => {
    if (!open || !day) return
    formError.value = null
    applyToWeek.value = Boolean(props.preferWeek)
    holidayOn.value = day.is_holiday
    holidayName.value = day.holiday_name || defaultHolidayName()
    swapDate.value = null
    vacationMemberId.value = null
    vacationRange.value = [parseISO(day.date).getTime(), parseISO(day.date).getTime()]
    roleValue.value = {
      DEV: day.assignments.find((item) => item.role === 'DEV')?.member.id ?? null,
      QA: day.assignments.find((item) => item.role === 'QA')?.member.id ?? null,
    }
  },
)

function close() {
  if (saving.value) return
  emit('update:show', false)
}

function toDateString(value: number): string {
  return format(new Date(value), 'yyyy-MM-dd')
}

async function run(action: () => Promise<unknown>): Promise<boolean> {
  if (!props.day || saving.value) return false
  saving.value = true
  formError.value = null
  try {
    await action()
    emit('changed')
    return true
  } catch (e) {
    formError.value = fallbackError(e, 'duty.saveError')
    return false
  } finally {
    saving.value = false
  }
}

async function onRoleChange(role: DutyMemberRole, memberId: string | null) {
  if (!props.day || !props.canMutate) return
  const previous = props.day.assignments.find((item) => item.role === role)?.member.id ?? null
  if ((memberId ?? null) === previous) return
  const ok = await run(async () => {
    if (applyToWeek.value) {
      if (!memberId) {
        await clearDutyWeek({ date: props.day!.date, role })
        return
      }
      await setDutyWeek({ date: props.day!.date, member_id: memberId })
      return
    }
    if (!memberId) {
      await clearDuty({ date: props.day!.date, role })
      return
    }
    await setDuty({ date: props.day!.date, member_id: memberId })
  })
  roleValue.value = {
    ...roleValue.value,
    [role]: ok ? memberId : previous,
  }
}

async function onHolidayToggle(value: boolean) {
  if (!props.day || !props.canMutate) return
  const previous = holidayOn.value
  holidayOn.value = value
  const ok = await run(async () => {
    if (value) {
      await setHoliday({ date: props.day!.date, name: holidayName.value.trim() || defaultHolidayName() })
      return
    }
    await clearHoliday(props.day!.date)
  })
  if (!ok) {
    holidayOn.value = previous
  }
}

async function onSaveHolidayName() {
  if (!props.day || !props.canMutate || !holidayOn.value) return
  await run(async () => {
    await setHoliday({ date: props.day!.date, name: holidayName.value.trim() || defaultHolidayName() })
  })
}

async function onAddVacation() {
  if (!props.day || !vacationMemberId.value || !vacationRange.value) return
  const [fromTs, toTs] = vacationRange.value
  await run(async () => {
    await setVacation({
      member_id: vacationMemberId.value!,
      from: toDateString(fromTs),
      to: toDateString(toTs),
    })
    vacationMemberId.value = null
  })
}

async function onClearVacation(member: DutyMember) {
  if (!props.day) return
  await run(async () => {
    await clearVacation({
      member_id: member.id,
      from: props.day!.date,
      to: props.day!.date,
    })
  })
}

async function onSwap() {
  if (!props.day || swapDate.value == null) return
  const dateB = toDateString(swapDate.value)
  if (dateB === props.day.date) {
    formError.value = t('duty.pickOtherDate')
    return
  }
  await run(async () => {
    await swapDuties({ date_a: props.day!.date, date_b: dateB })
  })
}
</script>

<template>
  <n-drawer
    :show="show"
    :width="drawerWidth"
    placement="right"
    to="body"
    @update:show="emit('update:show', $event)"
  >
    <n-drawer-content :title="title" closable>
      <n-space v-if="day" vertical :size="16">
        <n-alert v-if="formError" type="error">{{ formError }}</n-alert>

        <n-space :size="8">
          <n-tag v-if="day.is_weekend" size="small">{{ $t('duty.weekend') }}</n-tag>
          <n-tag v-if="day.is_holiday" type="error" size="small">
            {{ day.holiday_name || $t('duty.holiday') }}
          </n-tag>
        </n-space>

        <div>
          <n-space justify="space-between" align="center">
            <n-text strong>{{ $t('duty.onDuty') }}</n-text>
            <n-space v-if="canMutate" align="center" :size="8">
              <n-text depth="3">{{ $t('duty.forWeek') }}</n-text>
              <n-switch v-model:value="applyToWeek" :disabled="saving" />
            </n-space>
          </n-space>
          <n-text v-if="applyToWeek" depth="3" style="display: block; margin-top: 6px">
            {{ $t('duty.assignHint', { range: weekLabel }) }}
          </n-text>
          <n-space vertical :size="12" style="margin-top: 8px">
            <n-form-item v-for="role in DUTY_ROLES" :key="role" :label="dutyRoleLabel(role)">
              <n-select
                :value="roleValue[role]"
                :options="memberOptions(role)"
                clearable
                :placeholder="$t('duty.unassigned')"
                :disabled="!canMutate || saving"
                @update:value="(value: string | null) => onRoleChange(role, value)"
              />
            </n-form-item>
          </n-space>
        </div>

        <n-divider style="margin: 0" />

        <div>
          <n-text strong>{{ $t('duty.timeOff') }}</n-text>
          <n-empty
            v-if="!day.vacations.length"
            :description="$t('duty.noVacations')"
            style="padding: 12px 0"
          />
          <n-space v-else vertical :size="8" style="margin-top: 8px">
            <n-space
              v-for="member in day.vacations"
              :key="member.id"
              justify="space-between"
              align="center"
            >
              <n-text>
                {{ shortDutyName(member.display_name) }}
                <n-text depth="3">· {{ dutyRoleLabel(member.role) }}</n-text>
              </n-text>
              <n-button
                v-if="canMutate"
                size="tiny"
                quaternary
                type="error"
                :disabled="saving"
                @click="onClearVacation(member)"
              >
                {{ $t('duty.clear') }}
              </n-button>
            </n-space>
          </n-space>

          <n-space v-if="canMutate" vertical :size="8" style="margin-top: 12px">
            <n-select
              v-model:value="vacationMemberId"
              :options="vacationOptions"
              clearable
              :placeholder="$t('duty.person')"
              :disabled="saving"
            />
            <n-date-picker
              v-model:value="vacationRange"
              type="daterange"
              :format="datePickerFormat"
              :disabled="saving"
              style="width: 100%"
            />
            <n-button
              :disabled="!vacationMemberId || !vacationRange || saving"
              :loading="saving"
              @click="onAddVacation"
            >
              {{ $t('duty.addVacation') }}
            </n-button>
          </n-space>
        </div>

        <n-divider style="margin: 0" />

        <div>
          <n-space justify="space-between" align="center">
            <n-text strong>{{ $t('duty.holiday') }}</n-text>
            <n-switch
              :value="holidayOn"
              :disabled="!canMutate || saving"
              @update:value="onHolidayToggle"
            />
          </n-space>
          <n-input
            v-if="holidayOn"
            v-model:value="holidayName"
            :placeholder="$t('duty.holidayName')"
            :disabled="!canMutate || saving"
            style="margin-top: 8px"
            @blur="onSaveHolidayName"
          />
        </div>

        <n-divider v-if="canMutate" style="margin: 0" />

        <div v-if="canMutate">
          <n-text strong>{{ $t('duty.swap') }}</n-text>
          <n-space vertical :size="8" style="margin-top: 8px">
            <n-date-picker
              v-model:value="swapDate"
              type="date"
              :format="datePickerFormat"
              :disabled="saving"
              style="width: 100%"
            />
            <n-button :disabled="swapDate == null || saving" :loading="saving" @click="onSwap">
              {{ $t('duty.swapWithDate') }}
            </n-button>
          </n-space>
        </div>
      </n-space>

      <template #footer>
        <n-button @click="close">{{ $t('common.close') }}</n-button>
      </template>
    </n-drawer-content>
  </n-drawer>
</template>
