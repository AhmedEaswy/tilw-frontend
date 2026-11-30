<script setup lang="ts">
/** Terms · Arabic and English document (6:82). T024. */
import { TERMS } from '~/content/legal'
definePageMeta({ layout: false })
</script>

<template>
  <LegalDocument :docs="TERMS" current="terms" />
</template>
