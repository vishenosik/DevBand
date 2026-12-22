<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useThemeVars } from 'naive-ui'
import {
  CloudUploadOutline,
  ColorPaletteOutline,
  LanguageOutline,
  ListOutline,
  LogOutOutline,
  MoonOutline,
  NotificationsOutline,
  PaperPlaneOutline,
  RefreshOutline,
  PersonOutline,
  SettingsOutline,
  SunnyOutline,
} from '@vicons/ionicons5'
import { AppToolbarButton, AppToolbarGroup, AppToolbarRail } from '@app-toolbar'
import PageLayout from '../components/base/PageLayout.vue'
import SettingsSectionNav, {
  type SettingsNavItem,
  type SettingsSectionId,
} from '../components/settings/SettingsSectionNav.vue'
import {
  isPushSupported,
  isPushSubscribedLocally,
  subscribeToPush,
  syncPushSubscriptionState,
  unsubscribeFromPush,
} from '../api/push'
import {
  deleteTelegramChat,
  DUTY_TEMPLATE_PURPOSE,
  fetchTelegramBot,
  fetchTelegramChats,
  fetchTelegramTemplate,
  previewTelegramTemplate,
  setTelegramChatEnabled,
  upsertTelegramTemplate,
  validateTelegramBot,
  type TelegramBot,
  type TelegramChat,
} from '../api/telegram'
import { isAuthEnabled, isAuthenticated, logout } from '../auth'
import { useLocale } from '../composables/useLocale'
import { useBrandingState } from '../composables/useBranding'
import { fallbackError } from '../i18n'
import { useMobileLayout } from '../composables/useMobileLayout'
import { usePermissionsState } from '../composables/usePermissions'
import { THEME_BODY_COLORS, useTheme } from '../composables/useTheme'
import DevBandLogo from '../components/base/DevBandLogo.vue'
import { BRANDING_MAX_BYTES, DEFAULT_SERVICE_NAME } from '../api/branding'
import type { SemanticColors } from '../theme/colorUtils'
import {
  CUSTOM_PALETTE_ID,
  DEFAULT_PALETTE_ID,
  PALETTE_PRESETS,
  SEMANTIC_COLOR_FIELDS,
  findPalettePreset,
} from '../theme/palettes'

const SETTINGS_SECTION_IDS = [
  'notifications',
  'telegram',
  'appearance',
  'language',
  'account',
] as const
const SETTINGS_SECTION_ALIASES: Record<string, SettingsSectionId> = {
  branding: 'appearance',
}

function isSettingsSectionId(value: string | undefined): value is SettingsSectionId {
  return SETTINGS_SECTION_IDS.includes(value as SettingsSectionId)
}

function resolveSettingsSectionId(value: string | undefined): SettingsSectionId | undefined {
  if (isSettingsSectionId(value)) return value
  if (value && value in SETTINGS_SECTION_ALIASES) {
    return SETTINGS_SECTION_ALIASES[value]
  }
  return undefined
}

const { t } = useI18n()
const {
  preference: localePreference,
  browserLocale,
  setPreference: setLocalePreference,
  locales: appLocales,
  nativeNames,
} = useLocale()

const route = useRoute()
const router = useRouter()
const { isMobile } = useMobileLayout()
const themeVars = useThemeVars()
const settingsStyle = computed(() => ({
  '--settings-text': themeVars.value.textColor1,
  '--settings-primary': themeVars.value.primaryColor,
  '--app-toolbar-surface': themeVars.value.cardColor,
  '--app-toolbar-border': themeVars.value.dividerColor,
  color: themeVars.value.textColor1,
}))

const {
  themePreference,
  setThemePreference,
  paletteId,
  customColors,
  activeColors,
  setPaletteId,
  setCustomColor,
} = useTheme()

const editableColors = computed<SemanticColors>(() => {
  if (paletteId.value === CUSTOM_PALETTE_ID) {
    return customColors.value
  }

  const preset = findPalettePreset(paletteId.value)
  return preset?.colors ?? customColors.value
})

const { canTelegramSettings, canBrandingSettings } = usePermissionsState()
const {
  serviceName: brandingServiceName,
  logoUrl: brandingLogoUrl,
  logoDarkUrl: brandingLogoDarkUrl,
  saveName: saveBrandingName,
  uploadAsset: uploadBrandingAssetFile,
  clearAsset: clearBrandingAssetFile,
} = useBrandingState()

const authEnabled = isAuthEnabled()
const loggedIn = isAuthenticated()
const canUsePush = !authEnabled || loggedIn

function onLogout() {
  logout()
}

