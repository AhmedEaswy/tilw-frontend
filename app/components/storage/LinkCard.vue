<script setup lang="ts">
/**
 * Google Drive link (R2-6 `254:501` not linked, `254:564` linked). Before linking it says in plain words what Tilw can
 * see: only the files it creates. Unlinking is one confirmed action.
 */
import type { StorageStatus } from '~/services/types'

const props = defineProps<{ status: StorageStatus | null; busy?: boolean }>()
const emit = defineEmits<{ link: []; unlink: [] }>()
const { t } = useI18n()
const confirming = ref(false)

const state = computed(() => props.status?.state ?? 'none')
</script>

<template>
  <section class="link-card" aria-labelledby="link-h">
    <div class="link-card__head">
      <span class="link-card__logo" :class="`link-card__logo--${state}`" aria-hidden="true">
        <DriveMark :size="30" />
        <span v-if="state === 'linked'" class="link-card__dot link-card__dot--ok"><UiGlyph name="check" :size="11" /></span>
        <span v-else-if="state === 'revoked'" class="link-card__dot link-card__dot--bad">!</span>
      </span>
      <div>
        <h2 id="link-h" class="link-card__title">{{ t('storage.drive') }}</h2>
        <p v-if="state === 'linked'" class="link-card__who">{{ t('storage.linkedAs') }} <b class="link-card__email" dir="ltr">{{ status?.accountEmail }}</b></p>
        <p v-else-if="state === 'revoked'" class="link-card__who link-card__who--warn">{{ t('storage.revoked') }}</p>
        <p v-else class="link-card__who">{{ t('storage.notLinked') }}</p>
      </div>
    </div>

    <ul class="link-card__facts">
      <li>{{ t('storage.factOnlyOwn') }}</li>
      <li>{{ t('storage.factDirect') }}</li>
      <li>{{ t('storage.factDevice') }}</li>
    </ul>

    <div class="ui-actions ui-actions--center ui-actions--gap-16">
      <UiButton v-if="state !== 'linked'" :loading="busy" @click="emit('link')">{{ state === 'revoked' ? t('storage.relink') : t('storage.link') }}</UiButton>
      <button v-else type="button" class="link-card__unlink" @click="confirming = true">{{ t('storage.unlink') }}</button>
      <button v-if="state === 'revoked'" type="button" class="link-card__unlink" @click="confirming = true">{{ t('storage.unlink') }}</button>
    </div>

    <UiDialog v-model:open="confirming" :title="t('storage.unlinkTitle')">
      <p>{{ t('storage.unlinkLede') }}</p>
      <p>{{ t('storage.unlinkStays') }}</p>
      <template #actions>
        <UiButton tone="danger" :loading="busy" @click="emit('unlink'); confirming = false">{{ t('storage.unlinkConfirm') }}</UiButton>
        <UiButton tone="secondary" @click="confirming = false">{{ t('library.back') }}</UiButton>
      </template>
    </UiDialog>
  </section>
</template>
