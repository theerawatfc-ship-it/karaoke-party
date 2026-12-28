'use client'
import { useState } from 'react'
import { Headphones, ListOrdered, MicVocal, Play, Shuffle, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { copy } from '@/lib/copy'
import { singers, sings, type Room, type Song } from '@/lib/useRoom'
import { Sheet } from '@/components/ui/sheet'
import type { PlaylistSummary } from '@/lib/playlists'
import { Playlists, type ActivePlaylist } from './Playlists'
import type { Act, Page } from './Phone'

export function Queue({
  room,
  me,
  act,
  go,
  playlist,
  onStartPlaylist,
  onClearQueue,
}: {
  room: Room
  me: string
  act: Act
  go: (p: Page) => void
  playlist: ActivePlaylist | null
  onStartPlaylist: (pl: PlaylistSummary) => Promise<void>
  onClearQueue: () => Promise<number>
}) {
  const host = room.owner === me
  const [jump, setJump] = useState<Song | null>(null)
  const [clearAsk, setClearAsk] = useState(false)
  const [busy, setBusy] = useState(false)
  const clearable = room.queue.filter((s) => host || sings(s, me))
  const remove = async (s: Song) => {
    if (!(await act('remove_song', { p_song: s.id }))) return
    toast(copy.queue.removed(s.title), { duration: 7000, action: { label: copy.queue.undo, onClick: () => void act('restore_song', { p_song: s.id }, copy.queue.restored) } })
  }
  const bring = async (s: Song, now: boolean) => {
    setBusy(true)
    await act('jump_song', { p_song: s.id, p_now: now, p_after: room.current?.id ?? null }, now ? undefined : copy.queue.jumped(s.title))
    setBusy(false); setJump(null)
  }
  // pressing random again draws a new order; pressing the order already in use does nothing
  const reorder = async (o: Room['order']) => {
    if (o === 'booked' && room.order === o) return
    setBusy(true); await act('set_order', { p_room: room.id, p_order: o }, copy.queue.ordered[o]); setBusy(false)
  }
  const change = async (listen: boolean) => {
    if (listen === Boolean(room.listen)) return
    setBusy(true); await act('set_listen', { p_room: room.id, p_listen: listen }, copy.queue.modeSet[listen ? 'listen' : 'sing']); setBusy(false)
  }
  // nobody is singing: play means play. Otherwise ask, because it would cut someone off
  const press = (s: Song) => { if (room.current) setJump(s); else void bring(s, true) }

  return (
    <div className="page">
      <h1 id="queueTitle">{copy.nav.queue}</h1>
      {host && (
        <div className="order" role="group" aria-label={copy.queue.mode}>
          {([false, true] as const).map((l) => (
            <button key={String(l)} aria-pressed={Boolean(room.listen) === l} disabled={busy} onClick={() => void change(l)}>{l ? <Headphones aria-hidden /> : <MicVocal aria-hidden />}{copy.queue.modes[l ? 'listen' : 'sing']}</button>
          ))}
        </div>
      )}
      {host && (
        <div className="order" role="group" aria-labelledby="queueTitle">
          {(['booked', 'random'] as const).map((o) => (
            <button key={o} aria-pressed={room.order === o} disabled={busy} onClick={() => void reorder(o)}>{o === 'random' ? <Shuffle aria-hidden /> : <ListOrdered aria-hidden />}{copy.queue.orders[o]}</button>
          ))}
        </div>
      )}
      <p className="sub">{(room.listen ? copy.queue.listenLines : copy.queue.lines)[room.order]}</p>
      {room.listen && <Playlists room={room} me={me} layout="strip" active={playlist} onStart={onStartPlaylist} />}
      {host && room.queue.length > 0 && <p className="host">{copy.queue.host}</p>}
      {clearable.length > 0 && (
        <div className="mt-3 mb-1">
          <button className="btn alt flex items-center justify-center gap-2" disabled={busy} onClick={() => setClearAsk(true)}>
            <Trash2 className="w-5 h-5" aria-hidden />
            {host ? copy.queue.clearAll : copy.queue.clearMine} ({clearable.length})
          </button>
        </div>
      )}
      {room.queue.length === 0 && (
        <div className="empty"><img src="/art/empty-stage.webp" alt="" /><b>{copy.queue.empty}</b>{copy.queue.emptyLine}<button className="btn" onClick={() => go('add')}>{copy.nav.add}</button></div>
      )}
      <ol data-testid="queue">
        {room.queue.map((s, i) => (
          <li className="row" key={s.id}>
            {host && <button className="playbtn" aria-label={copy.queue.jumpLabel(s.title)} disabled={busy} onClick={() => press(s)}><Play aria-hidden /></button>}
            <span className="n">{i + 1}</span>
            <div className="g"><b>{s.title}</b><span>{singers(s)}</span>{sings(s, me) && <span className="badge">{copy.queue.yours}</span>}</div>
            {(host || sings(s, me)) && <button className="sm alt" aria-label={copy.queue.removeLabel(s.title)} onClick={() => remove(s)}>{copy.queue.remove}</button>}
          </li>
        ))}
      </ol>
      {jump && room.current && (
        <Sheet title={copy.queue.jumpTitle(jump.title)} line={copy.queue.jumpLine(singers(room.current), room.current.title, room.listen)} onClose={() => setJump(null)}>
          <button className="btn mt-4" disabled={busy} onClick={() => bring(jump, false)}>{copy.queue.jumpNext(room.listen)}</button>
          <button className="btn alt mt-2.5" disabled={busy} onClick={() => bring(jump, true)}>{copy.queue.jumpNow(room.listen)}</button>
        </Sheet>
      )}
      {clearAsk && (
        <Sheet title={copy.queue.clearAsk} line={copy.queue.clearLine(clearable.length)} onClose={() => setClearAsk(false)}>
          <button
            className="btn mt-4"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              await onClearQueue()
              setBusy(false)
              setClearAsk(false)
            }}
          >
            {busy ? copy.queue.clearing : copy.queue.clearAll}
          </button>
          <button className="btn alt mt-2.5" disabled={busy} onClick={() => setClearAsk(false)}>{copy.more.stay}</button>
        </Sheet>
      )}
    </div>
  )
}
