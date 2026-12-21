import { computed, inject, ref, watch } from 'vue'
import {
  DEFAULT_FAVICON_HREF,
  DEFAULT_SERVICE_NAME,
  clearBrandingAsset,
  fetchBranding,
  updateBrandingName,
  uploadBrandingAsset,
  type Branding,
  type BrandingAssetKind,
} from '../api/branding'
import { useTheme } from './useTheme'

export { DEFAULT_FAVICON_HREF, DEFAULT_SERVICE_NAME }

export type BrandingState = ReturnType<typeof useBranding>

export function applyDocumentBranding(name: string, logoUrl: string | null) {
  if (typeof document === 'undefined') return

  document.title = name

  const appleTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]')
  if (appleTitle) {
    appleTitle.setAttribute('content', name)
  }

  let icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (!icon) {
    icon = document.createElement('link')
    icon.rel = 'icon'
    document.head.appendChild(icon)
  }

  if (logoUrl) {
    icon.removeAttribute('type')
    icon.href = logoUrl
    return
  }

  icon.type = 'image/svg+xml'
  icon.href = DEFAULT_FAVICON_HREF
}

export function useBranding() {
  const { themeMode } = useTheme()
  const serviceName = ref(DEFAULT_SERVICE_NAME)
  const logoUrl = ref<string | null>(null)
  const logoDarkUrl = ref<string | null>(null)
  const loaded = ref(false)
  const error = ref<string | null>(null)

  const activeLogoUrl = computed(() => {
    if (themeMode.value === 'dark' && logoDarkUrl.value) {
      return logoDarkUrl.value
    }
    return logoUrl.value
  })

  function apply(payload: Branding) {
    serviceName.value = payload.service_name || DEFAULT_SERVICE_NAME
    logoUrl.value = payload.logo_url
    logoDarkUrl.value = payload.logo_dark_url
  }

  watch(
    [serviceName, activeLogoUrl],
    ([name, url]) => {
      applyDocumentBranding(name, url)
    },
    { immediate: true },
  )

  async function refresh() {
    try {
      apply(await fetchBranding())
      error.value = null
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Не удалось загрузить брендинг'
    } finally {
      loaded.value = true
    }
  }

  async function saveName(name: string) {
    const saved = await updateBrandingName(name)
    apply(saved)
    return saved
  }

  async function uploadAsset(kind: BrandingAssetKind, file: File) {
    const saved = await uploadBrandingAsset(kind, file)
    apply(saved)
    return saved
  }

  async function clearAsset(kind: BrandingAssetKind) {
    const saved = await clearBrandingAsset(kind)
    apply(saved)
    return saved
  }

  return {
    serviceName,
    logoUrl,
    logoDarkUrl,
    activeLogoUrl,
    loaded,
    error,
    refresh,
    saveName,
    uploadAsset,
    clearAsset,
  }
}

export function useBrandingState(): BrandingState {
  const state = inject<BrandingState>('branding')
  if (!state) {
    throw new Error('branding not provided')
  }
  return state
}
