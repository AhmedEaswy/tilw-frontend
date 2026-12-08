import { describe, expect, it } from 'vitest'
import {
  DEFAULT_COMPOSE, SIZE_MAX, SIZE_MIN, clampSize, composeRects, containIn, coverCrop, parseCompose, placeAt,
  shareSurface, spotAt, surfaceCanCarryAudio,
} from '~/utils/screenLayout'

const W = 1920
const H = 1080
const both = { screen: true, camera: true, ...DEFAULT_COMPOSE }

describe('composeRects', () => {
  it('fills the frame with the only source that is on', () => {
    expect(composeRects({ ...both, camera: false }, W, H)).toEqual({ screen: { x: 0, y: 0, w: W, h: H, radius: 0 }, camera: null, top: 'screen' })
    expect(composeRects({ ...both, screen: false }, W, H).camera).toEqual({ x: 0, y: 0, w: W, h: H, radius: 0 })
    expect(composeRects({ ...both, screen: false, camera: false }, W, H)).toMatchObject({ screen: null, camera: null })
  })

  it('puts a round bubble in the chosen spot, inside the frame', () => {
    const c = composeRects({ ...both, spot: 'br', size: 0.2 }, W, H)
    expect(c.top).toBe('camera')
    expect(c.camera!.w).toBe(384)
    expect(c.camera!.h).toBe(384)
    expect(c.camera!.radius).toBe(192)
    expect(c.camera!.x + c.camera!.w).toBeLessThan(W)
    expect(c.camera!.y + c.camera!.h).toBeLessThan(H)
    const tc = composeRects({ ...both, spot: 'tc', size: 0.2 }, W, H).camera!
    expect(tc.x).toBe((W - 384) / 2)
    const ml = composeRects({ ...both, spot: 'ml', size: 0.2 }, W, H).camera!
    expect(ml.y).toBe((H - 384) / 2)
  })

  it('gives a rounded bubble smaller corners than a circle', () => {
    const r = composeRects({ ...both, shape: 'rounded' }, W, H).camera!
    expect(r.radius).toBeLessThan(r.w / 2)
  })

  it('places screen and camera side by side, on the chosen side', () => {
    const right = composeRects({ ...both, layout: 'side', side: 'right' }, W, H)
    expect(right.camera!.x).toBeGreaterThan(right.screen!.x)
    const left = composeRects({ ...both, layout: 'side', side: 'left' }, W, H)
    expect(left.camera!.x).toBeLessThan(left.screen!.x)
    expect(left.screen!.x + left.screen!.w).toBeLessThanOrEqual(W)
    expect(left.screen!.h).toBe(left.camera!.h)
  })

  it('camera first: full camera, the screen inset on top', () => {
    const c = composeRects({ ...both, layout: 'pip', spot: 'tl' }, W, H)
    expect(c.camera).toEqual({ x: 0, y: 0, w: W, h: H, radius: 0 })
    expect(c.top).toBe('screen')
    expect(c.screen!.x).toBeGreaterThan(0)
    expect(c.screen!.h / c.screen!.w).toBeCloseTo(9 / 16, 1)
  })
})

describe('helpers', () => {
  it('clamps the size', () => {
    expect(clampSize(1)).toBe(SIZE_MAX)
    expect(clampSize(0)).toBe(SIZE_MIN)
    expect(clampSize(Number.NaN)).toBe(DEFAULT_COMPOSE.size)
  })

  it('places boxes by spot', () => {
    expect(placeAt('tl', 10, 10, 100, 100, 5)).toEqual({ x: 5, y: 5 })
    expect(placeAt('br', 10, 10, 100, 100, 5)).toEqual({ x: 85, y: 85 })
    expect(placeAt('bc', 10, 10, 100, 100, 5)).toEqual({ x: 45, y: 85 })
  })

  it('letterboxes a picture and crops one to fill', () => {
    expect(containIn(1000, 1000, { x: 0, y: 0, w: 200, h: 100, radius: 0 })).toEqual({ x: 50, y: 0, w: 100, h: 100 })
    expect(coverCrop(1600, 900, { x: 0, y: 0, w: 100, h: 100, radius: 0 })).toEqual({ sx: 350, sy: 0, sw: 900, sh: 900 })
    expect(coverCrop(900, 1600, { x: 0, y: 0, w: 100, h: 100, radius: 0 })).toEqual({ sx: 0, sy: 350, sw: 900, sh: 900 })
  })

  it('reads saved choices safely', () => {
    expect(parseCompose(null)).toEqual(DEFAULT_COMPOSE)
    expect(parseCompose({ layout: 'side', spot: 'xx', size: 9, shape: 'rounded', side: 'left' }))
      .toEqual({ layout: 'side', spot: DEFAULT_COMPOSE.spot, size: SIZE_MAX, shape: 'rounded', side: 'left' })
  })

  it('knows which shared surfaces carry sound', () => {
    expect(shareSurface('window')).toBe('window')
    expect(shareSurface('x')).toBe('unknown')
    expect(surfaceCanCarryAudio('window')).toBe(false)
    expect(surfaceCanCarryAudio('browser')).toBe(true)
  })
})

describe('spotAt', () => {
  it('maps a point on the preview to the spot in that third of the frame', () => {
    expect(spotAt(0.1, 0.1)).toBe('tl')
    expect(spotAt(0.5, 0.05)).toBe('tc')
    expect(spotAt(0.9, 0.5)).toBe('mr')
    expect(spotAt(0.2, 0.9)).toBe('bl')
    expect(spotAt(0.95, 0.95)).toBe('br')
  })

  it('sends the empty middle to the nearer edge and keeps odd input inside the frame', () => {
    expect(spotAt(0.4, 0.5)).toBe('ml')
    expect(spotAt(0.5, 0.62)).toBe('bc')
    expect(spotAt(-3, 9)).toBe('bl')
    expect(spotAt(Number.NaN, 0.1)).toBe('tc')
  })
})
