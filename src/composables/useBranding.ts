import { inject, ref } from 'vue'
import {
  DEFAULT_FAVICON_HREF,
  DEFAULT_SERVICE_NAME,
  clearBrandingAsset,
  fetchBranding,
  updateBrandingName,
  uploadBrandingAsset,
  type Branding,
} from '../api/branding'

export { DEFAULT_FAVICON_HREF, DEFAULT_SERVICE_NAME }

export type BrandingState = ReturnType<typeof useBranding>

export function applyDocumentBranding(name: string, faviconUrl: string | null) {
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

  if (faviconUrl) {
    icon.removeAttribute('type')
    icon.href = faviconUrl
    return
  }

  icon.type = 'image/svg+xml'
  icon.href = DEFAULT_FAVICON_HREF
}

export function useBranding() {
  const serviceName = ref(DEFAULT_SERVICE_NAME)
  const logoUrl = ref<string | null>(null)
  const faviconUrl = ref<string | null>(null)
  const loaded = ref(false)
  const error = ref<string | null>(null)

  function apply(payload: Branding) {
    serviceName.value = payload.service_name || DEFAULT_SERVICE_NAME
    logoUrl.value = payload.logo_url
    faviconUrl.value = payload.favicon_url
    applyDocumentBranding(serviceName.value, faviconUrl.value)
  }

  async function refresh() {
    try {
      apply(await fetchBranding())
      error.value = null
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Не удалось загрузить брендинг'
      applyDocumentBranding(serviceName.value, faviconUrl.value)
    } finally {
      loaded.value = true
    }
  }

  async function saveName(name: string) {
    const saved = await updateBrandingName(name)
    apply(saved)
    return saved
  }

  async function uploadAsset(kind: 'logo' | 'favicon', file: File) {
    const saved = await uploadBrandingAsset(kind, file)
    apply(saved)
    return saved
  }

  async function clearAsset(kind: 'logo' | 'favicon') {
    const saved = await clearBrandingAsset(kind)
    apply(saved)
    return saved
  }

  return {
    serviceName,
    logoUrl,
    faviconUrl,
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
