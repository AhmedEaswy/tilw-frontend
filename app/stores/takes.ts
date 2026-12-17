import { defineStore } from 'pinia'
import { createIdbTakesRepo, type Take, type TakeMeta, type TakesRepo } from '~/services/takes'
import { isPortError, type Page, type RemoteTake, type ScriptSummary } from '~/services/types'
import { mergeTakes } from '~/utils/storage'

/**
 * Takes kept in this browser (US6 T076, US7). Holds metadata only; blobs are read when a take is reviewed
 * or downloaded. Release 2 (US3): with linked storage, the service's take records are merged in by `clientId`, so a
 * take backed up from another device shows as "In Drive only" and plays from Drive. With sync off and no link,
 * nothing about takes is sent to or read from the service (release-1 behaviour).
 */
let repoSingleton: TakesRepo | null = null
export function useTakesRepo(): TakesRepo {
  return (repoSingleton ??= createIdbTakesRepo())
}
/** Tests swap in the in-memory repo. */
export function setTakesRepo(r: TakesRepo | null) {
  repoSingleton = r
}

export type TakeFilter = 'all' | 'pinned' | 'archived'
/** Recordings order: newest, script title, or length. */
export type TakeSort = 'recent' | 'title' | 'length'

/** Take records per page of the recordings list (load more). */
export const TAKES_PAGE_SIZE = 20

