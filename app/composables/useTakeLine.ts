import type { TakeMeta } from '~/services/takes'

/** Shared wording for a take: its number ("Take ٢") and its type. */
export function useTakeLine() {
  const { t } = useI18n()
  const num = useTakeNumber()
  const kindLabel = (k: TakeMeta['kind']) => (k === 'video' ? t('recordings.video') : t('recordings.audio'))
  return { t, num, kindLabel }
}
