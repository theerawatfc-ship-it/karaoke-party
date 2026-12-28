'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Dices, Gift, Plus, RotateCcw, Sparkles, Trash2, Users, Volume2, VolumeX, X } from 'lucide-react'
import { copy } from '@/lib/copy'

const STORAGE_KEY = 'karaoke-wheel-v1'
const COLORS = ['#B3122F', '#E2A428', '#6B0C21', '#D13B4B', '#C27814', '#8A1330', '#DE8D22', '#4E0918']

type Stored = {
  all: string[]
  drawn: string[]
  noRepeat: boolean
}

function loadStored(): Stored {
  if (typeof window === 'undefined') return { all: [], drawn: [], noRepeat: true }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { all: [], drawn: [], noRepeat: true }
    const parsed = JSON.parse(raw) as Partial<Stored>
    return {
      all: Array.isArray(parsed.all) ? parsed.all.filter((x): x is string => typeof x === 'string' && x.trim().length > 0) : [],
      drawn: Array.isArray(parsed.drawn) ? parsed.drawn.filter((x): x is string => typeof x === 'string' && x.trim().length > 0) : [],
      noRepeat: typeof parsed.noRepeat === 'boolean' ? parsed.noRepeat : true,
    }
  } catch {
    return { all: [], drawn: [], noRepeat: true }
  }
}

/** Plays a short crisp peg-tick or celebratory fanfare using Web Audio API (no external audio files). */
function createAudio() {
  let ctx: AudioContext | null = null
  const get = () => {
    if (!ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (AC) ctx = new AC()
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume()
    return ctx
  }
  return {
    tick() {
      const c = get()
      if (!c) return
      const now = c.currentTime
      const osc = c.createOscillator()
      const gain = c.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(980, now)
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.032)
      gain.gain.setValueAtTime(0.18, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035)
      osc.connect(gain).connect(c.destination)
      osc.start(now)
      osc.stop(now + 0.04)
    },
    win() {
      const c = get()
      if (!c) return
      const now = c.currentTime
      const notes = [523.25, 659.25, 783.99, 1046.5] // C5, E5, G5, C6
      notes.forEach((hz, i) => {
        const osc = c.createOscillator()
        const gain = c.createGain()
        osc.type = 'triangle'
        const t = now + i * 0.09
        osc.frequency.setValueAtTime(hz, t)
        gain.gain.setValueAtTime(0.22, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55)
        osc.connect(gain).connect(c.destination)
        osc.start(t)
        osc.stop(t + 0.6)
      })
    },
  }
}

