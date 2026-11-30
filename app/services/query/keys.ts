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
    subscriptions: (filters: object) => ['admin', 'subscriptions', filters] as const,
    requests: (filters: object) => ['admin', 'requests', filters] as const,
    payments: (filters: object) => ['admin', 'payments', filters] as const,
    aiCalls: (filters: object) => ['admin', 'ai-calls', filters] as const,
    ledger: (filters: object) => ['admin', 'ledger', filters] as const,
    aiUsage: (filters: object) => ['admin', 'ai-usage', filters] as const,
    audit: (filters: object) => ['admin', 'audit', filters] as const,
    waitlist: (filters: object) => ['admin', 'waitlist', filters] as const,
    invitations: ['admin', 'invitations'] as const,
    plans: ['admin', 'plans'] as const,
    admins: ['admin', 'admins'] as const,
    settings: ['admin', 'settings'] as const,
    dashboard: (period: object) => ['admin', 'dashboard', period] as const,
    analytics: (period: object) => ['admin', 'analytics', period] as const,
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
  link: {
    history: ['link', 'history'] as const,
  },
}