const navItems = computed<SettingsNavItem[]>(() => {
  const items: SettingsNavItem[] = [
    {
      id: 'notifications',
      label: t('settings.notifications.title'),
      icon: NotificationsOutline,
    },
  ]
  if (canTelegramSettings.value) {
    items.push({
      id: 'telegram',
      label: t('settings.telegram.title'),
      icon: PaperPlaneOutline,
    })
  }
  items.push(
    {
      id: 'appearance',
      label: t('settings.appearance.title'),
      icon: ColorPaletteOutline,
    },
    {
      id: 'language',
      label: t('settings.language.title'),
      icon: LanguageOutline,
    },
  )
  if (authEnabled && loggedIn) {
    items.push({
      id: 'account',
      label: t('settings.account.title'),
      icon: PersonOutline,
    })
  }
  return items
})

const navOpen = ref(false)
const navVisible = ref(true)
const isNavShown = computed(() => (isMobile.value ? navOpen.value : navVisible.value))

function toggleNav() {
  if (isMobile.value) {
    navOpen.value = !navOpen.value
    return
  }
  navVisible.value = !navVisible.value
}

const activeSection = computed<SettingsSectionId>(() => {
  const param = route.params.section
  const raw = Array.isArray(param) ? param[0] : param
  const resolved = resolveSettingsSectionId(raw)
  if (resolved && navItems.value.some((item) => item.id === resolved)) {
    return resolved
  }
  return navItems.value[0]?.id ?? 'notifications'
})

const activeSectionLabel = computed(
  () => navItems.value.find((item) => item.id === activeSection.value)?.label ?? t('settings.title'),
)

function selectSection(id: SettingsSectionId) {
  if (isMobile.value) {
    navOpen.value = false
  }
  void router.replace({ name: 'settings', params: { section: id } })
}

watch(
  () => [route.params.section, navItems.value.map((item) => item.id).join(',')] as const,
  () => {
    const param = route.params.section
    const raw = Array.isArray(param) ? param[0] : param
    const fallback = navItems.value[0]?.id ?? 'notifications'
    const resolved = resolveSettingsSectionId(raw)

    if (!raw) {
      if (route.name === 'settings') {
        void router.replace({ name: 'settings', params: { section: fallback } })
      }
      return
    }

    if (resolved && raw !== resolved) {
      void router.replace({ name: 'settings', params: { section: resolved } })
      return
    }

    if (!resolved || !navItems.value.some((item) => item.id === resolved)) {
      void router.replace({ name: 'settings', params: { section: fallback } })
    }
  },
  { immediate: true },
)

const pushSupported = isPushSupported()
const pushEnabled = ref(isPushSubscribedLocally())
const pushLoading = ref(false)
const pushError = ref<string | null>(null)

const telegramLoading = ref(false)
const telegramSaving = ref(false)
const telegramValidating = ref(false)
const telegramError = ref<string | null>(null)
const telegramBot = ref<TelegramBot | null>(null)
const telegramChats = ref<TelegramChat[]>([])
const telegramTemplateBody = ref('')
const telegramTemplateEnabled = ref(true)
const telegramPreview = ref('')
const telegramPreviewLoading = ref(false)
const dutyTemplateBody = ref('')
const dutyTemplateEnabled = ref(true)
const dutyPreview = ref('')
const dutyPreviewLoading = ref(false)
const dutySaving = ref(false)

onMounted(async () => {
  if (!canUsePush || !pushSupported) return
  try {
    pushEnabled.value = await syncPushSubscriptionState()
  } catch {
    pushEnabled.value = isPushSubscribedLocally()
  }
})

watch(
  canTelegramSettings,
  (allowed) => {
    if (allowed) void loadTelegram()
  },
  { immediate: true },
)

async function onPushToggle(value: boolean) {
  if (pushLoading.value) return
  pushLoading.value = true
  pushError.value = null
  try {
    if (value) {
      await subscribeToPush()
      pushEnabled.value = true
    } else {
      await unsubscribeFromPush()
      pushEnabled.value = false
    }
  } catch (e) {
    pushError.value = fallbackError(e, 'settings.notifications.error')
    pushEnabled.value = await syncPushSubscriptionState().catch(() => false)
  } finally {
    pushLoading.value = false
  }
}

function selectPreset(id: string) {
  setPaletteId(id)
}

function updateColor(key: keyof SemanticColors, value: string | null) {
  if (!value) return
  setCustomColor(key, value)
}

function resetPalette() {
  setPaletteId(DEFAULT_PALETTE_ID)
}

function isPresetActive(id: string) {
  return paletteId.value === id
}

async function loadTelegram() {
  telegramLoading.value = true
  telegramError.value = null
  try {
    const [bot, chats, template, dutyTemplate] = await Promise.all([
      fetchTelegramBot(),
      fetchTelegramChats(),
      fetchTelegramTemplate(),
      fetchTelegramTemplate(DUTY_TEMPLATE_PURPOSE),
    ])
    telegramBot.value = bot
    telegramChats.value = chats
    telegramTemplateBody.value = template?.body ?? ''
    telegramTemplateEnabled.value = template?.enabled ?? true
    telegramPreview.value = ''
    dutyTemplateBody.value = dutyTemplate?.body ?? ''
    dutyTemplateEnabled.value = dutyTemplate?.enabled ?? true
    dutyPreview.value = ''
  } catch (e) {
    telegramError.value = fallbackError(e, 'settings.telegram.loadError')
  } finally {
    telegramLoading.value = false
  }
}

