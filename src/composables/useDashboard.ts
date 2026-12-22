import { onMounted, onUnmounted, ref } from 'vue'
import { wsURL } from '../api/http'
import type { HealthCheckResult, RepositoryStats, WSEvent } from '../types'

export function useDashboard() {
  const repositories = ref<RepositoryStats[]>([])
  const healthChecks = ref<HealthCheckResult[]>([])
  const connected = ref(false)

  let socket: WebSocket | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let allowedToConnect = false

  function closeSocket() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
    if (socket) {
      socket.onclose = null
      socket.close()
      socket = null
    }
    connected.value = false
  }

  function connect() {
    allowedToConnect = true
    closeSocket()
    void (async () => {
      if (!allowedToConnect) return
      const conn = new WebSocket(await wsURL())
      if (!allowedToConnect) {
        conn.close()
        return
      }
      socket = conn

      conn.onopen = () => {
        connected.value = true
      }

      conn.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data as string) as WSEvent
          if (msg.type === 'repositories') {
            repositories.value = msg.data as RepositoryStats[]
          }
          if (msg.type === 'health') {
            healthChecks.value = msg.data as HealthCheckResult[]
          }
        } catch (err) {
          console.error('Invalid WebSocket message', err)
        }
      }

      conn.onclose = () => {
        connected.value = false
        if (socket === conn) socket = null
        scheduleReconnect()
      }

      conn.onerror = (ev) => {
        console.error('WebSocket connection error', ev)
      }
    })()
  }

  function scheduleReconnect() {
    if (!allowedToConnect || reconnectTimer) return
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      if (allowedToConnect) connect()
    }, 3000)
  }

  async function fetchInitial() {
    try {
      const [reposRes, healthRes] = await Promise.all([
        fetch('/api/v1/repositories'),
        fetch('/api/v1/health'),
      ])
      if (reposRes.ok) {
        repositories.value = (await reposRes.json()) as RepositoryStats[]
      }
      if (healthRes.ok) {
        healthChecks.value = (await healthRes.json()) as HealthCheckResult[]
      }
    } catch (err) {
      console.error('Failed to load initial data', err)
    }
  }

  async function refreshRepo(name: string) {
    const res = await fetch(`/api/v1/repositories/${encodeURIComponent(name)}/refresh`, {
      method: 'POST',
    })
    if (res.ok) {
      const stat = (await res.json()) as RepositoryStats
      const idx = repositories.value.findIndex((r) => r.name === name)
      if (idx >= 0) {
        repositories.value[idx] = stat
      } else {
        repositories.value.push(stat)
      }
    }
  }

  onMounted(() => {
    void fetchInitial()
    connect()
  })

  onUnmounted(() => {
    allowedToConnect = false
    closeSocket()
  })

  return {
    repositories,
    healthChecks,
    connected,
    refreshRepo,
  }
}