function drawWheel(canvas: HTMLCanvasElement, names: string[], angle: number) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const size = canvas.width
  const cx = size / 2
  const cy = size / 2
  const r = size * 0.45

  ctx.clearRect(0, 0, size, size)

  // Outer golden rim
  ctx.beginPath()
  ctx.arc(cx, cy, r + size * 0.032, 0, Math.PI * 2)
  ctx.fillStyle = '#E5AF3A'
  ctx.fill()

  ctx.beginPath()
  ctx.arc(cx, cy, r + size * 0.016, 0, Math.PI * 2)
  ctx.fillStyle = '#3B0610'
  ctx.fill()

  // Rim lights
  const bulbs = 24
  for (let i = 0; i < bulbs; i++) {
    const a = (i / bulbs) * Math.PI * 2 + angle * 0.25
    const bx = cx + Math.cos(a) * (r + size * 0.024)
    const by = cy + Math.sin(a) * (r + size * 0.024)
    ctx.beginPath()
    ctx.arc(bx, by, size * 0.007, 0, Math.PI * 2)
    ctx.fillStyle = i % 2 === 0 ? '#FFF2BE' : '#F4C654'
    ctx.fill()
  }

  const n = names.length
  if (n === 0) return

  const arc = (Math.PI * 2) / n
  for (let i = 0; i < n; i++) {
    const start = angle + i * arc
    const end = start + arc
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.arc(cx, cy, r, start, end)
    ctx.closePath()
    ctx.fillStyle = COLORS[i % COLORS.length]!
    ctx.fill()
    ctx.lineWidth = Math.max(2, size * 0.003)
    ctx.strokeStyle = 'rgba(255, 236, 180, 0.55)'
    ctx.stroke()

    // Label
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(start + arc / 2)
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    const fontSize = Math.max(18, Math.min(40, Math.floor((size * 0.34) / Math.max(n * 0.45, 3.2))))
    ctx.font = `700 ${fontSize}px "IBM Plex Sans Thai", sans-serif`
    const isLight = COLORS[i % COLORS.length] === '#E2A428' || COLORS[i % COLORS.length] === '#DE8D22'
    ctx.fillStyle = isLight ? '#2F060D' : '#FFF7EE'
    const label = names[i]!
    const trimmed = label.length > 18 ? label.slice(0, 17) + '…' : label
    ctx.fillText(trimmed, r - size * 0.04, 0)
    ctx.restore()
  }

  // Center hub
  ctx.beginPath()
  ctx.arc(cx, cy, size * 0.085, 0, Math.PI * 2)
  ctx.fillStyle = '#3B0610'
  ctx.fill()
  ctx.lineWidth = size * 0.012
  ctx.strokeStyle = '#FFE49E'
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(cx, cy, size * 0.045, 0, Math.PI * 2)
  ctx.fillStyle = '#FFE49E'
  ctx.fill()
}

