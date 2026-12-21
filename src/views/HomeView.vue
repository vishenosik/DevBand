<script setup lang="ts">
import DutyTodayCard from '../components/duty/DutyTodayCard.vue'
import PageLayout from '../components/base/PageLayout.vue'
import DevBandLogo from '../components/base/DevBandLogo.vue'
</script>

<template>
  <PageLayout>
    <template #header>
      <n-space align="center" :size="16">
        <DevBandLogo :size="40" class="home-logo" />
        <n-h1 style="margin: 0">DevBand</n-h1>
      </n-space>
    </template>

    <n-space vertical :size="16" style="max-width: 720px">
      <DutyTodayCard />

      <n-card :title="$t('home.aboutTitle')">
        <n-text>
          {{ $t('home.about') }}
        </n-text>
      </n-card>

      <n-card :title="$t('home.stackTitle')">
        <n-descriptions :column="1" label-placement="left" bordered>
          <n-descriptions-item :label="$t('home.stackFrontend')">
            Vue 3, TypeScript, Naive UI, Vite
          </n-descriptions-item>
          <n-descriptions-item :label="$t('home.stackBackend')">
            DevBand-API-Gateway (Go)
          </n-descriptions-item>
          <n-descriptions-item :label="$t('home.stackTransport')">
            {{ $t('home.stackTransportValue') }}
          </n-descriptions-item>
        </n-descriptions>
      </n-card>

      <n-card :title="$t('home.sectionsTitle')">
        <n-ul>
          <n-li>
            <i18n-t keypath="home.wikiItem" tag="span">
              <template #wiki>
                <router-link to="/wiki">{{ $t('nav.wiki') }}</router-link>
              </template>
            </i18n-t>
          </n-li>
          <n-li>
            <i18n-t keypath="home.servicesItem" tag="span">
              <template #services>
                <router-link to="/services">{{ $t('nav.services') }}</router-link>
              </template>
            </i18n-t>
          </n-li>
          <n-li>
            <i18n-t keypath="home.dutyItem" tag="span">
              <template #duty>
                <router-link to="/duty">{{ $t('nav.duty') }}</router-link>
              </template>
            </i18n-t>
          </n-li>
          <n-li>
            <i18n-t keypath="home.settingsItem" tag="span">
              <template #settings>
                <router-link to="/settings">{{ $t('nav.settings') }}</router-link>
              </template>
            </i18n-t>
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
