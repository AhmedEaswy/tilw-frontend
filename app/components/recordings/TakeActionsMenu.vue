<script setup lang="ts">
/**
 * A take's "…" button on the recordings list: the same dropdown as a script row's options (UiMenu).
 *  Play — in the floating mini player · View — the take page · Open script (with `openScript`) ·
 *  and one Drive action for where the take is: Sync (copy to Drive), Withdraw (stop a copy that is waiting,
 *  running or failed) or Unsync (remove the Drive copy, keep the original here; asks first) ·
 *  Pin / Unpin · Archive / Restore · and, for an archived take only, Delete forever (asks first, with the same
 *  choices as the take page: TakeDeleteDialog).
 */
import type { TakeMeta } from '~/services/takes'
import type { UiMenuItem } from '~/components/ui/UiMenu.vue'
import { takePlace } from '~/utils/storage'

/** `openScript`: offer "Open script" (the full recordings list; a script's own Recordings tab leaves it out). */
const props = defineProps<{ take: TakeMeta; openScript?: boolean }>()

const { t } = useI18n()
const player = usePlayerStore()
const takes = useTakesStore()
const uploads = useUploadsStore()
const storage = useStorageStore()
const num = useTakeNumber()
const { show } = useToast()

const place = computed(() => takePlace(props.take, uploads.entries[props.take.id]).place)
const name = computed(() => (props.take.driveOnly ? props.take.scriptTitle : `${props.take.scriptTitle} · ${t('recordings.take', { n: num(props.take.number) })}`))

const items = computed<UiMenuItem[]>(() => {
  const x = props.take
  const list: UiMenuItem[] = []
  if (place.value !== 'unreachable') list.push({ key: 'play', label: t('takeActions.play'), icon: 'play' })
  list.push({ key: 'view', label: t('takeActions.view'), icon: 'expand' })
  if (props.openScript && x.scriptId !== 'none') list.push({ key: 'script', label: t('recordings.openScript'), icon: 'file' })
  if (place.value === 'device' && storage.linked && storage.syncMode !== 'off') list.push({ key: 'sync', label: t('takeActions.sync'), icon: 'up' })
  if (!x.driveOnly && ['waiting', 'uploading', 'failed'].includes(place.value) && uploads.entries[x.id]) list.push({ key: 'withdraw', label: t('takeActions.withdraw'), icon: 'stop' })
  if (!x.driveOnly && place.value === 'drive') list.push({ key: 'unsync', label: t('takeActions.unsync'), icon: 'close', tone: 'danger' })
  if (!x.archivedAt) list.push({ key: 'pin', label: x.pinned ? t('library.unpin') : t('library.pin'), icon: 'pin' })
  list.push({ key: 'archive', label: x.archivedAt ? t('library.restore') : t('library.archive'), icon: 'archive' })
  if (x.archivedAt) list.push({ key: 'delete', label: t('recordings.deleteForever'), icon: 'close', tone: 'danger' })
  return list
})

const confirming = ref(false)
const busy = ref(false)

function onSelect(key: string) {
  const id = props.take.id
  switch (key) {
    case 'play':
      void player.play(props.take)
      break
    case 'view':
      void navigateTo(`/app/recordings/${id}`)
      break
    case 'script':
      void navigateTo(`/app/scripts/${props.take.scriptId}`)
      break
    case 'sync':
      void uploads.enqueue(id)
      show(t('takeActions.syncStarted'))
      break
    case 'withdraw':
      void uploads.cancel(id)
      show(t('takeActions.withdrawn'))
      break
    case 'unsync':
      confirming.value = true
      break
    case 'pin':
      void flag(() => takes.setPinned(id, !props.take.pinned), props.take.pinned ? 'recordings.unpinnedToast' : 'recordings.pinnedToast')
      break
    case 'archive':
      void flag(() => takes.setArchived(id, !props.take.archivedAt), props.take.archivedAt ? 'recordings.restoredToast' : 'recordings.archivedToast')
      break
    case 'delete':
      deleting.value = true
      break
  }
}

async function flag(run: () => Promise<void>, done: string) {
  try {
    await run()
    show(t(done))
  } catch {
    show(t('recordings.actionFailed'), 'error')
  }
}

// ---------- delete (the same dialog and choices as the take page) ----------
const deleting = ref(false)
const removing = ref(false)
async function remove(everywhere: boolean) {
  if (removing.value) return
  removing.value = true
  const gone = props.take
  try {
    // Playing in the mini player: stop it first, the file is about to go.
    if (player.take?.id === gone.id) player.close()
    await takes.removeTake(gone.id, everywhere)
    deleting.value = false
    show(gone.driveOnly ? t('uploads.deletedDrive') : t('recordings.deleted', { n: num(gone.number) }))
  } catch {
    show(t('recordings.actionFailed'), 'error')
  } finally {
    removing.value = false
  }
}

async function unsync() {
  if (busy.value) return
  busy.value = true
  try {
    await takes.unsync(props.take.id)
    show(t('takeActions.unsynced'))
    confirming.value = false
  } catch {
    show(t('recordings.actionFailed'), 'error')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <span class="take-actions">
    <UiMenu
      class="take-actions__menu"
      trigger-class="take-actions__more"
      :items="items"
      :label="t('library.actionsFor', { title: name })"
      data-testid="take-more"
      @select="onSelect"
    />
    <UiDialog v-if="confirming" v-model:open="confirming" :title="t('takeActions.unsyncTitle')">
      <p class="ui-lede">{{ t('takeActions.unsyncLede') }}</p>
      <template #actions>
        <UiButton tone="danger" :loading="busy" data-testid="take-unsync-confirm" @click="unsync">{{ t('takeActions.unsync') }}</UiButton>
        <UiButton tone="secondary" :disabled="busy" @click="confirming = false">{{ t('library.back') }}</UiButton>
      </template>
    </UiDialog>
    <TakeDeleteDialog v-if="deleting" v-model:open="deleting" :take="take" :busy="removing" @confirm="remove" />
  </span>
</template>
