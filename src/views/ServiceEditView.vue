<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { fallbackError } from '../i18n'
import { AddOutline, CheckmarkOutline, CloseOutline } from '@vicons/ionicons5'
import { AppToolbarButton } from '@app-toolbar'
import PageLayout from '../components/base/PageLayout.vue'
import ServiceForm from '../components/services/ServiceForm.vue'
import { usePermissionsState } from '../composables/usePermissions'
import type { useServices } from '../composables/useServices'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { details, loading, loadingDetail, loadService, refresh } =
  inject<ReturnType<typeof useServices>>('services')!

const formRef = ref<InstanceType<typeof ServiceForm> | null>(null)
const loadError = ref<string | null>(null)
const { loaded, canEditServices } = usePermissionsState()

const isCreate = computed(() => route.name === 'service-create')

const serviceId = computed(() => route.params.id as string | undefined)

const service = computed(() => {
  if (isCreate.value || !serviceId.value) return null
  return details.value[serviceId.value] ?? null
})

const pageTitle = computed(() =>
  isCreate.value
    ? t('services.edit.createTitle')
    : t('services.edit.editTitle', { name: service.value?.name ?? t('services.detail.title') }),
)

watch(
  () => [isCreate.value ? null : serviceId.value ?? null, canEditServices.value] as const,
  async ([id, allowed]) => {
    loadError.value = null
    if (!id || !allowed) return
    try {
      await loadService(id)
    } catch (e) {
      loadError.value = fallbackError(e, 'services.detail.loadError')
    }
  },
  { immediate: true },
)

const cancelPath = computed(() => {
  if (!isCreate.value) return `/services/${serviceId.value}`
  const groupId = route.query.groupId
  if (typeof groupId === 'string' && groupId) {
    return { path: '/services', query: { group: groupId } }
  }
  return '/services'
})

const waitingForService = computed(
  () => !isCreate.value && !service.value && (loadingDetail.value || loading.value),
)

const showForm = computed(() => isCreate.value || !!service.value)

const formSaving = computed(() => formRef.value?.saving ?? false)
const formValid = computed(() => formRef.value?.formValid ?? false)

async function onSaved(id: string) {
  await refresh()
  await router.push(`/services/${id}`)
}

function onCancel() {
  router.push(cancelPath.value)
}

function onSubmit() {
  formRef.value?.submit()
}
</script>

<template>
  <AccessDenied v-if="loaded && !canEditServices" />
  <PageLayout v-else>
    <template #header>
      <n-h1 style="margin: 0">{{ pageTitle }}</n-h1>
    </template>

    <template v-if="showForm" #actions>
      <AppToolbarButton
        :disabled="formSaving"
        :aria-label="$t('common.cancel')"
        :title="$t('common.cancel')"
        @click="onCancel"
      >
        <template #icon>
          <n-icon><CloseOutline /></n-icon>
        </template>
      </AppToolbarButton>
      <AppToolbarButton
        :loading="formSaving"
        :disabled="!formValid"
        :aria-label="isCreate ? $t('common.create') : $t('common.save')"
        :title="isCreate ? $t('common.create') : $t('common.save')"
        @click="onSubmit"
      >
        <template #icon>
          <n-icon>
            <AddOutline v-if="isCreate" />
            <CheckmarkOutline v-else />
          </n-icon>
        </template>
      </AppToolbarButton>
    </template>

    <n-alert v-if="loadError" type="error" style="margin-bottom: 16px">
      {{ loadError }}
    </n-alert>

    <n-spin v-if="waitingForService" style="width: 100%; padding: 48px 0">
      <template #description>{{ $t('services.detail.loading') }}</template>
    </n-spin>

    <ServiceForm
      v-else-if="showForm"
      ref="formRef"
      :service="service"
      @saved="onSaved"
    />

    <n-empty v-else :description="$t('services.detail.notFound')">
      <template #extra>
        <n-button @click="router.push('/services')">{{ $t('services.detail.backToList') }}</n-button>
      </template>
    </n-empty>
  </PageLayout>
</template>
