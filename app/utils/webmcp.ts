/**
 * The one action agents are offered (WebMCP, declared on the waitlist forms). Without `toolautosubmit` the agent
 * only fills the field; the person presses the button. Sign-in and password forms are deliberately not offered.
 */
export const WAITLIST_TOOL = {
  description: 'Ask to join the tilwprompter waitlist: fills the email address so the person can send the request for an invitation.',
  email: 'The email address that should receive the invitation.',
} as const
