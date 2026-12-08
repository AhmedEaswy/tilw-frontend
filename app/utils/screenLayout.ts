/**
 * Screen share + camera (spec 011): where the screen and the camera sit in the recorded frame. Pure, so the live
 * preview, the recorded canvas and the tests all agree on the same rectangles.
 *
 * Layouts: "bubble" (the screen fills the frame, the camera is a small round or rounded bubble in one of 8 spots),
 * "side" (screen and camera side by side, camera on the left or right) and "pip" (camera first: the camera fills the
 * frame and the screen sits in one of the 8 spots). With only one source on, it fills the frame.
 */

export type CamLayout = 'bubble' | 'side' | 'pip'
export type Spot = 'tl' | 'tc' | 'tr' | 'ml' | 'mr' | 'bl' | 'bc' | 'br'
export type BubbleShape = 'circle' | 'rounded'
export type CamSide = 'left' | 'right'

export const SPOTS: readonly Spot[] = ['tl', 'tc', 'tr', 'ml', 'mr', 'bl', 'bc', 'br']
export const CAM_LAYOUTS: readonly CamLayout[] = ['bubble', 'side', 'pip']

/** Bubble (or inset screen) size as a share of the frame's width. */
export const SIZE_MIN = 0.14
export const SIZE_MAX = 0.34

export interface ComposeOptions {
  layout: CamLayout
  spot: Spot
  /** Share of the frame's width, SIZE_MIN … SIZE_MAX. */
  size: number
  shape: BubbleShape
  side: CamSide
}

export const DEFAULT_COMPOSE: ComposeOptions = { layout: 'bubble', spot: 'br', size: 0.22, shape: 'circle', side: 'right' }

export interface Rect {
  x: number
  y: number
  w: number
  h: number
  /** Corner radius in pixels; half the width draws a circle. */
  radius: number
}

export interface Composition {
  screen: Rect | null
  camera: Rect | null
  /** Which one is drawn last (on top). */
  top: 'screen' | 'camera'
}

/** Margin from the frame's edges, as a share of its width. */
const EDGE = 0.03

export function clampSize(size: number): number {
  if (!Number.isFinite(size)) return DEFAULT_COMPOSE.size
  return Math.min(SIZE_MAX, Math.max(SIZE_MIN, size))
}

/** A w × h box placed at `spot` inside a W × H frame, `m` pixels from the edges. */
export function placeAt(spot: Spot, w: number, h: number, W: number, H: number, m: number): { x: number; y: number } {
  const col = spot[1]
  const row = spot[0]
  const x = col === 'l' ? m : col === 'c' ? (W - w) / 2 : W - w - m
  const y = row === 't' ? m : row === 'm' ? (H - h) / 2 : H - h - m
  return { x, y }
}

/**
 * The spot nearest to a point on the frame, `x` and `y` as shares of its width and height (0 … 1), so the camera can
 * be dragged on the preview. The frame is cut in thirds; the middle cell has no spot, so a point there goes to the
 * nearer edge.
 */
export function spotAt(x: number, y: number): Spot {
  const nx = Math.min(1, Math.max(0, Number.isFinite(x) ? x : 0.5))
  const ny = Math.min(1, Math.max(0, Number.isFinite(y) ? y : 0.5))
  let col = nx < 1 / 3 ? 'l' : nx > 2 / 3 ? 'r' : 'c'
  let row = ny < 1 / 3 ? 't' : ny > 2 / 3 ? 'b' : 'm'
  if (col === 'c' && row === 'm') {
    if (Math.abs(nx - 0.5) * 16 / 9 > Math.abs(ny - 0.5)) col = nx < 0.5 ? 'l' : 'r'
    else row = ny < 0.5 ? 't' : 'b'
  }
  return `${row}${col}` as Spot
}

