import type { AiProvider, ModelChoices } from '../types'

/** Mirrors the service's defaults and suggestions (backend config/tilw.php `model_options`). */
const OPTIONS: Record<AiProvider, string[]> = {
  anthropic: ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'],
  openai: ['gpt-5-mini', 'gpt-5-nano', 'gpt-5'],
  minimax: ['MiniMax-M3.1-Flash'],
  deepseek: ['deepseek-flash'],
  openrouter: ['anthropic/claude-haiku-5.5', 'anthropic/claude-sonnet-5.5', 'openai/gpt-5-mini'],
}

export const modelChoices = <P extends AiProvider>(provider: P): ModelChoices & { provider: P } => ({ provider, default: OPTIONS[provider][0]!, options: [...OPTIONS[provider]] })
export const validModel = (model: string | null) => model === null || (model.length <= 100 && /^[A-Za-z0-9~][A-Za-z0-9._:/@~-]*$/.test(model))
