import { t } from '../i18n'
import type { DeletePayload, UserError } from './services'

export type DutyMemberRole = 'DEV' | 'QA'

export interface DutyMember {
  id: string
  display_name: string
  telegram_username: string | null
  role: DutyMemberRole
  enabled: boolean
  created_at: string
  updated_at: string
}

export interface DutyAssignment {
  member: DutyMember
  role: DutyMemberRole
}

export interface DutyDay {
  date: string
  weekday: number
  is_weekend: boolean
  is_holiday: boolean
  holiday_name: string | null
  assignments: DutyAssignment[]
  vacations: DutyMember[]
}

export interface DutyCalendar {
  from: string
  to: string
  days: DutyDay[]
  members: DutyMember[]
}

export interface DutyToday {
  date: string
  assignments: DutyAssignment[]
}

export interface DutyMemberPayload {
  member: DutyMember | null
  errors: UserError[]
}

export interface DutyCalendarPayload {
  calendar: DutyCalendar | null
  errors: UserError[]
}

export interface DutyDayPayload {
  day: DutyDay | null
  errors: UserError[]
}

export interface CreateDutyMemberInput {
  display_name: string
  telegram_username?: string | null
  role: DutyMemberRole
  enabled?: boolean
}

export interface UpdateDutyMemberInput {
  id: string
  display_name?: string
  telegram_username?: string | null
  role?: DutyMemberRole
  enabled?: boolean
}

export interface SetDutyInput {
  date: string
  member_id: string
}

export interface SetDutyWeekInput {
  date: string
  member_id: string
}

export interface ClearDutyInput {
  date: string
  role: DutyMemberRole
}

export interface ClearDutyWeekInput {
  date: string
  role: DutyMemberRole
}

export interface SwapDutiesInput {
  date_a: string
  date_b: string
}

export interface SetVacationInput {
  member_id: string
  from: string
  to: string
}

export interface ClearVacationInput {
  member_id: string
  from: string
  to: string
}

export interface SetHolidayInput {
  date: string
  name?: string | null
}

export type { DeletePayload, UserError }

export const DUTY_ROLES: DutyMemberRole[] = ['DEV', 'QA']

export function dutyRoleLabel(role: DutyMemberRole): string {
  switch (role) {
    case 'QA':
      return 'QA'
    default:
      return String(t('duty.developer'))
  }
}

export function shortDutyName(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0]} ${parts[1]}`
  return displayName.trim()
}

export function telegramHandle(username: string | null | undefined): string | null {
  const value = username?.replace(/^@/, '').trim()
  return value ? `@${value}` : null
}
