<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { fallbackError } from '../i18n'
import { AddOutline, CopyOutline, TrashOutline } from '@vicons/ionicons5'
import type { useDashboard } from '../composables/useDashboard'
import type { NotesForm, NotesGenerateResponse, RepoBranchEntry } from '../types/notes'

const { t } = useI18n()
const dashboard = inject<ReturnType<typeof useDashboard>>('dashboard')!

const form = ref<NotesForm>({
  repositories: [{ repository: '', branch: '' }],
  migrations: '',
  i18n: '',
  merged_develop: false,
  task_number: '',
  for_qa: '',
  for_dev: '',
  for_sup: '',
})

const branchOptions = ref<Record<string, string[]>>({})
const branchLoading = ref<Record<string, boolean>>({})
const markdown = ref('')
const generateError = ref<string | null>(null)
const generating = ref(false)
const copied = ref(false)

const repoNames = computed(() =>
  [...dashboard.repositories.value]
    .map((r) => r.name)
    .sort((a, b) => a.localeCompare(b)),
)

const repoSelectOptions = computed(() =>
  repoNames.value.map((name) => ({ label: name, value: name })),
)

function emptyRepoRow(): RepoBranchEntry {
  return { repository: '', branch: '' }
}

function addRepoRow() {
  form.value.repositories.push(emptyRepoRow())
}

function removeRepoRow(index: number) {
  if (form.value.repositories.length <= 1) {
    form.value.repositories[0] = emptyRepoRow()
    return
  }
  form.value.repositories.splice(index, 1)
}

async function loadBranches(repoName: string, force = false) {
  if (!repoName || (!force && branchOptions.value[repoName] !== undefined)) {
    return
  }
  branchLoading.value = { ...branchLoading.value, [repoName]: true }
  try {
    const res = await fetch(`/api/v1/repositories/${encodeURIComponent(repoName)}/branches`)
    if (!res.ok) {
      throw new Error(await res.text())
    }
    const branches = (await res.json()) as string[]
    branchOptions.value = {
      ...branchOptions.value,
      [repoName]: branches.sort((a, b) => a.localeCompare(b)),
    }
  } catch {
    branchOptions.value = { ...branchOptions.value, [repoName]: [] }
  } finally {
    branchLoading.value = { ...branchLoading.value, [repoName]: false }
  }
}

function onRepoChange(index: number, repoName: string) {
  const entry = form.value.repositories[index]
  if (!entry) return
  entry.repository = repoName
  entry.branch = ''
  if (repoName) {
    void loadBranches(repoName, true)
  }
}

function branchSelectOptions(repoName: string) {
  return (branchOptions.value[repoName] || []).map((b) => ({ label: b, value: b }))
}

function isRowComplete(row: RepoBranchEntry) {
  return row.repository.trim() !== ''
}

const formComplete = computed(() => {
  const f = form.value
  if (!f.for_qa.trim()) return false
  if (!f.repositories.some(isRowComplete)) return false
  if (!f.repositories.every((r) => !r.branch.trim() || r.repository.trim() !== '')) return false
  return true
})

async function generateMarkdown() {
  if (!formComplete.value) {
    markdown.value = ''
    generateError.value = null
    return
  }

  generating.value = true
  generateError.value = null
  try {
    const payload: NotesForm = {
      ...form.value,
      repositories: form.value.repositories.filter(isRowComplete),
    }
    const res = await fetch('/api/v1/notes/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) {
      throw new Error((await res.text()) || String(t('notes.generateError')))
    }
    const data = (await res.json()) as NotesGenerateResponse
    markdown.value = data.markdown
  } catch (e) {
    markdown.value = ''
    generateError.value = fallbackError(e, 'notes.generateError')
  } finally {
    generating.value = false
  }
}

let generateTimer: ReturnType<typeof setTimeout> | null = null
watch(
  form,
  () => {
    if (generateTimer) clearTimeout(generateTimer)
    generateTimer = setTimeout(() => {
      void generateMarkdown()
    }, 400)
  },
  { deep: true },
)

async function copyMarkdown() {
  if (!markdown.value) return
  try {
    await navigator.clipboard.writeText(markdown.value)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 2000)
  } catch {
    generateError.value = t('notes.copyError')
  }
}
</script>

