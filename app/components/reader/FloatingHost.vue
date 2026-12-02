<script setup lang="ts">
/**
 * Feature 008: the app's one floating prompter session (mounted once in app.vue, client only), so the floating window
 * keeps reading while the creator moves between pages. It shows FloatingMonitor in the window while one is open.
 */
const session = createFloatingSession()
</script>

<template>
  <Teleport v-if="session.float.body.value" :to="session.float.body.value">
    <FloatingMonitor :session="session" />
  </Teleport>
</template>
