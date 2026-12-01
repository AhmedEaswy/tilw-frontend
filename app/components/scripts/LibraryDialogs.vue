<script setup lang="ts">
/**
 * All library dialogs in one place, driven by `mode`:
 *  new (6:23) · import (6:24) · rename (6:109) · download (6:110) · delete (an archived script, for good)
 * A script's options (6:108) are a dropdown menu on its row (ScriptRow); rename and download open from there.
 * The parent sets `mode` (and `target` for per-script dialogs); this component does the work.
 */
import type { ScriptSummary } from '~/services/types'

export type LibraryDialog = 'new' | 'import' | 'rename' | 'download' | 'delete' | null

const mode = defineModel<LibraryDialog>('mode', { required: true })
const props = defineProps<{ target: ScriptSummary | null }>()

const { t } = useI18n()
const store = useScriptsStore()
const { show } = useToast()
const errorText = useErrorText()
const limitError = useLimitError()
/** Release 2: a refusal over a plan limit closes this dialog and opens the limit dialog (R2-2). */
function failed(e: unknown) {
  if (limitError.handle(e)) {
    mode.value = null
    return
  }
  formError.value = errorText(e)
}

const open = computed({
  get: () => mode.value !== null,
  set: (v) => {
    if (!v) mode.value = null
  },
})
const busy = ref(false)
const fieldError = ref<string>()
const formError = ref<string>()
const title = ref('')
const fileInput = ref<HTMLInputElement>()

watch(mode, (m) => {
  fieldError.value = undefined
  formError.value = undefined
  busy.value = false
  if (m === 'new') title.value = ''
  if (m === 'rename') title.value = props.target?.title ?? ''
})

const dialogTitle = computed(() => {
  switch (mode.value) {
    case 'new': return t('library.new')
    case 'import': return t('library.importTitle')
    case 'rename': return t('library.rename')
    case 'download': return t('library.downloadTitle')
    case 'delete': return t('library.deleteForeverTitle', { title: props.target?.title ?? '' })
    default: return ''
  }
})

function validTitle() {
  const v = title.value.trim()
  fieldError.value = !v ? t('library.titleRequired') : v.length > 120 ? t('library.titleTooLong') : undefined
  return !fieldError.value
}

async function createScript() {
  if (busy.value || !validTitle()) return
  busy.value = true
  try {
    const s = await store.create(title.value.trim())
    mode.value = null
    await navigateTo(`/app/scripts/${s.id}`)
  } catch (e) {
    failed(e)
  } finally {
    busy.value = false
  }
}

async function onFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  formError.value = undefined
  const r = await readTextFile(file)
  if ('error' in r) {
    formError.value = t(`library.importError.${r.error}`)
    return
  }
  busy.value = true
  try {
    const s = await store.create(r.title.slice(0, 120), r.body)
    mode.value = null
    show(t('library.imported', { title: s.title }))
    await navigateTo(`/app/scripts/${s.id}`)
  } catch (err) {
    failed(err)
  } finally {
    busy.value = false
  }
}

async function renameScript() {
  if (!props.target || busy.value || !validTitle()) return
  busy.value = true
  try {
    await store.rename(props.target.id, title.value)
    mode.value = null
    show(t('library.renamed'))
  } catch (e) {
    failed(e)
  } finally {
    busy.value = false
  }
}

async function deleteScript() {
  if (!props.target || busy.value) return
  busy.value = true
  try {
    await store.remove(props.target.id)
    mode.value = null
    show(t('library.deletedToast'))
  } catch (e) {
    formError.value = errorText(e)
  } finally {
    busy.value = false
  }
}

async function downloadScript() {
  if (!props.target || busy.value) return
  busy.value = true
  try {
    const s = await useServices().scripts.get(props.target.id)
    downloadText(s.title, s.body)
    mode.value = null
    show(t('library.downloaded'))
  } catch (e) {
    formError.value = errorText(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <UiDialog v-model:open="open" :title="dialogTitle">
    <UiBanner v-if="formError" tone="error">{{ formError }}</UiBanner>

    <!-- 6:23 نص جديد -->
    <form v-if="mode === 'new'" id="lib-new" class="lib-dialog__form" novalidate @submit.prevent="createScript">
      <UiField v-model="title" :label="t('library.titleLabel')" :placeholder="t('library.titlePlaceholder')" :maxlength="120" :error="fieldError" autofocus />
    </form>

    <!-- 6:24 استيراد نص -->
    <template v-else-if="mode === 'import'">
      <p>{{ t('library.importLede') }}</p>
      <p class="lib-dialog__hint">{{ t('library.importHint') }}</p>
      <input ref="fileInput" type="file" accept=".txt,text/plain" hidden @change="onFile">
    </template>

    <!-- 6:109 تغيير العنوان -->
    <form v-else-if="mode === 'rename'" id="lib-rename" class="lib-dialog__form" novalidate @submit.prevent="renameScript">
      <UiField v-model="title" :label="t('library.titleLabel')" :maxlength="120" :error="fieldError" autofocus />
    </form>

    <!-- 6:110 تنزيل النص -->
    <template v-else-if="mode === 'download' && target">
      <div class="lib-dialog__file">
        <UiGlyph name="file" :size="20" />
        <span class="lib-dialog__file-text"><b class="lib-dialog__file-name" dir="auto">{{ target.title }}</b><small class="lib-dialog__file-type ltr">TXT</small></span>
      </div>
      <p>{{ t('library.downloadLede') }}</p>
    </template>

    <p v-else-if="mode === 'delete'">{{ t('library.deleteForeverLede') }}</p>

    <template #actions>
      <template v-if="mode === 'new'">
        <UiButton type="submit" form="lib-new" :loading="busy">{{ t('library.openEditor') }}</UiButton>
        <UiButton tone="secondary" @click="mode = null">{{ t('library.back') }}</UiButton>
      </template>
      <template v-else-if="mode === 'import'">
        <UiButton :loading="busy" @click="fileInput?.click()">{{ t('library.chooseTxt') }}</UiButton>
        <UiButton tone="secondary" @click="mode = null">{{ t('library.back') }}</UiButton>
      </template>
      <template v-else-if="mode === 'rename'">
        <UiButton type="submit" form="lib-rename" :loading="busy">{{ t('common.save') }}</UiButton>
        <UiButton tone="secondary" @click="mode = null">{{ t('library.back') }}</UiButton>
      </template>
      <template v-else-if="mode === 'delete'">
        <UiButton tone="danger" :loading="busy" data-testid="script-delete-confirm" @click="deleteScript">{{ t('library.deleteForever') }}</UiButton>
        <UiButton tone="secondary" :disabled="busy" @click="mode = null">{{ t('common.cancel') }}</UiButton>
      </template>
      <template v-else-if="mode === 'download'">
        <UiButton :loading="busy" icon="download" @click="downloadScript">{{ t('library.downloadTxtFile') }}</UiButton>
        <UiButton tone="secondary" @click="mode = null">{{ t('library.back') }}</UiButton>
      </template>
    </template>
  </UiDialog>
</template>
