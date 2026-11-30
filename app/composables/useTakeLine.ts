import type { TakeMeta } from '~/services/takes'

/** A take's line under its title: "Take ٢  ·  Video  ·  0:42" (no number for a Drive-only take, or when asked). */
export function useTakeLine() {
  const { t } = useI18n()
  const num = useTakeNumber()
  const kindLabel = (k: TakeMeta['kind']) => (k === 'video' ? t('recordings.video') : t('recordings.audio'))
  function meta(take: TakeMeta, withNumber = true) {
    return [withNumber && !take.driveOnly ? t('recordings.take', { n: num(take.number) }) : null, kindLabel(take.kind), formatDuration(take.durationMs)]
      .filter(Boolean)
      .join('  ·  ')
  }
  return { t, num, kindLabel, meta }
}