async function onValidateTelegramBot() {
  if (telegramValidating.value) return
  telegramValidating.value = true
  telegramError.value = null
  try {
    telegramBot.value = await validateTelegramBot()
  } catch (e) {
    telegramError.value = fallbackError(e, 'settings.telegram.validateError')
  } finally {
    telegramValidating.value = false
  }
}

async function onToggleChat(chat: TelegramChat, enabled: boolean) {
  telegramError.value = null
  try {
    const saved = await setTelegramChatEnabled(chat.id, enabled)
    telegramChats.value = telegramChats.value.map((item) => (item.id === saved.id ? saved : item))
  } catch (e) {
    telegramError.value = fallbackError(e, 'settings.telegram.chatUpdateError')
  }
}

async function onDeleteChat(id: string) {
  telegramError.value = null
  try {
    await deleteTelegramChat(id)
    telegramChats.value = telegramChats.value.filter((item) => item.id !== id)
  } catch (e) {
    telegramError.value = fallbackError(e, 'settings.telegram.chatDeleteError')
  }
}

async function onSaveTelegramTemplate() {
  if (telegramSaving.value) return
  telegramSaving.value = true
  telegramError.value = null
  try {
    const saved = await upsertTelegramTemplate({
      body: telegramTemplateBody.value,
      enabled: telegramTemplateEnabled.value,
    })
    telegramTemplateBody.value = saved.body
    telegramTemplateEnabled.value = saved.enabled
  } catch (e) {
    telegramError.value = fallbackError(e, 'settings.telegram.templateSaveError')
  } finally {
    telegramSaving.value = false
  }
}

async function onPreviewTelegramTemplate() {
  telegramPreviewLoading.value = true
  telegramError.value = null
  try {
    telegramPreview.value = await previewTelegramTemplate(telegramTemplateBody.value)
  } catch (e) {
    telegramError.value = fallbackError(e, 'settings.telegram.templatePreviewError')
  } finally {
    telegramPreviewLoading.value = false
  }
}

async function onSaveDutyTemplate() {
  if (dutySaving.value) return
  dutySaving.value = true
  telegramError.value = null
  try {
    const saved = await upsertTelegramTemplate({
      purpose: DUTY_TEMPLATE_PURPOSE,
      body: dutyTemplateBody.value,
      enabled: dutyTemplateEnabled.value,
    })
    dutyTemplateBody.value = saved.body
    dutyTemplateEnabled.value = saved.enabled
  } catch (e) {
    telegramError.value = fallbackError(e, 'settings.telegram.dutyTemplateSaveError')
  } finally {
    dutySaving.value = false
  }
}

async function onPreviewDutyTemplate() {
  dutyPreviewLoading.value = true
  telegramError.value = null
  try {
    dutyPreview.value = await previewTelegramTemplate(dutyTemplateBody.value, DUTY_TEMPLATE_PURPOSE)
  } catch (e) {
    telegramError.value = fallbackError(e, 'settings.telegram.dutyTemplatePreviewError')
  } finally {
    dutyPreviewLoading.value = false
  }
}

function chatLabel(chat: TelegramChat) {
  if (chat.title) return chat.title
  if (chat.username) return `@${chat.username}`
  return String(chat.chat_id)
}

const dutyMentionPlaceholder = '{{.TelegramMention}}'

const brandingName = ref(brandingServiceName.value)
const brandingSaving = ref(false)
const brandingUploading = ref(false)
const brandingError = ref<string | null>(null)
const logoInput = ref<HTMLInputElement | null>(null)
const editingDarkLogo = ref(false)
const brandingAccept = 'image/png,image/jpeg,image/gif,image/webp,image/svg+xml,image/x-icon,.ico,.svg,.png,.jpg,.jpeg,.gif,.webp'

const editingLogoKind = computed(() => (editingDarkLogo.value ? 'logo_dark' : 'logo'))
const editingLogoUrl = computed(() =>
  editingDarkLogo.value ? brandingLogoDarkUrl.value : brandingLogoUrl.value,
)
const showEditingLogo = computed(() => !editingDarkLogo.value || Boolean(brandingLogoDarkUrl.value))

let brandingNameSaveTimer: ReturnType<typeof setTimeout> | null = null

function clearBrandingNameSaveTimer() {
  if (!brandingNameSaveTimer) return
  clearTimeout(brandingNameSaveTimer)
  brandingNameSaveTimer = null
}

watch(brandingServiceName, (value) => {
  if (value === brandingName.value) return
  brandingName.value = value
})

