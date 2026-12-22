<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    visible?: boolean
    /**
     * expand — grid width between sibling pills (rail).
     * inset — fade/scale inside an existing pill (avoids blur + width jank).
     * float — mobile bottom sheet slide.
     */
    mode?: 'expand' | 'inset' | 'float'
    /** Animate on first mount only when explicitly needed. */
    appear?: boolean
  }>(),
  {
    visible: true,
    mode: 'expand',
    appear: false,
  },
)

defineOptions({ name: 'AppToolbarReveal', inheritAttrs: false })

const transitionName = computed(() => {
  switch (props.mode) {
    case 'float':
      return 'app-toolbar-float'
    case 'inset':
      return 'app-toolbar-inset'
    default:
      return 'app-toolbar-expand'
  }
})

/** Explicit ms so Vue does not wait forever when grid-template-columns skips transitionend. */
const duration = computed(() => {
  switch (props.mode) {
    case 'float':
      return 220
    case 'inset':
      return 180
    default:
      return 260
  }
})
</script>

<template>
  <Transition :name="transitionName" :appear="appear" :duration="duration">
    <div
      v-if="visible"
      class="app-toolbar-reveal"
      :class="{
        'app-toolbar-reveal--float': mode === 'float',
        'app-toolbar-reveal--inset': mode === 'inset',
      }"
      v-bind="$attrs"
    >
      <div class="app-toolbar-reveal__inner">
        <slot />
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.app-toolbar-reveal {
  display: grid;
  grid-template-columns: 1fr;
  flex-shrink: 0;
}

.app-toolbar-reveal--float {
  display: block;
  position: fixed;
  left: 8px;
  right: 8px;
  z-index: 40;
  padding-bottom: env(safe-area-inset-bottom, 0px);
  contain: none;
}

.app-toolbar-reveal--inset {
  display: block;
  contain: none;
}

.app-toolbar-reveal__inner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 0;
  overflow: hidden;
}

.app-toolbar-expand-enter-active,
.app-toolbar-expand-leave-active,
.app-toolbar-inset-enter-active,
.app-toolbar-inset-leave-active,
.app-toolbar-float-enter-active,
.app-toolbar-float-leave-active,
.app-toolbar-expand-enter-active *,
.app-toolbar-expand-leave-active *,
.app-toolbar-inset-enter-active *,
.app-toolbar-inset-leave-active *,
.app-toolbar-float-enter-active *,
.app-toolbar-float-leave-active * {
  pointer-events: none !important;
}

.app-toolbar-expand-enter-active,
.app-toolbar-expand-leave-active {
  overflow: hidden;
  transition:
    grid-template-columns 0.26s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.16s ease;
}

.app-toolbar-expand-enter-from,
.app-toolbar-expand-leave-to {
  grid-template-columns: 0fr;
  opacity: 0;
}

.app-toolbar-expand-enter-to,
.app-toolbar-expand-leave-from {
  grid-template-columns: 1fr;
  opacity: 1;
}

.app-toolbar-float-enter-active,
.app-toolbar-float-leave-active {
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease;
}

.app-toolbar-float-enter-from,
.app-toolbar-float-leave-to {
  opacity: 0;
  transform: translateY(calc(100% + 8px));
}

.app-toolbar-inset-enter-active,
.app-toolbar-inset-leave-active {
  transition: opacity 0.14s ease, transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}

.app-toolbar-inset-enter-from,
.app-toolbar-inset-leave-to {
  opacity: 0;
  transform: scale(0.88);
}
</style>