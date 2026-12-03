<script setup lang="ts">
/** "A From Scratch project" credit: the name and mark link to the company site. `surface="dark"` uses the white mark. */
withDefaults(defineProps<{ surface?: 'auto' | 'dark' }>(), { surface: 'auto' })
</script>

<template>
  <p class="fs-credit" :class="`fs-credit--${surface}`">
    <i18n-t keypath="legal.projectOf" tag="span" scope="global">
      <template #name>
        <a class="fs-credit__link" href="https://fromscratch-solutions.com" target="_blank" rel="noopener">
          <bdi dir="ltr">From Scratch</bdi>
          <span v-if="surface === 'dark'" class="fs-credit__mark fs-credit__mark--tint" aria-hidden="true" />
          <img v-else class="fs-credit__mark" src="/brand/from-scratch.webp" alt="" width="24" height="24" loading="lazy">
        </a>
      </template>
    </i18n-t>
  </p>
</template>
