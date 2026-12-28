'use client'
import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import type { Cheer } from '@/lib/copy'
import { nextNewYear, thaiYear } from '@/lib/newyear'

/** The New Year being counted down to, in the Buddhist era. Fixed once the page has loaded. */
export function useYear() {
  const [year] = useState(() => thaiYear(nextNewYear(Date.now())))
  return year
}

/**
 * A text field on a page people open over a slow connection. They can type before the script
 * arrives, so what is already in the box wins over anything remembered, and `ready` stays false
 * until pressing the button will really do something.
 */
export function useField(remembered?: string) {
  const ref = useRef<HTMLInputElement>(null)
  const [value, set] = useState('')
  const [ready, setReady] = useState(false)
  useEffect(() => {
    set(ref.current?.value || (remembered && localStorage.getItem(remembered)) || '')
    setReady(true)
  }, [remembered])
  return { ref, value, set, ready }
}

export function Mic({ className = '' }: { className?: string }) {
  return <img src="/art/mic-garland.webp" alt="" className={className} />
}

export function SchoolCrest({ className = '' }: { className?: string }) {
  return (
    <div className={`crest-wrap ${className}`}>
      <img src="/art/school-logo.png" alt="ตราสัญลักษณ์โรงเรียนแกน้อยศึกษา" draggable={false} />
    </div>
  )
}

export const cheerArt = (kind: Cheer) => (kind === 'malai' ? '/art/malai.webp' : `/art/cheer-${kind}.webp`)
export function CheerIcon({ kind, className = 'i' }: { kind: Cheer; className?: string }) {
  return <img src={cheerArt(kind)} alt="" draggable={false} className={`${className} object-contain`} />
}

/** A QR code drawn as one shape, so it stays sharp on a television. */
export function Qr({ text, label }: { text: string; label: string }) {
  const { size, data } = QRCode.create(text, { errorCorrectionLevel: 'M' }).modules
  let d = ''
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y * size + x]) d += `M${x} ${y}h1v1h-1z`
  return <div className="qr"><svg viewBox={`-2 -2 ${size + 4} ${size + 4}`} role="img" aria-label={label} shapeRendering="crispEdges"><path d={d} fill="#1B0308" /></svg></div>
}

export function Thumb({ video }: { video: string }) {
  const [bad, setBad] = useState(false)
  if (bad) return <span className="th" />
  return <img className="th" src={`https://i.ytimg.com/vi/${encodeURIComponent(video)}/mqdefault.jpg`} alt="" loading="lazy" onError={() => setBad(true)} />
}

/** Keeps the screen on while people are singing. Browsers drop the lock when the page is hidden, so ask again. */
export function useAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    const ask = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((l) => { lock = l }, () => {}) }
    ask()
    document.addEventListener('visibilitychange', ask)
    return () => { document.removeEventListener('visibilitychange', ask); void lock?.release() }
  }, [])
}
