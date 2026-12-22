<script setup lang="ts">
import { computed, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import { intlLocale } from '../../i18n/dates'
import { dutyRoleLabel, shortDutyName, telegramHandle } from '../../types/duty'
import type { useDuty } from '../../composables/useDuty'

const { locale } = useI18n()
const { today, loading, error } = inject<ReturnType<typeof useDuty>>('duty')!

const assignments = computed(() => today.value?.assignments ?? [])
const dateLabel = computed(() => {
  void locale.value
  const raw = today.value?.date
  if (!raw) return ''
  const parsed = new Date(`${raw}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return raw
  return parsed.toLocaleDateString(intlLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
})
</script>

<template>
  <n-card :title="$t('duty.todayCard')">
    <n-spin :show="loading && !today">
      <n-space vertical :size="12">
        <n-alert v-if="error" type="error" :bordered="false">{{ error }}</n-alert>
        <n-text v-if="dateLabel" depth="3" style="text-transform: capitalize">
          {{ dateLabel }}
        </n-text>

        <n-empty
          v-if="!assignments.length && !loading"
          :description="$t('duty.todayEmpty')"
        />

        <n-space v-else vertical :size="8">
          <div v-for="item in assignments" :key="`${item.role}-${item.member.id}`" class="duty-today__row">
            <n-tag :type="item.role === 'QA' ? 'info' : 'primary'" size="small">
              {{ dutyRoleLabel(item.role) }}
            </n-tag>
            <div class="duty-today__person">
              <n-text strong>{{ shortDutyName(item.member.display_name) }}</n-text>
              <n-text v-if="telegramHandle(item.member.telegram_username)" depth="3">
                {{ telegramHandle(item.member.telegram_username) }}
              </n-text>
            </div>
          </div>
        </n-space>

        <router-link to="/duty" class="duty-today__link">{{ $t('duty.openSchedule') }}</router-link>
      </n-space>
    </n-spin>
  </n-card>
</template>

<style scoped>
.duty-today__row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.duty-today__person {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.duty-today__link {
  color: var(--n-primary-color);
  text-decoration: none;
  font-weight: 500;
}

.duty-today__link:hover {
  color: var(--n-primary-color-hover);
}
</style>
