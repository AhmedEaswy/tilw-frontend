// Ported from the tilwprompter v4 artifact (theme script).

type ThemeChoice = 'light' | 'dark' | 'auto'

/** The light / dark / auto switch. The choice is kept in localStorage when the browser allows it. */
export default function initTheme() {
  const root = document.documentElement
  const buttons = [...document.querySelectorAll<HTMLElement>('.theme-fab button')]

  const apply = (theme: string | undefined) => {
    if (theme === 'auto') root.removeAttribute('data-theme')
    else root.setAttribute('data-theme', theme as ThemeChoice)
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.t === theme)))
  }

  let saved: string | null = null
  try {
    saved = localStorage.getItem('tp-theme')
  }
  catch {
    // Storage blocked: keep the default.
  }
  if (saved === 'light' || saved === 'dark') apply(saved)

  buttons.forEach((button) => {
    button.onclick = () => {
      apply(button.dataset.t)
      try {
        localStorage.setItem('tp-theme', button.dataset.t as string)
      }
      catch {
        // Storage blocked: the choice lasts for this page only.
      }
    }
  })
}
