import { graphqlRequest } from './graphql'
import { formatPayloadErrors } from './services'
import type {
  ClearDutyInput,
  ClearDutyWeekInput,
  ClearVacationInput,
  CreateDutyMemberInput,
  DeletePayload,
  DutyCalendar,
  DutyCalendarPayload,
  DutyDayPayload,
  DutyMember,
  DutyMemberPayload,
  DutyToday,
  SetDutyInput,
  SetDutyWeekInput,
  SetHolidayInput,
  SetVacationInput,
  SwapDutiesInput,
  UpdateDutyMemberInput,
} from '../types/duty'

const DUTY_MEMBER_FIELDS = `
  id
  display_name
  telegram_username
  role
  enabled
  created_at
  updated_at
`

const DUTY_DAY_FIELDS = `
  date
  weekday
  is_weekend
  is_holiday
  holiday_name
  assignments {
    role
    member { ${DUTY_MEMBER_FIELDS} }
  }
  vacations { ${DUTY_MEMBER_FIELDS} }
`

const DUTY_CALENDAR_FIELDS = `
  from
  to
  days { ${DUTY_DAY_FIELDS} }
  members { ${DUTY_MEMBER_FIELDS} }
`

const DUTY_MEMBERS_QUERY = `
  query DutyMembers {
    duty_members { ${DUTY_MEMBER_FIELDS} }
  }
`

const DUTY_TODAY_QUERY = `
  query DutyToday {
    duty_today {
      date
      assignments {
        role
        member { ${DUTY_MEMBER_FIELDS} }
      }
    }
  }
`

const DUTY_CALENDAR_QUERY = `
  query DutyCalendar($from: String!, $to: String!) {
    duty_calendar(from: $from, to: $to) { ${DUTY_CALENDAR_FIELDS} }
  }
`

const CREATE_DUTY_MEMBER_MUTATION = `
  mutation CreateDutyMember($input: CreateDutyMemberInput!) {
    create_duty_member(input: $input) {
      member { ${DUTY_MEMBER_FIELDS} }
      errors { message code field }
    }
  }
`

const UPDATE_DUTY_MEMBER_MUTATION = `
  mutation UpdateDutyMember($input: UpdateDutyMemberInput!) {
    update_duty_member(input: $input) {
      member { ${DUTY_MEMBER_FIELDS} }
      errors { message code field }
    }
  }
`

const DELETE_DUTY_MEMBER_MUTATION = `
  mutation DeleteDutyMember($id: ID!) {
    delete_duty_member(id: $id) {
      success
      errors { message code field }
    }
  }
`

const SET_DUTY_MUTATION = `
  mutation SetDuty($input: SetDutyInput!) {
    set_duty(input: $input) {
      day { ${DUTY_DAY_FIELDS} }
      errors { message code field }
    }
  }
`

const CLEAR_DUTY_MUTATION = `
  mutation ClearDuty($input: ClearDutyInput!) {
    clear_duty(input: $input) {
      day { ${DUTY_DAY_FIELDS} }
      errors { message code field }
    }
  }
`

const SET_DUTY_WEEK_MUTATION = `
  mutation SetDutyWeek($input: SetDutyWeekInput!) {
    set_duty_week(input: $input) {
      calendar { ${DUTY_CALENDAR_FIELDS} }
      errors { message code field }
    }
  }
`

const CLEAR_DUTY_WEEK_MUTATION = `
  mutation ClearDutyWeek($input: ClearDutyWeekInput!) {
    clear_duty_week(input: $input) {
      calendar { ${DUTY_CALENDAR_FIELDS} }
      errors { message code field }
    }
  }
`

const SWAP_DUTIES_MUTATION = `
  mutation SwapDuties($input: SwapDutiesInput!) {
    swap_duties(input: $input) {
      calendar { ${DUTY_CALENDAR_FIELDS} }
      errors { message code field }
    }
  }
`

const SET_VACATION_MUTATION = `
  mutation SetVacation($input: SetVacationInput!) {
    set_vacation(input: $input) {
      calendar { ${DUTY_CALENDAR_FIELDS} }
      errors { message code field }
    }
  }
`

const CLEAR_VACATION_MUTATION = `
  mutation ClearVacation($input: ClearVacationInput!) {
    clear_vacation(input: $input) {
      calendar { ${DUTY_CALENDAR_FIELDS} }
      errors { message code field }
    }
  }
`

