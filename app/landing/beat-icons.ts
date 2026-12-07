/**
 * One icon per hero beat, shown inside the progress ring. Same identity as public/glyphs (24 grid, 1.7 stroke, round
 * caps and joins); the standalone copies are public/glyphs/beat-*.svg. Order follows `film.beats`.
 */
export const BEAT_ICONS = [
  // write and mark emphasis: a pen over a highlight line
  'M4 20h4L18.5 9.5a2.12 2.12 0 0 0-3-3L5 17v3ZM13.5 8.5l3 3M13 20h7',
  // the phone controls reading and speed: a phone sending
  'M6 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM8 18h2M17.5 9a4 4 0 0 1 0 6M20.5 6.5a7.5 7.5 0 0 1 0 11',
  // font size and mirror mode: a letter mirrored across a dashed axis
  'M2.5 19 6.5 7l4 12M4 15h5M12 3v3M12 9v3M12 15v3M12 21v0M21.5 19l-4-12-4 12M20 15h-5',
  // countdown, then record: a stopwatch with the record dot
  'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM10 2h4M12 2v3M12 15.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  // record from the browser: a browser window with the record dot
  'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6ZM3 8.5h18M6 6.3h.01M8.5 6.3h.01M12 17a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  // review and download the original: a played take and a download arrow
  'M19 11V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h7M9 7.5v5l4-2.5-4-2.5ZM18 14v7M15.5 18.5 18 21l2.5-2.5',
] as const
