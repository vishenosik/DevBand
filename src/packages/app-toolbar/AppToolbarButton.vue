<script setup lang="ts">
import { computed, useAttrs } from 'vue'

defineOptions({ name: 'AppToolbarButton', inheritAttrs: false })

const attrs = useAttrs()

/** Primary accent only for toggled/on state (aria-pressed or bound :type). */
const resolvedType = computed(() => {
  const type = attrs.type as string | undefined
  if (type && type !== 'primary' && type !== 'default') return type

  const pressed = attrs['aria-pressed']
  if (pressed === true || pressed === 'true') return 'primary'
  if (pressed === false || pressed === 'false') return 'default'

  return type === 'primary' ? 'primary' : 'default'
})
</script>

<template>
  <n-button
    quaternary
    circle
    class="app-toolbar__btn"
    v-bind="$attrs"
    :type="resolvedType"
  >
    <template v-for="(_, name) in $slots" #[name]="slotData">
      <slot :name="name" v-bind="slotData ?? {}" />
    </template>
  </n-button>
</template>