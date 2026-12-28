import catalog from '@/data/listen-songs.json'
import type { Pick } from './pick'

export type PlaylistIcon = 'party' | 'lukthung' | 'rock' | 'chill' | 'diva' | 'retro' | 'newgen' | 'mix'

export type PlaylistSummary = {
  id: string
  name: string
  line: string
  icon: PlaylistIcon
  count: number
  thumbs: string[]
}

type ListenSong = (typeof catalog)[number]

type Rule = {
  id: string
  name: string
  line: string
  icon: PlaylistIcon
  tags?: string[]
  any?: boolean
}

const RULES: Rule[] = [
  {
    id: 'mix',
    name: 'รวมฮิตเปิดฟังยาว ๆ ทุกแนว',
    line: 'เพลงต้นฉบับมีเสียงร้อง คัดสรรจากค่ายเพลงชั้นนำ ฟังต่อเนื่องไม่ซ้ำ',
    icon: 'mix',
    any: true,
  },
  {
    id: 'chill',
    name: 'ฟังสบาย ชิลล์ ๆ อินดี้ป๊อป',
    line: 'เพลงป๊อปฟังเพลิน สบายหู เหมาะเปิดคลอพักผ่อนหรือนั่งคุยกัน',
    icon: 'chill',
    tags: ['whattheduck', 'boxx', 'loveis'],
  },
  {
    id: 'lukthung',
    name: 'ลูกทุ่งม่วนซื่น ขวัญใจมหาชน',
    line: 'เพลงลูกทุ่งต้นฉบับจากแกรมมี่ โกลด์ ฟังเพลินทุกวัย',
    icon: 'lukthung',
    tags: ['grammygold'],
  },
  {
    id: 'rock',
    name: 'ร็อกฮิตสุดมันส์',
    line: 'รวมเพลงร็อกต้นฉบับจากค่าย Genierock ปลุกบรรยากาศให้คึกคัก',
    icon: 'rock',
    tags: ['genierock'],
  },
  {
    id: 'newgen',
    name: 'ฮิตยุคใหม่ ศิลปินรุ่นใหม่',
    line: 'เพลงยอดนิยมจาก GeneLab, BOXX MUSIC และ XOXO ฟังได้ไม่มีเบื่อ',
    icon: 'newgen',
    tags: ['genelab', 'boxx', 'xoxo'],
  },
  {
    id: 'groove',
    name: 'ป๊อปกรูฟ ฟังเพลินทุกช่วงเวลา',
    line: 'เพลงป๊อป โซล และกรูฟเพราะ ๆ จาก Spicydisc และ LOVEiS',
    icon: 'diva',
    tags: ['spicydisc', 'loveis'],
  },
  {
    id: 'party',
    name: 'เปิดคลอในงานเลี้ยงสังสรรค์',
    line: 'รวมเพลงสนุก ฟังง่าย จาก GMM, Grammy Gold และ Spicydisc',
    icon: 'party',
    tags: ['gmm', 'grammygold', 'spicydisc', 'xoxo'],
  },
  {
    id: 'band',
    name: 'รวมวงดนตรีขวัญใจมหาชน',
    line: 'เพลงเต็มวงสุดเข้มข้นจาก Genierock และ GeneLab ฟังต่อเนื่องจุใจ',
    icon: 'retro',
    tags: ['genierock', 'genelab'],
  },
]

const pools = new Map<string, ListenSong[]>()

function getPool(rule: Rule): ListenSong[] {
  const cached = pools.get(rule.id)
  if (cached) return cached
  if (rule.any) {
    pools.set(rule.id, catalog)
    return catalog
  }
  const tagSet = new Set(rule.tags ?? [])
  const matched = catalog.filter((s) => tagSet.has(s.tag))
  pools.set(rule.id, matched)
  return matched
}

function toPick(s: ListenSong): Pick {
  return { video: s.id, title: s.title, artist: s.artist, lead: s.lead }
}

/** Fisher-Yates shuffle returning up to `limit` items without mutating the source pool. */
function sample(pool: ListenSong[], limit: number, exclude: Set<string>): Pick[] {
  const candidates = exclude.size ? pool.filter((s) => !exclude.has(s.id)) : pool
  const arr = (candidates.length ? candidates : pool).slice()
  const n = Math.min(limit, arr.length)
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(Math.random() * (arr.length - i))
    const a = arr[i], b = arr[j]
    if (a && b) {
      arr[i] = b
      arr[j] = a
    }
  }
  return arr.slice(0, n).map(toPick)
}

export function listPlaylists(): PlaylistSummary[] {
  return RULES.map((rule) => {
    const pool = getPool(rule)
    const step = Math.max(1, Math.floor(pool.length / 4))
    const thumbs = [0, 1, 2].map((i) => pool[(i * step) % pool.length]?.id).filter(Boolean) as string[]
    return { id: rule.id, name: rule.name, line: rule.line, icon: rule.icon, count: pool.length, thumbs }
  })
}

export function pickFromPlaylist(id: string, limit = 15, excludeIds: string[] = []): { playlist: PlaylistSummary; songs: Pick[] } | null {
  const rule = RULES.find((r) => r.id === id)
  if (!rule) return null
  const pool = getPool(rule)
  const summary = listPlaylists().find((p) => p.id === id)!
  const songs = sample(pool, Math.max(1, Math.min(50, limit)), new Set(excludeIds))
  return { playlist: summary, songs }
}
