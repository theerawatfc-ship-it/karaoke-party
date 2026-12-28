'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Dices, Gift, ListPlus, Maximize, Menu, Minus, PartyPopper, Pause, Play, Plus, RotateCcw, SkipForward, Volume2, VolumeX, X } from 'lucide-react'
import { call } from '@/lib/backend'
import { copy } from '@/lib/copy'
import { A_YEAR_AWAY, countingTo, GREETING, LAST_MINUTE, untilText } from '@/lib/newyear'
import { BUFFERING, PAUSED, Player, PLAYING } from '@/lib/player'
import { fillScreen, freeScreen, keepScreen, keptScreen, useFilled, useTall, type Kept } from '@/lib/screen'
import { clipTime, singers, sings, useRoom } from '@/lib/useRoom'
import { CheerIcon, Qr, SchoolCrest, useAwake, useYear } from '@/components/ui/bits'
import { Beside } from '@/components/ui/sheet'
import { AUTO_PL_KEY, Phone } from '@/components/phone/Phone'
import type { Pick } from '@/lib/pick'
import { Chips, Crowd, Wings } from './Crowd'
import { NewYear } from './NewYear'
import { Score, scoreTime } from './Score'
import { SingerWheel } from './SingerWheel'
import { PrizeWheel } from './PrizeWheel'
import { TvDesk } from './TvDesk'
import { useCrowd } from './useCrowd'
import { useRelay } from './useRelay'

/** Keeps trying until the network is back: a dropped request must not freeze the show. */
function insist(run: () => Promise<unknown>, wait: number) {
  let t = setTimeout(async function go() {
    try { await run() } catch { t = setTimeout(go, 3000) }
  }, wait)
  return () => clearTimeout(t)
}

/**
 * The room's screen. Usually a machine at the television. When it is the owner's own phone (`own`), the phone's
 * pages open beside the stage, or under it when held upright, so booking and pausing never stop or cover the clip.
 */
