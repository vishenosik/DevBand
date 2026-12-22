<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { fallbackError } from '../../i18n'
import type { useDuty } from '../../composables/useDuty'
import type { DutyMember, DutyMemberRole } from '../../types/duty'
import { DUTY_ROLES, dutyRoleLabel } from '../../types/duty'

const props = defineProps<{
  show: boolean
  member?: DutyMember | null
}>()

const emit = defineEmits<{
  'update:show': [value: boolean]
}>()

const { t } = useI18n()
const { createMember, updateMember } = inject<ReturnType<typeof useDuty>>('duty')!

const displayName = ref('')
const telegramUsername = ref('')
const role = ref<DutyMemberRole>('DEV')
const enabled = ref(true)
const saving = ref(false)
const formError = ref<string | null>(null)

const isEdit = computed(() => !!props.member)
const formValid = () => displayName.value.trim().length > 0
const title = computed(() => (isEdit.value ? t('duty.editMember') : t('duty.newMember')))
const submitLabel = computed(() => (isEdit.value ? t('duty.saveMember') : t('duty.addMemberSubmit')))

const roleOptions = computed(() =>
  DUTY_ROLES.map((value) => ({
    label: dutyRoleLabel(value),
    value,
  })),
)

watch(
  () => [props.show, props.member] as const,
  ([open, member]) => {
    if (!open) return
    displayName.value = member?.display_name ?? ''
    telegramUsername.value = member?.telegram_username ?? ''
    role.value = member?.role ?? 'DEV'
    enabled.value = member?.enabled ?? true
    formError.value = null
  },
)

function close() {
  if (saving.value) return
  emit('update:show', false)
}

function normalizedUsername(): string | null {
  const value = telegramUsername.value.replace(/^@/, '').trim()
  return value || null
}

async function onSubmit() {
  if (!formValid() || saving.value) return

  saving.value = true
  formError.value = null

  try {
    if (isEdit.value && props.member) {
      await updateMember({
        id: props.member.id,
        display_name: displayName.value.trim(),
        telegram_username: normalizedUsername(),
        role: role.value,
        enabled: enabled.value,
      })
    } else {
      await createMember({
        display_name: displayName.value.trim(),
        telegram_username: normalizedUsername(),
        role: role.value,
        enabled: enabled.value,
      })
    }
    emit('update:show', false)
  } catch (e) {
    formError.value = fallbackError(
      e,
      isEdit.value ? 'duty.memberSaveError' : 'duty.memberCreateError',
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
      <n-form-item :label="$t('duty.displayName')" required>
        <n-input
          v-model:value="displayName"
          :placeholder="$t('duty.displayNamePlaceholder')"
          :disabled="saving"
        />
      </n-form-item>
      <n-form-item :label="$t('duty.role')" required>
        <n-select v-model:value="role" :options="roleOptions" :disabled="saving" />
      </n-form-item>
      <n-form-item label="Telegram">
        <n-input
          v-model:value="telegramUsername"
          :placeholder="$t('duty.telegramUsernamePlaceholder')"
          :disabled="saving"
        />
      </n-form-item>
      <n-form-item v-if="isEdit" :label="$t('common.active')">
        <n-switch v-model:value="enabled" :disabled="saving" />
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
