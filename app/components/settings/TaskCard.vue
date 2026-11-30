<script setup lang="ts">
/**
 * "Task dialog" from the settings flows (6:66 export, 6:67 handoff, 6:68–6:71 legacy recovery; also used for
 * account edit G5 and delete G4): a 628-px card on the paper surface with a kicker, title, lede, content,
 * and actions — main action at the start, the way back at the end.
 */
defineProps<{ kicker: string; title: string; lede?: string }>()
const titleId = useId()
</script>

<template>
  <section class="task-card" :aria-labelledby="titleId">
    <p class="ui-kicker">{{ kicker }}</p>
    <h1 class="task-card__title" :id="titleId">{{ title }}</h1>
    <p v-if="lede" class="ui-lede ui-lede--xl task-card__lede">{{ lede }}</p>
    <div v-if="$slots.default" class="task-card__body"><slot /></div>
    <footer v-if="$slots.actions" class="ui-actions ui-actions--between task-card__actions"><slot name="actions" /></footer>
  </section>
</template>
