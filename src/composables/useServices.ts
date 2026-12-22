import { onUnmounted, ref } from 'vue'
import { wsURL } from '../api/http'
import { fetchService, fetchServices } from '../api/services'
import type { Service, ServiceListItem, ServicesSocketEvent } from '../types/services'

const RECONNECT_DELAY_MS = 3_000

function toListItem(
  service: Service | ServiceListItem,
  previous?: ServiceListItem | Service,
): ServiceListItem {
  const groupId =
    service.group_id !== undefined ? (service.group_id ?? null) : (previous?.group_id ?? null)
  const group = service.group !== undefined ? (service.group ?? null) : (previous?.group ?? null)

  return {
    id: service.id,
    name: service.name,
    description: service.description,
    enabled: service.enabled,
    group_id: groupId,
    group,
    alerts_muted: service.alerts_muted ?? previous?.alerts_muted ?? false,
    alerts_muted_until:
      service.alerts_muted_until !== undefined
        ? (service.alerts_muted_until ?? null)
        : (previous?.alerts_muted_until ?? null),
    state: service.state
      ? {
          status: service.state.status,
          last_check_at: service.state.last_check_at,
        }
      : null,
  }
}

export function useServices() {
  const services = ref<ServiceListItem[]>([])
  const details = ref<Record<string, Service>>({})
  const loading = ref(true)
  const loadingDetail = ref(false)
  const connected = ref(false)

  let socket: WebSocket | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let loadDetailSeq = 0
  let allowedToConnect = false

  function applyList(data: Array<Service | ServiceListItem>) {
    const previousById = new Map(services.value.map((service) => [service.id, service]))
    services.value = data.map((item) => toListItem(item, previousById.get(item.id)))
    const ids = new Set(services.value.map((service) => service.id))
    const next: Record<string, Service> = {}
    for (const [id, detail] of Object.entries(details.value)) {
      if (ids.has(id)) next[id] = detail
    }
    details.value = next
    loading.value = false
  }

  function upsertListItem(item: ServiceListItem) {
    const idx = services.value.findIndex((service) => service.id === item.id)
    if (idx >= 0) {
      const next = services.value.slice()
      next[idx] = item
      services.value = next
    } else {
      services.value = [...services.value, item]
    }
    loading.value = false
  }

  function previousFor(id: string): ServiceListItem | Service | undefined {
    return services.value.find((service) => service.id === id) ?? details.value[id]
  }

  function rememberDetail(item: Service) {
    details.value = { ...details.value, [item.id]: item }
    upsertListItem(toListItem(item, previousFor(item.id)))
  }

  function forgetDetail(id: string) {
    if (!(id in details.value)) return
    const { [id]: _, ...rest } = details.value
    details.value = rest
  }

  function upsertService(item: Service) {
    upsertListItem(toListItem(item, previousFor(item.id)))
    const current = details.value[item.id]
    if (current) {
      details.value = { ...details.value, [item.id]: { ...current, ...item } }
    }
  }

  function applySnapshot(data: Service[]) {
    applyList(data)
    const trackedIds = Object.keys(details.value)
    if (!trackedIds.length) return
    const next = { ...details.value }
    for (const item of data) {
      if (next[item.id]) next[item.id] = item
    }
    details.value = next
  }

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
          const msg = JSON.parse(ev.data as string) as ServicesSocketEvent
          if (msg.type === 'services') {
            applySnapshot(msg.data)
          } else if (msg.type === 'service') {
            upsertService(msg.data)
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
    }, RECONNECT_DELAY_MS)
  }

  function disconnect() {
    allowedToConnect = false
    closeSocket()
  }

  async function refresh() {
    try {
      applyList(await fetchServices())
      connected.value = true
    } catch (err) {
      connected.value = false
      console.error('Failed to load services', err)
    }
  }

  async function loadService(id: string): Promise<Service | null> {
    const seq = ++loadDetailSeq
    loadingDetail.value = true
    try {
      const service = await fetchService(id)
      if (seq !== loadDetailSeq) return details.value[id] ?? service
      if (service) {
        rememberDetail(service)
      } else {
        forgetDetail(id)
      }
      return service
    } catch (err) {
      console.error('Failed to load service', err)
      throw err
    } finally {
      if (seq === loadDetailSeq) loadingDetail.value = false
    }
  }

  onUnmounted(() => {
    disconnect()
  })

  return {
    services,
    details,
    loading,
    loadingDetail,
    connected,
    refresh,
    connect,
    loadService,
    rememberDetail,
  }
}
