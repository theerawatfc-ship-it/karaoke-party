'use client'
import { useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Dices, Gift, ScanQrCode } from 'lucide-react'
import { call } from '@/lib/backend'
import { copy } from '@/lib/copy'
import { problem } from '@/lib/problems'
import { looksRight, type Scan } from '@/lib/scan'
import { fillScreen, freeScreen, keepScreen, keptScreen } from '@/lib/screen'
import type { Room } from '@/lib/useRoom'
import { SchoolCrest, useField, useYear } from '@/components/ui/bits'
import { InstallCard } from '@/components/ui/install'
import { MyRooms } from '@/components/phone/MyRooms'
import { ScanSheet } from '@/components/phone/ScanSheet'

const tidy = (c: string) => c.trim().toUpperCase()

/** On the machine at the TV: show a room that was made on a phone. */
function TvCodeForm({ busy, open }: { busy: boolean; open: (code: string) => void }) {
  const { ref, value: code, set: setCode, ready } = useField()
  return (
    <form className="tvcode" noValidate onSubmit={(e) => { e.preventDefault(); open(tidy(code)) }}>
      <input ref={ref} value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-label={copy.home.code} placeholder={copy.home.codePlaceholder} />
      <button className="start" disabled={busy || !ready}>{copy.home.openTv}</button>
    </form>
  )
}

export function CodeForm({ error: given = '' }: { error?: string }) {
  const router = useRouter()
  const { ref, value: code, set: setCode, ready } = useField()
  const [error, setError] = useState(given)
  const [scanning, setScanning] = useState(false)
  const go = (e: FormEvent) => {
    e.preventDefault()
    const c = tidy(code)
    if (!looksRight(c)) return setError(problem({ message: c ? 'ROOM_NOT_FOUND' : 'CODE_EMPTY' }).message)
    router.push(`/r/${c}`)
  }
  const scanned = (scan: Scan) => {
    setScanning(false)
    if ('claim' in scan) return location.assign(`/claim#${scan.claim}`)    // the TV's first QR code: this phone becomes the owner
    setCode(scan.code)
    router.push(`/r/${scan.code}`)
  }
  return (
    <form onSubmit={go} noValidate>
      <label htmlFor="code">{copy.home.code}</label>
      <div className="scanbox">
        <input id="code" ref={ref} className="in codein" value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder={copy.home.codeFrom} aria-describedby="codeErr" aria-invalid={Boolean(error)} />
        <button type="button" className="scanbtn" onClick={() => setScanning(true)} disabled={!ready} aria-label={copy.scan.open}><ScanQrCode className="i" aria-hidden /></button>
      </div>
      <p className="err" id="codeErr" role="alert">{error}</p>
      <button className="btn" disabled={!ready}>{copy.home.join}</button>
      {scanning && <ScanSheet found={scanned} close={() => setScanning(false)} />}
    </form>
  )
}

/** The room this machine was showing, if it still is: the TV's way back after a stray press of the back button. */
function useKeptScreen() {
  const [code, setCode] = useState<string | null>(null)
  useEffect(() => {
    const kept = keptScreen()
    if (!kept) return
    const forget = () => { if (keptScreen()?.id === kept.id) keepScreen(null); setCode(null) }   // unless a new room took its place meanwhile
    call<Room>('tv', 'room_state', { p_room: kept.id })
      .then((r) => { if (r.scene === 'closed') forget(); else setCode(r.scene === 'claim' ? '' : r.code) })
      .catch((e: unknown) => { if (problem(e).code === 'NOT_IN_ROOM') forget(); else setCode('') })     // cannot ask now: the TV page itself retries
  }, [])
  return code
}

/** Wide screens are the machine plugged into the TV; narrow ones are phones. No list of rooms on either. */
export function Home() {
  const router = useRouter()
  const year = useYear()
  const [busy, setBusy] = useState<'' | 'create' | 'attach'>('')
  const [ready, setReady] = useState(false)
  useEffect(() => { setReady(true) }, [])
  const [error, setError] = useState('')
  const kept = useKeptScreen()
  const show = async (how: 'create' | 'attach', room: () => Promise<{ id: string; claim: string }>) => {
    setBusy(how); setError('')
    fillScreen()                                          // allowed only while the click is fresh, so before asking the database
    try {
      keepScreen(await room())
      router.push('/tv')                                  // same page load, so the click still counts and the clip may play with sound
    } catch (e) { freeScreen(); setError(problem(e).message); setBusy('') }
  }
  const create = () => show('create', () => call('tv', 'create_room', { p_key: new URLSearchParams(location.search).get('key') }))
  const attach = (code: string) => show('attach', async () => {
    if (!looksRight(code)) throw problem({ message: 'ROOM_NOT_FOUND' })
    return { id: await call<string>('tv', 'attach_tv', { p_code: code }), claim: '' }
  })
  return (
    <>
      <main className="stagepage wide">
        <div className="tv curtain">
          <div className="scene lobby">
            <SchoolCrest className="crest-art" />
            <div className="txt">
              <h1>{copy.home.title[0]} {year}<br /><span className="school-sub">{copy.home.title[1]}</span></h1><p>{copy.about}</p>
              {kept !== null && <button className="start big1 back" onClick={() => { fillScreen(); router.push('/tv') }} disabled={Boolean(busy)}>{copy.home.backTv(kept)}</button>}
              <button className={kept === null ? 'start big1' : 'start ghost'} onClick={create} disabled={Boolean(busy) || !ready}>{busy === 'create' ? copy.home.creating : copy.home.create}</button>
              <button className="start ghost" onClick={() => router.push('/wheel')} disabled={Boolean(busy) || !ready}><Dices aria-hidden />{copy.wheel.open}</button>
              <button className="start ghost" onClick={() => router.push('/prize')} disabled={Boolean(busy) || !ready}><Gift aria-hidden />{copy.prize.open}</button>
              <p className="hint">{busy === 'attach' ? copy.home.openingTv : copy.home.orCode}</p>
              <TvCodeForm busy={Boolean(busy)} open={attach} />
              <p role="alert">{error}</p>
            </div>
          </div>
        </div>
      </main>
      <main className="phone narrow">
        <div className="page">
          <div className="joinp"><SchoolCrest className="crest-mob" /><h1>{copy.home.title[0]} {year}<br /><span className="school-sub-mob">{copy.home.title[1]}</span></h1><p>{copy.home.phoneLine}</p></div>
          <MyRooms />
          <CodeForm />
          <p className="sub mt-3.5">{copy.home.help}</p>
          <p className="or">{copy.home.or}</p>
          <button className="btn alt" onClick={() => router.push('/new' + location.search)} disabled={!ready}>{copy.home.create}</button>
          <p className="sub mt-2.5">{copy.home.createLine}</p>
          <InstallCard />
        </div>
      </main>
    </>
  )
}
