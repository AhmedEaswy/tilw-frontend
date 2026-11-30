<script setup lang="ts">
/** Switch between العربية and English (auth pages). Same choice as the account menu: cookie, then the account when signed in. */
const { other, choose } = useLocaleChoice()
</script>

<template>
  <button type="button" class="locale-switch" :lang="other.code" @click="choose(other.code)">
    <UiGlyph name="language" :size="18" />
    {{ other.name }}
  </button>
</template>
