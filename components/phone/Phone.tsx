'use client'
import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AlignLeft, Ellipsis, Heart, ListMusic, MonitorOff, MonitorPlay, PartyPopper, Plus, SlidersHorizontal, Smartphone, Star, Volume2, VolumeX } from 'lucide-react'
import { Toaster, toast } from 'sonner'
import { call } from '@/lib/backend'
import { copy } from '@/lib/copy'
import type { Pick } from '@/lib/pick'
import type { PlaylistSummary } from '@/lib/playlists'
import { problem } from '@/lib/problems'
import { fillScreen, keptScreen } from '@/lib/screen'
import { clipTime, counting, singers, sings, useRoom, type Room } from '@/lib/useRoom'
import { Thumb, useAwake } from '@/components/ui/bits'
import { Beside, Place } from '@/components/ui/sheet'
import { CodeForm } from '@/components/Home'
import { NameForm } from './NameForm'
import { Lyrics } from './Lyrics'
import { Queue } from './Queue'
import { AddSong } from './AddSong'
import type { ActivePlaylist } from './Playlists'
import { Buzz, useBuzz } from './Buzz'
import { CheerPage } from './CheerPage'
import { Controls } from './Controls'
import { CountSheet } from './CountSheet'
import { ScreenSheet } from './ScreenSheet'
import { MoreSheet, VoteSheet } from './Sheets'
import { Watch } from './Watch'

type Peek = { id: string; code: string; people: number; mine: boolean }
/** sonner takes its colours from these variables on its own element; ordinary CSS loses to its built-in rules */
const TOAST = { '--normal-bg': 'var(--ink)', '--normal-text': 'var(--canvas)', '--normal-border': 'transparent', '--border-radius': '14px', fontFamily: 'inherit' } as React.CSSProperties
const SHOWN = 'karaoke-clip'
export const AUTO_PL_KEY = (roomId: string) => `karaoke-auto-pl-${roomId}`
export type Page = 'lyrics' | 'queue' | 'add' | 'cheer'
/** Runs something the person asked for; if it is refused, says why. */
export type Act = (fn: string, args: Record<string, unknown>, done?: string) => Promise<boolean>

/** `first` is the page to open on. Without it: the lyrics while someone sings, otherwise booking. */
export function Phone({ code, searchOn, first }: { code: string; searchOn: boolean; first?: Page }) {
  const [peek, setPeek] = useState<Peek | null | undefined>()
  const [error, setError] = useState('')
  const [inside, setInside] = useState<string | null>(null)

  const look = useCallback(async () => {
    setError('')
    try {
      const p = await call<Peek | null>('phone', 'peek_room', { p_code: code })
      setPeek(p); if (p?.mine) setInside(p.id)
    } catch (e) { setError(problem(e).message) }
  }, [code])
  useEffect(() => { void look() }, [look])

  if (inside) return <Inside id={inside} searchOn={searchOn} first={first} left={() => { setInside(null); void look() }} />
  if (error) return <Note title={error} action={copy.gone.retry} go={look} />
  if (peek === undefined) return <Note title={copy.gone.loading} />
  if (peek === null) return <main className="phone"><div className="page"><CodeForm error={problem({ message: 'ROOM_NOT_FOUND' }).message} /></div></main>
  return <NameForm owner={false} line={copy.name.friendLine(peek.code, peek.people)} enter={async (name) => { setInside(await call<string>('phone', 'join_room', { p_code: code, p_name: name })) }} />
}

function Note({ title, line, action, go }: { title: string; line?: string; action?: string; go?: () => void }) {
  return <main className="phone"><div className="page"><div className="empty" role="status"><img src="/art/empty-stage.webp" alt="" /><b>{title}</b>{line}{action && <button className="btn" onClick={go}>{action}</button>}</div></div></main>
}