const SET_HOLIDAY_MUTATION = `
  mutation SetHoliday($input: SetHolidayInput!) {
    set_holiday(input: $input) {
      day { ${DUTY_DAY_FIELDS} }
      errors { message code field }
    }
  }
`

const CLEAR_HOLIDAY_MUTATION = `
  mutation ClearHoliday($date: String!) {
    clear_holiday(date: $date) {
      day { ${DUTY_DAY_FIELDS} }
      errors { message code field }
    }
  }
`

export async function fetchDutyMembers(): Promise<DutyMember[]> {
  const data = await graphqlRequest<{ duty_members: DutyMember[] }>(DUTY_MEMBERS_QUERY)
  return data.duty_members
}

export async function fetchDutyToday(): Promise<DutyToday> {
  const data = await graphqlRequest<{ duty_today: DutyToday }>(DUTY_TODAY_QUERY)
  return data.duty_today
}

export async function fetchDutyCalendar(from: string, to: string): Promise<DutyCalendar> {
  const data = await graphqlRequest<{ duty_calendar: DutyCalendar }>(DUTY_CALENDAR_QUERY, {
    from,
    to,
  })
  return data.duty_calendar
}

export async function createDutyMember(input: CreateDutyMemberInput): Promise<DutyMemberPayload> {
  const data = await graphqlRequest<{ create_duty_member: DutyMemberPayload }>(
    CREATE_DUTY_MEMBER_MUTATION,
    { input },
  )
  return data.create_duty_member
}

export async function updateDutyMember(input: UpdateDutyMemberInput): Promise<DutyMemberPayload> {
  const data = await graphqlRequest<{ update_duty_member: DutyMemberPayload }>(
    UPDATE_DUTY_MEMBER_MUTATION,
    { input },
  )
  return data.update_duty_member
}

export async function deleteDutyMember(id: string): Promise<DeletePayload> {
  const data = await graphqlRequest<{ delete_duty_member: DeletePayload }>(
    DELETE_DUTY_MEMBER_MUTATION,
    { id },
  )
  return data.delete_duty_member
}

export async function setDuty(input: SetDutyInput): Promise<DutyDayPayload> {
  const data = await graphqlRequest<{ set_duty: DutyDayPayload }>(SET_DUTY_MUTATION, { input })
  return data.set_duty
}

export async function clearDuty(input: ClearDutyInput): Promise<DutyDayPayload> {
  const data = await graphqlRequest<{ clear_duty: DutyDayPayload }>(CLEAR_DUTY_MUTATION, { input })
  return data.clear_duty
}

export async function setDutyWeek(input: SetDutyWeekInput): Promise<DutyCalendarPayload> {
  const data = await graphqlRequest<{ set_duty_week: DutyCalendarPayload }>(SET_DUTY_WEEK_MUTATION, {
    input,
  })
  return data.set_duty_week
}

export async function clearDutyWeek(input: ClearDutyWeekInput): Promise<DutyCalendarPayload> {
  const data = await graphqlRequest<{ clear_duty_week: DutyCalendarPayload }>(
    CLEAR_DUTY_WEEK_MUTATION,
    { input },
  )
  return data.clear_duty_week
}

export async function swapDuties(input: SwapDutiesInput): Promise<DutyCalendarPayload> {
  const data = await graphqlRequest<{ swap_duties: DutyCalendarPayload }>(SWAP_DUTIES_MUTATION, {
    input,
  })
  return data.swap_duties
}

export async function setVacation(input: SetVacationInput): Promise<DutyCalendarPayload> {
  const data = await graphqlRequest<{ set_vacation: DutyCalendarPayload }>(SET_VACATION_MUTATION, {
    input,
  })
  return data.set_vacation
}

export async function clearVacation(input: ClearVacationInput): Promise<DutyCalendarPayload> {
  const data = await graphqlRequest<{ clear_vacation: DutyCalendarPayload }>(
    CLEAR_VACATION_MUTATION,
    { input },
  )
  return data.clear_vacation
}

export async function setHoliday(input: SetHolidayInput): Promise<DutyDayPayload> {
  const data = await graphqlRequest<{ set_holiday: DutyDayPayload }>(SET_HOLIDAY_MUTATION, { input })
  return data.set_holiday
}

export async function clearHoliday(date: string): Promise<DutyDayPayload> {
  const data = await graphqlRequest<{ clear_holiday: DutyDayPayload }>(CLEAR_HOLIDAY_MUTATION, {
    date,
  })
  return data.clear_holiday
}

export { formatPayloadErrors }
