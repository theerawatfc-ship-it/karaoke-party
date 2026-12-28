// Fetches official non-karaoke (full-vocal) Thai songs into data/listen-songs.json
// from official music label YouTube channels using playlistItems + videos (2 units per 50 clips).
//
//   node --env-file=.env.local scripts/add-listen-songs.mjs
import { writeFileSync } from 'node:fs'
import { parseTitle } from '../lib/title.ts'

if (!process.env.YOUTUBE_API_KEY) {
  console.error('YOUTUBE_API_KEY is empty. Run: node --env-file=.env.local scripts/add-listen-songs.mjs')
  process.exit(1)
}

const CHANNELS = [
  { handle: '@gmmgrammy', tag: 'gmm', maxPages: 12 },
  { handle: '@gmmmusic', tag: 'gmm', maxPages: 8 },
  { handle: '@genierock', tag: 'genierock', maxPages: 12 },
  { handle: '@GRAMMYGOLDOFFICIAL', tag: 'grammygold', maxPages: 14 },
  { handle: '@OfficialWhiteMusic', tag: 'whitemusic', maxPages: 10 },
  { handle: '@GeneLab', tag: 'genelab', maxPages: 10 },
  { handle: '@Whattheduckmusic', tag: 'whattheduck', maxPages: 10 },
  { handle: '@LOVEiS', tag: 'loveis', maxPages: 10 },
  { handle: '@Spicydisc', tag: 'spicydisc', maxPages: 8 },
  { handle: '@BoxxMusicOfficial', tag: 'boxx', maxPages: 8 },
  { handle: '@SmallroomBangkok', tag: 'smallroom', maxPages: 8 },
  { handle: '@RSFRIENDS', tag: 'rs', maxPages: 10 },
  { handle: '@XOXOEntertainment', tag: 'xoxo', maxPages: 6 },
]

const EXCLUDE = /คาราโอเกะ|karaoke|instrumental|backing\s*track|minus\s*one|no\s*vocal|teaser|trailer|spot|behind|making\s*of|reaction|interview|podcast|vlog|scoop|highlight|episode|ep\.\s*\d|รวมเพลง|long\s*play|non\s*stop|medley|เมดเล่ย์|playlist|ชั่วโมง|shorts|ver\.\s*ดนตรี|ดนตรีอย่างเดียว|ตัดเสียงร้อง|เฉพาะดนตรี|ตัวอย่าง/i
const INCLUDE_HINT = /official\s*(mv|music\s*video|audio|lyric|visualizer)|\[official|【official|\|\s*official| - /i

async function youtube(what, params) {
  const u = new URL('https://www.googleapis.com/youtube/v3/' + what)
  u.search = new URLSearchParams({ ...params, key: process.env.YOUTUBE_API_KEY })
  const r = await fetch(u, { signal: AbortSignal.timeout(20_000) })
  const b = await r.json()
  if (!r.ok) {
    throw new Error(`YouTube ${what}: ${b.error?.errors?.[0]?.reason ?? r.status} - ${String(b.error?.message).replace(/<[^>]*>/g, '')}`)
  }
  return b
}

const minutes = (iso) => {
  const m = iso.match(/^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/) ?? []
  return Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) + Number(m[4] ?? 0) / 60
}

const same = (s) => (s.title + '|' + s.artist).toLowerCase().replace(/[\s.]+/g, '')

const songs = new Map()
const known = new Set()

for (const ch of CHANNELS) {
  let uploads = ''
  let chTitle = ch.handle
  try {
    const res = await youtube('channels', { part: 'contentDetails,snippet', forHandle: ch.handle })
    const item = res.items?.[0]
    if (!item) { console.log('Skip (not found):', ch.handle); continue }
    uploads = item.contentDetails?.relatedPlaylists?.uploads ?? ''
    chTitle = item.snippet?.title ?? ch.handle
  } catch (e) {
    console.log('Skip error:', ch.handle, e.message)
    continue
  }
  if (!uploads) continue

  let page = ''
  let kept = 0
  for (let p = 0; p < ch.maxPages; p++) {
    const list = await youtube('playlistItems', {
      part: 'snippet',
      maxResults: '50',
      playlistId: uploads,
      ...(page && { pageToken: page }),
    })
    const candidates = (list.items ?? []).filter(({ snippet: s }) => {
      if (!s?.title || EXCLUDE.test(s.title)) return false
      return INCLUDE_HINT.test(s.title)
    })
    if (candidates.length) {
      const ids = candidates.map((i) => i.snippet.resourceId.videoId).join(',')
      const { items } = await youtube('videos', { part: 'status,contentDetails', maxResults: '50', id: ids })
      const facts = new Map((items ?? []).map((v) => [v.id, v]))
      for (const { snippet: s } of candidates) {
        const id = s.resourceId.videoId
        if (songs.has(id)) continue
        const v = facts.get(id)
        const where = v?.contentDetails?.regionRestriction
        const dur = v?.contentDetails?.duration ? minutes(v.contentDetails.duration) : 0
        if (!v?.status?.embeddable || v.status.privacyStatus !== 'public') continue
        if (where?.blocked?.includes('TH') || (where?.allowed && !where.allowed.includes('TH'))) continue
        if (dur < 2.2 || dur > 7.5) continue
        const parsed = parseTitle(s.title, chTitle)
        if (!parsed.title || parsed.title.length < 2 || EXCLUDE.test(parsed.title)) continue
        const key = same(parsed)
        if (known.has(key)) continue
        known.add(key)
        songs.set(id, { id, title: parsed.title, artist: parsed.artist || chTitle, lead: 0, tag: ch.tag })
        kept++
      }
    }
    page = list.nextPageToken ?? ''
    if (!page) break
  }
  console.log(`${ch.handle} (${chTitle}): +${kept} songs`)
}

const out = [...songs.values()].sort((a, b) => a.title.localeCompare(b.title, 'th') || a.artist.localeCompare(b.artist, 'th') || (a.id < b.id ? -1 : 1))
const file = new URL('../data/listen-songs.json', import.meta.url)
writeFileSync(file, '[\n' + out.map((s) => '  ' + JSON.stringify(s)).join(',\n') + '\n]\n')
console.log(`Total non-karaoke listening songs saved: ${out.length}`)
