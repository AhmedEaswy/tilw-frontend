<script setup lang="ts">
import '~/assets/css/features/app/index.css'
// /app → library. The auth middleware has already checked the session.
await navigateTo('/app/scripts', { replace: true })
</script>

<template>
  <div />
</template>
