// Ported from the tilwprompter v4 artifact (hero script).
import type { LandingCopy } from '~/content/landing'
import { byId, prefersReducedMotion } from './dom'
import { homography, type Quad } from './homography'
import { BEAT_ICONS } from './beat-icons'

/** Runs `fn` after `ms` milliseconds within the current beat (cancelled when the beat changes). */
type Schedule = (ms: number, fn: () => void) => void

interface Beat {
  title: string
  /** How long the beat plays, in ms. */
  duration: number
  /** Sets the scene up and schedules its steps. */
  play: (schedule: Schedule) => void
}

/**
 * The hero "film" (six beats shown on the laptop and the phone in the desk photo), the features section's small
 * demos, and the "how it works" tabs.
 */
export default function initHero(copy: LandingCopy) {
  const film = copy.film
  const reducedMotion = prefersReducedMotion()

  /* ---- map the virtual screens onto the desk image's white screens (image is 1376×768) ---- */
  /* screen holes are cut out of hero/mockups@2x.webp; the films sit underneath, masked by hero/screens-mask.svg.
     Each quad reaches 3px past its hole and the mask edge lies between the two, under the opaque bezel, so only the
     photo's own bezel edge shows. */
  const laptopQuad: Quad = [[100.68, 175.31], [508.69, 135.73], [538.27, 429.52], [136.37, 492.45]]
  const phoneQuad: Quad = [[110, 498], [259, 498], [259, 708], [110, 708]]
  /* the opened phone (hero/fold@2x.webp, second slide): one quad per panel, each showing half of the same film;
     hero/fold-mask.svg is clipped to these quads, since the hinge dips below the hole's outline */
  const foldQuads: Quad[] = [
    [[102.83, 488.64], [228.1, 498.69], [228.1, 681.81], [110.42, 690.78]],
    [[228.1, 498.69], [353.02, 488.28], [345.79, 691.86], [228.1, 681.81]],
  ]
  const stage = byId('stage')
  function placeScreens() {
    const scale = stage.clientWidth / 1376
    const scaled = (quad: Quad) => quad.map(([x, y]) => [x * scale, y * scale]) as Quad
    byId('lap').style.transform = homography(1280, 800, scaled(laptopQuad))
    byId('ph').style.transform = homography(420, 620, scaled(phoneQuad))
    foldQuads.forEach((quad, i) => {
      byId('fold' + (i + 1)).style.transform = homography(420, 604, scaled(quad))
    })
  }
  new ResizeObserver(placeScreens).observe(stage)
  placeScreens()

  /* ---- film content ---- */
  const scriptLines = film.lines
  const readerColumn = byId('col')
  readerColumn.innerHTML = scriptLines.concat(scriptLines).map(text => `<p>${text}</p>`).join('')
  const columnLines = [...readerColumn.children]

  /** Scrolls the laptop's reader to line `i` and shows that line and the next on the phone. */
  function readTo(i: number) {
    const lineHeight = byId('rd').classList.contains('big') ? 205 : 180
    readerColumn.style.setProperty('--lh', lineHeight + 'px')
    readerColumn.style.transform = `translateY(${300 - lineHeight / 2 - i * lineHeight}px)`
    columnLines.forEach((p, j) => p.classList.toggle('cur', j === i))
    byId('pCur').textContent = scriptLines[i % 6]!
    byId('pNx').textContent = scriptLines[(i + 1) % 6]!
  }

  const levelMeter = byId('lv')
  levelMeter.innerHTML = '<i></i>'.repeat(16)
  const levelBars = [...levelMeter.children]
  /** Lights the first `n` bars of the sound level meter (the last two in the "clip" colour). */
  function setLevel(n: number) {
    levelBars.forEach((bar, i) => {
      bar.className = i < n - 2 ? 'g' : i < n ? 'c' : ''
    })
  }

  const PAUSE_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>'
  const PLAY_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17 5 6 12l11 7z"/></svg>'

  const beats: Beat[] = [
    // 1. Write and mark emphasis: the editor's lines appear, then the marks and a pause.
    {
      title: film.beats[0]!,
      duration: 2600,
      play: (at) => {
        const editorLines = [...document.querySelectorAll('.ed .ln')]
        const marks = [...document.querySelectorAll('.ed mark')]
        const pauseChip = document.querySelector('.ed .ps')!
        editorLines.forEach(line => line.classList.remove('in'))
        marks.forEach(mark => mark.classList.remove('hl'))
        pauseChip.classList.remove('in')
        byId('tEmph').classList.remove('on')
        byId('tPause').classList.remove('on')
        at(80, () => editorLines[0]!.classList.add('in'))
        at(560, () => editorLines[1]!.classList.add('in'))
        at(1040, () => editorLines[2]!.classList.add('in'))
        at(1350, () => {
          byId('tEmph').classList.add('on')
          marks[0]!.classList.add('hl')
        })
        at(1650, () => marks[1]!.classList.add('hl'))
        at(1950, () => {
          byId('tEmph').classList.remove('on')
          byId('tPause').classList.add('on')
          pauseChip.classList.add('in')
        })
      },
    },
    // 2. The phone runs reading and speed.
    {
      title: film.beats[1]!,
      duration: 2800,
      play: (at) => {
        const reader = byId('rd')
        reader.classList.remove('big', 'mirror')
        byId('rdTag').classList.remove('on')
        byId('rdW').textContent = '120'
        byId('pW').textContent = '120'
        byId('pSpd').classList.remove('hot')
        setPlay(false)
        readTo(0)
        at(300, () => {
          press(byId('pPlay'))
          setPlay(true)
        })
        at(650, () => readTo(1))
        at(1150, () => readTo(2))
        at(1500, () => {
          byId('pSpd').classList.add('hot')
          countUp(120, 160, byId('pW'))
          countUp(120, 160, byId('rdW'))
        })
        at(1800, () => readTo(3))
        at(2300, () => readTo(4))
      },
    },
    // 3. Font size and mirror mode.
    {
      title: film.beats[2]!,
      duration: 2600,
      play: (at) => {
        const reader = byId('rd')
        byId('pSize').classList.remove('hot')
        byId('pMir').classList.remove('hot')
        byId('pSw').classList.remove('on')
        byId('pSz').textContent = 'M'
        at(200, () => {
          byId('pSize').classList.add('hot')
          byId('pSz').textContent = 'L'
          reader.classList.add('big')
          byId('rdTag').textContent = 'Aa +'
          byId('rdTag').classList.add('on')
          readTo(5)
        })
        at(1100, () => {
          byId('pSize').classList.remove('hot')
          byId('pMir').classList.add('hot')
          byId('pSw').classList.add('on')
          reader.classList.add('mirror')
          byId('rdTag').textContent = film.mirrorTag
        })
        at(2000, () => {
          reader.classList.remove('mirror')
          byId('pSw').classList.remove('on')
          byId('rdTag').classList.remove('on')
        })
      },
    },
    // 4. Countdown, then record.
    {
      title: film.beats[3]!,
      duration: 1500,
      play: (at) => {
        const countdownArc = byId<SVGElement>('arc')
        const setCount = (n: number) => {
          const number = byId('cdN')
          number.textContent = String(n)
          byId('pN').textContent = String(n)
          number.classList.remove('pop')
          void number.offsetWidth
          number.classList.add('pop')
          countdownArc.style.strokeDashoffset = String(904.8 * (1 - n / 3))
        }
        countdownArc.style.transition = 'none'
        setCount(3)
        void (countdownArc as unknown as HTMLElement).offsetWidth
        countdownArc.style.transition = ''
        at(480, () => setCount(2))
        at(960, () => setCount(1))
      },
    },
    // 5. Record from the browser: the clock runs, the level meter moves, the lines advance.
    {
      title: film.beats[4]!,
      duration: 2700,
      play: (at) => {
        let seconds = 0
        byId('rcT').textContent = byId('pT').textContent = '00:00'
        byId('rcC').textContent = scriptLines[0]!
        byId('rcN').textContent = scriptLines[1]!
        for (let k = 1; k <= 13; k++) at(k * 200, () => setLevel(5 + Math.floor(Math.random() * 10)))
        for (let k = 1; k <= 5; k++) {
          at(k * 500, () => {
            seconds += 1
            const time = '00:0' + seconds
            byId('rcT').textContent = time
            byId('pT').textContent = time
          })
        }
        at(900, () => {
          fadeText(byId('rcC'), scriptLines[1]!)
          fadeText(byId('rcN'), scriptLines[2]!)
        })
        at(1800, () => {
          fadeText(byId('rcC'), scriptLines[2]!)
          fadeText(byId('rcN'), scriptLines[3]!)
        })
      },
    },
    // 6. Review and download the original.
    {
      title: film.beats[5]!,
      duration: 2700,
      play: (at) => {
        const downloadButton = byId('dl')
        downloadButton.classList.remove('done', 'press')
        downloadButton.textContent = film.download
        byId('tl').style.width = '0'
        setTakePlaying(false)
        at(60, () => setTakePlaying(true))
        for (let k = 1; k <= 16; k++) {
          at(k * 100, () => {
            byId('tl').style.width = (k / 16 * 100) + '%'
          })
        }
        at(1650, () => setTakePlaying(false))
        at(1800, () => downloadButton.classList.add('press'))
        at(2000, () => {
          downloadButton.classList.remove('press')
          downloadButton.classList.add('done')
          downloadButton.textContent = film.downloaded
        })
      },
    },
  ]

  function setTakePlaying(on: boolean) {
    byId('rvPlay').innerHTML = on ? PAUSE_ICON : '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>'
  }
  function press(el: HTMLElement) {
    el.classList.add('press')
    setTimeout(() => el.classList.remove('press'), 180)
  }
  function setPlay(on: boolean) {
    byId('pIcon').innerHTML = on ? '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>' : '<path d="M17 5 6 12l11 7z"/>'
    byId('pTx').textContent = on ? film.stop : film.play
  }
  /** Counts `el` up from `from` to `to` in steps of 10. */
  function countUp(from: number, to: number, el: HTMLElement) {
    let value = from
    const timer = setInterval(() => {
      value += 10
      el.textContent = String(value)
      if (value >= to) clearInterval(timer)
    }, 60)
  }
  /** Fades `el` out, swaps its text, and fades it back in. */
  function fadeText(el: HTMLElement, text: string) {
    el.style.transition = 'opacity .15s'
    el.style.opacity = '0'
    setTimeout(() => {
      el.textContent = text
      el.style.opacity = '1'
    }, 150)
  }

  /* scene ids: laptop scene for each beat (beat 2 reuses the reader) */
  const laptopSceneForBeat = [0, 1, 1, 3, 4, 5]
  const laptopScenes = [...document.querySelectorAll<HTMLElement>('.ls')]
  const phoneScenes = [...document.querySelectorAll<HTMLElement>('.ps')]
  /* circular progress: the arc fills one sixth per beat, the beat's icon sits inside */
  const ring = byId('nowRing')
  const arc = byId('nowArc')
  const RING = 106.81 // 2π × r (17)
  const arcAt = (done: number) => String(RING * (1 - done / beats.length))

  let beat = 0
  let timers: ReturnType<typeof setTimeout>[] = []
  let playing = !reducedMotion
  const clearTimers = () => timers.forEach(timer => clearTimeout(timer))

  /* The demo stops after its first three beats, half told, and the card offers "see the rest" down the page, so the
     hero doesn't tell the whole story. Play resumes from beat four and then loops as before. */
  const STOP_AFTER = 3
  const now = document.querySelector<HTMLElement>('.now')!
  let ended = false
  let toldOnce = false
  function stopEarly() {
    clearTimers()
    timers = []
    ended = true
    toldOnce = true
    playing = false
    now.classList.add('end')
    playPause.innerHTML = PLAY_ICON
    playPause.setAttribute('aria-label', copy.hero.resume)
  }

  /** Shows beat `i`. Playing: animates it and moves on when it ends. Paused: shows its final state at once. */
  function run(i: number) {
    clearTimers()
    timers = []
    beat = i
    const { title, duration, play } = beats[i]!
    laptopScenes.forEach(scene => scene.classList.toggle('on', Number(scene.dataset.k) === laptopSceneForBeat[i]))
    phoneScenes.forEach(scene => scene.classList.toggle('on', Number(scene.dataset.k) === i))
    byId('nowT').textContent = title
    byId('nowIc').setAttribute('d', BEAT_ICONS[i]!)
    ring.setAttribute('aria-label', `${i + 1} / ${beats.length}`)
    arc.style.transition = 'none'
    arc.style.strokeDashoffset = arcAt(i)
    play((ms, fn) => timers.push(setTimeout(fn, ms)))
    if (playing) {
      void arc.getBoundingClientRect()
      arc.style.transition = `stroke-dashoffset ${duration}ms linear`
      arc.style.strokeDashoffset = arcAt(i + 1)
      const next = i + 1
      timers.push(setTimeout(() => (!toldOnce && next === STOP_AFTER ? stopEarly() : run(next % beats.length)), duration))
    } else {
      clearTimers()
      timers = []
      beats[i]!.play((_ms, fn) => fn())
      arc.style.strokeDashoffset = arcAt(i + 1)
    }
  }

  const playPause = byId('pp')
  function setPlaying(on: boolean) {
    playing = on
    playPause.innerHTML = on ? PAUSE_ICON : PLAY_ICON
    playPause.setAttribute('aria-label', on ? copy.hero.pause : copy.hero.resume)
    if (on && ended) {
      ended = false
      now.classList.remove('end')
      beat = STOP_AFTER
    }
    run(beat)
  }
  playPause.onclick = () => setPlaying(!playing)

  /* pause when the hero is off screen or the tab is hidden */
  let heroVisible = true
  new IntersectionObserver((entries) => {
    const visible = entries[0]!.isIntersecting
    if (visible === heroVisible) return
    heroVisible = visible
    if (!heroVisible) clearTimers()
    else if (playing) run(beat)
  }).observe(stage)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimers()
    else if (playing && heroVisible) run(beat)
  })
  playPause.innerHTML = playing ? PAUSE_ICON : PLAY_ICON
  run(reducedMotion ? 1 : 0)

  /* ---- features ---- */
  const lanes = byId('lanes')
  const laneSpeeds = [80, 120, 180]
  lanes.innerHTML = laneSpeeds
    .map(wpm => `<div class="lane" data-w="${wpm}"><b>${wpm}</b><span style="--d:${(2400 / wpm).toFixed(1)}s">${film.laneText.repeat(4)}</span></div>`)
    .join('')
  /** Speed card: highlights the lane closest to `wpm` and runs it at that speed. */
  function setSpeed(wpm: number) {
    byId('spdNum').textContent = String(wpm)
    lanes.querySelectorAll<HTMLElement>('.lane').forEach((lane) => {
      const laneWpm = Number(lane.dataset.w)
      lane.classList.toggle('sel', Math.abs(laneWpm - wpm) === Math.min(...laneSpeeds.map(x => Math.abs(x - wpm))))
    })
    lanes.querySelectorAll<HTMLElement>('.lane span').forEach((text) => {
      text.style.setProperty('--d', (2400 / Number(text.parentElement!.dataset.w)).toFixed(1) + 's')
    })
    const selected = lanes.querySelector<HTMLElement>('.lane.sel span')
    selected?.style.setProperty('--d', (2400 / wpm).toFixed(1) + 's')
  }
  byId('spdR').oninput = e => setSpeed(Number((e.target as HTMLInputElement).value))
  setSpeed(120)

  byId('bars').innerHTML = Array.from(
    { length: 22 },
    (_, i) => `<i style="animation-delay:${(i * 137 % 900) / 1000}s;animation-duration:${0.6 + (i * 53 % 50) / 100}s"></i>`,
  ).join('')

  /* the record card's clock ticks only while its card is on screen and the tab is visible (same gate as the hero film) */
  let recordSeconds = 754
  let recordTimer: ReturnType<typeof setInterval> | 0 = 0
  let recordCardVisible = false
  const recordClock = byId('recT')
  function updateRecordClock() {
    const on = recordCardVisible && !document.hidden
    if (on && !recordTimer) {
      recordTimer = setInterval(() => {
        recordSeconds++
        recordClock.textContent = [recordSeconds / 3600 | 0, (recordSeconds / 60 | 0) % 60, recordSeconds % 60]
          .map(n => String(n).padStart(2, '0'))
          .join(':')
      }, 1000)
    } else if (!on && recordTimer) {
      clearInterval(recordTimer)
      recordTimer = 0
    }
  }
  new IntersectionObserver((entries) => {
    recordCardVisible = entries[0]!.isIntersecting
    updateRecordClock()
  }).observe(recordClock.closest('.card') || recordClock)
  document.addEventListener('visibilitychange', updateRecordClock)
  document.querySelectorAll<HTMLElement>('[data-pause]').forEach((button) => {
    button.onclick = () => {
      const card = button.closest('.card')!
      const paused = card.classList.toggle('paused')
      button.textContent = paused ? film.play : film.stop
    }
  })

  /* ---- how it works ---- */
  const viewCopy = copy.how.views
  const takeRow = (n: string, length: string) => `<div class="mtake"><span class="nm">take-${n}.webm</span><span style="color:var(--tilw-text-muted);font-size:13px">${length}</span></div>`
  const stepViews = [
    `<div class="bar"><span>${viewCopy.scriptName}</span><span class="mono" style="font-size:11px">Editor</span></div><div class="doc">${viewCopy.doc}</div>`,
    `<div class="bar"><span>${viewCopy.settings}</span><span class="mono" style="font-size:11px">Presets</span></div><div class="presets">${['90 WPM · L', '120 WPM · M', '160 WPM · M'].map((detail, i) => `<div class="preset${i === 1 ? ' on' : ''}"><span>${viewCopy.presets[i]}</span><small>${detail}</small></div>`).join('')}</div><p style="color:var(--tilw-text-muted);font-size:14px">${viewCopy.practice}</p>`,
    `<div class="bar"><span>${viewCopy.takes}</span><span class="mono" style="font-size:11px">Takes</span></div>${takeRow('01', '02:14')}<div class="mtake" style="border-color:var(--tilw-action-primary)"><span class="nm">take-02.webm</span><button type="button">${viewCopy.download}</button></div>${takeRow('03', '01:58')}`,
  ]
  const tabs = document.querySelectorAll<HTMLElement>('.steps [role=tab]')
  function showStep(i: number) {
    tabs.forEach((tab, j) => tab.setAttribute('aria-selected', String(i === j)))
    byId('mock').setAttribute('aria-labelledby', `how-tab-${i}`)
    byId('mock').innerHTML = stepViews[i]!
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => showStep(i)
  })
  showStep(0)
}