watch(brandingName, (value) => {
  if (value === brandingServiceName.value) return
  clearBrandingNameSaveTimer()
  brandingNameSaveTimer = setTimeout(() => {
    brandingNameSaveTimer = null
    void onSaveBrandingName()
  }, 400)
})

onUnmounted(clearBrandingNameSaveTimer)

function pickBrandingAsset() {
  if (brandingUploading.value) return
  logoInput.value?.click()
}

async function onBrandingFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (file.size > BRANDING_MAX_BYTES) {
    brandingError.value = 'Файл больше 1 МБ'
    return
  }

  brandingUploading.value = true
  brandingError.value = null
  try {
    await uploadBrandingAssetFile(editingLogoKind.value, file)
  } catch (e) {
    brandingError.value = e instanceof Error ? e.message : 'Не удалось загрузить изображение'
  } finally {
    brandingUploading.value = false
  }
}

async function onSaveBrandingName() {
  clearBrandingNameSaveTimer()
  if (brandingSaving.value || brandingName.value === brandingServiceName.value) return
  brandingSaving.value = true
  brandingError.value = null
  try {
    await saveBrandingName(brandingName.value)
  } catch (e) {
    brandingError.value = e instanceof Error ? e.message : 'Не удалось сохранить название'
  } finally {
    brandingSaving.value = false
  }
  if (!brandingError.value && brandingName.value !== brandingServiceName.value) {
    void onSaveBrandingName()
  }
}

async function onResetBrandingName() {
  brandingName.value = DEFAULT_SERVICE_NAME
  await onSaveBrandingName()
}

async function onClearBrandingAsset() {
  brandingError.value = null
  try {
    await clearBrandingAssetFile(editingLogoKind.value)
  } catch (e) {
    brandingError.value = e instanceof Error ? e.message : 'Не удалось сбросить изображение'
  }
}

function onLocalePreference(value: string | number) {
  if (value === 'system' || value === 'en' || value === 'ru') {
    setLocalePreference(value)
  }
}
</script>

