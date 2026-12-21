<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { fallbackError } from '../../i18n'
import type { useGroups } from '../../composables/useGroups'
import type { ServiceGroup } from '../../types/services'

const props = defineProps<{
  show: boolean
  group?: ServiceGroup | null
}>()

const emit = defineEmits<{
  'update:show': [value: boolean]
  created: [group: ServiceGroup]
  updated: [group: ServiceGroup]
}>()

const { t } = useI18n()
const { createGroup, updateGroup } = inject<ReturnType<typeof useGroups>>('groups')!

const name = ref('')
const description = ref('')
const saving = ref(false)
const formError = ref<string | null>(null)

const isEdit = computed(() => !!props.group)
const formValid = () => name.value.trim().length > 0
const title = computed(() => (isEdit.value ? t('services.editGroupTitle') : t('services.newGroupTitle')))
const submitLabel = computed(() => (isEdit.value ? t('services.saveGroup') : t('services.createGroup')))

watch(
  () => [props.show, props.group] as const,
  ([open, group]) => {
    if (!open) return
    name.value = group?.name ?? ''
    description.value = group?.description ?? ''
    formError.value = null
  },
)

function close() {
  if (saving.value) return
  emit('update:show', false)
}

async function onSubmit() {
  if (!formValid() || saving.value) return

  saving.value = true
  formError.value = null

  try {
    if (isEdit.value && props.group) {
      const group = await updateGroup({
        id: props.group.id,
        name: name.value.trim(),
        description: description.value.trim(),
      })
      emit('updated', group)
    } else {
      const group = await createGroup({
        name: name.value.trim(),
        description: description.value.trim() || null,
      })
      emit('created', group)
    }
    emit('update:show', false)
  } catch (e) {
    formError.value = fallbackError(
      e,
      isEdit.value ? 'services.groupSaveError' : 'services.groupCreateError',
    )
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <n-modal
    :show="show"
    preset="card"
    :title="title"
    :bordered="false"
    :mask-closable="!saving"
    :closable="!saving"
    to="body"
    style="width: 480px; max-width: calc(100vw - 32px)"
    @update:show="emit('update:show', $event)"
  >
    <n-form label-placement="top" @submit.prevent="onSubmit">
      <n-form-item :label="$t('services.groupName')" required>
        <n-input
          v-model:value="name"
          placeholder="production"
          :disabled="saving"
        />
      </n-form-item>
      <n-form-item :label="$t('common.description')">
        <n-input
          v-model:value="description"
          type="textarea"
          :rows="2"
          :placeholder="$t('services.groupDescriptionPlaceholder')"
          :disabled="saving"
        />
      </n-form-item>
      <n-alert v-if="formError" type="error" style="margin-top: 8px">
        {{ formError }}
      </n-alert>
    </n-form>

    <template #footer>
      <n-space justify="end">
        <n-button :disabled="saving" @click="close">{{ $t('common.cancel') }}</n-button>
        <n-button type="primary" :loading="saving" :disabled="!formValid()" @click="onSubmit">
          {{ submitLabel }}
        </n-button>
      </n-space>
    </template>
  </n-modal>
</template>