function Inside({ id, searchOn, first, left }: { id: string; searchOn: boolean; first?: Page; left: () => void }) {
  const router = useRouter()
  useAwake()
  const me = useRef(''), called = useRef('')
  const { hear, ...buzz } = useBuzz()
  const { room, live, error, refresh, clock, serverNow, me: uid } = useRoom('phone', id, (event, p) => {
    if (event === 'removed' && (p.for as (string | null)[]).includes(me.current)) toast(copy.queue.removedByHost(String(p.title)), { duration: 7000 })
    if (event === 'crowd') hear(p, called.current)
  })
  useEffect(() => { me.current = uid; called.current = room?.members.find((m) => m.id === uid)?.name ?? '' }, [uid, room?.members])
  const [page, setPage] = useState<Page | null>(first ?? null)
  const [more, setMore] = useState(false)
  const [ctl, setCtl] = useState(false)
  const [own, setOwn] = useState(false)
  const [count, setCount] = useState(false)
  const beside = useContext(Beside)
  const [under, setUnder] = useState<HTMLElement | null>(null)        // the page without the clip: sheets open in here
  const [see, setSee] = useState(() => localStorage.getItem(SHOWN) !== null)         // the clip on this phone too, once this person asks. Most stand in front of the screen, and share its Wi-Fi
  const [sound, setSound] = useState(false)
  const [full, setFull] = useState(false)
  const [voted, setVoted] = useState<number | null>(null)
  const [later, setLater] = useState<number | null>(null)       // closed the score sheet without choosing
  const [autoPlaylist, setAutoPlaylist] = useState<ActivePlaylist | null>(() => {
    if (typeof window === 'undefined') return null
    try {
      const raw = localStorage.getItem(AUTO_PL_KEY(id))
      return raw ? (JSON.parse(raw) as ActivePlaylist) : null
    } catch { return null }
  })
  const seenVideos = useRef<Set<string>>(new Set())
  const refilling = useRef(false)

  const saveAutoPlaylist = useCallback((pl: ActivePlaylist | null) => {
    setAutoPlaylist(pl)
    try {
      if (pl) localStorage.setItem(AUTO_PL_KEY(id), JSON.stringify(pl))
      else localStorage.removeItem(AUTO_PL_KEY(id))
    } catch { /* ignore */ }
  }, [id])

  const act: Act = useCallback(async (fn, args, done) => {
    try { await call('phone', fn, args); if (done) toast(done); return true } catch (e) { toast.error(problem(e).message); return false }
  }, [])

  const fillFromPlaylist = useCallback(async (roomNow: Room, plId: string, targetCount: number) => {
    const exclude = new Set<string>(seenVideos.current)
    if (roomNow.current) exclude.add(roomNow.current.video)
    for (const s of roomNow.queue) exclude.add(s.video)
    const params = new URLSearchParams({ id: plId, limit: String(Math.min(50, Math.max(targetCount + 4, 10))) })
    if (exclude.size) params.set('exclude', [...exclude].slice(-120).join(','))
    const r = await fetch(`/api/playlists?${params}`).catch(() => { throw problem({ message: 'OFFLINE' }) })
    const data = (await r.json().catch(() => ({}))) as { songs?: Pick[]; error?: string }
    if (!r.ok || !data.songs) throw problem({ message: data.error ?? 'UNKNOWN' })
    const picks = data.songs.slice(0, targetCount)
    let added = 0
    for (let i = 0; i < picks.length; i += 5) {
      const batch = picks.slice(i, i + 5)
      let hitLimit = false
      await Promise.all(batch.map(async (s) => {
        try {
          await call<number>('phone', 'book_song', {
            p_room: roomNow.id,
            p_video: s.video,
            p_title: s.title,
            p_artist: s.artist,
            p_partner: null,
            p_lead: s.lead,
          })
          seenVideos.current.add(s.video)
          added++
        } catch (e) {
          if (problem(e).code === 'TOO_MANY_SONGS') hitLimit = true
          else throw e
        }
      }))
      if (hitLimit) break
    }
    return added
  }, [])

  const startPlaylist = useCallback(async (pl: PlaylistSummary) => {
    if (!room || !uid) return
    refilling.current = true
    try {
      if (room.owner === uid && !room.listen) {
        await act('set_listen', { p_room: room.id, p_listen: true })
      }
      const myWaiting = room.queue.filter((s) => s.by === uid).length
      const slots = Math.max(0, 25 - myWaiting)
      const added = slots > 0 ? await fillFromPlaylist(room, pl.id, slots) : 0
      saveAutoPlaylist({ id: pl.id, name: pl.name })
      toast(added > 0 ? copy.playlist.started(pl.name, added) : copy.playlist.alreadyFull(pl.name))
    } catch (e) {
      toast.error(problem(e).message)
    } finally {
      refilling.current = false
    }
  }, [room, uid, act, fillFromPlaylist, saveAutoPlaylist])

  const clearQueue = useCallback(async () => {
    if (!room || !uid) return 0
    saveAutoPlaylist(null)
    const host = room.owner === uid
    const targets = room.queue.filter((s) => host || sings(s, uid))
    let removed = 0
    for (let i = 0; i < targets.length; i += 6) {
      await Promise.all(targets.slice(i, i + 6).map(async (s) => {
        try {
          await call('phone', 'remove_song', { p_song: s.id })
          removed++
        } catch { /* ignore already removed */ }
      }))
    }
    if (removed > 0) toast(copy.queue.cleared(removed))
    return removed
  }, [room, uid, saveAutoPlaylist])

  // Auto-refill queue continuously when an automatic playlist is active (keeps 15-25 songs queued all party long)
  useEffect(() => {
    if (!autoPlaylist || !room || !uid || room.scene === 'closed' || refilling.current) return
    const myWaiting = room.queue.filter((s) => s.by === uid).length
    if (myWaiting >= 10) return
    refilling.current = true
    const need = 25 - myWaiting
    void fillFromPlaylist(room, autoPlaylist.id, need)
      .catch(() => { /* silent retry on next queue change */ })
      .finally(() => { refilling.current = false })
  }, [autoPlaylist, room, uid, fillFromPlaylist])

  const bar = useRef<HTMLElement>(null)
  useEffect(() => {
    const t = setInterval(() => { const c = clock.current; if (bar.current) bar.current.style.width = `${c.dur ? Math.min(100, (clipTime(c) / c.dur) * 100) : 0}%` }, 500)
    return () => clearInterval(t)
  }, [clock])

  // where to land is decided once: a song starting must not pull someone away from what they are doing
  const landing = room ? (room.current && !room.listen ? 'lyrics' : 'add') : null
  useEffect(() => { if (landing) setPage((p) => p ?? landing) }, [landing])

  if (room?.scene === 'closed') return <Note title={copy.gone.closed} line={copy.gone.closedLine} action={copy.gone.home} go={() => router.push('/')} />
  if (!room || !uid) {
    if (error?.code === 'NOT_IN_ROOM') return <Note title={error.message} action={copy.name.enter} go={left} />
    return error ? <Note title={error.message} action={copy.gone.retry} go={refresh} /> : <Note title={copy.gone.loading} />
  }

  const show: Page = page ?? 'add'
  const { current: song, scene, queue } = room
  const place = queue.findIndex((s) => sings(s, uid))
  const mine = sings(song, uid) && scene !== 'score'
  const may = song && room.tv && (room.owner === uid || sings(song, uid))
  const turn = mine ? (room.listen ? '' : copy.now.mine) : place === 0 ? (room.listen ? copy.now.mineNextPlay : copy.now.mineNext) : place === 1 ? copy.now.mineSoon : ''
  const over = scene === 'score' && !room.listen && song
  const judge = over && !sings(song, uid), vote = judge && voted !== song.id
  const screenHere = !beside && room.tv !== null && keptScreen()?.tv === room.tv       // this phone is the screen, but someone pressed back
  const judged = over && !judge && !turn ? (room.members.some((m) => !sings(song, m.id)) ? copy.vote.wait : copy.vote.alone) : judge && !vote ? copy.vote.given : ''
  const clip = song !== null && room.tv !== null && !beside && !screenHere, watching = clip && see && !full
  const toggle = () => { if (see) localStorage.removeItem(SHOWN); else localStorage.setItem(SHOWN, '1'); setSee(!see); setSound(false) }
  const props = { room, me: uid, act, clock, go: setPage }

  return (
    <main className={`phone ${watching ? 'watching' : ''}`} data-live={live}>
      {see && !beside && !screenHere && <div className="top" hidden={!watching}><Watch room={room} song={song} clock={clock} sound={sound} show={watching} /></div>}
      <div className="under" ref={setUnder}><Place value={under}>
      <div className="now">
        {song && !watching && <Thumb video={song.video} />}
        <div className="t" data-testid="now"><b>{song ? song.title : copy.now.room(room.code)}</b><span>{song ? `${nowText(room)} · ${singers(song)}` : copy.now.idle(queue.length, room.listen)}</span></div>
        {clip && !full && (
          <div className="eyes">
            {see && <button aria-label={sound ? copy.watch.quiet : copy.watch.loud} title={sound ? copy.watch.quiet : copy.watch.loud} onClick={() => setSound(!sound)}>{sound ? <Volume2 className="i" aria-hidden /> : <VolumeX className="i" aria-hidden />}</button>}
            {see
              ? <button aria-label={copy.watch.hide} title={copy.watch.hide} onClick={toggle}><MonitorOff className="i" aria-hidden /></button>
              : <button className="see" onClick={toggle}><MonitorPlay className="i" aria-hidden />{copy.watch.show}</button>}
          </div>
        )}
        {may && <button className="nowbtn" aria-label={copy.ctl.open} onClick={() => setCtl(true)}><SlidersHorizontal className="i" aria-hidden /></button>}
        <div className="bar"><i ref={bar} /></div>
      </div>
      {!room.tv && room.owner !== uid && <div className="turn" role="status">{copy.now.noTvFriend}</div>}
      {!room.tv && room.owner === uid && <div className="turn pick1"><p role="status">{copy.now.noTvOwner(location.host, room.code)}</p><button onClick={() => setOwn(true)}><Smartphone className="i" aria-hidden />{copy.own.use}</button></div>}
      {screenHere && <button className="turn" onClick={() => { fillScreen(true); router.push('/tv') }}>{copy.own.back}<Smartphone className="i" aria-hidden /></button>}
      {counting(room) && !beside && (room.owner === uid ? <button className="turn" onClick={() => setCount(true)}>{copy.count.held}<PartyPopper className="i" aria-hidden /></button> : <div className="turn" role="status">{copy.count.held}</div>)}
      {vote && <button className="turn" onClick={() => { setMore(false); setLater(null) }}>{copy.vote.again(singers(song))}<Star className="i" aria-hidden /></button>}
      {judged && <div className="turn" role="status">{judged}</div>}
      {room.tv && turn && <div className="turn" role="status">{turn}</div>}
      {autoPlaylist && (
        <div className="plbar" role="status">
          <span><ListMusic aria-hidden />{copy.playlist.banner(autoPlaylist.name)}</span>
          <button onClick={() => { saveAutoPlaylist(null); toast(copy.playlist.stopped) }}>{copy.playlist.stop}</button>
        </div>
      )}
      {!live && error && <div className="turn" role="status">{copy.now.reconnect}</div>}

      {show === 'lyrics' && <Lyrics {...props} />}
      {show === 'queue' && <Queue {...props} playlist={autoPlaylist} onStartPlaylist={startPlaylist} onClearQueue={clearQueue} />}
      {show === 'add' && <AddSong {...props} searchOn={searchOn} playlist={autoPlaylist} onStartPlaylist={startPlaylist} />}
      {show === 'cheer' && <CheerPage {...props} serverNow={serverNow} full={setFull} />}

      {!beside && !full && <Buzz {...buzz} />}
      <nav className="nav">
        <Tab to="lyrics" show={show} go={setPage}><AlignLeft className="i" aria-hidden />{copy.nav.lyrics}</Tab>
        <Tab to="queue" show={show} go={setPage}><ListMusic className="i" aria-hidden />{copy.nav.queue}</Tab>
        <button aria-label={copy.nav.add} aria-current={show === 'add' ? 'page' : undefined} onClick={() => setPage('add')}><span className="fab"><Plus className="i" aria-hidden /></span></button>
        <Tab to="cheer" show={show} go={setPage}><Heart className="i" aria-hidden />{copy.nav.cheer}</Tab>
        <button onClick={() => setMore(true)}><Ellipsis className="i" aria-hidden />{copy.nav.more}</button>
      </nav>
      {under && more && <MoreSheet {...props} serverNow={serverNow} close={() => setMore(false)} left={left} />}
      {under && count && room.owner === uid && <CountSheet room={room} act={act} serverNow={serverNow} close={() => setCount(false)} />}
      {under && ctl && may && <Controls {...props} song={song} close={() => setCtl(false)} />}
      {under && own && !room.tv && <ScreenSheet room={room} close={() => setOwn(false)} />}
      {under && vote && !more && !ctl && later !== song.id && <VoteSheet name={singers(song)} close={() => setLater(song.id)} send={async (n) => { if (await act('vote', { p_song: song.id, p_points: n }, copy.vote.sent)) setVoted(song.id) }} />}
      <Toaster position="bottom-center" offset={{ bottom: 96 }} mobileOffset={{ bottom: 96, left: 16, right: 16 }} style={TOAST} toastOptions={{ classNames: { actionButton: 'undo' } }} />
      </Place></div>
    </main>
  )
}

function nowText(r: Room) {
  return r.scene === 'score' ? copy.now.done : r.scene === 'next' ? copy.now.next : counting(r) ? copy.count.now : r.paused ? copy.now.paused : r.listen ? copy.now.play : copy.now.sing
}

function Tab({ to, show, go, children }: { to: Page; show: Page; go: (p: Page) => void; children: React.ReactNode }) {
  return <button aria-current={show === to ? 'page' : undefined} onClick={() => go(to)}>{children}</button>
}