<template>
  <PageLayout>
    <template #header>
      <div class="settings-page-header" :style="settingsStyle">
        <div class="settings-page-header__title">
          <n-icon
            :size="28"
            color="var(--n-primary-color)"
            style="display: flex; align-items: center; line-height: 1"
          >
            <SettingsOutline />
          </n-icon>
          <n-h1 style="margin: 0">{{ $t('settings.title') }}</n-h1>
        </div>
        <AppToolbarRail centered class="settings-page-header__toolbar">
          <AppToolbarGroup :aria-label="$t('common.sections')">
            <AppToolbarButton
              :type="isNavShown ? 'primary' : 'default'"
              :aria-pressed="isNavShown"
              :aria-label="isNavShown ? $t('common.hideSections') : $t('common.showSections')"
              :title="isNavShown ? $t('common.hideSections') : $t('common.showSections')"
              @click="toggleNav"
            >
              <template #icon>
                <n-icon :size="20"><ListOutline /></n-icon>
              </template>
            </AppToolbarButton>
          </AppToolbarGroup>
        </AppToolbarRail>
      </div>
    </template>

    <div class="settings-shell" :style="settingsStyle">
      <Transition name="settings-nav">
        <aside v-if="!isMobile && navVisible" class="settings-shell__nav">
          <n-scrollbar class="settings-shell__nav-scroll">
            <div class="settings-shell__nav-inner">
              <SettingsSectionNav
                :items="navItems"
                :active-id="activeSection"
                @select="selectSection"
              />
            </div>
          </n-scrollbar>
        </aside>
      </Transition>

      <section class="settings-shell__main">
        <n-h2 class="settings-shell__section-title">{{ activeSectionLabel }}</n-h2>

        <div v-show="activeSection === 'notifications'" class="settings-panel">
          <n-space vertical :size="12">
            <n-text depth="3">
              {{ $t('settings.notifications.description') }}
            </n-text>

            <n-alert v-if="!pushSupported" type="warning" :bordered="false">
              {{ $t('settings.notifications.unsupported') }}
            </n-alert>

            <n-space v-else align="center" justify="space-between">
              <n-text>{{ $t('settings.notifications.toggle') }}</n-text>
              <n-switch
                :value="pushEnabled"
                :loading="pushLoading"
                @update:value="onPushToggle"
              />
            </n-space>

            <n-alert v-if="pushError" type="error" :bordered="false">
              {{ pushError }}
            </n-alert>
          </n-space>
        </div>

        <div v-show="activeSection === 'telegram'" class="settings-panel">
          <n-spin :show="telegramLoading">
            <n-space vertical :size="12">
              <n-text depth="3">
                <i18n-t keypath="settings.telegram.intro" tag="span">
                  <template #token>
                    <n-text code>TELEGRAM_BOT_TOKEN</n-text>
                  </template>
                  <template #start>
                    <n-text code>{{ $t('settings.telegram.startCommand') }}</n-text>
                  </template>
                </i18n-t>
              </n-text>

              <n-alert v-if="telegramBot && !telegramBot.configured" type="warning" :bordered="false">
                {{ $t('settings.telegram.notConfigured') }}
              </n-alert>

              <n-alert v-else-if="telegramBot?.configured" type="success" :bordered="false">
                {{ $t('settings.telegram.configured') }}
                <template v-if="telegramBot.bot_username">
                  {{ $t('settings.telegram.verifiedAs', { username: telegramBot.bot_username }) }}
                </template>
              </n-alert>

              <n-button
                :disabled="!telegramBot?.configured"
                :loading="telegramValidating"
                @click="onValidateTelegramBot"
              >
                {{ $t('settings.telegram.validate') }}
              </n-button>

              <n-divider />

              <n-text strong>{{ $t('settings.telegram.chats') }}</n-text>
              <n-empty v-if="!telegramChats.length" :description="$t('settings.telegram.chatsEmpty')" />
              <n-table v-else :bordered="false" :single-line="false">
                <thead>
                  <tr>
                    <th>{{ $t('settings.telegram.chat') }}</th>
                    <th>{{ $t('common.enabled') }}</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="chat in telegramChats" :key="chat.id">
                    <td>
                      <n-text>{{ chatLabel(chat) }}</n-text>
                      <n-text v-if="chat.chat_type" depth="3"> · {{ chat.chat_type }}</n-text>
                    </td>
                    <td>
                      <n-switch
                        :value="chat.enabled"
                        @update:value="(value: boolean) => onToggleChat(chat, value)"
                      />
                    </td>
                    <td>
                      <n-button size="small" quaternary type="error" @click="onDeleteChat(chat.id)">
                        {{ $t('common.delete') }}
                      </n-button>
                    </td>
                  </tr>
                </tbody>
              </n-table>

              <n-divider />

              <n-text strong>{{ $t('settings.telegram.notificationTemplate') }}</n-text>
              <n-space align="center" justify="space-between">
                <n-text>{{ $t('settings.telegram.templateEnabled') }}</n-text>
                <n-switch v-model:value="telegramTemplateEnabled" />
              </n-space>
              <n-input
                v-model:value="telegramTemplateBody"
                type="textarea"
                :rows="8"
                :placeholder="$t('settings.telegram.templatePlaceholder')"
                class="mono"
              />
              <n-space>
                <n-button :loading="telegramSaving" @click="onSaveTelegramTemplate">
                  {{ $t('settings.telegram.saveTemplate') }}
                </n-button>
                <n-button :loading="telegramPreviewLoading" @click="onPreviewTelegramTemplate">
                  {{ $t('common.preview') }}
                </n-button>
              </n-space>
              <n-alert v-if="telegramPreview" type="info" :bordered="false">
                <pre class="telegram-preview">{{ telegramPreview }}</pre>
              </n-alert>

              <n-divider />

              <n-text strong>{{ $t('settings.telegram.dutyTemplate') }}</n-text>
              <n-text depth="3">
                <i18n-t keypath="settings.telegram.dutyTemplateHint" tag="span">
                  <template #command>
                    <n-text code>/duty</n-text>
                  </template>
                  <template #mention>
                    <n-text code>{{ dutyMentionPlaceholder }}</n-text>
                  </template>
                </i18n-t>
              </n-text>
              <n-space align="center" justify="space-between">
                <n-text>{{ $t('settings.telegram.templateEnabled') }}</n-text>
                <n-switch v-model:value="dutyTemplateEnabled" />
              </n-space>
              <n-input
                v-model:value="dutyTemplateBody"
                type="textarea"
                :rows="8"
                :placeholder="$t('settings.telegram.templatePlaceholder')"
                class="mono"
              />
              <n-space>
                <n-button :loading="dutySaving" @click="onSaveDutyTemplate">
                  {{ $t('settings.telegram.saveDutyTemplate') }}
                </n-button>
                <n-button :loading="dutyPreviewLoading" @click="onPreviewDutyTemplate">
                  {{ $t('common.preview') }}
                </n-button>
              </n-space>
              <n-alert v-if="dutyPreview" type="info" :bordered="false">
                <pre class="telegram-preview">{{ dutyPreview }}</pre>
              </n-alert>

              <n-alert v-if="telegramError" type="error" :bordered="false">
                {{ telegramError }}
              </n-alert>
            </n-space>
          </n-spin>
        </div>

        <div v-show="activeSection === 'appearance'" class="settings-panel">
          <n-space vertical :size="16">
            <template v-if="canBrandingSettings">
              <n-text strong>Название сервиса</n-text>
              <n-text depth="3">
                Название сервиса и логотип применяются ко всему инстансу: вкладке браузера, боковой
                панели и главной странице. Логотип также используется как favicon. Если ничего не
                задано, используется брендинг DevBand.
              </n-text> 

              <div class="settings-control-row">
                <n-input
                  v-model:value="brandingName"
                  maxlength="80"
                  show-count
                  placeholder="DevBand"
                  class="settings-control-row__field"
                  @blur="onSaveBrandingName"
                />
                <div class="settings-icon-actions">
                  <n-button
                    class="settings-icon-btn"
                    circle
                    quaternary
                    :disabled="brandingName === DEFAULT_SERVICE_NAME && brandingServiceName === DEFAULT_SERVICE_NAME"
                    aria-label="Сбросить название"
                    title="Сбросить"
                    @click="onResetBrandingName"
                  >
                    <template #icon>
                      <n-icon :size="20"><RefreshOutline /></n-icon>
                    </template>
                  </n-button>
                </div>
              </div>

              <n-divider />

              <n-text strong>Логотип</n-text>
              <n-text depth="3">
                PNG, JPEG, GIF, WebP, SVG или ICO, до 1 МБ. Также отображается на вкладке браузера.
                Для тёмной темы можно задать отдельный логотип; если его нет, используется светлый
                или брендинг DevBand.
              </n-text>
              <div class="settings-logo-row">
                <div
                  class="branding-preview"
                  :class="{
                    'branding-preview--dark': editingDarkLogo,
                    'branding-preview--busy': brandingUploading,
                  }"
                  role="button"
                  tabindex="0"
                  aria-label="Загрузить логотип"
                  title="Загрузить"
                  @click="pickBrandingAsset"
                  @keydown.enter.prevent="pickBrandingAsset"
                  @keydown.space.prevent="pickBrandingAsset"
                >
                  <DevBandLogo
                    v-if="showEditingLogo"
                    :size="48"
                    :src="editingLogoUrl"
                    :name="brandingServiceName"
                    class="branding-preview__mark"
                  />
                  <span class="branding-preview__upload" aria-hidden="true">
                    <n-icon :size="22"><CloudUploadOutline /></n-icon>
                  </span>
                </div>
                <div class="settings-icon-actions">
                  <div class="settings-theme-toggle">
                    <n-icon :depth="editingDarkLogo ? 3 : 1" :size="20">
                      <SunnyOutline />
                    </n-icon>
                    <n-switch v-model:value="editingDarkLogo" size="large" />
                    <n-icon :depth="editingDarkLogo ? 1 : 3" :size="20">
                      <MoonOutline />
                    </n-icon>
                  </div>
                  <n-button
                    class="settings-icon-btn"
                    circle
                    quaternary
                    :disabled="!editingLogoUrl"
                    aria-label="Сбросить логотип"
                    title="Сбросить"
                    @click="onClearBrandingAsset"
                  >
                    <template #icon>
                      <n-icon :size="20"><RefreshOutline /></n-icon>
                    </template>
                  </n-button>
                </div>
              </div>
              <input
                ref="logoInput"
                type="file"
                :accept="brandingAccept"
                hidden
                @change="onBrandingFile"
              />

              <n-alert v-if="brandingError" type="error" :bordered="false">
                {{ brandingError }}
              </n-alert>

              <n-divider />
            </template>

            <n-text strong>{{ $t('settings.appearance.theme') }}</n-text>
            <n-text depth="3">
              {{ $t('settings.appearance.description') }}
            </n-text>

            <div class="settings-theme-mode" role="radiogroup" aria-label="Тема">
              <n-button
                class="settings-icon-btn"
                :class="{ 'settings-theme-mode__btn--active': themePreference === 'system' }"
                circle
                role="radio"
                :aria-checked="themePreference === 'system'"
                aria-label="Системная"
                title="Системная"
                @click="setThemePreference('system')"
              >
                <template #icon>
                  <n-icon :size="20"><SettingsOutline /></n-icon>
                </template>
              </n-button>
              <n-button
                class="settings-icon-btn"
                :class="{ 'settings-theme-mode__btn--active': themePreference === 'light' }"
                circle
                role="radio"
                :aria-checked="themePreference === 'light'"
                aria-label="Светлая"
                title="Светлая"
                @click="setThemePreference('light')"
              >
                <template #icon>
                  <n-icon :size="20"><SunnyOutline /></n-icon>
                </template>
              </n-button>
              <n-button
                class="settings-icon-btn"
                :class="{ 'settings-theme-mode__btn--active': themePreference === 'dark' }"
                circle
                role="radio"
                :aria-checked="themePreference === 'dark'"
                aria-label="Тёмная"
                title="Тёмная"
                @click="setThemePreference('dark')"
              >
                <template #icon>
                  <n-icon :size="20"><MoonOutline /></n-icon>
                </template>
              </n-button>
            </div>

            <n-divider />

            <n-text strong>{{ $t('settings.appearance.palette') }}</n-text>

            <div class="palette-grid">
              <button
                v-for="preset in PALETTE_PRESETS"
                :key="preset.id"
                type="button"
                class="palette-option"
                :class="{ 'palette-option--active': isPresetActive(preset.id) }"
                @click="selectPreset(preset.id)"
              >
                <span class="palette-option__swatches">
                  <span
                    v-for="colorKey in ['primary', 'success', 'warning', 'error', 'info']"
                    :key="colorKey"
                    class="palette-option__swatch"
                    :style="{ backgroundColor: preset.colors[colorKey as keyof SemanticColors] }"
                  />
                </span>
                <span class="palette-option__label">{{ $t(`settings.appearance.palettes.${preset.id}`) }}</span>
              </button>

              <button
                type="button"
                class="palette-option"
                :class="{ 'palette-option--active': isPresetActive(CUSTOM_PALETTE_ID) }"
                @click="selectPreset(CUSTOM_PALETTE_ID)"
              >
                <span class="palette-option__swatches palette-option__swatches--custom">
                  <span
                    v-for="colorKey in ['primary', 'success', 'warning', 'error', 'info']"
                    :key="colorKey"
                    class="palette-option__swatch"
                    :style="{ backgroundColor: editableColors[colorKey as keyof SemanticColors] }"
                  />
                </span>
                <span class="palette-option__label">{{ $t('settings.appearance.customPalette') }}</span>
              </button>
            </div>

            <n-divider />

            <div class="settings-section-heading">
              <n-text strong>{{ $t('settings.appearance.semanticColors') }}</n-text>
              <n-button
                v-if="paletteId !== DEFAULT_PALETTE_ID"
                class="settings-icon-btn"
                circle
                quaternary
                aria-label="Сбросить палитру"
                title="Сбросить"
                @click="resetPalette"
              >
                <template #icon>
                  <n-icon :size="20"><RefreshOutline /></n-icon>
                </template>
              </n-button>
            </div>

            <div class="color-fields">
              <div v-for="field in SEMANTIC_COLOR_FIELDS" :key="field.key" class="color-field">
                <n-text>{{ $t(`settings.appearance.colors.${field.key}`) }}</n-text>
                <n-color-picker
                  :value="editableColors[field.key]"
                  :show-alpha="false"
                  size="small"
                  @update:value="(value: string | null) => updateColor(field.key, value)"
                />
              </div>
            </div>

            <n-alert v-if="activeColors" type="info" :bordered="false">
              {{ $t('settings.appearance.livePreview') }}
            </n-alert>
          </n-space>
        </div>

        <div v-show="activeSection === 'language'" class="settings-panel">
          <n-space vertical :size="16">
            <n-text depth="3">
              {{ $t('settings.language.description') }}
            </n-text>

            <n-radio-group
              :value="localePreference"
              name="devband-locale"
              @update:value="onLocalePreference"
            >
              <n-space vertical :size="12">
                <n-radio value="system">
                  {{ $t('settings.language.browser', { language: nativeNames[browserLocale] }) }}
                </n-radio>
                <n-radio v-for="code in appLocales" :key="code" :value="code">
                  {{ nativeNames[code] }}
                </n-radio>
              </n-space>
            </n-radio-group>

            <n-text depth="3">
              {{ $t('settings.language.browserHint', { language: nativeNames[browserLocale] }) }}
            </n-text>
          </n-space>
        </div>

        <div v-show="activeSection === 'account'" class="settings-panel">
          <n-space vertical :size="12">
            <n-text depth="3">{{ $t('settings.account.logoutDescription') }}</n-text>
            <n-button type="error" ghost @click="onLogout">
              <template #icon>
                <n-icon><LogOutOutline /></n-icon>
              </template>
              {{ $t('settings.account.logout') }}
            </n-button>
          </n-space>
        </div>
      </section>
    </div>

    <n-drawer v-model:show="navOpen" placement="left" :width="300">
      <n-drawer-content :title="$t('common.sections')" closable :native-scrollbar="false">
        <SettingsSectionNav
          :items="navItems"
          :active-id="activeSection"
          @select="selectSection"
        />
      </n-drawer-content>
    </n-drawer>
  </PageLayout>
