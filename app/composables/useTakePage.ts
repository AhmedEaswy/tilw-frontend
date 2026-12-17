/**
 * Take review (US7, T081–T083) and release 2 (R2-7, R2-8): opens a take's file (from this browser, from Drive for a
 * Drive-only take, or handed over by the floating mini player), downloads the original, stars, deletes (here only or
 * everywhere), and hands a playing take to the mini player when the page is left or minimised.
 */
import type { Ref } from 'vue'
import type { TakeMeta } from '~/services/takes'
import { takePlace } from '~/utils/storage'

/** Leaving for this path keeps a playing take going in the mini player (not for rehearse or record, nor outside the app). */
export function keepsPlayingOn(path: string): boolean {
  return path.startsWith('/app') && !/\/(record|rehearse)(\/|$)/.test(path)
}

/** Where a take opens: its own page by default; a script's Recordings tab opens it in place instead. */
export const takePath = (id: string) => `/app/recordings/${id}`

/** Where to go after a delete (pure): the take still in Drive, the script's next take, or the recordings list. */
export function afterDeletePath(
  gone: Pick<TakeMeta, 'scriptId' | 'remote'>,
  everywhere: boolean,
  find: (id: string) => TakeMeta | null,
  forScript: (scriptId: string) => TakeMeta[],
  link: (id: string) => string = takePath,
  list = '/app/recordings',
): string {
  // Deleted from this device only: it is still in Drive, so show it there.
  const stays = !everywhere && gone.remote?.id ? find(`r_${gone.remote.id}`) : null
  if (stays) return link(stays.id)
  const next = forScript(gone.scriptId)[0]
  return next ? link(next.id) : list
}

export interface TakePlayerHandle { pause: () => void; state: () => { at: number; playing: boolean } }

export interface TakePageOptions {
  /** Where a take opens (the tries slider, and the take shown after a delete). */
  link?: (id: string) => string
  /** Where to go when a delete leaves no take to show. */
  listPath?: string
}

