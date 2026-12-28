import { listPlaylists, pickFromPlaylist } from '@/lib/playlists'

/**
 * Automatic recommended playlists curated from the local 8,462-song catalog.
 * Costs zero YouTube API quota and works both in local mode and on Vercel.
 */
export function GET(request: Request) {
  const p = new URL(request.url).searchParams
  const id = p.get('id')?.trim()
  if (!id) {
    return Response.json(listPlaylists(), { headers: { 'cache-control': 'public, max-age=300, s-maxage=3600' } })
  }
  const limit = Number(p.get('limit') ?? 15)
  const exclude = (p.get('exclude') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  const result = pickFromPlaylist(id, Number.isFinite(limit) ? limit : 15, exclude)
  if (!result) return Response.json({ error: 'PLAYLIST_NOT_FOUND' }, { status: 404 })
  return Response.json(result, { headers: { 'cache-control': 'no-store' } })
}
