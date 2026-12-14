import { graphqlRequest } from './graphql'
import {
  expectedHttpStatusCodesEqual,
  type CheckResult,
  type CreateServiceInput,
  type DeletePayload,
  type ListServicesResponse,
  type Service,
  type ServiceAvailability,
  type ServiceEndpoint,
  type ServiceEndpointInput,
  type ServiceHost,
  type ServiceHostInput,
  type ServiceListItem,
  type ServicePayload,
  type ServicesAvailabilityResponse,
  type UpdateServiceInput,
} from '../types/services'

const SERVICE_LIST_FIELDS = `
  id
  name
  description
  enabled
  group_id
  alerts_muted
  alerts_muted_until
  group {
    id
    name
    description
  }
  state {
    status
    last_check_at
  }
`

const SERVICE_DETAIL_FIELDS = `
  id
  name
  description
  enabled
  group_id
  group {
    id
    name
    description
  }
  ping_timeout_ms
  poll_interval_sec
  alerts_muted
  alerts_muted_until
  alert_after_failures
  hosts {
    id
    value
    enabled
    sort_order
  }
  endpoints {
    id
    name
    path
    enabled
    expected_http_status_codes
  }
  state {
    status
    last_check_at
    last_success_at
    last_failure_at
    active_host_id
    active_endpoint_id
    consecutive_failures
  }
`

const LIST_SERVICES_QUERY = `
  query ListServices {
    services {
      ${SERVICE_LIST_FIELDS}
    }
  }
`

const GET_SERVICE_QUERY = `
  query GetService($id: ID!) {
    service(id: $id) {
      ${SERVICE_DETAIL_FIELDS}
    }
  }
`

const CREATE_SERVICE_MUTATION = `
  mutation CreateService($input: CreateServiceInput!) {
    create_service(input: $input) {
      service { ${SERVICE_DETAIL_FIELDS} }
      errors { message code field }
    }
  }
`

const UPDATE_SERVICE_MUTATION = `
  mutation UpdateService($input: UpdateServiceInput!) {
    update_service(input: $input) {
      service { ${SERVICE_DETAIL_FIELDS} }
      errors { message code field }
    }
  }
`

const DELETE_SERVICE_MUTATION = `
  mutation DeleteService($id: ID!) {
    delete_service(id: $id) {
      success
      errors { message code field }
    }
  }
`

const LATEST_CHECK_RESULTS_QUERY = `
  query LatestCheckResults($service_id: ID!, $limit: Int) {
    latest_check_results(service_id: $service_id, limit: $limit) {
      id
      check_run_id
      url
      status
      http_status_code
      error_message
      checked_at
    }
  }
`

const SERVICES_AVAILABILITY_QUERY = `
  query ServicesAvailability($service_ids: [ID!]!, $from: Time!, $to: Time!) {
    services_availability(service_ids: $service_ids, from: $from, to: $to) {
      service_id
      from
      to
      bucket_sec
      uptime_percent
      buckets {
        started_at
        ended_at
        status
        run_count
        healthy_count
        latency_ms_avg
        latency_ms_max
      }
    }
  }
`

function formatPayloadErrors(errors: { message: string; field?: string | null }[]): string {
  return errors.map((e) => (e.field ? `${e.field}: ${e.message}` : e.message)).join('; ')
}

function sameOptionalTime(left: string | null | undefined, right: string | null | undefined): boolean {
  if (!left && !right) return true
  if (!left || !right) return false
  return new Date(left).getTime() === new Date(right).getTime()
}

function hostsUnchanged(next: ServiceHostInput[], original: ServiceHost[]): boolean {
  if (next.length !== original.length) return false
  const sortedOriginal = [...original].sort((a, b) => a.sort_order - b.sort_order)
  return next.every((host, index) => {
    const current = sortedOriginal[index]
    return (
      current !== undefined &&
      (host.id ?? null) === current.id &&
      host.value === current.value &&
      (host.sort_order ?? current.sort_order) === current.sort_order &&
      (host.enabled ?? true) === current.enabled
    )
  })
}

function endpointsUnchanged(next: ServiceEndpointInput[], original: ServiceEndpoint[]): boolean {
  if (next.length !== original.length) return false
  const originalById = new Map(original.map((item) => [item.id, item]))
  for (const endpoint of next) {
    if (!endpoint.id) return false
    const current = originalById.get(endpoint.id)
    if (!current) return false
    if (
      endpoint.name !== current.name ||
      endpoint.path !== current.path ||
      (endpoint.enabled ?? true) !== current.enabled ||
      !expectedHttpStatusCodesEqual(
        endpoint.expected_http_status_codes,
        current.expected_http_status_codes,
      )
    ) {
      return false
    }
    originalById.delete(endpoint.id)
  }
  return originalById.size === 0
}

