export type ServiceType = 'golang' | 'react'

export interface RepositoryStats {
  name: string
  url: string
  branch: string
  type: ServiceType
  language_version?: string
  pkg_version?: string
  latest_tag?: string
  last_analyzed_at: string
  error?: string
}

export type HealthStatus = 'up' | 'down' | 'unknown'

export interface HealthCheckResult {
  name: string
  url: string
  status: HealthStatus
  status_code: number
  response_body: string
  latency_ms: number
  last_ping_at: string
  error?: string
}

export type WSEventType = 'repositories' | 'health'

export interface WSEvent {
  type: WSEventType
  data: RepositoryStats[] | HealthCheckResult[]
}
