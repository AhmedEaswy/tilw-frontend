<script setup lang="ts">
/**
 * One row of "كل النصوص" (6:18 / 6:20): cover tile, title, edited + duration, and the "…" button that opens the
 * script's options as a dropdown menu (play in the floating window, rename, duplicate, download, pin, archive / restore).
 * The selected row (last opened) gets the bordered surface.
 */
import type { ScriptSummary } from '~/services/types'
import type { GlyphName } from '~/components/ui/UiGlyph.vue'
import type { UiMenuItem } from '~/components/ui/UiMenu.vue'

export type ScriptAction = 'float' | 'rename' | 'duplicate' | 'download' | 'pin' | 'archive' | 'delete'

/** `takes`: how many recordings of this script are on this device or in Drive (shown when there are any). */
const props = defineProps<{ script: ScriptSummary; current?: boolean; takes?: number }>()
const emit = defineEmits<{ action: [action: ScriptAction] }>()
const { t, locale } = useI18n()
const label = useEditedLabel()
const takesLabel = computed(() => (props.takes ? `${props.takes} ${unitFor(props.takes, 'recording', locale.value)}` : ''))
// Feature 008: play straight into the floating window, where the browser has one (Chrome / Edge desktop).
const canFloat = ref(false)
onMounted(() => (canFloat.value = floatingSupported()))
const { floatingOn } = usePublicSettings()

// An archived script can only be restored, or deleted for good (asks first).
const items = computed<UiMenuItem[]>(() => {
  const s = props.script
  const archive: UiMenuItem = { key: 'archive', label: s.archivedAt ? t('library.restore') : t('library.archive'), icon: 'archive' }
  if (s.archivedAt) return [archive, { key: 'delete', label: t('library.deleteForever'), icon: 'close', tone: 'danger' }]
  return [
    ...(canFloat.value && floatingOn.value ? [{ key: 'float', label: t('library.playFloating'), icon: 'play' } as const] : []),
    { key: 'rename', label: t('library.rename'), icon: 'edit' },
    { key: 'duplicate', label: t('library.duplicate'), icon: 'copy' },
    { key: 'download', label: t('library.downloadTxt'), icon: 'download' },
    { key: 'pin', label: s.pinned ? t('library.unpin') : t('library.pin'), icon: 'pin' },
    archive,
  ]
})

// Figma shows three cover styles (file / video / mail). Scripts have no "subject" yet, so the cover
// is picked from the id to stay stable for each script.
const COVERS: { icon: GlyphName; bg: string }[] = [
  { icon: 'file', bg: 'var(--tilw-surface-sage)' },
  { icon: 'video', bg: 'var(--tilw-surface-sand)' },
  { icon: 'mail', bg: 'var(--tilw-surface-selected)' },
]
const cover = computed(() => {
  let h = 0
  for (const ch of props.script.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return COVERS[h % COVERS.length]!
})
</script>

<template>
  <li class="script-row" :class="{ 'is-current': current }">
    <NuxtLink :to="`/app/scripts/${script.id}`" class="script-row__link">
      <span class="script-row__cover" :style="{ background: cover.bg }" aria-hidden="true"><UiGlyph :name="cover.icon" :size="24" /></span>
      <span class="script-row__txt">
        <span class="script-row__title" dir="auto">{{ script.title }}</span>
        <span class="script-row__meta">
          <UiGlyph v-if="script.pinned" name="pin" :size="14" :label="t('library.pinned')" />
          {{ label(script) }}
          <span v-if="takesLabel" class="script-row__takes" data-testid="script-takes"><UiGlyph name="video" :size="14" />{{ takesLabel }}</span>
        </span>
      </span>
    </NuxtLink>
    <UiMenu
      class="script-row__menu"
      trigger-class="script-row__more"
      :items="items"
      :label="t('library.actionsFor', { title: script.title })"
      @select="k => emit('action', k as ScriptAction)"
    />
  </li>
</template>