</template>

<style scoped>
.settings-page-header {
  position: relative;
  display: flex;
  align-items: center;
  min-height: 2.25rem;
}

.settings-page-header__title {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.settings-page-header__toolbar {
  pointer-events: none;
}

.settings-page-header__toolbar :deep(.app-toolbar__group),
.settings-page-header__toolbar :deep(.app-toolbar__btn) {
  pointer-events: auto;
}

.settings-shell {
  display: flex;
  align-items: flex-start;
  box-sizing: border-box;
  margin: -24px -32px -32px;
  min-height: calc(100vh - 5rem);
}

.settings-shell__nav {
  width: 230px;
  flex-shrink: 0;
  position: sticky;
  top: var(--page-header-height, 4rem);
  align-self: flex-start;
  height: calc(100vh - var(--page-header-height, 4rem));
  max-height: calc(100vh - var(--page-header-height, 4rem));
  overflow: hidden;
  background: transparent;
  color: var(--settings-text, inherit);
  z-index: 1;
}

.settings-shell__nav-scroll {
  height: 100%;
}

.settings-shell__nav-scroll :deep(.n-scrollbar-container) {
  max-height: 100%;
}

.settings-shell__nav-inner {
  width: 230px;
  padding: 8px 12px 24px;
  box-sizing: border-box;
}

.settings-nav-enter-active,
.settings-nav-leave-active {
  overflow: hidden;
  transition:
    width 0.32s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.24s ease,
    transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}

.settings-nav-enter-active .settings-shell__nav-inner,
.settings-nav-leave-active .settings-shell__nav-inner {
  transition:
    opacity 0.24s ease,
    transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}

.settings-nav-enter-from,
.settings-nav-leave-to {
  width: 0;
  opacity: 0;
  transform: translateX(-16px);
}

.settings-nav-enter-from .settings-shell__nav-inner,
.settings-nav-leave-to .settings-shell__nav-inner {
  opacity: 0;
  transform: translateX(-8px) scale(0.98);
  transform-origin: left center;
}

.settings-shell__main {
  flex: 1;
  min-width: 0;
  padding: 0px 60px 48px;
}

.settings-shell__section-title {
  margin: 8px 0 24px;
}

.settings-panel {
  max-width: none;
}

.telegram-preview {
  margin: 0;
  white-space: pre-wrap;
  font-family: inherit;
}

.mono :deep(.n-input__input-el) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 13px;
}

