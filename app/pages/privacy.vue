<script setup lang="ts">
/** Privacy · Arabic and English document (6:81). T024. */
import { PRIVACY } from '~/content/legal'
definePageMeta({ layout: false })
</script>

<template>
  <LegalDocument :docs="PRIVACY" current="privacy" />
</template>
