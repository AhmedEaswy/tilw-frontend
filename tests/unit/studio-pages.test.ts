import { describe, expect, it } from 'vitest'
import { pickLinkRequest } from '~/composables/useStudioLink'
import { deviceProblem, setupCopyKeys } from '~/composables/useRecordDevices'
import { savedToast } from '~/composables/useRecordSession'
import { afterDeletePath, keepsPlayingOn } from '~/composables/useTakePage'
import { editorKeyAction } from '~/composables/useEditorDocument'
import { stepMatch } from '~/composables/useEditorSearch'
import { isDictationKeyTarget } from '~/composables/useEditorDictation'
import type { TakeMeta } from '~/services/takes'

// Pure logic pulled out of the studio pages (record, rehearse, take review, script editor).
describe('studio link request', () => {
  const roles = { player: 'remote' as const, expiresAt: '2026-11-30T10:00:00Z' }
  it('prefers a second phone, then a role swap, and hides while quiet or the panel is open', () => {
    expect(pickLinkRequest({ pendingRemote: { name: 'Pixel' }, roleRequest: roles }, false)).toEqual({ kind: 'remote', name: 'Pixel', expiresAt: null })
    expect(pickLinkRequest({ pendingRemote: null, roleRequest: roles }, false)).toEqual({ kind: 'roles', ...roles })
    expect(pickLinkRequest({ pendingRemote: { name: 'Pixel' } }, true)).toBeNull()
    expect(pickLinkRequest({}, false)).toBeNull()
  })
})

describe('record setup copy', () => {
  it('maps media states to problems', () => {
    expect(deviceProblem('denied')).toBe('denied')
    expect(deviceProblem('unavailable')).toBe('unavailable')
    expect(deviceProblem('error')).toBe('error')
    expect(deviceProblem('ready')).toBeNull()
    expect(deviceProblem('requesting')).toBeNull()
  })
  it('picks heading and lede for each state and type', () => {
    const base = { problem: null, kind: 'video' as const, live: false, supported: true }
    expect(setupCopyKeys(base)).toEqual({ heading: 'studio.videoHeading', lede: 'studio.videoLede' })
    expect(setupCopyKeys({ ...base, kind: 'audio', live: true })).toEqual({ heading: 'studio.audioHeading', lede: 'studio.audioReady' })
    expect(setupCopyKeys({ ...base, problem: 'denied', kind: 'audio' })).toEqual({ heading: 'studio.deniedAudio', lede: 'studio.deniedLede' })
    expect(setupCopyKeys({ ...base, problem: 'unavailable', supported: false })).toEqual({ heading: 'studio.problemTitle', lede: 'studio.unsupported' })
    expect(setupCopyKeys({ ...base, problem: 'unavailable' }).lede).toBe('studio.unavailable')
    expect(setupCopyKeys({ ...base, problem: 'error' }).lede).toBe('studio.errorGeneric')
  })
})

describe('saved take toast', () => {
  it('says why the take ended, with success only for a take stopped by the person', () => {
    expect(savedToast('user', 5000, 3)).toEqual({ key: 'studio.saved', params: { n: 3 }, tone: 'success' })
    expect(savedToast('limit', 600_000, 3)).toEqual({ key: 'studio.savedLimitN', minutes: 10, tone: 'info' })
    expect(savedToast('interrupted', 1, 1)).toEqual({ key: 'studio.savedInterrupted', tone: 'info' })
    expect(savedToast('quota', 1, 1)).toEqual({ key: 'studio.savedQuota', tone: 'info' })
  })
})

describe('take review', () => {
  it('keeps a playing take in the mini player except on rehearse, record or outside the app', () => {
    expect(keepsPlayingOn('/app/recordings')).toBe(true)
    expect(keepsPlayingOn('/app/scripts/7')).toBe(true)
    expect(keepsPlayingOn('/app/scripts/7/record')).toBe(false)
    expect(keepsPlayingOn('/app/scripts/7/rehearse')).toBe(false)
    expect(keepsPlayingOn('/app/scripts/7/recordings')).toBe(true)
    expect(keepsPlayingOn('/login')).toBe(false)
  })
  it('goes to the Drive copy, the next take or the list after a delete', () => {
    const take = (id: string) => ({ id, scriptId: 's1' }) as TakeMeta
    const drive = take('r_d1')
    const find = (id: string) => (id === 'r_d1' ? drive : null)
    const gone = { scriptId: 's1', remote: { id: 'd1' } } as TakeMeta
    expect(afterDeletePath(gone, false, find, () => [])).toBe('/app/recordings/r_d1')
    expect(afterDeletePath(gone, true, find, () => [take('t2')])).toBe('/app/recordings/t2')
    expect(afterDeletePath(gone, true, find, () => [])).toBe('/app/recordings')
  })
})

describe('script editor', () => {
  const key = (k: string, mods: Partial<{ ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }> = {}) =>
    ({ key: k, ctrlKey: false, metaKey: false, shiftKey: false, ...mods })
  it('maps Ctrl/Cmd keys to editor actions', () => {
    expect(editorKeyAction(key('z', { ctrlKey: true }))).toBe('undo')
    expect(editorKeyAction(key('Z', { metaKey: true, shiftKey: true }))).toBe('redo')
    expect(editorKeyAction(key('y', { ctrlKey: true }))).toBe('redo')
    expect(editorKeyAction(key('s', { ctrlKey: true }))).toBe('save')
    expect(editorKeyAction(key('f', { metaKey: true }))).toBe('search')
    expect(editorKeyAction(key('s'))).toBeNull()
    expect(editorKeyAction(key('b', { ctrlKey: true }))).toBeNull()
  })
  it('steps through matches, wrapping both ways', () => {
    expect(stepMatch(0, 1, 3)).toBe(1)
    expect(stepMatch(2, 1, 3)).toBe(0)
    expect(stepMatch(0, -1, 3)).toBe(2)
  })
  it('takes dictation keys only from the page or a dictation target, without modifiers', () => {
    const plain = { isComposing: false, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false }
    const inside = { closest: (s: string) => (s === '[data-dictation-enter]' ? {} : null) }
    const outside = { closest: () => null }
    expect(isDictationKeyTarget(plain, outside, true)).toBe(true)
    expect(isDictationKeyTarget(plain, inside, false)).toBe(true)
    expect(isDictationKeyTarget(plain, outside, false)).toBe(false)
    expect(isDictationKeyTarget({ ...plain, shiftKey: true }, inside, false)).toBe(false)
    expect(isDictationKeyTarget({ ...plain, isComposing: true }, inside, true)).toBe(false)
  })
})