.settings-control-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: nowrap;
  width: 100%;
  max-width: 720px;
}

.settings-control-row__field {
  flex: 1 1 auto;
  min-width: 0;
}

.settings-logo-row {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: nowrap;
}

.settings-icon-actions {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  gap: 8px;
}

.settings-icon-btn {
  width: 34px;
  min-width: 34px;
  height: 34px;
  padding: 0;
  border-radius: 50%;
}

.settings-icon-btn :deep(.n-button__state-border),
.settings-icon-btn :deep(.n-button__border),
.settings-icon-btn :deep(.n-base-wave) {
  border-radius: 50%;
}

.settings-section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.settings-theme-toggle {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  gap: 12px;
  line-height: 1;
}

.settings-theme-toggle :deep(.n-icon) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.settings-theme-toggle :deep(.n-text) {
  display: inline-flex;
  align-items: center;
  line-height: 1;
}

.settings-theme-mode {
  display: inline-flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: 8px;
}

.settings-theme-mode__btn--active :deep(.n-icon) {
  color: var(--settings-primary);
}

.branding-preview {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 64px;
  height: 64px;
  border: 1px solid rgba(0, 0, 0, 0.12);
  border-radius: 8px;
  background: v-bind('THEME_BODY_COLORS.light');
  cursor: pointer;
  overflow: hidden;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease;
}

