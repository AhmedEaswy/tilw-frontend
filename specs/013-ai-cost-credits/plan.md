# Feature 013: cost-based credits, AI call review, admin script reading (web)

Backend contract: `backend/specs/013-ai-cost-credits/plan.md`.

- Editor hint and format window show "up to N credits" from the estimate API.
- Format window: the left panel shows the result once ready, with Formatted / Original.
- Admin: `ai/call/[id]` (before and after, failure), Scripts tab opens text and tries (`content` permission),
  token prices and credit cost in Settings, cost and margin in AI usage.
- Privacy page (ar, en): authorised staff may review content; formatting records are kept until the account is deleted.