/** The rectangles for this frame size and these choices. */
export function composeRects(o: { screen: boolean; camera: boolean } & ComposeOptions, W: number, H: number): Composition {
  const full: Rect = { x: 0, y: 0, w: W, h: H, radius: 0 }
  if (o.screen && !o.camera) return { screen: full, camera: null, top: 'screen' }
  if (o.camera && !o.screen) return { screen: null, camera: full, top: 'camera' }
  if (!o.screen && !o.camera) return { screen: null, camera: null, top: 'screen' }

  const m = Math.round(W * EDGE)
  const size = clampSize(o.size)

  if (o.layout === 'side') {
    // Screen at two thirds of the width (keeping 16:9), the camera a column beside it, both centred vertically.
    const gap = m
    const sw = Math.round((W - m * 2 - gap) * 0.69)
    const sh = Math.min(H - m * 2, Math.round(sw * 9 / 16))
    const cw = W - m * 2 - gap - sw
    const y = Math.round((H - sh) / 2)
    const camLeft = o.side === 'left'
    const screen: Rect = { x: camLeft ? m + cw + gap : m, y, w: sw, h: sh, radius: Math.round(W * 0.008) }
    const camera: Rect = { x: camLeft ? m : m + sw + gap, y, w: cw, h: sh, radius: Math.round(W * 0.01) }
    return { screen, camera, top: 'camera' }
  }

  if (o.layout === 'pip') {
    const w = Math.round(W * size * 1.3)
    const h = Math.round(w * 9 / 16)
    const at = placeAt(o.spot, w, h, W, H, m)
    return { screen: { ...at, w, h, radius: Math.round(W * 0.006) }, camera: full, top: 'screen' }
  }

  // Bubble: a square camera, round or with rounded corners.
  const d = Math.round(W * size)
  const at = placeAt(o.spot, d, d, W, H, m)
  return { screen: full, camera: { ...at, w: d, h: d, radius: o.shape === 'circle' ? d / 2 : Math.round(d * 0.16) }, top: 'camera' }
}

/** Where a srcW × srcH picture lands inside `box` when shown whole (letterboxed). */
export function containIn(srcW: number, srcH: number, box: Rect): { x: number; y: number; w: number; h: number } {
  if (!srcW || !srcH) return { x: box.x, y: box.y, w: box.w, h: box.h }
  const scale = Math.min(box.w / srcW, box.h / srcH)
  const w = srcW * scale
  const h = srcH * scale
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h }
}

/** The part of a srcW × srcH picture that fills `box` (cropped, centred). */
export function coverCrop(srcW: number, srcH: number, box: Rect): { sx: number; sy: number; sw: number; sh: number } {
  if (!srcW || !srcH || !box.w || !box.h) return { sx: 0, sy: 0, sw: srcW, sh: srcH }
  const want = box.w / box.h
  const have = srcW / srcH
  if (have > want) {
    const sw = srcH * want
    return { sx: (srcW - sw) / 2, sy: 0, sw, sh: srcH }
  }
  const sh = srcW / want
  return { sx: 0, sy: (srcH - sh) / 2, sw: srcW, sh }
}

/** Reads saved choices, keeping only valid values (older or hand-edited storage falls back to the defaults). */
export function parseCompose(raw: unknown): ComposeOptions {
  const v = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    layout: CAM_LAYOUTS.includes(v.layout as CamLayout) ? (v.layout as CamLayout) : DEFAULT_COMPOSE.layout,
    spot: SPOTS.includes(v.spot as Spot) ? (v.spot as Spot) : DEFAULT_COMPOSE.spot,
    size: typeof v.size === 'number' ? clampSize(v.size) : DEFAULT_COMPOSE.size,
    shape: v.shape === 'rounded' ? 'rounded' : 'circle',
    side: v.side === 'left' ? 'left' : 'right',
  }
}

/**
 * What the browser shared (MediaTrackSettings.displaySurface). A single window carries no sound; a tab or the entire
 * screen can (Chrome), so "Screen audio" is offered only for those.
 */
export type ShareSurface = 'browser' | 'window' | 'monitor' | 'unknown'

export function shareSurface(value: unknown): ShareSurface {
  return value === 'browser' || value === 'window' || value === 'monitor' ? value : 'unknown'
}

export function surfaceCanCarryAudio(s: ShareSurface): boolean {
  return s !== 'window'
}
