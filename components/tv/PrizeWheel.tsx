'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Dices, Gift, Plus, RotateCcw, Sparkles, Trash2, Volume2, VolumeX, X } from 'lucide-react'
import { copy } from '@/lib/copy'

const STORAGE_KEY = 'karaoke-prize-wheel-v1'
const COLORS = ['#0F6B72', '#E5A92E', '#0D3B59', '#198A87', '#C88318', '#1B5276', '#DE9F28', '#092B42']

type PrizeItem = { id: string; label: string }
type Stored = { all: PrizeItem[]; drawnIds: string[] }

function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function loadStored(): Stored {
  if (typeof window === 'undefined') return { all: [], drawnIds: [] }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { all: [], drawnIds: [] }
    const parsed = JSON.parse(raw) as Partial<Stored>
    const all = Array.isArray(parsed.all)
      ? parsed.all.filter((x): x is PrizeItem => Boolean(x && typeof x.id === 'string' && typeof x.label === 'string' && x.label.trim().length > 0))
      : []
    const drawnIds = Array.isArray(parsed.drawnIds) ? parsed.drawnIds.filter((x): x is string => typeof x === 'string') : []
    return { all, drawnIds }
  } catch {
    return { all: [], drawnIds: [] }
  }
}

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
      osc.frequency.setValueAtTime(1060, now)
      osc.frequency.exponentialRampToValueAtTime(380, now + 0.032)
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
      const notes = [587.33, 739.99, 880, 1174.66] // D5, F#5, A5, D6 bright fanfare
      notes.forEach((hz, i) => {
        const osc = c.createOscillator()
        const gain = c.createGain()
        osc.type = 'triangle'
        const t = now + i * 0.09
        osc.frequency.setValueAtTime(hz, t)
        gain.gain.setValueAtTime(0.22, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.58)
        osc.connect(gain).connect(c.destination)
        osc.start(t)
        osc.stop(t + 0.62)
      })
    },
  }
}

function drawWheel(canvas: HTMLCanvasElement, items: PrizeItem[], angle: number) {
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
  ctx.fillStyle = '#082032'
  ctx.fill()

  // Rim lights
  const bulbs = 24
  for (let i = 0; i < bulbs; i++) {
    const a = (i / bulbs) * Math.PI * 2 + angle * 0.25
    const bx = cx + Math.cos(a) * (r + size * 0.024)
    const by = cy + Math.sin(a) * (r + size * 0.024)
    ctx.beginPath()
    ctx.arc(bx, by, size * 0.007, 0, Math.PI * 2)
    ctx.fillStyle = i % 2 === 0 ? '#FFF2BE' : '#7CE3E8'
    ctx.fill()
  }

  const n = items.length
  if (n === 0) return

  const arc = (Math.PI * 2) / n
  for (let i = 0; i < n; i++) {
    const start = angle + i * arc
    const end = start + arc
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.arc(cx, cy, r, start, end)
    ctx.closePath()
    const fill = COLORS[i % COLORS.length]!
    ctx.fillStyle = fill
    ctx.fill()
    ctx.lineWidth = Math.max(2, size * 0.003)
    ctx.strokeStyle = 'rgba(255, 240, 195, 0.55)'
    ctx.stroke()

    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(start + arc / 2)
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    const fontSize = Math.max(18, Math.min(40, Math.floor((size * 0.34) / Math.max(n * 0.45, 3.2))))
    ctx.font = `700 ${fontSize}px "IBM Plex Sans Thai", sans-serif`
    const isLight = fill === '#E5A92E' || fill === '#DE9F28'
    ctx.fillStyle = isLight ? '#082032' : '#F4FCFD'
    const label = items[i]!.label
    const trimmed = label.length > 18 ? label.slice(0, 17) + '…' : label
    ctx.fillText(trimmed, r - size * 0.04, 0)
    ctx.restore()
  }

  // Center hub
  ctx.beginPath()
  ctx.arc(cx, cy, size * 0.085, 0, Math.PI * 2)
  ctx.fillStyle = '#082032'
  ctx.fill()
  ctx.lineWidth = size * 0.012
  ctx.strokeStyle = '#FFE49E'
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(cx, cy, size * 0.045, 0, Math.PI * 2)
  ctx.fillStyle = '#FFE49E'
  ctx.fill()
}

