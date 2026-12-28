'use client'
import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { call } from '@/lib/backend'
import { copy } from '@/lib/copy'
import { Beside } from '@/components/ui/sheet'
import { Phone } from '@/components/phone/Phone'

type Peek = { id: string; code: string; people: number; mine: boolean }

/**
 * Side panel on the computer TV screen so the admin can search/book songs, manage playlists,
 * and view the queue directly from the computer without touching a phone.
 */
export function TvDesk({ code, searchOn, onClose }: { code: string; searchOn: boolean; onClose: () => void }) {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const peek = await call<Peek | null>('phone', 'peek_room', { p_code: code })
        if (peek && !peek.mine) {
          const candidates = ['แอดมิน', 'จอหลัก', 'แอดมิน 2', 'คอมหลัก']
          for (const name of candidates) {
            try {
              await call<string>('phone', 'join_room', { p_code: code, p_name: name })
              break
            } catch {
              // try next name if taken
            }
          }
        }
      } catch {
        // Phone component itself will display any connection/room error with retry
      } finally {
        if (!cancelled) setReady(true)
      }
    })()
    return () => { cancelled = true }
  }, [code])

  return (
    <div className="beside">
      <div className="desk-head">
        <b>{copy.tv.addSong} · {copy.now.room(code)}</b>
        <button aria-label={copy.tv.closePanel} title={copy.tv.closePanel} onClick={onClose}>
          <X className="w-5 h-5" aria-hidden />
        </button>
      </div>
      {ready ? (
        <Beside value={true}>
          <Phone code={code} searchOn={searchOn} first="add" />
        </Beside>
      ) : (
        <div className="phone"><div className="page"><div className="empty" role="status"><b>{copy.gone.loading}</b></div></div></div>
      )}
    </div>
  )
}
