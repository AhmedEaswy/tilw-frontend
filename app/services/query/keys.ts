/**
 * Query keys: one factory, so a screen and the action that invalidates it always agree.
 * Shape: [area, resource, ...params]. Invalidate a whole area with its prefix, e.g. `qk.admin.all`.
 */
export const qk = {
  admin: {
    all: ['admin'] as const,
    users: (filters: object) => ['admin', 'users', filters] as const,
    user: (id: string) => ['admin', 'user', id] as const,
    userTab: (id: string, tab: string) => ['admin', 'user', id, tab] as const,
    /** The latest `limit` audit entries about one person (user detail overview). */
    userActivity: (id: string, limit: number) => ['admin', 'user', id, 'activity', limit] as const,
    subscriptions: (filters: object) => ['admin', 'subscriptions', filters] as const,
    requests: (filters: object) => ['admin', 'requests', filters] as const,
    requestsAll: ['admin', 'requests'] as const,
    payments: (filters: object) => ['admin', 'payments', filters] as const,
    aiCalls: (filters: object) => ['admin', 'ai-calls', filters] as const,
    aiCall: (id: string) => ['admin', 'ai-call', id] as const,
    ledger: (filters: object) => ['admin', 'ledger', filters] as const,
    aiUsage: (filters: object) => ['admin', 'ai-usage', filters] as const,
    audit: (filters: object) => ['admin', 'audit', filters] as const,
    waitlist: (filters: object) => ['admin', 'waitlist', filters] as const,
    waitlistAll: ['admin', 'waitlist'] as const,
    invitations: ['admin', 'invitations'] as const,
    plans: ['admin', 'plans'] as const,
    limitDefinitions: ['admin', 'limit-definitions'] as const,
    auditActions: ['admin', 'audit-actions'] as const,
    admins: ['admin', 'admins'] as const,
    settings: ['admin', 'settings'] as const,
    dashboard: (period: object) => ['admin', 'dashboard', period] as const,
    analytics: (period: object) => ['admin', 'analytics', period] as const,
    ratings: (filters: object) => ['admin', 'ratings', filters] as const,
    ratingSummary: (period: object) => ['admin', 'rating-summary', period] as const,
    userRatings: (id: string) => ['admin', 'user', id, 'ratings'] as const,
  },
  scripts: {
    all: ['scripts'] as const,
    page: (query: object) => ['scripts', 'page', query] as const,
    one: (id: string) => ['scripts', 'one', id] as const,
    history: (id: string) => ['scripts', 'history', id] as const,
  },
  takes: {
    all: ['takes'] as const,
    page: (query: object) => ['takes', 'page', query] as const,
    one: (id: string) => ['takes', 'one', id] as const,
  },
  rating: {
    prompt: ['rating', 'prompt'] as const,
  },
  link: {
    history: ['link', 'history'] as const,
  },
  account: {
    devices: ['account', 'devices'] as const,
    pendingEmail: ['account', 'pending-email'] as const,
  },
  ai: {
    credits: ['ai', 'credits'] as const,
    /** A speech cost estimate for one recording (length, size, type, purpose). */
    transcriptionEstimate: (input: object) => ['ai', 'transcription-estimate', input] as const,
  },
}
