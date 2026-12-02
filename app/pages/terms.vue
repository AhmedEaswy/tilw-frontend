<script setup lang="ts">
import '~/assets/css/features/app/index.css'
/** Terms · Arabic and English document (6:82). T024. */
import { TERMS } from '~/content/legal'

definePageMeta({ layout: false })
</script>

<template>
  <LegalDocument :docs="TERMS" current="terms" />
</template>
