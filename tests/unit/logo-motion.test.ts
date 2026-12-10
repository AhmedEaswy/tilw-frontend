import { describe, expect, it } from 'vitest'
import { dotLift, logoTracks, type LogoMotionName } from '~/utils/logoMotion'

describe('logo motion', () => {
  it('ends every one-off animation on the still logo', () => {
    for (const name of ['pen', 'drop', 'glass', 'open', 'blink'] as LogoMotionName[]) {
      for (const track of logoTracks(name)) {
        const last = track.keyframes.at(-1)!
        if ('transform' in last) expect(['none', 'scaleX(1)']).toContain(last.transform)
        if ('opacity' in last) expect(last.opacity).toBe(1)
        if ('fillOpacity' in last) expect([last.fillOpacity, last.strokeOpacity]).toEqual([1, 0])
        expect(track.timing.iterations ?? 1).toBe(1)
      }
    }
  })

  it('keeps waiting until it is stopped, and leaves voice to the microphone', () => {
    for (const name of ['load', 'sleep', 'talk'] as LogoMotionName[])
      expect(logoTracks(name).every(t => t.timing.iterations === Infinity)).toBe(true)
    expect(logoTracks('voice')).toEqual([])
  })

  it('lifts the dots with the level, within bounds', () => {
    expect(dotLift(0)).toBe(0)
    expect(dotLift(Number.NaN)).toBe(0)
    expect(dotLift(0.1)).toBeGreaterThan(0.5)
    expect(dotLift(5)).toBe(dotLift(1))
  })
})