<template>
  <div>
    <n-h1 style="margin-bottom: 8px">{{ $t('notes.title') }}</n-h1>
    <n-text depth="3" style="display: block; margin-bottom: 24px">
      {{ $t('notes.hint') }}
    </n-text>

    <n-form label-placement="top" style="max-width: 720px">
      <n-card :title="$t('notes.reposAndBranches')" style="margin-bottom: 16px">
        <n-space v-for="(row, index) in form.repositories" :key="index" vertical :size="12" style="margin-bottom: 16px">
          <n-grid :cols="24" :x-gap="12" item-responsive>
            <n-gi :span="24" :m="11">
              <n-form-item :label="$t('notes.repository')">
                <n-select
                  :value="row.repository || null"
                  :options="repoSelectOptions"
                  :placeholder="$t('common.selectPlaceholder')"
                  clearable
                  @update:value="(v: string | null) => onRepoChange(index, v ?? '')"
                />
              </n-form-item>
            </n-gi>
            <n-gi :span="24" :m="11">
              <n-form-item :label="$t('notes.branch')">
                <n-select
                  v-model:value="row.branch"
                  :options="branchSelectOptions(row.repository)"
                  :disabled="!row.repository || branchLoading[row.repository]"
                  :placeholder="branchLoading[row.repository] ? $t('common.loading') : $t('common.selectPlaceholder')"
                  clearable
                />
              </n-form-item>
            </n-gi>
            <n-gi :span="24" :m="2" style="display: flex; align-items: flex-end; padding-bottom: 4px">
              <n-button
                quaternary
                type="error"
                :disabled="form.repositories.length <= 1 && !row.repository"
                @click="removeRepoRow(index)"
              >
                <template #icon>
                  <n-icon><TrashOutline /></n-icon>
                </template>
              </n-button>
            </n-gi>
          </n-grid>
        </n-space>

        <n-button dashed block @click="addRepoRow">
          <template #icon>
            <n-icon><AddOutline /></n-icon>
          </template>
          {{ $t('notes.addRepository') }}
        </n-button>
      </n-card>

      <n-form-item :label="$t('notes.mergedDevelop')">
        <n-switch v-model:value="form.merged_develop" />
      </n-form-item>

      <n-form-item :label="$t('notes.taskNumber')">
        <n-input v-model:value="form.task_number" placeholder="TICKET-1234" />
      </n-form-item>

      <n-form-item :label="$t('notes.migrations')">
        <n-input v-model:value="form.migrations" :placeholder="$t('common.noneDescription')" />
      </n-form-item>

      <n-form-item :label="$t('notes.i18n')">
        <n-input v-model:value="form.i18n" :placeholder="$t('common.noneDescription')" />
      </n-form-item>

      <n-form-item :label="$t('notes.forQa')">
        <n-input v-model:value="form.for_qa" type="textarea" :rows="5" />
      </n-form-item>

      <n-form-item :label="$t('notes.forDev')">
        <n-input v-model:value="form.for_dev" type="textarea" :rows="5" />
      </n-form-item>

      <n-form-item :label="$t('notes.forSup')">
        <n-input v-model:value="form.for_sup" type="textarea" :rows="5" />
      </n-form-item>
    </n-form>

    <n-card v-if="formComplete" :title="$t('notes.result')" style="margin-top: 32px">
      <template #header-extra>
        <n-button type="primary" :disabled="!markdown || generating" @click="copyMarkdown">
          <template #icon>
            <n-icon><CopyOutline /></n-icon>
          </template>
          {{ copied ? $t('common.copied') : $t('common.copy') }}
        </n-button>
      </template>

      <n-spin v-if="generating" style="width: 100%; padding: 24px 0">
        <template #description>{{ $t('notes.generating') }}</template>
      </n-spin>
      <n-alert v-else-if="generateError" type="error">{{ generateError }}</n-alert>
      <n-code v-else :code="markdown" language="markdown" word-wrap style="max-height: 480px; overflow: auto" />
    </n-card>

    <n-text v-else depth="3" style="display: block; margin-top: 32px">
      {{ $t('notes.needQa') }}
    </n-text>
  </div>
</template>
