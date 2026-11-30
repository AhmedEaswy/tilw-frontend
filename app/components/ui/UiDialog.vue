<script setup lang="ts">
/**
 * Modal dialog matching the 700×520 library dialogs (6:23 new, 6:24 import, 6:25 sort): large title,
 * rule under it, body, and a footer with the main action at the start and "رجوع" at the end.
 * On phones it becomes the bottom sheet from "Script actions · phone" (6:108): handle, title, rule.
 * Uses the native <dialog> for focus trapping, Esc and focus restore.
 */
const open = defineModel<boolean>('open', { default: false })
const props = withDefaults(defineProps<{ title: string; dismissible?: boolean }>(), { dismissible: true })
const emit = defineEmits<{ close: [] }>()
const el = ref<HTMLDialogElement>()
const titleId = useId()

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
  <dialog ref="el" class="ui-dialog" :aria-labelledby="titleId" @cancel="onCancel" @click="onBackdrop">
    <div class="ui-dialog__panel">
      <span class="ui-dialog__handle" aria-hidden="true" />
      <h2 :id="titleId" class="ui-dialog__title">{{ title }}</h2>
      <div class="ui-dialog__body"><slot /></div>
      <footer v-if="$slots.actions" class="ui-dialog__footer"><slot name="actions" /></footer>
    </div>
  </dialog>
</template>
