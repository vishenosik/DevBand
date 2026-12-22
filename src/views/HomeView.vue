<script setup lang="ts">
import DutyTodayCard from '../components/duty/DutyTodayCard.vue'
import PageLayout from '../components/base/PageLayout.vue'
import DevBandLogo from '../components/base/DevBandLogo.vue'
import { useBrandingState } from '../composables/useBranding'

const { serviceName, activeLogoUrl } = useBrandingState()
import { usePermissionsState } from '../composables/usePermissions'

const { canViewWiki, canViewServices, canViewDuty } = usePermissionsState()
</script>

<template>
  <PageLayout>
    <template #header>
      <n-space align="center" :size="16">
        <DevBandLogo :size="40" :src="activeLogoUrl" :name="serviceName" class="home-logo" />
        <n-h1 style="margin: 0">{{ serviceName }}</n-h1>
      </n-space>
    </template>

    <n-space vertical :size="16" style="max-width: 720px">
      <DutyTodayCard v-if="canViewDuty" />

      <n-card title="О проекте">
        <n-text>
          DevBand — self-hosted веб-интерфейс для мониторинга сервисов и их состояния в
          реальном времени. Позволяет просматривать статус health-check'ов, управлять
          конфигурацией сервисов и отслеживать доступность инфраструктуры.
        </n-text>
      </n-card>

      <n-card title="Стек">
        <n-descriptions :column="1" label-placement="left" bordered>
          <n-descriptions-item label="Frontend">
            Vue 3, TypeScript, Naive UI, Vite
          </n-descriptions-item>
          <n-descriptions-item label="Backend">
            DevBand-API-Gateway (Go)
          </n-descriptions-item>
          <n-descriptions-item label="Связь">
            REST API и WebSocket
          </n-descriptions-item>
        </n-descriptions>
      </n-card>

      <n-card title="Разделы">
        <n-ul>
          <n-li v-if="canViewWiki">
            <router-link to="/wiki">Вики</router-link> — разделы и документы команды
          </n-li>
          <n-li v-if="canViewServices">
            <router-link to="/services">Сервисы</router-link> — список сервисов, их статус
            и детальная информация
          </n-li>
          <n-li v-if="canViewDuty">
            <router-link to="/duty">Дежурства</router-link> — график дежурств, отпуска и
            праздники
          </n-li>
          <n-li>
            <router-link to="/settings">Настройки</router-link> — тема оформления и
            параметры интерфейса
          </n-li>
        </n-ul>
      </n-card>
    </n-space>
  </PageLayout>
</template>

<style scoped>
.home-logo {
  color: var(--n-primary-color);
}
</style>
