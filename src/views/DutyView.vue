<script setup lang="ts">
import { computed, inject, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { fallbackError } from '../i18n'
import { collatorLocale, dateFnsLocale } from '../i18n/dates'
import {
  AddOutline,
  CalendarOutline,
  ChevronBackOutline,
  ChevronForwardOutline,
  CreateOutline,
  TrashOutline,
} from '@vicons/ionicons5'
import { AppToolbarButton } from '@app-toolbar'
import PageLayout from '../components/base/PageLayout.vue'
import DutyDayDrawer from '../components/duty/DutyDayDrawer.vue'
import DutyMemberFormModal from '../components/duty/DutyMemberFormModal.vue'
import { fetchDutyCalendar } from '../api/duty'
import { useMobileLayout } from '../composables/useMobileLayout'
import { usePermissionsState } from '../composables/usePermissions'
import { usePwaMode } from '../composables/usePwaMode'
import type { useDuty } from '../composables/useDuty'
import type { DutyCalendar, DutyDay, DutyMember } from '../types/duty'
import { dutyRoleLabel, shortDutyName, telegramHandle } from '../types/duty'

const { t } = useI18n()
const WEEKDAYS = computed(() => [
  t('duty.weekdays.mon'),
  t('duty.weekdays.tue'),
  t('duty.weekdays.wed'),
  t('duty.weekdays.thu'),
  t('duty.weekdays.fri'),
  t('duty.weekdays.sat'),
  t('duty.weekdays.sun'),
])

const {
  members,
  today,
  loading,
  error,
  deleteMember,
  refreshMembers,
} = inject<ReturnType<typeof useDuty>>('duty')!

const { isPwa } = usePwaMode()
const { isMobile } = useMobileLayout()
const { loaded, canViewDuty, canEditDuty } = usePermissionsState()
const canMutate = computed(() => canEditDuty.value && !isPwa.value && !isMobile.value)

const visibleMonth = ref(startOfMonth(new Date()))
const calendar = ref<DutyCalendar | null>(null)
const calendarLoading = ref(false)
const calendarError = ref<string | null>(null)
const selectedDay = ref<DutyDay | null>(null)
const showDayDrawer = ref(false)
const preferWeek = ref(false)
const showMemberModal = ref(false)
const editingMember = ref<DutyMember | null>(null)
const deletingId = ref<string | null>(null)
const actionError = ref<string | null>(null)

const monthLabel = computed(() =>
  format(visibleMonth.value, 'LLLL yyyy', { locale: dateFnsLocale() }),
)

const gridDates = computed(() => {
  const monthStart = startOfMonth(visibleMonth.value)
  const monthEnd = endOfMonth(visibleMonth.value)
  return eachDayOfInterval({
    start: startOfWeek(monthStart, { weekStartsOn: 1 }),
    end: endOfWeek(monthEnd, { weekStartsOn: 1 }),
  })
})

const weeks = computed(() => {
  const dates = gridDates.value
  const out: Date[][] = []
  for (let i = 0; i < dates.length; i += 7) {
    out.push(dates.slice(i, i + 7))
  }
  return out
})

const daysByDate = computed(() => {
  const map = new Map<string, DutyDay>()
  for (const day of calendar.value?.days ?? []) {
    map.set(day.date, day)
  }
  return map
})

const sortedMembers = computed(() => {
  const map = new Map<string, DutyMember>()
  for (const member of members.value) {
    map.set(member.id, member)
  }
  for (const member of calendar.value?.members ?? []) {
    if (!map.has(member.id)) map.set(member.id, member)
  }
  return [...map.values()].sort((a, b) => {
    if (a.role !== b.role) return a.role.localeCompare(b.role)
    return a.display_name.localeCompare(b.display_name, collatorLocale())
  })
})

const todayKey = computed(() => today.value?.date ?? format(new Date(), 'yyyy-MM-dd'))

function dateKey(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

function assignmentFor(day: DutyDay | undefined, role: 'DEV' | 'QA') {
  return day?.assignments.find((item) => item.role === role)
}

function dayOf(date: Date): DutyDay | undefined {
  return daysByDate.value.get(dateKey(date))
}

function isOffDay(date: Date): boolean {
  const day = dayOf(date)
  if (day) return day.is_weekend || day.is_holiday
  const weekday = date.getDay()
  return weekday === 0 || weekday === 6
}

async function loadCalendar() {
  calendarLoading.value = true
  calendarError.value = null
  const from = dateKey(gridDates.value[0]!)
  const to = dateKey(gridDates.value[gridDates.value.length - 1]!)
  try {
    calendar.value = await fetchDutyCalendar(from, to)
  } catch (e) {
    calendarError.value = fallbackError(e, 'duty.loadCalendarError')
  } finally {
    calendarLoading.value = false
  }
}

watch(
  [visibleMonth, canViewDuty],
  () => {
    if (!canViewDuty.value) return
    void loadCalendar()
  },
  { immediate: true },
)

watch(
  () => calendar.value?.members,
  (next) => {
    if (!next?.length || members.value.length) return
    members.value = next
  },
)

onMounted(() => {
  if (!canViewDuty.value || members.value.length) return
  void refreshMembers().catch(() => undefined)
})

function shiftMonth(delta: number) {
  visibleMonth.value = startOfMonth(addMonths(visibleMonth.value, delta))
}

function openDay(date: Date, weekMode = false) {
  preferWeek.value = weekMode
  const key = dateKey(date)
  selectedDay.value = daysByDate.value.get(key) ?? {
    date: key,
    weekday: date.getDay() === 0 ? 7 : date.getDay(),
    is_weekend: date.getDay() === 0 || date.getDay() === 6,
    is_holiday: false,
    holiday_name: null,
    assignments: [],
    vacations: [],
  }
  showDayDrawer.value = true
}

function openWeek(monday: Date) {
  openDay(monday, true)
}

async function onDayChanged() {
  await loadCalendar()
  if (selectedDay.value) {
    selectedDay.value = daysByDate.value.get(selectedDay.value.date) ?? selectedDay.value
  }
}

function onDayDrawerShowUpdate(value: boolean) {
  showDayDrawer.value = value
  if (!value) preferWeek.value = false
}

function openCreateMember() {
  editingMember.value = null
  showMemberModal.value = true
}

function openEditMember(member: DutyMember) {
  editingMember.value = member
  showMemberModal.value = true
}

async function onDeleteMember(member: DutyMember) {
  if (deletingId.value) return
  deletingId.value = member.id
  actionError.value = null
  try {
    await deleteMember(member.id)
    await loadCalendar()
  } catch (e) {
    actionError.value = fallbackError(e, 'duty.deleteMemberError')
  } finally {
    deletingId.value = null
  }
}

async function onMemberModalShowUpdate(value: boolean) {
  showMemberModal.value = value
  if (!value) {
    editingMember.value = null
    await loadCalendar()
  }
}
</script>

<template>
  <AccessDenied v-if="loaded && !canViewDuty" />
  <PageLayout v-else>
    <template #header>
      <n-space align="center" :size="12">
        <n-icon
          :size="28"
          color="var(--n-primary-color)"
          style="display: flex; align-items: center; line-height: 1;"
        >
          <CalendarOutline />
        </n-icon>
        <n-h1 style="margin: 0">{{ $t('duty.title') }}</n-h1>
      </n-space>
    </template>

    <template v-if="canMutate" #actions>
      <AppToolbarButton
        :aria-label="$t('duty.addMember')"
        :title="$t('duty.addMember')"
        @click="openCreateMember"
      >
        <template #icon>
          <n-icon><AddOutline /></n-icon>
        </template>
      </AppToolbarButton>
    </template>

    <n-alert v-if="actionError || error || calendarError" type="error" style="margin-bottom: 16px">
      {{ actionError ?? calendarError ?? error }}
    </n-alert>

    <n-space vertical :size="16">
      <n-card>
        <n-space align="center" :size="8">
          <n-button quaternary circle @click="shiftMonth(-1)">
            <template #icon>
              <n-icon><ChevronBackOutline /></n-icon>
            </template>
          </n-button>
          <n-text strong style="text-transform: capitalize; min-width: 160px; text-align: center">
            {{ monthLabel }}
          </n-text>
          <n-button quaternary circle @click="shiftMonth(1)">
            <template #icon>
              <n-icon><ChevronForwardOutline /></n-icon>
            </template>
          </n-button>
          <n-button quaternary size="small" @click="visibleMonth = startOfMonth(new Date())">
            {{ $t('common.today') }}
          </n-button>
        </n-space>

        <n-spin :show="calendarLoading || (loading && !calendar)">
          <div class="duty-grid">
            <div class="duty-grid__head duty-grid__head--week" />
            <div v-for="label in WEEKDAYS" :key="label" class="duty-grid__head">{{ label }}</div>
            <template v-for="(week, weekIdx) in weeks" :key="weekIdx">
              <button
                type="button"
                class="duty-week"
                :disabled="!canMutate"
                :title="$t('duty.assignWeek', { range: `${format(week[0]!, 'd MMM', { locale: dateFnsLocale() })} — ${format(addDays(week[0]!, 4), 'd MMM', { locale: dateFnsLocale() })}` })"
                @click="openWeek(week[0]!)"
              >
                {{ format(week[0]!, 'I') }}
              </button>
              <button
                v-for="date in week"
                :key="dateKey(date)"
                type="button"
                class="duty-cell"
                :class="{
                  'duty-cell--outside': !isSameMonth(date, visibleMonth),
                  'duty-cell--duty': (dayOf(date)?.assignments.length ?? 0) > 0,
                  'duty-cell--weekend': dayOf(date)?.is_weekend,
                  'duty-cell--holiday': dayOf(date)?.is_holiday,
                  'duty-cell--today': dateKey(date) === todayKey || isToday(date),
                }"
                @click="openDay(date)"
              >
                <div class="duty-cell__top">
                  <span
                    class="duty-cell__date"
                    :class="{ 'duty-cell__date--off': isOffDay(date) }"
                  >
                    {{ format(date, 'd') }}
                  </span>
                  <span
                    v-if="daysByDate.get(dateKey(date))?.is_holiday"
                    class="duty-cell__holiday"
                  >
                    {{ daysByDate.get(dateKey(date))?.holiday_name }}
                  </span>
                </div>
                <div
                  v-if="assignmentFor(daysByDate.get(dateKey(date)), 'DEV')"
                  class="duty-cell__chip duty-cell__chip--dev"
                >
                  {{ shortDutyName(assignmentFor(daysByDate.get(dateKey(date)), 'DEV')!.member.display_name) }}
                </div>
                <div
                  v-if="assignmentFor(daysByDate.get(dateKey(date)), 'QA')"
                  class="duty-cell__chip duty-cell__chip--qa"
                >
                  {{ shortDutyName(assignmentFor(daysByDate.get(dateKey(date)), 'QA')!.member.display_name) }}
                </div>
                <div
                  v-if="dayOf(date)?.vacations.length"
                  class="duty-cell__vacation"
                >
                  {{ $t('duty.vacation', { names: dayOf(date)!.vacations.map((item) => shortDutyName(item.display_name)).join(', ') }) }}
                </div>
              </button>
            </template>
          </div>
        </n-spin>
      </n-card>

      <n-card :title="$t('duty.members')">
        <n-text depth="3" style="display: block; margin-bottom: 12px">
          <i18n-t keypath="duty.membersHint" tag="span">
            <template #command>
              <n-text code>/duty</n-text>
            </template>
          </i18n-t>
        </n-text>
        <n-empty v-if="!sortedMembers.length" :description="$t('duty.membersEmpty')" />
        <div v-else class="member-list">
          <n-card v-for="member in sortedMembers" :key="member.id" size="small" class="member-card">
            <div class="member-card__body">
              <div class="member-card__info">
                <n-space align="center" :size="8">
                  <n-text strong>{{ member.display_name }}</n-text>
                  <n-tag size="small" :type="member.role === 'QA' ? 'info' : 'primary'">
                    {{ dutyRoleLabel(member.role) }}
                  </n-tag>
                  <n-tag v-if="!member.enabled" size="small">{{ $t('duty.inactive') }}</n-tag>
                </n-space>
                <n-text depth="3">
                  {{ telegramHandle(member.telegram_username) ?? $t('duty.telegramMissing') }}
                </n-text>
              </div>
              <n-space v-if="canMutate" :size="4">
                <n-button quaternary circle size="small" @click="openEditMember(member)">
                  <template #icon>
                    <n-icon><CreateOutline /></n-icon>
                  </template>
                </n-button>
                <n-popconfirm
                  :positive-text="$t('common.delete')"
                  :negative-text="$t('common.cancel')"
                  @positive-click="() => onDeleteMember(member)"
                >
                  <template #trigger>
                    <n-button
                      quaternary
                      circle
                      size="small"
                      type="error"
                      :loading="deletingId === member.id"
                    >
                      <template #icon>
                        <n-icon><TrashOutline /></n-icon>
                      </template>
                    </n-button>
                  </template>
                  {{ $t('duty.deleteMemberConfirm', { name: shortDutyName(member.display_name) }) }}
                </n-popconfirm>
              </n-space>
            </div>
          </n-card>
        </div>
      </n-card>
    </n-space>

    <DutyDayDrawer
      :show="showDayDrawer"
      :day="selectedDay"
      :members="sortedMembers"
      :can-mutate="canMutate"
      :prefer-week="preferWeek"
      @update:show="onDayDrawerShowUpdate"
      @changed="onDayChanged"
    />
    <DutyMemberFormModal
      :show="showMemberModal"
      :member="editingMember"
      @update:show="onMemberModalShowUpdate"
    />
  </PageLayout>
</template>

<style scoped>
.duty-grid {
  --duty-surface: light-dark(#ffffff, #18181c);
  --duty-primary: light-dark(#18a058, #63e2b7);
  --duty-error: light-dark(#d03050, #e88080);
  --duty-muted: light-dark(#c2c2c8, #ffffff);
  display: grid;
  grid-template-columns: 32px repeat(7, minmax(0, 1fr));
  gap: 6px;
  margin-top: 16px;
}

.duty-grid__head {
  font-size: 12px;
  font-weight: 600;
  text-align: center;
  color: var(--n-text-color-3);
  padding: 4px 0;
}

.duty-week {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 92px;
  padding: 4px 0;
  border: 1px dashed var(--n-border-color);
  border-radius: var(--radius);
  background: transparent;
  color: var(--n-text-color-3);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.duty-week:hover:not(:disabled) {
  border-color: var(--n-primary-color-hover);
  color: var(--n-primary-color);
}

.duty-week:disabled {
  cursor: default;
  opacity: 0.55;
}

.duty-cell {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 4px;
  min-height: 92px;
  padding: 8px;
  border: 1px solid var(--n-border-color);
  border-radius: var(--radius);
  background: var(--duty-surface);
  color: inherit;
  text-align: left;
  cursor: pointer;
  overflow: hidden;
}

.duty-cell:hover {
  border-color: var(--n-primary-color-hover);
}

.duty-cell--outside {
  opacity: 0.45;
}

.duty-cell--duty {
  background: color-mix(in srgb, var(--duty-primary) 14%, var(--duty-surface));
}

.duty-cell--weekend {
  background: color-mix(in srgb, var(--duty-muted) 14%, var(--duty-surface));
}

.duty-cell--holiday {
  background: color-mix(in srgb, var(--duty-error) 12%, var(--duty-surface));
}

.duty-cell--today {
  border-color: var(--n-primary-color);
  box-shadow: 0 0 0 1px var(--n-primary-color);
}

.duty-cell__top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px;
}

.duty-cell__date {
  font-weight: 600;
  font-size: 13px;
}

.duty-cell__date--off {
  color: var(--duty-error);
}

.duty-cell__holiday {
  font-size: 10px;
  color: var(--n-error-color);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.duty-cell__chip {
  font-size: 11px;
  line-height: 1.2;
  padding: 2px 6px;
  border-radius: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.duty-cell__chip--dev {
  background: color-mix(in srgb, var(--n-primary-color) 18%, transparent);
  color: var(--n-primary-color);
}

.duty-cell__chip--qa {
  background: color-mix(in srgb, var(--n-info-color) 18%, transparent);
  color: var(--n-info-color);
}

.duty-cell__vacation {
  font-size: 10px;
  color: var(--n-text-color-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.member-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.member-card__body {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.member-card__info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

@media (max-width: 768px) {
  .duty-cell,
  .duty-week {
    min-height: 76px;
    padding: 6px 4px;
  }

  .duty-cell__chip,
  .duty-cell__vacation,
  .duty-cell__holiday {
    font-size: 9px;
  }
}
</style>