export function PrizeWheel({
  backLabel,
  onClose,
  onSwitchToSinger,
}: {
  backLabel?: string
  onClose: () => void
  onSwitchToSinger?: () => void
}) {
  const [all, setAll] = useState<PrizeItem[]>([])
  const [drawnIds, setDrawnIds] = useState<string[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [input, setInput] = useState('')
  const [tab, setTab] = useState<'pool' | 'history'>('pool')
  const [spinning, setSpinning] = useState(false)
  const [winner, setWinner] = useState<PrizeItem | null>(null)
  const [sound, setSound] = useState(true)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const angleRef = useRef(0)
  const rafRef = useRef(0)
  const audioRef = useRef<ReturnType<typeof createAudio> | null>(null)

  useEffect(() => {
    const s = loadStored()
    setAll(s.all)
    setDrawnIds(s.drawnIds)
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ all, drawnIds }))
    } catch { /* ignore quota errors */ }
  }, [all, drawnIds, hydrated])

  const drawnSet = new Set(drawnIds)
  const active = all.filter((item) => !drawnSet.has(item.id))
  const byId = new Map(all.map((item) => [item.id, item]))
  const history = drawnIds.map((id) => byId.get(id)).filter((x): x is PrizeItem => Boolean(x))

  useEffect(() => {
    if (canvasRef.current && active.length > 0) {
      drawWheel(canvasRef.current, active, angleRef.current)
    }
  }, [active])

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }, [])

  // 1 line = 1 prize item (preserves duplicate prize names as separate pieces!)
  const addPrizes = () => {
    const lines = input
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (!lines.length) return
    setAll((prev) => [...prev, ...lines.map((label) => ({ id: makeId(), label }))])
    setInput('')
  }

  const removePrize = (id: string) => {
    setAll((prev) => prev.filter((x) => x.id !== id))
    setDrawnIds((prev) => prev.filter((x) => x !== id))
  }

  const resetRound = () => {
    setDrawnIds([])
    setWinner(null)
  }

  const clearAll = () => {
    setAll([])
    setDrawnIds([])
    setWinner(null)
  }

  const spin = useCallback(() => {
    if (spinning || active.length === 0) return
    if (!audioRef.current) audioRef.current = createAudio()
    setWinner(null)
    setSpinning(true)

    const pool = active.slice()
    const n = pool.length
    const arc = (Math.PI * 2) / n
    const chosenIdx = Math.floor(Math.random() * n)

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
      const ease = 1 - Math.pow(1 - t, 4)
      const angle = startAngle + totalDelta * ease
      angleRef.current = angle

      if (canvasRef.current) drawWheel(canvasRef.current, pool, angle)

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
        setDrawnIds((prev) => [...prev, picked.id])
        if (sound) audioRef.current?.win()
      }
    }

    rafRef.current = requestAnimationFrame(step)
  }, [spinning, active, sound])

  return (
    <div className="scene wheel-scene prize" role="region" aria-label={copy.prize.title}>
      <div className="wheel-stage">
        <div className="wheel-top">
          <div className="flex items-center gap-3 flex-wrap">
            <h1><Gift className="inline w-7 h-7 mr-2 align-text-bottom" aria-hidden />{copy.prize.title}</h1>
            {onSwitchToSinger && (
              <div className="wheel-switch" role="group" aria-label="สลับวงล้อ">
                <button aria-pressed={false} onClick={onSwitchToSinger}><Dices aria-hidden />{copy.wheel.open}</button>
                <button aria-pressed={true}><Gift aria-hidden />{copy.prize.open}</button>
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
              <Gift aria-hidden />
              {spinning ? copy.prize.spinning : copy.prize.spin}
            </button>
          </>
        ) : all.length > 0 ? (
          <div className="wheel-empty" role="status">
            <b>{copy.prize.allDone}</b>
            <p>{copy.prize.allDoneLine}</p>
            <button className="wheel-spin mt-4" onClick={resetRound}>
              <RotateCcw aria-hidden />
              {copy.prize.resetRound}
            </button>
          </div>
        ) : (
          <div className="wheel-empty" role="status">
            <b>{copy.prize.empty}</b>
            <p>{copy.prize.emptyLine}</p>
          </div>
        )}

        {winner && (
          <div className="wheel-win" role="alert">
            <img className="burst" src="/art/cheer-firework.webp" alt="" style={{ left: '6%', top: '8%' }} />
            <img className="burst" src="/art/cheer-confetti.webp" alt="" style={{ right: '6%', top: '12%', animationDelay: '.6s' }} />
            <span><Sparkles className="inline w-5 h-5 mr-1" aria-hidden />{copy.prize.winnerLabel}</span>
            <h2>{winner.label}</h2>
            <div className="wacts">
              {active.length > 0 && (
                <button className="wheel-spin" onClick={() => { setWinner(null); spin() }}>
                  <Gift aria-hidden />
                  {copy.prize.nextSpin}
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
          <button role="tab" aria-pressed={tab === 'pool'} onClick={() => setTab('pool')}>
            {copy.prize.tabPool} ({active.length})
          </button>
          <button role="tab" aria-pressed={tab === 'history'} onClick={() => setTab('history')}>
            {copy.prize.tabHistory} ({history.length})
          </button>
        </div>

        {tab === 'pool' ? (
          <>
            <textarea
              className="wheel-ta"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={copy.prize.addPlaceholder}
              aria-label={copy.prize.addBtn}
            />
            <div className="wheel-rowbtns">
              <button className="wheel-sm" onClick={addPrizes} disabled={!input.trim()}>
                <Plus aria-hidden />
                {copy.prize.addBtn}
              </button>
            </div>

            <div className="wheel-meta mt-3">
              <span>{copy.prize.remaining(active.length, all.length)}</span>
              <div className="flex gap-2">
                {history.length > 0 && (
                  <button className="underline font-semibold" onClick={resetRound}>
                    {copy.prize.resetRound}
                  </button>
                )}
                {all.length > 0 && (
                  <button className="underline text-[#B3122F] font-semibold inline-flex items-center gap-0.5" onClick={clearAll}>
                    <Trash2 className="w-3.5 h-3.5" aria-hidden />
                    {copy.prize.clearAll}
                  </button>
                )}
              </div>
            </div>

            <div className="wheel-list">
              {active.map((item) => (
                <span className="wheel-tag" key={item.id}>
                  {item.label}
                  <button aria-label={`ลบ ${item.label}`} onClick={() => removePrize(item.id)}>
                    <X className="w-3.5 h-3.5" aria-hidden />
                  </button>
                </span>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="wheel-meta">
              <span>{copy.prize.tabHistory}</span>
              {history.length > 0 && (
                <button className="underline font-semibold" onClick={resetRound}>
                  {copy.prize.resetRound}
                </button>
              )}
            </div>
            {history.length === 0 ? (
              <p className="text-sm text-[#2F6070] py-6 text-center">{copy.prize.historyEmpty}</p>
            ) : (
              <ol className="wheel-hist">
                {history.map((item, idx) => (
                  <li key={`${item.id}-${idx}`}>
                    <span>{idx + 1}</span>
                    {item.label}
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
