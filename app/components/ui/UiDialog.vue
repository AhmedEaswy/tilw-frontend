<script setup lang="ts">
/**
 * Modal dialog matching the 700×520 library dialogs (6:23 new, 6:24 import, 6:25 sort): large title,
 * rule under it, body, and a footer with the main action at the start and "رجوع" at the end.
 * On phones it becomes the bottom sheet from "Script actions · phone" (6:108): handle, title, rule.
 * With `art` (an image in public/), the head is a centred hero (art, title, `lede`) on a narrower panel, for short
 * questions.
 * Uses the native <dialog> for focus trapping, Esc and focus restore.
 */
const open = defineModel<boolean>('open', { default: false })
const props = withDefaults(defineProps<{ title: string; dismissible?: boolean; art?: string; lede?: string }>(), { dismissible: true, art: undefined, lede: undefined })
const emit = defineEmits<{ close: [] }>()
const el = ref<HTMLDialogElement>()
const titleId = useId()
const ledeId = useId()

watch(
  open,
  (v) => {
    if (!el.value) return
    if (v && !el.value.open) el.value.showModal()
    if (!v && el.value.open) el.value.close()
  },
  { flush: 'post' },
)
onMounted(() => {
  if (open.value) el.value?.showModal()
})

function close() {
  if (!props.dismissible) return
  open.value = false
  emit('close')
}
function onCancel(e: Event) {
  e.preventDefault()
  close()
}
function onBackdrop(e: MouseEvent) {
  if (e.target === el.value) close()
}
defineExpose({ close })
</script>

<template>
  <dialog ref="el" class="ui-dialog" :class="{ 'ui-dialog--hero': art }" :aria-labelledby="titleId" :aria-describedby="art && lede ? ledeId : undefined" @cancel="onCancel" @click="onBackdrop">
    <div class="ui-dialog__panel">
      <span class="ui-dialog__handle" aria-hidden="true" />
      <header v-if="art" class="ui-dialog__hero">
        <img class="ui-dialog__art" :src="art" alt="" width="96" height="96">
        <h2 :id="titleId" class="ui-dialog__title">{{ title }}</h2>
        <p v-if="lede" :id="ledeId" class="ui-dialog__lede">{{ lede }}</p>
      </header>
      <h2 v-else :id="titleId" class="ui-dialog__title">{{ title }}</h2>
      <div class="ui-dialog__body"><slot /></div>
      <footer v-if="$slots.actions" class="ui-dialog__footer"><slot name="actions" /></footer>
    </div>
  </dialog>
</template>