.branding-preview:focus-visible {
  outline: 2px solid var(--n-primary-color);
  outline-offset: 2px;
}

.branding-preview--dark {
  background: v-bind('THEME_BODY_COLORS.dark');
  border-color: rgba(255, 255, 255, 0.16);
}

.branding-preview--busy {
  pointer-events: none;
}

.branding-preview__mark {
  color: var(--n-primary-color);
}

.branding-preview__upload {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  background: rgba(0, 0, 0, 0.45);
  opacity: 0;
  transition: opacity 0.2s ease;
}

.branding-preview:hover .branding-preview__upload,
.branding-preview:focus-visible .branding-preview__upload,
.branding-preview--busy .branding-preview__upload {
  opacity: 1;
}

.palette-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 12px;
}

.palette-option {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  padding: 12px;
  border: 1px solid var(--n-border-color, var(--border));
  border-radius: 8px;
  background: var(--n-color, var(--card));
  cursor: pointer;
  text-align: left;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.palette-option:hover {
  border-color: var(--n-primary-color-hover);
}

.palette-option--active {
  border-color: var(--n-primary-color);
  box-shadow: 0 0 0 1px var(--n-primary-color);
}

.palette-option__swatches {
  display: flex;
  gap: 4px;
}

.palette-option__swatches--custom {
  opacity: 0.95;
}

.palette-option__swatch {
  flex: 1;
  height: 20px;
  border-radius: 4px;
}

.palette-option__label {
  font-size: 13px;
  color: var(--n-text-color);
}

.color-fields {
  display: grid;
  gap: 12px;
}

.color-field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.color-field :deep(.n-color-picker) {
  width: 180px;
}

@media (max-width: 768px) {
  .settings-shell {
    margin: -16px;
    min-height: 0;
  }

  .settings-shell__main {
    padding: 8px 16px 24px;
  }

  .palette-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .settings-control-row,
  .settings-logo-row {
    flex-wrap: wrap;
  }

  .color-field {
    flex-direction: column;
    align-items: stretch;
  }

  .color-field :deep(.n-color-picker) {
    width: 100%;
  }
}
</style>