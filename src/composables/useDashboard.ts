import { onMounted, onUnmounted, ref } from 'vue'
import type { HealthCheckResult, RepositoryStats, WSEvent } from '../types'

export function useDashboard() {
  const repositories = ref<RepositoryStats[]>([])
  const healthChecks = ref<HealthCheckResult[]>([])
  const connected = ref(false)

  let socket: WebSocket | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null

  function connect() {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    socket = new WebSocket(`${protocol}//${location.host}/ws`)

    socket.onopen = () => {
      connected.value = true
    }

    socket.onmessage = (ev) => {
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

    socket.onclose = () => {
      connected.value = false
      scheduleReconnect()
    }

    socket.onerror = (ev) => {
      console.error('WebSocket connection error', ev)
    }
  }

  function scheduleReconnect() {
    if (reconnectTimer) return
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      connect()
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
    if (reconnectTimer) clearTimeout(reconnectTimer)
    socket?.close()
  })

  return {
    repositories,
    healthChecks,
    connected,
    refreshRepo,
  }
}
