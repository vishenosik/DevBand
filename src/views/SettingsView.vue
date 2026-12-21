<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useThemeVars } from 'naive-ui'
import {
  ColorPaletteOutline,
  ImageOutline,
  ListOutline,
  MoonOutline,
  NotificationsOutline,
  PaperPlaneOutline,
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
import { isAuthEnabled, isAuthenticated } from '../auth/keycloak'
import { useBrandingState } from '../composables/useBranding'
import { useMobileLayout } from '../composables/useMobileLayout'
import { usePermissionsState } from '../composables/usePermissions'
import { useTheme } from '../composables/useTheme'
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

const SETTINGS_SECTION_IDS = ['notifications', 'telegram', 'branding', 'appearance'] as const

function isSettingsSectionId(value: string | undefined): value is SettingsSectionId {
  return SETTINGS_SECTION_IDS.includes(value as SettingsSectionId)
}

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
  themeMode,
  setThemeMode,
  paletteId,
  customColors,
  activeColors,
  setPaletteId,
  setCustomColor,
} = useTheme()

const isDark = computed({
  get: () => themeMode.value === 'dark',
  set: (value: boolean) => setThemeMode(value ? 'dark' : 'light'),
})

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
  faviconUrl: brandingFaviconUrl,
  saveName: saveBrandingName,
  uploadAsset: uploadBrandingAssetFile,
  clearAsset: clearBrandingAssetFile,
} = useBrandingState()

const navItems = computed<SettingsNavItem[]>(() => {
  const items: SettingsNavItem[] = [
    {
      id: 'notifications',
      label: 'Уведомления',
      icon: NotificationsOutline,
    },
  ]
  if (canTelegramSettings.value) {
    items.push({
      id: 'telegram',
      label: 'Telegram',
      icon: PaperPlaneOutline,
    })
  }
  if (canBrandingSettings.value) {
    items.push({
      id: 'branding',
      label: 'Брендинг',
      icon: ImageOutline,
    })
  }
  items.push({
    id: 'appearance',
    label: 'Внешний вид',
    icon: ColorPaletteOutline,
  })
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
  if (isSettingsSectionId(raw) && navItems.value.some((item) => item.id === raw)) {
    return raw
  }
  return navItems.value[0]?.id ?? 'notifications'
})

const activeSectionLabel = computed(
  () => navItems.value.find((item) => item.id === activeSection.value)?.label ?? 'Настройки',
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

    if (!raw) {
      if (route.name === 'settings') {
        void router.replace({ name: 'settings', params: { section: fallback } })
      }
      return
    }

    if (!isSettingsSectionId(raw) || !navItems.value.some((item) => item.id === raw)) {
      void router.replace({ name: 'settings', params: { section: fallback } })
    }
  },
  { immediate: true },
)

const authEnabled = isAuthEnabled()
const loggedIn = isAuthenticated()
const canUsePush = !authEnabled || loggedIn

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
    pushError.value = e instanceof Error ? e.message : 'Ошибка настройки уведомлений'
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
    telegramError.value = e instanceof Error ? e.message : 'Ошибка загрузки Telegram'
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
    telegramError.value = e instanceof Error ? e.message : 'Не удалось проверить бота'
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
    telegramError.value = e instanceof Error ? e.message : 'Ошибка изменения чата'
  }
}

