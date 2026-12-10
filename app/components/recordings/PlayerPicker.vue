<script setup lang="ts">
/**
 * Header button that opens a menu of the person's recordings; picking one plays it in the floating mini player
 * without opening the take page. Built like ProfileMenu (same surface, keyboard: ↓/↑ walk the list, Home/End
 * jump, Esc closes and returns focus, Tab leaves). A search field filters by script title once there are many.
 */
import type { TakeMeta } from '~/services/takes'

const { t } = useI18n()
const takes = useTakesStore()
const player = usePlayerStore()
const num = useTakeNumber()

const open = ref(false)
const root = ref<HTMLElement>()
const button = ref<HTMLButtonElement>()
const menu = ref<HTMLElement>()
const menuId = useId()
const q = ref('')
const failed = ref(false)

async function ensureLoaded() {
  if (takes.loaded) return
  try {
    await takes.load()
    void takes.loadRemote().catch(() => {})
  } catch {
    failed.value = true
  }
}

const list = computed(() => {
  const s = q.value.trim().toLowerCase()
  const all = takes.all.filter(x => !x.remote || x.remote.state !== 'unreachable')
  return s ? all.filter(x => x.scriptTitle.toLowerCase().includes(s) || (x.label ?? '').toLowerCase().includes(s)) : all
})
const showSearch = computed(() => takes.all.length > 6)

function line(x: TakeMeta) {
  const kind = x.kind === 'video' ? t('recordings.video') : t('recordings.audio')
  return [x.driveOnly ? t('uploads.place.driveOnly') : t('recordings.take', { n: num(x.number) }), kind, formatDuration(x.durationMs)].join('  ·  ')
}

const items = () => [...(menu.value?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
function focusItem(i: number) {
  const l = items()
  if (!l.length) return
  l[(i + l.length) % l.length]!.focus()
}
async function show(focus: 'first' | 'last' | null = null) {
  open.value = true
  q.value = ''
  await ensureLoaded()
  await nextTick()
  if (focus) focusItem(focus === 'first' ? 0 : -1)
}
function hide(returnFocus = true) {
  if (!open.value) return
  open.value = false
  if (returnFocus) button.value?.focus()
}
function onButtonKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    void show(e.key === 'ArrowDown' ? 'first' : 'last')
  }
}
function onMenuKey(e: KeyboardEvent) {
  const l = items()
  const i = l.indexOf(document.activeElement as HTMLElement)
  if (e.key === 'ArrowDown') focusItem(i + 1)
  else if (e.key === 'ArrowUp') focusItem(i < 0 ? -1 : i - 1)
  else if ((e.key === 'Home' || e.key === 'End') && i >= 0) focusItem(e.key === 'Home' ? 0 : -1)
  else if (e.key === 'Escape') hide()
  else if (e.key === 'Tab') return hide(false)
  else return
  e.preventDefault()
}
onClickOutside(root, () => hide(false))
const route = useRoute()
watch(() => route.fullPath, () => hide(false))

function pick(x: TakeMeta) {
  hide()
  void player.play(x)
}
</script>

<template>
  <div ref="root" class="player-picker">
    <button
      ref="button"
      type="button"
      class="player-picker__trigger"
      :class="{ 'player-picker__trigger--live': player.take }"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-controls="open ? menuId : undefined"
      :aria-label="t('player.pickTitle')"
      data-testid="player-picker"
      @click="open ? hide() : show()"
      @keydown="onButtonKey"
    >
      <UiGlyph name="headset" :size="18" />
      <span class="player-picker__label">{{ t('player.listen') }}</span>
      <span v-if="player.playing" class="player-picker__eq" aria-hidden="true"><i class="player-picker__eq-bar" /><i class="player-picker__eq-bar" /><i class="player-picker__eq-bar" /></span>
      <UiGlyph class="player-picker__chev" name="chevron-down" :size="14" />
    </button>

    <div v-if="open" :id="menuId" ref="menu" class="player-picker__menu" role="menu" :aria-label="t('player.pickTitle')" @keydown="onMenuKey">
      <p class="player-picker__heading">{{ t('player.pickTitle') }}</p>
      <input v-if="showSearch" v-model="q" class="player-picker__search" type="search" :placeholder="t('player.search')" :aria-label="t('player.search')">
      <div class="player-picker__scroll">
        <p v-if="!takes.loaded && !failed" class="player-picker__note">{{ t('player.loading') }}</p>
        <p v-else-if="failed" class="player-picker__note">{{ t('recordings.loadFailed') }}</p>
        <UiEmptyLine v-else-if="!list.length" class="player-picker__empty" bare :motion="takes.all.length ? 'blink' : 'load'" :text="takes.all.length ? t('player.noMatch') : t('player.none')" />
        <button
          v-for="x in list"
          :key="x.id"
          type="button"
          class="player-picker__item"
          role="menuitem"
          tabindex="-1"
          :aria-current="player.take?.id === x.id ? 'true' : undefined"
          @click="pick(x)"
        >
          <span class="player-picker__kind" :class="`player-picker__kind--${x.kind}`"><UiGlyph :name="x.kind === 'video' ? 'video' : 'mic'" :size="18" /></span>
          <span class="player-picker__text">
            <b class="player-picker__title">{{ x.scriptTitle }}</b>
            <small class="player-picker__meta">{{ line(x) }}</small>
          </span>
          <span v-if="player.take?.id === x.id" class="player-picker__now">{{ t('player.nowPlaying') }}</span>
          <UiGlyph v-else class="player-picker__go" name="play" :size="16" />
        </button>
      </div>
      <NuxtLink v-if="takes.all.length" to="/app/recordings" class="player-picker__all">{{ t('recordings.all') }}</NuxtLink>
    </div>
  </div>
</template>
