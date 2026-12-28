'use client'
import { useCallback, useEffect, useState } from 'react'
import { Coffee, Disc3, Flame, Heart, ListMusic, LoaderCircle, PartyPopper, Play, Radio, Shuffle, Zap } from 'lucide-react'
import { toast } from 'sonner'
import { call } from '@/lib/backend'
import { copy } from '@/lib/copy'
import type { Pick } from '@/lib/pick'
import type { PlaylistIcon, PlaylistSummary } from '@/lib/playlists'
import { problem } from '@/lib/problems'
import type { Room } from '@/lib/useRoom'
import { Thumb } from '@/components/ui/bits'
import { Sheet } from '@/components/ui/sheet'

export type ActivePlaylist = { id: string; name: string }

function Icon({ name }: { name: PlaylistIcon }) {
  switch (name) {
    case 'party': return <PartyPopper aria-hidden />
    case 'lukthung': return <Flame aria-hidden />
    case 'rock': return <Zap aria-hidden />
    case 'chill': return <Coffee aria-hidden />
    case 'diva': return <Heart aria-hidden />
    case 'retro': return <Disc3 aria-hidden />
    case 'newgen': return <Radio aria-hidden />
    case 'mix': return <Shuffle aria-hidden />
  }
}

async function fetchJson<T>(url: string): Promise<T> {
  const r = await fetch(url).catch(() => { throw problem({ message: 'OFFLINE' }) })
  const body = (await r.json().catch(() => ({}))) as T & { error?: string }
  if (!r.ok) throw problem({ message: body.error ?? 'UNKNOWN' })
  return body
}

export function Playlists({
  room,
  me,
  layout,
  active,
  onStart,
}: {
  room: Room
  me: string
  layout: 'grid' | 'strip'
  active: ActivePlaylist | null
  onStart: (pl: PlaylistSummary) => Promise<void>
}) {
  const [items, setItems] = useState<PlaylistSummary[] | null>(null)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<PlaylistSummary | null>(null)
  const [starting, setStarting] = useState(false)

  const load = useCallback(async () => {
    setError('')
    try {
      const data = await fetchJson<PlaylistSummary[]>('/api/playlists')
      setItems(data)
    } catch (e) {
      setError(problem(e).message)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const start = async (pl: PlaylistSummary) => {
    setStarting(true)
    try {
      await onStart(pl)
      setSelected(null)
    } finally {
      setStarting(false)
    }
  }

  return (
    <section aria-label={copy.playlist.title}>
      <div className="plhead">
        <h2><ListMusic aria-hidden />{copy.playlist.title}</h2>
      </div>
      {layout === 'grid' && <p className="sub">{copy.playlist.line}</p>}

      {error ? (
        <div className="empty short" role="status">
          <b>{error}</b>
          <button className="btn mt-3" onClick={() => void load()}>{copy.gone.retry}</button>
        </div>
      ) : !items ? (
        <div className={layout === 'grid' ? 'plgrid' : 'plstrip'} aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div className="plcard skeleton" key={i}>
              <div className="g"><b /><span /></div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="empty short" role="status"><b>{copy.playlist.empty}</b></div>
      ) : (
        <div className={layout === 'grid' ? 'plgrid' : 'plstrip'}>
          {items.map((pl) => {
            const isOn = active?.id === pl.id
            return (
              <button
                key={pl.id}
                className="plcard"
                data-active={isOn}
                onClick={() => setSelected(pl)}
              >
                <div className="toprow">
                  <span className="ico"><Icon name={pl.icon} /></span>
                  {isOn ? <span className="badge">{copy.playlist.active}</span> : <small>{copy.playlist.count(pl.count)}</small>}
                </div>
                <b>{pl.name}</b>
                <p>{pl.line}</p>
              </button>
            )
          })}
        </div>
      )}

      {selected && (
        <PlaylistSheet
          playlist={selected}
          room={room}
          me={me}
          starting={starting}
          onStart={() => void start(selected)}
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  )
}

function PlaylistSheet({
  playlist,
  room,
  me,
  starting,
  onStart,
  onClose,
}: {
  playlist: PlaylistSummary
  room: Room
  me: string
  starting: boolean
  onStart: () => void
  onClose: () => void
}) {
  const [songs, setSongs] = useState<Pick[] | null>(null)
  const [error, setError] = useState('')
  const [bookingId, setBookingId] = useState<string | null>(null)

  const loadSample = useCallback(async () => {
    setError('')
    setSongs(null)
    try {
      const data = await fetchJson<{ playlist: PlaylistSummary; songs: Pick[] }>(`/api/playlists?id=${encodeURIComponent(playlist.id)}&limit=12`)
      setSongs(data.songs)
    } catch (e) {
      setError(problem(e).message)
    }
  }, [playlist.id])

  useEffect(() => { void loadSample() }, [loadSample])

  const bookOne = async (s: Pick) => {
    setBookingId(s.video)
    try {
      const id = await call<number>('phone', 'book_song', {
        p_room: room.id,
        p_video: s.video,
        p_title: s.title,
        p_artist: s.artist,
        p_partner: null,
        p_lead: s.lead,
      })
      const { queue } = await call<Room>('phone', 'room_state', { p_room: room.id })
      toast(copy.add.booked(queue.findIndex((x) => x.id === id) + 1))
    } catch (e) {
      toast.error(problem(e).message)
    } finally {
      setBookingId(null)
    }
  }

  return (
    <Sheet title={playlist.name} line={`${playlist.line} · ${copy.playlist.count(playlist.count)}`} onClose={onClose}>
      <div className="plact">
        <button className="btn" disabled={starting} onClick={onStart}>
          {starting ? <LoaderCircle className="animate-spin" aria-hidden /> : <Play aria-hidden />}
          {starting ? copy.playlist.starting : copy.playlist.start}
        </button>
      </div>
      <div className="plhead">
        <h2>{copy.playlist.sample}</h2>
        <button className="sm alt" onClick={() => void loadSample()} disabled={!songs && !error}>
          {copy.playlist.shuffle}
        </button>
      </div>
      {error ? (
        <div className="empty short" role="status">
          <b>{error}</b>
          <button className="btn mt-3" onClick={() => void loadSample()}>{copy.gone.retry}</button>
        </div>
      ) : !songs ? (
        <ul aria-busy="true">
          {[0, 1, 2].map((i) => <li className="row skeleton" key={i}><span className="th" /><div className="g"><b /><span /></div></li>)}
        </ul>
      ) : songs.length === 0 ? (
        <div className="empty short" role="status"><b>{copy.playlist.empty}</b></div>
      ) : (
        <ul className="pllist">
          {songs.map((s) => {
            const taken = room.queue.find((x) => x.video === s.video)
            return (
              <li className="row" key={s.video}>
                <Thumb video={s.video} />
                <div className="g">
                  <b>{s.title}</b>
                  <span>{s.artist}</span>
                  {taken && <span className="badge">{copy.add.bookedBy(taken.by === me ? copy.add.you : taken.names[0] ?? '')}</span>}
                </div>
                <button
                  className="sm"
                  aria-label={copy.add.bookLabel(s.title)}
                  disabled={bookingId === s.video}
                  onClick={() => void bookOne(s)}
                >
                  {copy.add.book}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Sheet>
  )
}