export function Tv({ searchOn }: { searchOn: boolean }) {
  const router = useRouter()
  const year = useYear()
  useAwake()
  const [seat, setSeat] = useState<Kept | null>(null)
  const [origin, setOrigin] = useState('')
  const [votes, setVotes] = useState<{ song: number; avg: number; n: number } | null>(null)
  const [refused, setRefused] = useState<number | null>(null)
  const [tap, setTap] = useState(false)
  const [offline, setOffline] = useState(false)
  const [left, setLeft] = useState(Infinity)                                // until the New Year, to the minute: the countdown page keeps the seconds
  const [last, setLast] = useState(false)                                   // the last minute of the year, and the greeting after it
  const [wheel, setWheel] = useState<null | 'singer' | 'prize'>(null)
  const [desk, setDesk] = useState(false)
  const [vol, setVol] = useState(() => {
    if (typeof window === 'undefined') return 100
    const saved = Number(localStorage.getItem('karaoke-tv-vol'))
    return Number.isFinite(saved) && saved >= 0 && saved <= 100 ? saved : 100
  })
  const wheelOpen = wheel !== null

  useEffect(() => {
    setOrigin(location.origin)
    const kept = keptScreen()
    if (kept) setSeat(kept)
    else router.replace('/')
  }, [router])

  const { hear: cheers, follow, forget, biggest, shouts, throws, cheering, malai, fever, meter } = useCrowd()
  const relay = useRelay(), roomId = seat?.id
  const hear = useCallback((event: string, p: Record<string, unknown>) => {
    if (event === 'votes') setVotes(p as { song: number; avg: number; n: number }); else cheers(event, p)
    if (event === 'cheer' && roomId) void relay(roomId, p)
  }, [cheers, relay, roomId])

  const { room, live, error, refresh, clock, serverNow, me } = useRoom('tv', seat?.id ?? null, hear)
  const id = room?.id, scene = room?.scene, song = room?.current ?? null, songId = song?.id ?? null
  const listen = Boolean(room?.listen)                                      // songs follow each other: nobody is called up, nothing is scored
  const standby = Boolean(room?.standby), test = room?.countTo ? room.countTo * 1000 : null
  const party = last || standby || test !== null                            // the countdown page is up
  const judges = room && song ? room.members.filter((m) => !sings(song, m.id)).length : 0
  useEffect(() => { forget() }, [forget, room?.v])   // the fresh state already counts the garlands
  useEffect(() => { follow(songId, judges) }, [follow, songId, judges])

  const own = seat?.code
  const quit = useCallback((to = '/') => { keepScreen(null); freeScreen(); router.replace(to) }, [router])
  const replaced = Boolean(me && room && room.tv !== me)
  useEffect(() => {
    if (scene === 'closed' || error?.code === 'NOT_IN_ROOM') quit()
    else if (replaced) quit(own && `/r/${own}`)                             // only a phone again, still in the room
  }, [scene, replaced, error, own, quit])

  // ── the player ──
  const host = useRef<HTMLDivElement>(null)
  const player = useRef<Player | null>(null)
  // ── full screen, or the clip beside the queue. The room remembers it, so the owner's phone can change it too ──
  const [wide, setWide] = useState(true)
  useEffect(() => { if (room) setWide(room.wide) }, [room?.wide, id])      // eslint-disable-line react-hooks/exhaustive-deps
  const now = useRef({ id, songId, scene, paused: room?.paused ?? false, party: party || wheelOpen, wide, own, listen })
  useEffect(() => { now.current = { id, songId, scene, paused: room?.paused ?? false, party: party || wheelOpen, wide, own, listen } })
  const resize = useCallback((to: boolean) => {
    setWide(to)                                                            // at once; the room hears about it a moment later
    void call('tv', 'set_wide', { p_room: now.current.id, p_wide: to }).catch(() => {})
  }, [])
  useEffect(() => {
    const smaller = () => { if (now.current.scene === 'sing' && now.current.wide) resize(false) }
    const left = () => { if (!document.fullscreenElement && !own) smaller() }      // Esc, or the browser's own way out. A phone leaves it to be held upright
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) smaller() }      // prevented: it closed a sheet
    document.addEventListener('fullscreenchange', left); window.addEventListener('keydown', key)
    return () => { document.removeEventListener('fullscreenchange', left); window.removeEventListener('keydown', key) }
  }, [resize, own])

  const report = useCallback(() => {
    const n = now.current, p = player.current
    if (n.id && p) void call('tv', 'tick', { p_room: n.id, p_song: n.scene === 'sing' ? n.songId : null, p_pos: p.time, p_dur: p.length }).catch(() => {})
  }, [])

  useEffect(() => {
    if (!host.current || player.current) return
    const p = new Player(host.current, {
      ended: () => { const n = now.current; if (n.scene === 'sing') insist(() => (n.listen ? call('tv', 'next_song', { p_room: n.id, p_after: n.songId }) : call('tv', 'set_scene', { p_room: n.id, p_song: n.songId, p_scene: 'score' })), 0) },
      // Nothing may lie on the clip, so a press on it is heard through YouTube itself: it pauses. The room did not
      // ask for a pause, so play on and change the size instead.
      halted: () => {
        const n = now.current, p = player.current
        if (!p || document.hidden || p.time > p.length - 1.5) return        // the end of the clip also counts as a pause for a moment
        if (n.scene !== 'sing' || n.paused || n.party || !host.current?.contains(document.activeElement)) return
        (document.activeElement as HTMLElement).blur(); window.focus()      // so the next press, and the Esc key, are heard as well
        p.play()
        resize(!n.wide)
      },
      playing: () => { setTap(false); setOffline(false); report() },
      refused: () => setRefused(now.current.songId),
      offline: () => setOffline(true), ready: () => setOffline(false),
    })
    player.current = p
    return () => { p.destroy(); player.current = null }
  }, [report, resize, seat])

  // A phone stops the clip when another app comes to the front. Back here, it goes on.
  useEffect(() => {
    const back = () => { const n = now.current, p = player.current; if (!document.hidden && n.scene === 'sing' && !n.paused && !n.party && p?.state === PAUSED) p.play() }
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [])

  const at = useRef(0)
  useEffect(() => { at.current = room?.pos ?? 0 }, [room?.pos])
  const video = song?.video
  useEffect(() => {
    if (scene === 'sing' && video) player.current?.load(video, at.current > 3 ? at.current : 0, now.current.paused)   // a reloaded TV picks up where it was
    else player.current?.stop()
    setTap(false)
  }, [scene, songId, video])

  const paused = Boolean(room?.paused) || party || wheelOpen
  useEffect(() => { if (scene === 'sing') { if (paused) player.current?.pause(); else player.current?.play() } }, [paused, scene, songId])
  useEffect(() => {
    player.current?.setVolume(vol)
    try { localStorage.setItem('karaoke-tv-vol', String(vol)) } catch { /* ignore */ }
  }, [vol])
  const restarts = useRef(room?.restarts)
  useEffect(() => {
    if (restarts.current !== undefined && room?.restarts !== restarts.current) player.current?.seek(at.current)   // the start, or wherever someone moved the song to
    restarts.current = room?.restarts
  }, [room?.restarts])

  // Keep refilling an active listening playlist even when the computer's side desk panel is closed
  const tvRefilling = useRef(false)
  const tvSeen = useRef<Set<string>>(new Set())
  useEffect(() => {
    if (!id || !room || own || desk || room.scene === 'closed' || tvRefilling.current) return
    if (room.queue.length >= 10) return
    let pl: { id: string; name: string } | null = null
    try {
      const raw = localStorage.getItem(AUTO_PL_KEY(id))
      if (raw) pl = JSON.parse(raw) as { id: string; name: string }
    } catch { /* ignore */ }
    if (!pl) return
    tvRefilling.current = true
    ;(async () => {
      try {
        const exclude = new Set<string>(tvSeen.current)
        if (room.current) exclude.add(room.current.video)
        for (const s of room.queue) exclude.add(s.video)
        const need = 25 - room.queue.length
        const params = new URLSearchParams({ id: pl.id, limit: String(Math.min(50, need + 4)) })
        if (exclude.size) params.set('exclude', [...exclude].slice(-120).join(','))
        const r = await fetch(`/api/playlists?${params}`)
        const data = (await r.json().catch(() => ({}))) as { songs?: Pick[] }
        if (!r.ok || !data.songs) return
        let added = 0
        for (const s of data.songs) {
          if (added >= need) break
          try {
            await call<number>('phone', 'book_song', { p_room: id, p_video: s.video, p_title: s.title, p_artist: s.artist, p_partner: null, p_lead: s.lead })
            tvSeen.current.add(s.video)
            added++
          } catch { break }
        }
      } finally {
        tvRefilling.current = false
      }
    })()
  }, [id, room, own, desk])

  // ── the running order: next → sing → score → next … ──
  const heard = votes?.song === songId ? votes : null
  const judging = scoreTime(judges, heard?.n ?? 0)
  const waiting = Boolean(room?.started && room.queue.length)
  useEffect(() => {
    if (!id || party) return
    const next = () => call('tv', 'next_song', { p_room: id, p_after: songId })
    if (scene === 'next') return insist(() => call('tv', 'set_scene', { p_room: id, p_song: songId, p_scene: 'sing' }), listen ? 0 : 3800)
    if (scene === 'score') return insist(next, listen ? 0 : judging)
    if (scene === 'lobby' && waiting) return insist(next, listen ? 800 : 4000)          // the party has begun: a new booking starts by itself
    if (scene === 'sing' && refused === songId) return insist(next, 4000)
  }, [id, scene, songId, waiting, party, refused, judging, listen])

  // ── once a moment: progress bar, drift, autoplay check, midnight ──
  const bar = useRef<HTMLElement>(null)
  useEffect(() => {
    let sent = 0, idle = 0
    const t = setInterval(() => {
      const s = serverNow(), l = countingTo(s, null) - s            // asked again every time: this computer's own clock may be years off until the server has answered
      setLast(l <= LAST_MINUTE); setLeft(Math.ceil(l / 60_000) * 60_000)
      const n = now.current, p = player.current
      if (!n.id || !p) return
      const since = Date.now() - sent
      if (n.scene !== 'sing') { if (since > 60_000) { sent = Date.now(); report() } return }
      if (bar.current) bar.current.style.width = `${p.length ? (p.time / p.length) * 100 : 0}%`
      if (n.paused || n.party) { idle = 0; if (since > 60_000) { sent = Date.now(); report() } return }
      const running = p.state === PLAYING
      const drift = running && Math.abs(p.time - clipTime(clock.current)) > 1.2
      if (running && (since > 15_000 || (drift && since > 2000))) { sent = Date.now(); report() }
      idle = running || p.state === BUFFERING || !p.ready ? 0 : idle + 1
      if (idle === (n.own ? 6 : 12)) setTap(true)      // seconds of nothing: the browser wants a click first. An iPhone always does, for the first song
    }, 500)
    return () => clearInterval(t)
  }, [clock, report, serverNow])

  // ── the countdown page. The room holds the song while it is up, so every phone stops and goes on with the screen ──
  const count = useCallback((up: boolean, trial: boolean) => call('tv', 'set_countdown', { p_room: id, p_standby: up, p_test: trial }), [id])
  const lobbied = scene !== undefined && scene !== 'claim'
  useEffect(() => {
    if (!id || !lobbied) return
    if (last) return standby && test === null ? undefined : insist(() => count(true, false), 0)
    if (test !== null) return insist(() => count(standby, false), Math.max(0, test + GREETING - serverNow()))
    if (standby && left > A_YEAR_AWAY && left < Infinity) return insist(() => count(false, false), 0)          // the greeting is over
  }, [id, lobbied, last, standby, test, left, count, serverNow])

  // ── the owner's phone as the screen: its own pages, on demand ──
  const filled = useFilled(), tall = useTall()
  const [menu, setMenu] = useState(false)
  const [shut, setShut] = useState<number | null>(null)                    // the song whose score the owner chose not to give
  const judge = scene === 'score' && !listen && Boolean(room?.owner && song && !sings(song, room.owner)) && shut !== songId
  const split = Boolean(own) && (tall || menu || judge)
  if (!seat) return <main className="stagepage" />
  const code = room?.code ?? ''
  const start = () => { if (!own) fillScreen(); if (id) insist(() => call('tv', 'next_song', { p_room: id, p_after: null }), 0) }
  const joinQr = <Qr text={`${origin}/r/${code}`} label={copy.tv.scan} />
  const joinPanel = <div className="panel scan">{joinQr}<div>{copy.tv.scanShort}<b>{code}</b></div></div>
  const lost = offline || (error?.code === 'OFFLINE' && !live)
  const blocked = refused !== null && refused === songId
  const full = scene === 'sing' && wide && !paused && (!tap || own) && !blocked        // singing: the clip is the whole screen. Anything else to read or press brings the stage back
  const garlands = (song?.malai ?? 0) + malai

  return (
    <div className={`stagepage ${own ? 'own' : desk && code && scene !== 'claim' ? 'desk' : ''}`} role={split ? undefined : 'main'}>
      <div className={`tv ${scene === 'sing' ? '' : 'curtain'} ${full ? 'full' : ''} ${full && (cheering || lost) ? 'cheering' : ''} ${fever ? 'fever' : ''}`} data-scene={scene ?? 'loading'} data-live={live}>
        {scene === 'claim' && !wheelOpen && (
          <div className="scene lobby">
            <SchoolCrest className="crest-art" />
            <div className="txt">
              <h1>{copy.tv.claimTitle[0]}<br />{copy.tv.claimTitle[1]}</h1><p>{copy.tv.claimLine}</p>
              <div className="join"><Qr text={`${origin}/claim#${seat.claim}`} label={copy.tv.claimLine} />
                <div className="code">{copy.tv.claimOnce}<br /><button className="start ghost" onClick={() => insist(async () => { await call('tv', 'close_room', { p_room: seat.id }); quit() }, 0)}>{copy.tv.cancel}</button></div></div>
            </div>
          </div>
        )}

        {room && scene === 'lobby' && !party && !wheelOpen && (
          <div className="scene lobby">
            <SchoolCrest className="crest-art" />
            <div className="txt">
              <h1>{copy.home.title[0]} {year}<br /><span className="school-sub">{copy.home.title[1]}</span></h1><p>{copy.tv.waiting(room.queue.length)}</p>
              <div className="join">{joinQr}
                <div className="code">{copy.tv.scan}<b data-testid="code">{code}</b>
                  <div className="go">{room.queue.length > 0 && <button className="start" onClick={start}><Play className="i" aria-hidden />{listen ? copy.tv.startListen : copy.tv.start}</button>}
                  {!own && <button className="start ghost" onClick={() => setWheel('singer')}><Dices aria-hidden />{copy.wheel.open}</button>}
                  {!own && <button className="start ghost" onClick={() => setWheel('prize')}><Gift aria-hidden />{copy.prize.open}</button>}
                  {!own && <button className="start ghost" onClick={() => void count(true, false).catch(refresh)}><PartyPopper aria-hidden />{copy.count.open}</button>}</div></div></div>
            </div>
            <p className="here">{copy.tv.here(room.members.map((m) => m.name))}</p>
          </div>
        )}

        <div className="scene" hidden={scene !== 'sing' || party || wheelOpen}>
          <div className="clip"><div ref={host} />{blocked && <div className="cover"><b>{song?.title}</b>{copy.tv.blocked}</div>}</div>
          {song && full && <><h1 className="sr-only" data-testid="singer">{singers(song)}</h1>{(cheering || lost) && <Crowd shouts={shouts} throws={throws} fever={fever} meter={meter} malai={garlands} note={lost ? copy.tv.offline : undefined} />}</>}
          {room && song && !full && (
            <>
              <div className="side">
                {joinPanel}
                <div className="panel up"><h2>{copy.tv.upNext[room.order]}</h2>
                  <ol data-testid="upnext">
                    {room.queue.slice(0, 2).map((s) => <li key={s.id}><b>{singers(s)}</b><span>{s.title}</span></li>)}
                    {room.queue.length > 2 && <li>{copy.tv.more(room.queue.length - 2)}</li>}
                    {!room.queue.length && <li>{copy.tv.noQueue}</li>}
                  </ol>
                  {left > 0 && left < 30 * 864e5 && <p className="left">{copy.tv.toNewYear(untilText(left))}</p>}
                </div>
              </div>
              {cheering && <Wings throws={throws} fever={fever} className="near" />}
              <div className="sing">
                <div><h1 data-testid="singer">{singers(song)}</h1><p>{song.title} · {song.artist}</p><div className="bar"><i ref={bar} /></div></div>
                {garlands > 0 && <div className="mal" data-testid="malai"><CheerIcon kind="malai" /><span>{garlands}</span></div>}
                <div className="cheers" data-testid="cheers">
                  {tap && !own && <button className="start" onClick={() => { fillScreen(); player.current?.play() }}><Play className="i" aria-hidden />{copy.tv.tap}</button>}
                  {(!tap || own) && <Chips shouts={shouts} fever={fever} />}
                </div>
              </div>
            </>
          )}
        </div>

        {song && scene === 'next' && !party && !wheelOpen && <div className="scene mid"><p>{copy.tv.ready}</p><h1 data-testid="nextup">{singers(song)}</h1><p>{song.title} · {song.artist}</p></div>}

        {song && scene === 'score' && !listen && !party && !wheelOpen && <Score key={`${songId}-${judging}`} song={song} malai={song.malai} judges={judges} votes={heard} time={judging} fan={biggest()}>{joinPanel}</Score>}

        {!full && !wheelOpen && scene && (!wide || (!filled && (!own || tall))) && <button className="fullbtn" aria-label={copy.tv.full} title={copy.tv.full} onClick={() => { fillScreen(Boolean(own)); if (!wide) resize(true) }}><Maximize aria-hidden /></button>}
        {!full && !wheelOpen && !party && scene && !own && (
          <div className="tv-dockbar" role="toolbar" aria-label={copy.ctl.title}>
            {scene === 'sing' && songId && id && (
              <>
                <button className="tv-ctrl icon" aria-label={copy.ctl.again} title={copy.ctl.again} onClick={() => { call('tv', 'control', { p_room: id, p_song: songId, p_action: 'restart' }).catch(refresh) }}><RotateCcw aria-hidden /></button>
                <button className="tv-ctrl" aria-label={room?.paused ? copy.ctl.play : copy.ctl.pause} onClick={() => { call('tv', 'control', { p_room: id, p_song: songId, p_action: room?.paused ? 'play' : 'pause' }).catch(refresh) }}>{room?.paused ? <Play aria-hidden /> : <Pause aria-hidden />}{room?.paused ? copy.ctl.play : copy.ctl.pause}</button>
                <button className="tv-ctrl icon" aria-label={copy.ctl.next} title={copy.ctl.next} onClick={() => { call('tv', 'next_song', { p_room: id, p_after: songId }).catch(refresh) }}><SkipForward aria-hidden /></button>
                <div className="vol-box" role="group" aria-label="ปรับระดับเสียงเพลง">
                  <button aria-label="ลดเสียง" disabled={vol <= 0} onClick={() => setVol((v) => Math.max(0, v - 10))}><Minus aria-hidden /></button>
                  <button aria-label={vol > 0 ? 'ปิดเสียง' : 'เปิดเสียง'} onClick={() => setVol((v) => (v > 0 ? 0 : 80))}>{vol > 0 ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}</button>
                  <span>{vol}%</span>
                  <button aria-label="เพิ่มเสียง" disabled={vol >= 100} onClick={() => setVol((v) => Math.min(100, v + 10))}><Plus aria-hidden /></button>
                </div>
              </>
            )}
            {scene !== 'claim' && code && (
              <button className={`tv-ctrl ${desk ? 'active' : ''}`} aria-expanded={desk} onClick={() => setDesk((d) => !d)}>
                <ListPlus aria-hidden />
                {desk ? copy.tv.closePanel : copy.tv.addSong}
              </button>
            )}
            <button className="tv-ctrl gold" onClick={() => setWheel('singer')}><Dices aria-hidden />{copy.wheel.open}</button>
            <button className="tv-ctrl teal" onClick={() => setWheel('prize')}><Gift aria-hidden />{copy.prize.open}</button>
          </div>
        )}
        {wheel === 'singer' && !party && <SingerWheel members={room?.members.map((m) => m.name) ?? []} onClose={() => setWheel(null)} onSwitchToPrize={() => setWheel('prize')} />}
        {wheel === 'prize' && !party && <PrizeWheel onClose={() => setWheel(null)} onSwitchToSinger={() => setWheel('singer')} />}
        {party && scene !== 'claim' && <NewYear serverNow={serverNow} test={test} rehearse={() => void count(standby, true).catch(refresh)} close={() => void count(test !== null && standby, false).catch(refresh)}>{!own && joinPanel}</NewYear>}
        {lost && !full && <p className="offline" role="status">{copy.tv.offline}</p>}
      </div>
      {!own && desk && code && scene !== 'claim' && <TvDesk code={code} searchOn={searchOn} onClose={() => setDesk(false)} />}
      {/* Android plays from this key too; an iPhone obeys only a tap on the clip itself, which is what the words say */}
      {own && tap && scene === 'sing' && <button className="tapclip" onClick={() => player.current?.play()}><Play className="i" aria-hidden />{copy.own.tap}</button>}
      {own && split && <div className="beside"><Beside value={true}><Phone code={own} searchOn={searchOn} first={tall ? undefined : 'add'} /></Beside></div>}
      {own && (
        <div className="rail" role="group" aria-label={copy.own.keys}>
          <button aria-expanded={split} onClick={() => { setMenu(!split); setShut(split ? songId : null) }}>{split ? <X className="i" aria-hidden /> : <Menu className="i" aria-hidden />}{split ? copy.own.hide : copy.own.menu}</button>
          <button onClick={() => setWheel((w) => (w === 'singer' ? null : 'singer'))}><Dices className="i" aria-hidden />{copy.wheel.open}</button>
          <button onClick={() => setWheel((w) => (w === 'prize' ? null : 'prize'))}><Gift className="i" aria-hidden />{copy.prize.open}</button>
          {scene === 'sing' && !party && <button onClick={() => { call('tv', 'control', { p_room: id, p_song: songId, p_action: room?.paused ? 'play' : 'pause' }).catch(refresh) }}>{room?.paused ? <Play className="i" aria-hidden /> : <Pause className="i" aria-hidden />}{room?.paused ? copy.ctl.play : copy.ctl.pause}</button>}
          {!filled && <button onClick={() => fillScreen(true)}><Maximize className="i" aria-hidden />{copy.tv.full}</button>}
        </div>
      )}
    </div>
  )
}
