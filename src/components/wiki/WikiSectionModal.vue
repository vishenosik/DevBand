<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { WikiSection } from '../../types/wiki'

const props = withDefaults(
  defineProps<{
    show: boolean
    section?: WikiSection | null
    parentTitle?: string | null
    saving?: boolean
    error?: string | null
  }>(),
  {
    section: null,
    parentTitle: null,
    saving: false,
    error: null,
  },
)

const emit = defineEmits<{
  'update:show': [value: boolean]
  submit: [title: string]
}>()

const title = ref('')

const isEdit = computed(() => !!props.section)
const formValid = computed(() => title.value.trim().length > 0)
const modalTitle = computed(() => {
  if (isEdit.value) return 'Переименовать раздел'
  if (props.parentTitle) return `Вложенный раздел в «${props.parentTitle}»`
  return 'Новый раздел'
})
const submitLabel = computed(() => (isEdit.value ? 'Сохранить' : 'Создать'))

watch(
  () => [props.show, props.section] as const,
  ([open, section]) => {
    if (!open) return
    title.value = section?.title ?? ''
  },
)

function close() {
  if (props.saving) return
  emit('update:show', false)
}

function onSubmit() {
  if (!formValid.value || props.saving) return
  emit('submit', title.value.trim())
}
</script>

<template>
  <n-modal
    :show="show"
    preset="card"
    :title="modalTitle"
    :bordered="false"
    :mask-closable="!saving"
    :closable="!saving"
    to="body"
    style="width: 480px; max-width: calc(100vw - 32px)"
    @update:show="emit('update:show', $event)"
  >
    <n-form label-placement="top" @submit.prevent="onSubmit">
      <n-form-item label="Название" required>
        <n-input
          v-model:value="title"
          placeholder="Например, Регламенты"
          :disabled="saving"
          @keydown.enter.prevent="onSubmit"
        />
      </n-form-item>
      <n-alert v-if="error" type="error" style="margin-top: 8px">
        {{ error }}
      </n-alert>
    </n-form>

    <template #footer>
      <n-space justify="end">
        <n-button :disabled="saving" @click="close">Отмена</n-button>
        <n-button type="primary" :loading="saving" :disabled="!formValid" @click="onSubmit">
          {{ submitLabel }}
        </n-button>
      </n-space>
    </template>
  </n-modal>
</template>