export const useTakesStore = defineStore('takes', () => {
  const list = ref<TakeMeta[]>([])
  const loaded = ref(false)
  /**
   * Release 2: the service's records of takes in Drive (every device) known so far: the pages read, a script's details,
   * one take's record. Which pages were read (the cursor) is the recordings list's business (useTakeList).
   */
  const remote = ref<RemoteTake[]>([])
  const remoteLoaded = ref(false)
  /** Device takes plus Drive-only takes, newest first. */
  const all = computed(() => mergeTakes(list.value, remote.value))
  /** Recordings per script id among the takes known here (device takes and the records read so far). */
  const countByScript = computed(() => {
    const m = new Map<string, number>()
    for (const x of all.value) if (x.scriptId) m.set(x.scriptId, (m.get(x.scriptId) ?? 0) + 1)
    return m
  })
  /** Device takes that have no record on the service yet, per script. */
  const deviceOnlyByScript = computed(() => {
    const m = new Map<string, number>()
    for (const x of list.value) if (x.scriptId && !x.remote?.id) m.set(x.scriptId, (m.get(x.scriptId) ?? 0) + 1)
    return m
  })
  /**
   * A library row's recordings: the service's count (`takeCount`, every device's records) plus this device's takes
   * that never reached it. Without a service count, the takes known here.
   */
  function countFor(s: Pick<ScriptSummary, 'id' | 'takeCount'>) {
    if (typeof s.takeCount !== 'number') return countByScript.value.get(s.id) ?? 0
    return s.takeCount + (deviceOnlyByScript.value.get(s.id) ?? 0)
  }
  const estimate = ref<{ quota?: number; usage?: number } | null>(null)

  const free = computed(() => freeBytes(estimate.value))
  const lowStorage = computed(() => free.value !== null && free.value < LOW_STORAGE_BYTES)

  async function load() {
    list.value = await useTakesRepo().list()
    loaded.value = true
    await refreshEstimate()
  }

  async function refreshEstimate() {
    estimate.value = await useTakesRepo().estimate()
    return free.value
  }

  function nextNumber(scriptId: string) {
    return list.value.filter(t => t.scriptId === scriptId).reduce((n, t) => Math.max(n, t.number), 0) + 1
  }

  async function save(input: Omit<Take, 'id' | 'number' | 'starred' | 'createdAt' | 'sizeBytes'>) {
    if (!loaded.value) await load()
    const take: Take = {
      ...input,
      id: `t_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      number: nextNumber(input.scriptId),
      starred: false,
      sizeBytes: input.blob.size,
      createdAt: new Date().toISOString(),
    }
    await useTakesRepo().put(take)
    const { blob: _b, ...meta } = take
    list.value = [meta, ...list.value]
    void refreshEstimate()
    return meta
  }

  async function remove(id: string) {
    await useTakesRepo().remove(id)
    list.value = list.value.filter(t => t.id !== id)
    // Loaded on demand: the upload queue (Drive, IndexedDB) stays out of the landing's entry graph.
    void import('~/stores/uploads').then(m => m.useUploadsStore().cancel(id))
    void refreshEstimate()
  }

  /**
   * Release 2: one page of the service's take records, newest first (metadata only; this sends nothing about the
   * device's takes), remembered here so every screen sees them. Read even when Drive is unlinked, so takes that were
   * only in Drive show as "Not reachable" (US3 #9). The recordings list pages with it (useTakeList owns the cursor).
   */
  async function remotePage(cursor: string | null = null): Promise<Page<RemoteTake>> {
    const storage = useStorageStore()
    if (!cursor && !storage.status) await storage.load().catch(() => {})
    try {
      const page = await useServices().remoteTakes.page({ limit: TAKES_PAGE_SIZE, cursor })
      remember(page.items)
      return page
    } finally {
      remoteLoaded.value = true
    }
  }

  /** Refresh the newest records (an upload finished, Drive was unlinked, a menu opened); records already read stay. */
  const loadRemote = () => remotePage(null).then(() => {})

  /** Records read elsewhere (a script's details, one take's page): add them, or refresh the ones already here. */
  function remember(records: RemoteTake[]) {
    if (!records.length) return
    const byId = new Map(records.map(r => [r.id, r]))
    const kept = remote.value.map(r => byId.get(r.id) ?? r)
    const known = new Set(kept.map(r => r.id))
    remote.value = [...kept, ...records.filter(r => !known.has(r.id))]
  }

  /**
   * A take page opened from a link or after a reload: the device list, then the service's record when the take is
   * only in Drive (`r_<recordId>`). A take already known here (the list was open) needs no request.
   */
  async function ensure(id: string): Promise<TakeMeta | null> {
    if (!loaded.value) await load()
    const known = find(id)
    if (known) {
      // A device take in Drive whose record isn't here yet: read it in the background for its current Drive status.
      const rid = known.remote?.id
      if (!known.driveOnly && rid && !remote.value.some(r => r.id === rid)) {
        void useServices().remoteTakes.get(rid).then(r => remember([r])).catch(() => {})
      }
      return known
    }
    if (!id.startsWith('r_')) return null
    try {
      remember([await useServices().remoteTakes.get(id.slice(2))])
    } catch (e) {
      if (!isPortError(e, 'not_found')) throw e
    }
    return find(id)
  }

  const find = (id: string) => all.value.find(t => t.id === id) ?? null

  /**
   * Delete a take (R2-8). `everywhere` also deletes its Drive copy and record; otherwise a backed-up take stays in
   * Drive and shows as "In Drive only". A Drive-only take is always removed from Drive.
   */
  async function removeTake(id: string, everywhere: boolean) {
    const t = find(id)
    if (!t) return
    if (t.driveOnly) {
      await useServices().remoteTakes.remove(t.remote!.id, { remote: t.remote!.state !== 'unreachable' })
      remote.value = remote.value.filter(r => r.id !== t.remote!.id)
      return
    }
    if (everywhere && t.remote?.id) {
      await useServices().remoteTakes.remove(t.remote.id, { remote: true })
      remote.value = remote.value.filter(r => r.id !== t.remote!.id)
    }
    await remove(id)
  }

  /** Remove a device take's copy from Drive (and its record); the original stays in this browser. */
  async function unsync(id: string) {
    const t = find(id)
    if (!t || t.driveOnly || !t.remote?.id) return
    await useServices().remoteTakes.remove(t.remote.id, { remote: true })
    remote.value = remote.value.filter(r => r.id !== t.remote!.id)
    const meta = await useTakesRepo().update(id, { remote: undefined })
    list.value = list.value.map(x => (x.id === id ? meta : x))
  }

  /**
   * Star, pin or archive a take: on this device's copy, and on the service's record (a Drive-only take has only the
   * record; a backed-up take has both, and other devices read the record).
   */
  async function setFlags(id: string, flags: { starred?: boolean; pinned?: boolean; archived?: boolean }) {
    const t = find(id)
    const local: Partial<TakeMeta> = {
      ...(flags.starred !== undefined ? { starred: flags.starred } : {}),
      ...(flags.pinned !== undefined ? { pinned: flags.pinned } : {}),
      ...(flags.archived !== undefined ? { archivedAt: flags.archived ? (t?.archivedAt ?? new Date().toISOString()) : null } : {}),
    }
    if (t?.driveOnly) {
      const r = await useServices().remoteTakes.update(t.remote!.id, flags)
      remote.value = remote.value.map(x => (x.id === r.id ? r : x))
      return
    }
    const meta = await useTakesRepo().update(id, local)
    list.value = list.value.map(t => (t.id === id ? meta : t))
    if (!t?.remote?.id) return
    try {
      const r = await useServices().remoteTakes.update(t.remote.id, flags)
      remote.value = remote.value.map(x => (x.id === r.id ? r : x))
    } catch (e) {
      if (!isPortError(e, 'not_found')) throw e // not_found: the record is already gone
    }
  }
  const setStarred = (id: string, starred: boolean) => setFlags(id, { starred })
  const setPinned = (id: string, pinned: boolean) => setFlags(id, { pinned })
  const setArchived = (id: string, archived: boolean) => setFlags(id, { archived })

  // ---------- the recordings list's view (kept here so it survives leaving the page), as on the scripts page ----------
  const filter = ref<TakeFilter>('all')
  const sort = ref<TakeSort>('recent')
  /** The sort's usual direction (newest, A to Z, longest) turned around. */
  const reversed = ref(false)
  const ascending = computed(() => (sort.value === 'title') !== reversed.value)
  const query = ref('')
  function setSort(value: TakeSort) {
    reversed.value = false
    sort.value = value
  }

  /** The take's file: from this browser, or streamed from Drive for a Drive-only take. */
  async function blobFor(id: string): Promise<Blob | null> {
    const t = find(id)
    if (!t) return null
    if (!t.driveOnly) return (await useTakesRepo().get(id))?.blob ?? null
    const fileId = t.remote?.providerFileId
    if (!fileId) return null
    try {
      const tok = await useServices().storage.uploadToken(t.scriptId === 'none' ? null : t.scriptId)
      return await useServices().storage.uploader().download(fileId, tok.accessToken)
    } catch (e) {
      if (isPortError(e, 'not_found')) await markUnreachable(t.remote!.id)
      throw e
    }
  }

  /** A Drive-only take's streaming URL: nothing is downloaded; the player reads it as the person plays. */
  async function streamUrlFor(id: string): Promise<string | null> {
    const t = find(id)
    const fileId = t?.remote?.providerFileId
    if (!t || !fileId) return null
    try {
      const tok = await useServices().storage.uploadToken(t.scriptId === 'none' ? null : t.scriptId)
      return await useServices().storage.uploader().streamUrl(fileId, tok.accessToken)
    } catch (e) {
      if (isPortError(e, 'not_found')) await markUnreachable(t.remote!.id)
      throw e
    }
  }

  async function markUnreachable(remoteId: string) {
    try {
      const r = await useServices().remoteTakes.update(remoteId, { state: 'unreachable' })
      remote.value = remote.value.map(x => (x.id === r.id ? r : x))
    } catch { /* shown as failed next time */ }
  }

  /** After an upload finishes: refresh the device meta (it now links to Drive) and the remote list. */
  async function refreshOne(id: string) {
    const take = await useTakesRepo().get(id)
    if (take) {
      const { blob: _b, ...meta } = take
      list.value = list.value.map(t => (t.id === id ? meta : t))
    }
    if (useStorageStore().linked) void loadRemote().catch(() => {})
  }

  async function setPoster(id: string, poster: string) {
    const meta = await useTakesRepo().update(id, { poster })
    list.value = list.value.map(t => (t.id === id ? meta : t))
  }

  const forScript = (scriptId: string) => list.value.filter(t => t.scriptId === scriptId)

  function reset() {
    remote.value = []
    remoteLoaded.value = false
    filter.value = 'all'
    query.value = ''
  }

  return {
    list, loaded, estimate, free, lowStorage, remote, remoteLoaded, all, countByScript, countFor,
    load, refreshEstimate, save, remove, removeTake, unsync, setStarred, setPinned, setArchived, setPoster,
    filter, sort, reversed, ascending, query, setSort, forScript, nextNumber,
    remotePage, loadRemote, remember, ensure, find, blobFor, streamUrlFor, markUnreachable, refreshOne, reset,
  }
})
