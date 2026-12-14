export type ServiceStatus = 'HEALTHY' | 'DEGRADED' | 'DOWN' | 'UNKNOWN'
export type CheckStatus = 'OK' | 'TIMEOUT' | 'ERROR'

export interface CheckResult {
  id: string
  check_run_id: string
  url: string
  status: CheckStatus
  http_status_code: number | null
  error_message: string | null
  checked_at: string
}

export interface ServiceListState {
  status: ServiceStatus
  last_check_at: string | null
}

export interface ServiceState extends ServiceListState {
  last_success_at: string | null
  last_failure_at: string | null
  active_host_id: string | null
  active_endpoint_id: string | null
  consecutive_failures: number
}

export interface ServiceHost {
  id: string
  value: string
  enabled: boolean
  sort_order: number
}

export const DEFAULT_EXPECTED_HTTP_STATUS_CODE = 200

export function normalizeExpectedHttpStatusCodes(value: number[] | null | undefined): number[] {
  if (!value?.length) return [DEFAULT_EXPECTED_HTTP_STATUS_CODE]
  return [...new Set(value)]
}

export function expectedHttpStatusCodesEqual(
  left: number[] | null | undefined,
  right: number[] | null | undefined,
): boolean {
  const a = normalizeExpectedHttpStatusCodes(left)
  const b = normalizeExpectedHttpStatusCodes(right)
  if (a.length !== b.length) return false
  const sortedB = [...b].sort((x, y) => x - y)
  return [...a].sort((x, y) => x - y).every((code, index) => code === sortedB[index])
}

export interface ServiceEndpoint {
  id: string
  name: string
  path: string
  enabled: boolean
  expected_http_status_codes: number[]
}

export interface ServiceGroup {
  id: string
  name: string
  description: string | null
  created_at?: string | null
  updated_at?: string | null
}

export interface ServiceListItem {
  id: string
  name: string
  description: string | null
  enabled: boolean
  group_id: string | null
  group?: ServiceGroup | null
  alerts_muted?: boolean
  alerts_muted_until?: string | null
  state: ServiceListState | null
}

export interface Service extends ServiceListItem {
  ping_timeout_ms: number
  poll_interval_sec: number
  alerts_muted: boolean
  alerts_muted_until: string | null
  alert_after_failures: number
  hosts: ServiceHost[]
  endpoints: ServiceEndpoint[]
  state: ServiceState | null
}

export interface AvailabilityBucket {
  started_at: string
  ended_at: string
  status: ServiceStatus
  run_count: number
  healthy_count: number
  latency_ms_avg: number | null
  latency_ms_max: number | null
}

export interface ServiceAvailability {
  service_id: string
  from: string
  to: string
  bucket_sec: number
  uptime_percent: number
  buckets: AvailabilityBucket[]
}

export interface ListServicesResponse {
  services: ServiceListItem[]
}

export interface ServicesAvailabilityResponse {
  services_availability: ServiceAvailability[]
}

export interface ServicesWSEvent {
  type: 'services'
  data: Service[]
}

export interface ServiceWSEvent {
  type: 'service'
  data: Service
}

export type ServicesSocketEvent = ServicesWSEvent | ServiceWSEvent

export function isServiceAlertsMuted(service: {
  alerts_muted?: boolean | null
  alerts_muted_until?: string | null
}): boolean {
  if (service.alerts_muted) return true
  if (!service.alerts_muted_until) return false
  return new Date(service.alerts_muted_until).getTime() > Date.now()
}

export interface UserError {
  message: string
  code: string
  field?: string | null
  cause?: string | null
}

export interface CreateServiceInput {
  name: string
  description?: string | null
  enabled?: boolean
  ping_timeout_ms?: number
  poll_interval_sec?: number
  group_id?: string | null
  alerts_muted?: boolean
  alerts_muted_until?: string | null
  alert_after_failures?: number
  hosts: ServiceHostInput[]
  endpoints: ServiceEndpointInput[]
}

export interface UpdateServiceInput {
  id: string
  name?: string
  description?: string | null
  enabled?: boolean
  ping_timeout_ms?: number
  poll_interval_sec?: number
  group_id?: string | null
  alerts_muted?: boolean
  alerts_muted_until?: string | null
  alert_after_failures?: number
  hosts?: ServiceHostInput[]
  endpoints?: ServiceEndpointInput[]
}

export interface CreateServiceGroupInput {
  name: string
  description?: string | null
}

export interface UpdateServiceGroupInput {
  id: string
  name?: string
  description?: string | null
}

export interface ServiceGroupPayload {
  group: ServiceGroup | null
  errors: UserError[]
}

export interface ServiceHostInput {
  id?: string | null
  value: string
  sort_order?: number
  enabled?: boolean
}

export interface ServiceEndpointInput {
  id?: string | null
  name: string
  path: string
  enabled?: boolean
  expected_http_status_codes?: number[] | null
}

export interface ServicePayload {
  service: Service | null
  errors: UserError[]
}

export interface DeletePayload {
  success: boolean
  errors: UserError[]
}

export interface HostFormRow {
  id?: string
  value: string
  sortOrder: number
  enabled: boolean
  deleted?: boolean
}

export interface EndpointFormRow {
  id?: string
  name: string
  path: string
  enabled: boolean
  expectedHttpStatusCodes: number[]
  deleted?: boolean
}

export interface ServiceFormData {
  id?: string
  name: string
  description: string
  enabled: boolean
  pingTimeoutMs: number
  pollIntervalSec: number
  groupId: string | null
  alertsMuted: boolean
  alertsMutedUntil: number | null
  alertAfterFailures: number
  hosts: HostFormRow[]
  endpoints: EndpointFormRow[]
}
