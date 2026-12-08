/** Seed data for the in-browser mock. Copy comes from the Figma prototype so screens match the designs. */
import { DEFAULT_READING, type Device, type Script, type User } from '../types'

export const SEED_PASSWORD = 'password123'

export function seedUser(now: string): User & { password: string } {
  return {
    id: 'u_layan',
    name: 'ليان سالم',
    email: 'layan@example.com',
    password: SEED_PASSWORD,
    locale: 'ar',
    theme: 'system',
    reading: { ...DEFAULT_READING },
    createdAt: now,
  }
}

const day = 86_400_000

function script(id: string, title: string, body: string, updatedAgoMs: number, now: number, extra: Partial<Script> = {}): Script {
  const at = new Date(now - updatedAgoMs).toISOString()
  return {
    id,
    title,
    body,
    marks: [],
    direction: 'auto',
    pinned: false,
    archivedAt: null,
    version: 1,
    createdAt: at,
    updatedAt: at,
    lastOpenedAt: null,
    lastPosition: null,
    ...extra,
  }
}

/**
 * Feature 012: this script carries every reading tool, so the editor, the preview and the prompter can be checked
 * with each one: a quoted first line, bold on a word, a numbered list (paragraph 3, one line per item) and a verse
 * with a tab between its halves.
 */
const BACKSTAGE = [
  'قبل أن نفتح الكاميرا، لنتوقف لحظة ونختار ما نريد قوله.',
  'وراء كل دقيقة على الشاشة ساعات من التحضير: نص يُكتب ويُعاد، إضاءة تُضبط، ومحاولات لا يراها أحد. اليوم أريد أن أريكم جزءاً من هذا الطريق، لأن الطريق نفسه جزء من الحكاية.',
  'سنبدأ من المكتب، حيث يولد السؤال الأول،\nثم ننتقل إلى الزاوية التي نسجل فيها،\nوننتهي بالمحاولة التي اخترناها من بين كثيرات.',
  'هنا تبدأ الحكاية،\tومن هنا نكمل الطريق.',
].join('\n\n')

function backstageMarks(): Script['marks'] {
  const at = (s: string) => BACKSTAGE.indexOf(s)
  const range = (s: string) => ({ start: at(s), end: at(s) + s.length })
  const list = { start: at('سنبدأ من المكتب'), end: at('من بين كثيرات.') + 'من بين كثيرات.'.length }
  return [
    { id: 'm_seed_quote', type: 'quote', ...range('قبل أن نفتح الكاميرا، لنتوقف لحظة ونختار ما نريد قوله.') },
    { id: 'm_seed_bold', type: 'bold', ...range('ساعات') },
    { id: 'm_seed_list', type: 'list', listStyle: 'ol', ...list },
    { id: 'm_seed_poem', type: 'poem', ...range('هنا تبدأ الحكاية،\tومن هنا نكمل الطريق.') },
  ]
}

export function seedScripts(now: number): Script[] {
  return [
    script(
      's_opening',
      'افتتاحية الحلقة',
      [
        'كل حكاية تبدأ بسؤال صغير.',
        'قبل أن أفتح الكاميرا، كتبت على الورق سؤالاً واحداً: ماذا أريد أن يبقى معكم بعد أن تنتهي الحلقة؟ لم أبحث عن جواب كامل، بل عن جملة أستطيع أن أقولها وأنا أنظر إليكم.',
        'سؤال واحد يكفي لنبدأ منه معاً. في هدوء الغرفة، نفتح الميكروفون، ونترك للكلمات أن تأخذ وقتها.',
      ].join('\n\n'),
      2 * 3_600_000,
      now,
      {
        lastOpenedAt: new Date(now - 3_600_000).toISOString(),
        lastPosition: { paragraph: 0, offset: 0 },
        marks: [{ id: 'm_seed_pause', type: 'pause', start: 'كل حكاية تبدأ بسؤال صغير.'.length, end: 'كل حكاية تبدأ بسؤال صغير.'.length, pauseSec: 2 }],
      },
    ),
    script('s_backstage', 'وراء الكواليس', BACKSTAGE, day + 5 * 3_600_000, now, { marks: backstageMarks() }),
    script(
      's_letter',
      'رسالة إلى المستمع',
      [
        'إلى من يسمعنا الآن، أينما كنت.',
        'شكراً لأنك منحتنا هذا الوقت. نعرف أن الدقائق ثمينة، ولهذا نحاول أن نجعل كل واحدة منها تستحق.',
        'إن كان لديك سؤال تريد أن نبدأ منه الحلقة القادمة، فاكتبه لنا. ربما يكون سؤالك هو الحكاية التالية.',
      ].join('\n\n'),
      10 * day,
      now,
    ),
  ]
}

/** Scripts an older version of the app left in this browser (legacy recovery, 6:68–6:71). */
export const LEGACY_SCRIPTS = [
  { key: 'tilw:legacy:1', title: 'الافتتاحية الأولى', kind: 'draft' as const, body: 'كانت البداية سؤالاً بسيطاً.\n\nمن هنا بدأت الحكاية.' },
  { key: 'tilw:legacy:2', title: 'كواليس التصوير', kind: 'saved' as const, body: 'خذ نفساً هادئاً، وانظر إلى الكاميرا.\n\nثم اقرأ بإيقاعك.' },
]

/** Release 2: the browser session the seed account signs in with. Phones are added from /__mock. */
export function seedDevices(now: number): Device[] {
  const at = new Date(now).toISOString()
  return [{ id: 'browser', name: 'Web browser', platform: 'web', createdAt: at, lastUsedAt: at, current: true }]
}

export function mockPhone(now: number): Device {
  const at = new Date(now - 3 * day).toISOString()
  return { id: `dev_${Math.random().toString(36).slice(2, 8)}`, name: 'iPhone 15', platform: 'ios', createdAt: at, lastUsedAt: new Date(now - 3_600_000).toISOString(), current: false }
}
