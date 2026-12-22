import { computed, inject, onUnmounted, ref } from 'vue'
import { fetchMe } from '../api/me'
import { onAccessTokenRefresh } from '../auth'
import { fallbackError } from '../i18n'

export const PERMISSION_SERVICES_VIEW = 'services.view'
export const PERMISSION_SERVICES_EDIT = 'services.edit'
export const PERMISSION_WIKI_VIEW = 'wiki.view'
export const PERMISSION_WIKI_EDIT = 'wiki.edit'
export const PERMISSION_DUTY_VIEW = 'duty.view'
export const PERMISSION_DUTY_EDIT = 'duty.edit'
export const PERMISSION_TELEGRAM_SETTINGS = 'telegram.settings'
export const PERMISSION_BRANDING_SETTINGS = 'branding.settings'
export const PERMISSION_ALL = 'all'

export type PermissionsState = ReturnType<typeof usePermissions>

export function usePermissions() {
  const loaded = ref(false)
  const subject = ref('')
  const roles = ref<string[]>([])
  const permissions = ref<string[]>([])
  const error = ref<string | null>(null)

  function has(id: string): boolean {
    if (permissions.value.includes(PERMISSION_ALL)) return true
    return permissions.value.includes(id)
  }

  const canViewServices = computed(() => has(PERMISSION_SERVICES_VIEW))
  const canEditServices = computed(() => has(PERMISSION_SERVICES_EDIT))
  const canViewWiki = computed(() => has(PERMISSION_WIKI_VIEW))
  const canEditWiki = computed(() => has(PERMISSION_WIKI_EDIT))
  const canViewDuty = computed(() => has(PERMISSION_DUTY_VIEW))
  const canEditDuty = computed(() => has(PERMISSION_DUTY_EDIT))
  const canTelegramSettings = computed(() => has(PERMISSION_TELEGRAM_SETTINGS))
  const canBrandingSettings = computed(() => has(PERMISSION_BRANDING_SETTINGS))

  async function refresh() {
    try {
      const me = await fetchMe()
      subject.value = me.subject
      roles.value = me.roles
      permissions.value = me.permissions
      error.value = null
    } catch (err) {
      subject.value = ''
      roles.value = []
      permissions.value = []
      error.value = fallbackError(err, 'errors.permissions')
    } finally {
      loaded.value = true
    }
  }

  const stopRefreshListen = onAccessTokenRefresh(() => {
    void refresh()
  })
  onUnmounted(stopRefreshListen)

  return {
    loaded,
    subject,
    roles,
    permissions,
    error,
    canViewServices,
    canEditServices,
    canViewWiki,
    canEditWiki,
    canViewDuty,
    canEditDuty,
    canTelegramSettings,
    canBrandingSettings,
    has,
    refresh,
  }
}

export function usePermissionsState(): PermissionsState {
  const state = inject<PermissionsState>('permissions')
  if (!state) {
    throw new Error('permissions not provided')
  }
  return state
}