async function onDeleteChat(id: string) {
  telegramError.value = null
  try {
    await deleteTelegramChat(id)
    telegramChats.value = telegramChats.value.filter((item) => item.id !== id)
  } catch (e) {
    telegramError.value = e instanceof Error ? e.message : 'Ошибка удаления чата'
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
    telegramError.value = e instanceof Error ? e.message : 'Ошибка сохранения шаблона'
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
    telegramError.value = e instanceof Error ? e.message : 'Ошибка превью шаблона'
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
    telegramError.value = e instanceof Error ? e.message : 'Ошибка сохранения шаблона дежурства'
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
    telegramError.value = e instanceof Error ? e.message : 'Ошибка превью шаблона дежурства'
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
const brandingUploading = ref<'logo' | 'favicon' | null>(null)
const brandingError = ref<string | null>(null)
const logoInput = ref<HTMLInputElement | null>(null)
const faviconInput = ref<HTMLInputElement | null>(null)
const brandingAccept = 'image/png,image/jpeg,image/gif,image/webp,image/svg+xml,image/x-icon,.ico,.svg,.png,.jpg,.jpeg,.gif,.webp'

watch(brandingServiceName, (value) => {
  brandingName.value = value
})

function pickBrandingAsset(kind: 'logo' | 'favicon') {
  if (kind === 'logo') {
    logoInput.value?.click()
    return
  }
  faviconInput.value?.click()
}

async function onBrandingFile(kind: 'logo' | 'favicon', event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (file.size > BRANDING_MAX_BYTES) {
    brandingError.value = 'Файл больше 1 МБ'
    return
  }

  brandingUploading.value = kind
  brandingError.value = null
  try {
    await uploadBrandingAssetFile(kind, file)
  } catch (e) {
    brandingError.value = e instanceof Error ? e.message : 'Не удалось загрузить изображение'
  } finally {
    brandingUploading.value = null
  }
}

async function onSaveBrandingName() {
  if (brandingSaving.value) return
  brandingSaving.value = true
  brandingError.value = null
  try {
    await saveBrandingName(brandingName.value)
  } catch (e) {
    brandingError.value = e instanceof Error ? e.message : 'Не удалось сохранить название'
  } finally {
    brandingSaving.value = false
  }
}

async function onResetBrandingName() {
  brandingName.value = DEFAULT_SERVICE_NAME
  await onSaveBrandingName()
}

async function onClearBrandingAsset(kind: 'logo' | 'favicon') {
  brandingError.value = null
  try {
    await clearBrandingAssetFile(kind)
  } catch (e) {
    brandingError.value = e instanceof Error ? e.message : 'Не удалось сбросить изображение'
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
          <n-h1 style="margin: 0">Настройки</n-h1>
        </div>
        <AppToolbarRail centered class="settings-page-header__toolbar">
          <AppToolbarGroup aria-label="Разделы">
            <AppToolbarButton
              :type="isNavShown ? 'primary' : 'default'"
              :aria-pressed="isNavShown"
              :aria-label="isNavShown ? 'Скрыть разделы' : 'Показать разделы'"
              :title="isNavShown ? 'Скрыть разделы' : 'Показать разделы'"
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
              Получать push-уведомления после порога ошибок подряд, не чаще одного раза на инцидент.
              Работает в установленном PWA и в браузере при выданном разрешении.
            </n-text>

            <n-alert v-if="!pushSupported" type="warning" :bordered="false">
              Этот браузер не поддерживает Web Push.
            </n-alert>

            <n-space v-else align="center" justify="space-between">
              <n-text>Push-уведомления о статусе</n-text>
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
                Токен бота задаётся только в окружении сервера
                (<n-text code>TELEGRAM_BOT_TOKEN</n-text>) и в интерфейс не передаётся. Напишите
                боту
                <n-text code>/start &lt;ключ&gt;</n-text>, чтобы подписаться. Ключ тоже задаётся в
                окружении и в интерфейсе не показывается. В группах бот видит команды, если privacy
                mode выключен у BotFather или бота добавили как администратора.
              </n-text>

              <n-alert v-if="telegramBot && !telegramBot.configured" type="warning" :bordered="false">
                Токен бота не задан в окружении сервера. Уведомления и проверка бота недоступны.
              </n-alert>

              <n-alert v-else-if="telegramBot?.configured" type="success" :bordered="false">
                Токен бота задан в окружении сервера
                <template v-if="telegramBot.bot_username">
                  · проверен как @{{ telegramBot.bot_username }}
                </template>
              </n-alert>

              <n-button
                :disabled="!telegramBot?.configured"
                :loading="telegramValidating"
                @click="onValidateTelegramBot"
              >
                Проверить бота
              </n-button>

              <n-divider />

              <n-text strong>Чаты</n-text>
              <n-empty v-if="!telegramChats.length" description="Пока никто не подписался через /start" />
              <n-table v-else :bordered="false" :single-line="false">
                <thead>
                  <tr>
                    <th>Чат</th>
                    <th>Включён</th>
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
                        Удалить
                      </n-button>
                    </td>
                  </tr>
                </tbody>
              </n-table>

              <n-divider />

              <n-text strong>Шаблон уведомления</n-text>
              <n-space align="center" justify="space-between">
                <n-text>Шаблон включён</n-text>
                <n-switch v-model:value="telegramTemplateEnabled" />
              </n-space>
              <n-input
                v-model:value="telegramTemplateBody"
                type="textarea"
                :rows="8"
                placeholder="Go text/template"
                class="mono"
              />
              <n-space>
                <n-button :loading="telegramSaving" @click="onSaveTelegramTemplate">
                  Сохранить шаблон
                </n-button>
                <n-button :loading="telegramPreviewLoading" @click="onPreviewTelegramTemplate">
                  Превью
                </n-button>
              </n-space>
              <n-alert v-if="telegramPreview" type="info" :bordered="false">
                <pre class="telegram-preview">{{ telegramPreview }}</pre>
              </n-alert>

              <n-divider />

              <n-text strong>Шаблон дежурства</n-text>
              <n-text depth="3">
                Отправляется в чаты в начале рабочего дня и по команде
                <n-text code>/duty</n-text>. Используйте
                <n-text code>{{ dutyMentionPlaceholder }}</n-text>, чтобы отметить дежурного.
              </n-text>
              <n-space align="center" justify="space-between">
                <n-text>Шаблон включён</n-text>
                <n-switch v-model:value="dutyTemplateEnabled" />
              </n-space>
              <n-input
                v-model:value="dutyTemplateBody"
                type="textarea"
                :rows="8"
                placeholder="Go text/template"
                class="mono"
              />
              <n-space>
                <n-button :loading="dutySaving" @click="onSaveDutyTemplate">
                  Сохранить шаблон дежурства
                </n-button>
                <n-button :loading="dutyPreviewLoading" @click="onPreviewDutyTemplate">
                  Превью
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

        <div v-show="activeSection === 'branding'" class="settings-panel">
          <n-space vertical :size="16">
            <n-text depth="3">
              Название сервиса, логотип и favicon применяются ко всему инстансу: вкладке браузера,
              боковой панели и главной странице. Если ничего не задано, используется брендинг
              DevBand.
            </n-text>

            <n-text strong>Название сервиса</n-text>
            <n-input
              v-model:value="brandingName"
              maxlength="80"
              show-count
              placeholder="DevBand"
            />
            <n-space>
              <n-button type="primary" :loading="brandingSaving" @click="onSaveBrandingName">
                Сохранить название
              </n-button>
              <n-button
                quaternary
                :disabled="brandingName === DEFAULT_SERVICE_NAME && brandingServiceName === DEFAULT_SERVICE_NAME"
                @click="onResetBrandingName"
              >
                Сбросить
              </n-button>
            </n-space>

            <n-divider />

            <n-text strong>Логотип</n-text>
            <n-text depth="3">PNG, JPEG, GIF, WebP, SVG или ICO, до 1 МБ.</n-text>
            <n-space align="center" :size="16">
              <div class="branding-preview">
                <DevBandLogo
                  :size="48"
                  :src="brandingLogoUrl"
                  :name="brandingServiceName"
                  class="branding-preview__mark"
                />
              </div>
              <n-space>
                <n-button :loading="brandingUploading === 'logo'" @click="pickBrandingAsset('logo')">
                  Загрузить
                </n-button>
                <n-button
                  quaternary
                  :disabled="!brandingLogoUrl"
                  @click="onClearBrandingAsset('logo')"
                >
                  Сбросить
                </n-button>
              </n-space>
            </n-space>
            <input
              ref="logoInput"
              type="file"
              :accept="brandingAccept"
              hidden
              @change="(event) => onBrandingFile('logo', event)"
            />

            <n-divider />

            <n-text strong>Favicon</n-text>
            <n-text depth="3">Отображается на вкладке браузера. PNG, JPEG, GIF, WebP, SVG или ICO, до 1 МБ.</n-text>
            <n-space align="center" :size="16">
              <div class="branding-preview branding-preview--favicon">
                <img
                  v-if="brandingFaviconUrl"
                  :src="brandingFaviconUrl"
                  alt="Favicon"
                  width="32"
                  height="32"
                />
                <img v-else src="/favicon.svg" alt="Favicon" width="32" height="32" />
              </div>
              <n-space>
                <n-button
                  :loading="brandingUploading === 'favicon'"
                  @click="pickBrandingAsset('favicon')"
                >
                  Загрузить
                </n-button>
                <n-button
                  quaternary
                  :disabled="!brandingFaviconUrl"
                  @click="onClearBrandingAsset('favicon')"
                >
                  Сбросить
                </n-button>
              </n-space>
            </n-space>
            <input
              ref="faviconInput"
              type="file"
              :accept="brandingAccept"
              hidden
              @change="(event) => onBrandingFile('favicon', event)"
            />

            <n-alert v-if="brandingError" type="error" :bordered="false">
              {{ brandingError }}
            </n-alert>
          </n-space>
        </div>

        <div v-show="activeSection === 'appearance'" class="settings-panel">
          <n-space vertical :size="16">
            <n-text depth="3">
              Настройки сохраняются в браузере и применяются только для текущего пользователя на этом
              устройстве.
            </n-text>

            <n-text strong>Тема</n-text>

            <n-space align="center" :size="12">
              <n-icon :depth="isDark ? 3 : 1" size="20">
                <SunnyOutline />
              </n-icon>
              <n-text :depth="isDark ? 3 : 1">Светлая</n-text>
              <n-switch v-model:value="isDark" size="large" />
              <n-text :depth="isDark ? 1 : 3">Тёмная</n-text>
              <n-icon :depth="isDark ? 1 : 3" size="20">
                <MoonOutline />
              </n-icon>
            </n-space>

            <n-divider />

            <n-text strong>Цветовая палитра</n-text>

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
                <span class="palette-option__label">{{ preset.label }}</span>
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
                <span class="palette-option__label">Своя палитра</span>
              </button>
            </div>

            <n-divider />

            <n-space justify="space-between" align="center">
              <n-text strong>Основные цвета интерфейса</n-text>
              <n-button
                v-if="paletteId !== DEFAULT_PALETTE_ID"
                quaternary
                size="small"
                @click="resetPalette"
              >
                Сбросить
              </n-button>
            </n-space>

            <div class="color-fields">
              <div v-for="field in SEMANTIC_COLOR_FIELDS" :key="field.key" class="color-field">
                <n-text>{{ field.label }}</n-text>
                <n-color-picker
                  :value="editableColors[field.key]"
                  :show-alpha="false"
                  size="small"
                  @update:value="(value: string | null) => updateColor(field.key, value)"
                />
              </div>
            </div>

            <n-alert v-if="activeColors" type="info" :bordered="false">
              Изменения применяются сразу ко всему интерфейсу: кнопкам, ссылкам, статусам и
              акцентным элементам.
            </n-alert>
          </n-space>
        </div>
      </section>
    </div>

    <n-drawer v-model:show="navOpen" placement="left" :width="300">
      <n-drawer-content title="Разделы" closable :native-scrollbar="false">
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
  width: 280px;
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
  width: 280px;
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

.branding-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border: 1px solid var(--n-border-color, var(--border));
  border-radius: 8px;
  background: var(--n-color, var(--card));
}

.branding-preview--favicon {
  width: 48px;
  height: 48px;
}

.branding-preview__mark {
  color: var(--n-primary-color);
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

  .color-field {
    flex-direction: column;
    align-items: stretch;
  }

  .color-field :deep(.n-color-picker) {
    width: 100%;
  }
}
</style>