function normalizeGroupId(groupId: string | null | undefined): string | null {
  if (groupId == null) return null
  const trimmed = groupId.trim()
  return trimmed === '' ? null : trimmed
}

export function buildUpdateServiceInput(
  original: Service,
  next: {
    name: string
    description: string | null
    enabled: boolean
    ping_timeout_ms: number
    poll_interval_sec: number
    group_id: string | null
    alerts_muted: boolean
    alerts_muted_until: string | null
    alert_after_failures: number
    hosts: ServiceHostInput[]
    endpoints: ServiceEndpointInput[]
  },
): UpdateServiceInput | null {
  const input: UpdateServiceInput = { id: original.id }

  if (next.name !== original.name) input.name = next.name

  const originalDescription = original.description?.trim() || null
  if (next.description !== originalDescription) {
    input.description = next.description ?? ''
  }

  if (next.enabled !== original.enabled) input.enabled = next.enabled
  if (next.ping_timeout_ms !== original.ping_timeout_ms) {
    input.ping_timeout_ms = next.ping_timeout_ms
  }
  if (next.poll_interval_sec !== original.poll_interval_sec) {
    input.poll_interval_sec = next.poll_interval_sec
  }
  if (next.alerts_muted !== (original.alerts_muted ?? false)) {
    input.alerts_muted = next.alerts_muted
  }
  if (next.alert_after_failures !== (original.alert_after_failures ?? 1)) {
    input.alert_after_failures = next.alert_after_failures
  }
  if (!sameOptionalTime(next.alerts_muted_until, original.alerts_muted_until)) {
    input.alerts_muted_until = next.alerts_muted_until ?? undefined
  }

  const originalGroupId = normalizeGroupId(original.group_id)
  const nextGroupId = normalizeGroupId(next.group_id)
  if (nextGroupId !== originalGroupId) {
    // Empty string unassigns: GraphQL Omittable treats omitted null as "no change".
    input.group_id = nextGroupId ?? ''
  }

  if (!hostsUnchanged(next.hosts, original.hosts)) input.hosts = next.hosts
  if (!endpointsUnchanged(next.endpoints, original.endpoints)) input.endpoints = next.endpoints

  return Object.keys(input).length === 1 ? null : input
}

export async function fetchServices(): Promise<ServiceListItem[]> {
  const data = await graphqlRequest<ListServicesResponse>(LIST_SERVICES_QUERY)
  return data.services
}

export async function fetchService(id: string): Promise<Service | null> {
  const data = await graphqlRequest<{ service: Service | null }>(GET_SERVICE_QUERY, { id })
  return data.service
}

export async function createService(input: CreateServiceInput): Promise<ServicePayload> {
  const data = await graphqlRequest<{ create_service: ServicePayload }>(CREATE_SERVICE_MUTATION, {
    input,
  })
  return data.create_service
}

export async function updateService(input: UpdateServiceInput): Promise<ServicePayload> {
  const data = await graphqlRequest<{ update_service: ServicePayload }>(UPDATE_SERVICE_MUTATION, {
    input,
  })
  return data.update_service
}

export async function deleteService(id: string): Promise<DeletePayload> {
  const data = await graphqlRequest<{ delete_service: DeletePayload }>(DELETE_SERVICE_MUTATION, {
    id,
  })
  return data.delete_service
}

const DEFAULT_LATEST_CHECK_RESULTS_LIMIT = 50

export async function fetchLatestCheckResults(
  serviceId: string,
  limit = DEFAULT_LATEST_CHECK_RESULTS_LIMIT,
): Promise<CheckResult[]> {
  const data = await graphqlRequest<{ latest_check_results: CheckResult[] }>(
    LATEST_CHECK_RESULTS_QUERY,
    { service_id: serviceId, limit },
  )
  return data.latest_check_results
}

export async function fetchServicesAvailability(
  serviceIds: string[],
  from: string,
  to: string,
): Promise<ServiceAvailability[]> {
  const data = await graphqlRequest<ServicesAvailabilityResponse>(SERVICES_AVAILABILITY_QUERY, {
    service_ids: serviceIds,
    from,
    to,
  })
  return data.services_availability
}

export { formatPayloadErrors }