export function SingerWheel({
  members = [],
  backLabel,
  onClose,
  onSwitchToPrize,
}: {
  members?: string[]
  backLabel?: string
  onClose: () => void
  onSwitchToPrize?: () => void
}) {
  const [all, setAll] = useState<string[]>([])
  const [drawn, setDrawn] = useState<string[]>([])
  const [noRepeat, setNoRepeat] = useState(true)
  const [hydrated, setHydrated] = useState(false)
  const [input, setInput] = useState('')
  const [tab, setTab] = useState<'roster' | 'history'>('roster')
  const [spinning, setSpinning] = useState(false)
  const [winner, setWinner] = useState<string | null>(null)
  const [sound, setSound] = useState(true)
  const [notice, setNotice] = useState('')

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const angleRef = useRef(0)
  const rafRef = useRef(0)
  const audioRef = useRef<ReturnType<typeof createAudio> | null>(null)

  useEffect(() => {
    const s = loadStored()
    setAll(s.all)
    setDrawn(s.drawn)
    setNoRepeat(s.noRepeat)
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ all, drawn, noRepeat }))
    } catch { /* ignore quota errors */ }
  }, [all, drawn, noRepeat, hydrated])

  const drawnSet = new Set(drawn)
  const active = noRepeat ? all.filter((name) => !drawnSet.has(name)) : all

  useEffect(() => {
    if (canvasRef.current && active.length > 0) {
      drawWheel(canvasRef.current, active, angleRef.current)
    }
  }, [active])

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }, [])

  const addNames = () => {
    const pieces = input
      .split(/[\r\n,\t]+/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (!pieces.length) return
    setAll((prev) => {
      const set = new Set(prev)
      for (const p of pieces) set.add(p)
      return [...set]
    })
    setInput('')
    setNotice('')
  }

  const pullMembers = () => {
    if (!members.length) return
    let added = 0
    setAll((prev) => {
      const set = new Set(prev)
      for (const m of members) {
        const clean = m.trim()
        if (clean && !set.has(clean)) {
          set.add(clean)
          added++
        }
      }
      return [...set]
    })
    setNotice(copy.wheel.pulledRoom(added))
  }

  const removeName = (name: string) => {
    setAll((prev) => prev.filter((x) => x !== name))
    setDrawn((prev) => prev.filter((x) => x !== name))
  }

  const resetRound = () => {
    setDrawn([])
    setWinner(null)
    setNotice('')
  }

  const clearAll = () => {
    setAll([])
    setDrawn([])
    setWinner(null)
    setNotice('')
  }

  const spin = useCallback(() => {
    if (spinning || active.length === 0) return
    if (!audioRef.current) audioRef.current = createAudio()
    setWinner(null)
    setNotice('')
    setSpinning(true)

    const pool = active.slice()
    const n = pool.length
    const arc = (Math.PI * 2) / n
    const chosenIdx = Math.floor(Math.random() * n)

    // Pointer is at the top (-Math.PI / 2). Land randomly within the chosen slice (with 15% margin from edges)
    const sliceOffset = (0.15 + Math.random() * 0.7) * arc
    const targetMod = ((-Math.PI / 2) - (chosenIdx * arc + sliceOffset)) % (Math.PI * 2)
    const startAngle = angleRef.current
    const currentMod = startAngle % (Math.PI * 2)
    let delta = targetMod - currentMod
    if (delta <= 0) delta += Math.PI * 2
    const extraSpins = (6 + Math.floor(Math.random() * 3)) * Math.PI * 2
    const totalDelta = extraSpins + delta

    const duration = 4800
    const startTime = performance.now()
    let lastSlice = -1

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration)
      const ease = 1 - Math.pow(1 - t, 4) // smooth quartic ease-out
      const angle = startAngle + totalDelta * ease
      angleRef.current = angle

      if (canvasRef.current) drawWheel(canvasRef.current, pool, angle)

      // Compute which slice is currently under the top pointer (-PI/2)
      const norm = (((-Math.PI / 2 - angle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
      const curSlice = Math.floor(norm / arc) % n
      if (curSlice !== lastSlice) {
        lastSlice = curSlice
        if (sound && t < 0.99) audioRef.current?.tick()
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step)
      } else {
        setSpinning(false)
        const picked = pool[chosenIdx]!
        setWinner(picked)
        setDrawn((prev) => [...prev, picked])
        if (sound) audioRef.current?.win()
      }
    }

    rafRef.current = requestAnimationFrame(step)
  }, [spinning, active, sound])

  return (
    <div className="scene wheel-scene" role="region" aria-label={copy.wheel.title}>
      <div className="wheel-stage">
        <div className="wheel-top">
          <div className="flex items-center gap-3 flex-wrap">
            <h1>{copy.wheel.title}</h1>
            {onSwitchToPrize && (
              <div className="wheel-switch" role="group" aria-label="สลับวงล้อ">
                <button aria-pressed={true}><Dices aria-hidden />{copy.wheel.open}</button>
                <button aria-pressed={false} onClick={onSwitchToPrize}><Gift aria-hidden />{copy.prize.open}</button>
              </div>
            )}
          </div>
          <div className="acts">
            <button
              className="wheel-btn"
              onClick={() => setSound((s) => !s)}
              aria-label={sound ? copy.wheel.soundOff : copy.wheel.soundOn}
            >
              {sound ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
              {sound ? copy.wheel.soundOn : copy.wheel.soundOff}
            </button>
            <button className="wheel-btn" onClick={onClose}>
              <ArrowLeft aria-hidden />
              {backLabel ?? copy.wheel.backStage}
            </button>
          </div>
        </div>

        {active.length > 0 ? (
          <>
            <div className="wheel-wrap">
              <div className="wheel-ptr" aria-hidden />
              <canvas ref={canvasRef} width={960} height={960} />
            </div>
            <button className="wheel-spin" disabled={spinning} onClick={spin}>
              <Dices aria-hidden />
              {spinning ? copy.wheel.spinning : copy.wheel.spin}
            </button>
          </>
        ) : all.length > 0 ? (
          <div className="wheel-empty" role="status">
            <b>{copy.wheel.allDone}</b>
            <p>{copy.wheel.allDoneLine}</p>
            <button className="wheel-spin mt-4" onClick={resetRound}>
              <RotateCcw aria-hidden />
              {copy.wheel.resetRound}
            </button>
          </div>
        ) : (
          <div className="wheel-empty" role="status">
            <b>{copy.wheel.empty}</b>
            <p>{copy.wheel.emptyLine}</p>
          </div>
        )}

        {winner && (
          <div className="wheel-win" role="alert">
            <img className="burst" src="/art/cheer-firework.webp" alt="" style={{ left: '6%', top: '8%' }} />
            <img className="burst" src="/art/cheer-confetti.webp" alt="" style={{ right: '6%', top: '12%', animationDelay: '.6s' }} />
            <span><Sparkles className="inline w-5 h-5 mr-1" aria-hidden />{copy.wheel.winnerLabel}</span>
            <h2>{winner}</h2>
            <div className="wacts">
              {active.length > 0 && (
                <button className="wheel-spin" onClick={() => { setWinner(null); spin() }}>
                  <Dices aria-hidden />
                  {copy.wheel.nextSpin}
                </button>
              )}
              <button className="wheel-btn" onClick={onClose}>
                <ArrowLeft aria-hidden />
                {backLabel ?? copy.wheel.backStage}
              </button>
            </div>
          </div>
        )}
      </div>

      <aside className="wheel-panel">
        <div className="wheel-tabs" role="tablist">
          <button role="tab" aria-pressed={tab === 'roster'} onClick={() => setTab('roster')}>
            {copy.wheel.tabRoster} ({active.length})
          </button>
          <button role="tab" aria-pressed={tab === 'history'} onClick={() => setTab('history')}>
            {copy.wheel.tabHistory} ({drawn.length})
          </button>
        </div>

        {tab === 'roster' ? (
          <>
            <textarea
              className="wheel-ta"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={copy.wheel.addPlaceholder}
              aria-label={copy.wheel.addBtn}
            />
            <div className="wheel-rowbtns">
              <button className="wheel-sm" onClick={addNames} disabled={!input.trim()}>
                <Plus aria-hidden />
                {copy.wheel.addBtn}
              </button>
              {members.length > 0 && (
                <button className="wheel-sm alt" onClick={pullMembers}>
                  <Users aria-hidden />
                  {copy.wheel.pullRoom}
                </button>
              )}
            </div>
            {notice && <p className="text-xs font-semibold mt-1.5 text-[#8A1025]" role="status">{notice}</p>}

            <label className="wheel-chk">
              <input type="checkbox" checked={noRepeat} onChange={(e) => setNoRepeat(e.target.checked)} />
              <span>{copy.wheel.noRepeat}</span>
            </label>

            <div className="wheel-meta">
              <span>{copy.wheel.remaining(active.length, all.length)}</span>
              <div className="flex gap-2">
                {drawn.length > 0 && (
                  <button className="underline font-semibold" onClick={resetRound}>
                    {copy.wheel.resetRound}
                  </button>
                )}
                {all.length > 0 && (
                  <button className="underline text-[#B3122F] font-semibold inline-flex items-center gap-0.5" onClick={clearAll}>
                    <Trash2 className="w-3.5 h-3.5" aria-hidden />
                    {copy.wheel.clearAll}
                  </button>
                )}
              </div>
            </div>

            <div className="wheel-list">
              {active.map((name) => (
                <span className="wheel-tag" key={name}>
                  {name}
                  <button aria-label={`ลบ ${name}`} onClick={() => removeName(name)}>
                    <X className="w-3.5 h-3.5" aria-hidden />
                  </button>
                </span>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="wheel-meta">
              <span>{copy.wheel.tabHistory}</span>
              {drawn.length > 0 && (
                <button className="underline font-semibold" onClick={resetRound}>
                  {copy.wheel.resetRound}
                </button>
              )}
            </div>
            {drawn.length === 0 ? (
              <p className="text-sm text-[#7A3A43] py-6 text-center">{copy.wheel.historyEmpty}</p>
            ) : (
              <ol className="wheel-hist">
                {drawn.map((name, idx) => (
                  <li key={`${name}-${idx}`}>
                    <span>{idx + 1}</span>
                    {name}
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      </aside>
    </div>
  )
}
