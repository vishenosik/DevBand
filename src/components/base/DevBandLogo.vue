<script setup lang="ts">
withDefaults(
  defineProps<{
    size?: number | string
  }>(),
  {
    size: 28,
  },
)
</script>

<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 32 32"
    fill="currentColor"
    role="img"
    aria-label="DevBand"
    :width="size"
    :height="size"
    class="devband-logo"
  >
    <path
      d="M6.8 6.2c0-.7.6-1.2 1.3-1.2h12.4c.4 0 .8.2 1 .6l4.4 7.1c.4.7-.1 1.5-.9 1.5H11.6c-.4 0-.8-.2-1-.6L6.2 6.5A1.2 1.2 0 0 1 6.8 6.2z"
      opacity="0.4"
    />
    <path
      d="M6.8 13.2c0-.7.6-1.2 1.3-1.2h12.4c.4 0 .8.2 1 .6l4.4 7.1c.4.7-.1 1.5-.9 1.5H11.6c-.4 0-.8-.2-1-.6l-4.4-7.1A1.2 1.2 0 0 1 6.8 13.2z"
      opacity="0.7"
    />
    <path
      d="M6.8 20.2c0-.7.6-1.2 1.3-1.2h12.4c.4 0 .8.2 1 .6l4.4 7.1c.4.7-.1 1.5-.9 1.5H11.6c-.4 0-.8-.2-1-.6l-4.4-7.1A1.2 1.2 0 0 1 6.8 20.2z"
    />
  </svg>
</template>
