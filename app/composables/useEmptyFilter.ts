import type { LogoMotionName } from '~/utils/logoMotion'

/**
 * What a filtered list says when nothing matches (UiEmptyPrompter): the faded line above, the reading line, the hint
 * under it, the logo's motion, and the way back ('clear' the search, show 'all', or open the 'archive' when "All" is
 * empty because everything there is archived; the page adds its own "new" action beside that one).
 */
export interface EmptyFilter {
  motion: LogoMotionName
  before: string
  line: string
  after: string
  action: 'clear' | 'all' | 'archive'
}

export function useEmptyFilter(kind: 'library' | 'recordings', query: () => string, filter: () => string) {
  const { t } = useI18n()
  return computed<EmptyFilter>(() => {
    const q = query().trim()
    if (q) return { motion: 'blink', before: `«${q}»`, line: t(`empty.${kind}.search`), after: t('empty.searchHint'), action: 'clear' }
    if (filter() === 'pinned') return { motion: 'drop', before: t('library.filter.pinned'), line: t(`empty.${kind}.pinned`), after: t(`empty.${kind}.pinnedHint`), action: 'all' }
    if (filter() === 'archived') return { motion: 'sleep', before: t('library.filter.archived'), line: t(`empty.${kind}.archived`), after: t(`empty.${kind}.archivedHint`), action: 'all' }
    return { motion: 'sleep', before: t('library.filter.all'), line: t(`empty.${kind}.none`), after: t(`empty.${kind}.noneHint`), action: 'archive' }
  })
}