export function useTakePage(id: Ref<string>, opts: TakePageOptions = {}) {
  const { t, locale } = useI18n()
  const takes = useTakesStore()
  const num = useTakeNumber()
  const { show } = useToast()
  const storage = useStorageStore()
  const uploads = useUploadsStore()
  // Floating mini player: this page and the mini player hand the same file and position to each other.
  const mini = usePlayerStore()
  const router = useRouter()

  const take = computed<TakeMeta | null>(() => takes.find(id.value))
  /** Every take of this script known here (device and Drive-only), newest first: the tries slider under the player. */
  const siblings = computed(() => {
    const x = take.value
    if (!x || x.scriptId === 'none') return x ? [x] : []
    return takes.all.filter(o => o.scriptId === x.scriptId)
  })
  const place = computed(() => (take.value ? takePlace(take.value, uploads.entries[take.value.id]).place : 'device'))
  const canBackUp = computed(() => place.value === 'device' && storage.linked && storage.syncMode !== 'off')
  const status = ref<'loading' | 'ready' | 'missing' | 'error'>('loading')
  const src = ref<string | null>(null)
  const start = ref<{ at: number; autoplay: boolean } | null>(null)
  const player = ref<TakePlayerHandle>()

  function release() {
    if (src.value) URL.revokeObjectURL(src.value)
    src.value = null
  }

  async function open() {
    release()
    downloaded.value = false
    try {
      // Opened from a list, the take is already here; after a reload or from a link it is read (device, then service).
      await takes.ensure(id.value)
      if (!take.value) {
        status.value = 'missing'
        return
      }
      // Opened from a link or a reload: read the newest records too, so the tries slider knows this script's
      // Drive-only takes. In the background; the player doesn't wait for it.
      if (!takes.remoteLoaded) void takes.loadRemote().catch(() => {})
      // The take is playing in the mini player: carry on here from the same spot, without reloading the file.
      const h = mini.handOff(id.value)
      start.value = h ? { at: h.at, autoplay: h.playing } : null
      if (h) {
        src.value = h.src
        status.value = 'ready'
        return
      }
      // Another take in the mini player gives way to this page's player (as on YouTube).
      if (mini.take) mini.close()
      // A Drive-only take opens without touching Drive: it streams when the person presses play (see `streamRemote`).
      if (take.value.driveOnly) {
        status.value = 'ready'
        return
      }
      // A device take reads from this browser.
      const blob = await takes.blobFor(id.value)
      if (!blob) {
        status.value = 'missing'
        return
      }
      src.value = URL.createObjectURL(blob)
      status.value = 'ready'
    } catch {
      status.value = 'error'
    }
  }
  /** Drive-only take: fetch a streaming URL on the first play, then start playing from the top. */
  const streaming = ref(false)
  async function streamRemote() {
    const tid = id.value
    if (src.value || streaming.value) return
    streaming.value = true
    try {
      const url = await takes.streamUrlFor(tid)
      if (tid !== id.value) return
      if (!url) {
        status.value = 'missing'
        return
      }
      start.value = { at: 0, autoplay: true }
      src.value = url
    } catch {
      if (tid === id.value) status.value = 'error'
    } finally {
      streaming.value = false
    }
  }
  onMounted(open)
  watch(id, open)
  onBeforeUnmount(release)

  // ---------- download (6:48 / 6:76) ----------
  const downloaded = ref(false)
  const busy = ref(false)
  async function download() {
    if (!take.value || busy.value) return
    busy.value = true
    try {
      const ok = await downloadTake(take.value, t('studio.takeWord'))
      if (!ok) {
        status.value = 'missing'
        return
      }
      downloaded.value = true
    } finally {
      busy.value = false
    }
  }

  // ---------- star / delete (G8) ----------
  async function toggleStar() {
    if (!take.value) return
    const on = !take.value.starred
    try {
      await takes.setStarred(take.value.id, on)
      show(on ? t('recordings.starred') : t('recordings.unstarred'))
    } catch {
      show(t('recordings.actionFailed'), 'error')
    }
  }
  async function toggleArchive() {
    if (!take.value) return
    const on = !take.value.archivedAt
    try {
      await takes.setArchived(take.value.id, on)
      show(on ? t('recordings.archivedToast') : t('recordings.restoredToast'))
    } catch {
      show(t('recordings.actionFailed'), 'error')
    }
  }
  const confirmDelete = ref(false)
  const deleting = ref(false)

  /** Move the take to the floating mini player (keeps the file and position). */
  function toMiniPlayer(autoplay: boolean) {
    if (!take.value || !src.value || !player.value) return
    const s = player.value.state()
    player.value.pause()
    void mini.play(take.value, { at: s.at, autoplay, src: src.value })
    src.value = null // the mini player owns the URL now
  }
  /** Minimise to the mini player and go back to where they were. */
  function minimize() {
    toMiniPlayer(true)
    if (window.history.state?.back) router.back()
    else void navigateTo('/app/recordings')
  }
  // Leaving the page while it plays keeps it playing in the mini player, unless they go to rehearse or record.
  onBeforeRouteLeave((to) => {
    if (!player.value?.state().playing) return
    if (keepsPlayingOn(to.path)) toMiniPlayer(true)
  })
  async function remove(everywhere = true) {
    if (!take.value) return
    deleting.value = true
    const gone = take.value
    try {
      player.value?.pause()
      release()
      await takes.removeTake(gone.id, everywhere)
      confirmDelete.value = false
      show(gone.driveOnly ? t('uploads.deletedDrive') : t('recordings.deleted', { n: num(gone.number) }))
      await navigateTo(afterDeletePath(gone, everywhere, takes.find, takes.forScript, opts.link, opts.listPath), { replace: true })
    } catch {
      show(t('recordings.actionFailed'), 'error')
    } finally {
      deleting.value = false
    }
  }

  // ---------- labels ----------
  const subtitle = computed(() => {
    if (!take.value) return ''
    if (take.value.driveOnly) return t('uploads.place.driveOnly')
    return [t('recordings.take', { n: num(take.value.number) }), take.value.label].filter(Boolean).join('  ·  ')
  })
  const endedNote = computed(() => {
    const e = take.value?.endedBy
    if (e === 'limit') {
      // Release 2: the cap is the plan's, so say the length the take actually stopped at.
      const n = Math.max(1, Math.round((take.value?.durationMs ?? 0) / 60_000))
      return t('recordings.ended.limitN', { time: `${n} ${unitFor(n, 'minute', locale.value)}` })
    }
    return e ? t(`recordings.ended.${e}`) : ''
  })
  const captionTitle = computed(() => (take.value ? [take.value.scriptTitle, t('recordings.take', { n: num(take.value.number) })].join(' · ') : ''))

  return {
    take, siblings, place, canBackUp, status, src, start, player, streaming, streamRemote, downloaded, busy, confirmDelete, deleting,
    subtitle, endedNote, captionTitle, download, toggleStar, toggleArchive, minimize, remove, uploads,
  }
}
