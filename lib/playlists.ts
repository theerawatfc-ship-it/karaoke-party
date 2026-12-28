import catalog from '@/data/songs.json'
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

type CatalogSong = (typeof catalog)[number]

type Rule = {
  id: string
  name: string
  line: string
  icon: PlaylistIcon
  genres?: string[]
  artists?: string[]
  any?: boolean
}

const RULES: Rule[] = [
  {
    id: 'party',
    name: 'สนุกสุดเหวี่ยง งานเลี้ยงสังสรรค์',
    line: 'เพลงจังหวะคึกคัก ร้องตามง่าย เปิดคลอในงานเลี้ยงได้ตลอดคืน',
    icon: 'party',
    genres: ['ปีใหม่'],
    artists: [
      'เบิร์ด ธงไชย', 'เจ เจตริน', 'มอส ปฏิภาณ', 'คริสติน่า อากีล่าร์', 'ไอซ์ ศรัณยู',
      'บี้ สุกฤษฏิ์', 'หญิงลี ศรีจุมพล', 'PARADOX', 'แคทรียา อิงลิช', 'ไชน่า ดอลส์',
      'โจอี้ บอย', 'ทาทา ยัง', 'ติ๊นา', 'แกรนด์', 'ฮั่น', 'เป๊ก ผลิตโชค', 'กอล์ฟ ไมค์',
    ],
  },
  {
    id: 'lukthung',
    name: 'ลูกทุ่งม่วนซื่น ขวัญใจมหาชน',
    line: 'รวมลูกทุ่งฮิตตลอดกาล ฟังเพลินทุกวัย เปิดในวงรับรองม่วน',
    icon: 'lukthung',
    genres: ['ลูกทุ่ง'],
    artists: [
      'ต่าย อรทัย', 'ไมค์ ภิรมย์พร', 'ไผ่ พงศธร', 'มนต์แคน แก่นคูน', 'ก๊อท จักรพันธ์',
      'ศิริพร อำไพพงษ์', 'ตั๊กแตน ชลดา', 'เปาวลี พรพิมล', 'ข้าวทิพย์ ธิดาดิน', 'เบียร์ พร้อมพงษ์',
      'พี สะเดิด', 'ศร สินชัย', 'เสถียร ทำมือ', 'แช่ม แช่มรัมย์', 'เอิร์น สุรัตน์ติกานต์', 'ไหมไทย ใจตะวัน',
      'จา สิงห์ชัย', 'ลำเพลิน วงศกร', 'ตรี ชัยณรงค์', 'หญิงลี ศรีจุมพล',
    ],
  },
  {
    id: 'rock',
    name: 'ร็อกฮิตระดับตำนาน',
    line: 'รวมเพลงร็อกไทยสุดมันส์ ยุค 90s จนถึงปัจจุบัน',
    icon: 'rock',
    genres: ['ร็อก'],
    artists: [
      'bodyslam', 'POTATO', 'CLASH', 'LOSO', 'Silly Fools', 'Big Ass', 'COCKTAIL',
      'อัสนี วสันต์', 'PARADOX', 'KALA', 'LABANOON', 'Retrospect', 'Sweet Mullet',
      'Three Man Down', 'Tilly Birds', 'PAPER PLANES', 'AB Normal', 'FLY', 'Pancake',
      'LOMOSONIC', 'ZEAL', 'SO COOL', 'INSTINCT', 'KLEAR',
    ],
  },
  {
    id: 'chill',
    name: 'ฟังสบาย ชิลล์ ๆ พักผ่อน',
    line: 'เพลงป๊อปอะคูสติก ฟังเพลิน สบายหู เหมาะเปิดคลอเบา ๆ',
    icon: 'chill',
    genres: ['ป๊อป'],
    artists: [
      'LULA', 'พลพล', 'โรส ศิรินทิพย์', 'อะตอม ชนกันต์', 'ป๊อบ ปองกูล', 'โบ สุนิตา',
      'นิโคล เทริโอ', 'แพรว คณิตกุล', 'เจี๊ยบ วรรธนา', 'เบล สุพล', 'ลุลา',
      'เต้ วิทย์สรัช', 'ลุลา', 'THE BOTTOM BLUES', 'กบ เสาวนิตย์',
    ],
  },
  {
    id: 'diva',
    name: 'พลังเสียง ซึ้งกินใจ',
    line: 'เพลงช้าความหมายดี เสียงร้องทรงพลัง ฟังเมื่อไรก็อิน',
    icon: 'diva',
    artists: [
      'นิว จิ๋ว', 'อ๊อฟ ปองศักดิ์', 'ปนัดดา เรืองวุฒิ', 'นันทิดา แก้วบัวสาย', 'ใหม่ เจริญปุระ',
      'นัท มีเรีย', 'พั้นช์ วรกาญจน์', 'แก้ม วิชญาณี', 'ดา เอ็นโดรฟิน', 'มาลีวัลย์',
      'แอม เสาวลักษณ์', 'มาช่า', 'ปาล์มมี่', 'สุนิตา', 'ศรัณย่า',
    ],
  },
  {
    id: 'retro',
    name: 'ย้อนวันวาน ยุค 90s–2000s',
    line: 'เพลงดังในความทรงจำ ขึ้นอินโทรเมื่อไรทุกคนร้องตามได้ทันที',
    icon: 'retro',
    artists: [
      'เบิร์ด ธงไชย', 'อัสนี วสันต์', 'ใหม่ เจริญปุระ', 'คริสติน่า อากีล่าร์', 'เจ เจตริน',
      'มอส ปฏิภาณ', 'ทาทา ยัง', 'โบ สุนิตา', 'นิโคล เทริโอ', 'นัท มีเรีย',
      'นันทิดา แก้วบัวสาย', 'LOSO', 'FLY', 'Silly Fools', 'แอม เสาวลักษณ์', 'ไมโคร',
    ],
  },
  {
    id: 'newgen',
    name: 'ฮิตยุคใหม่ ฟังเพลินทุกวัย',
    line: 'รวมเพลงฮิตติดชาร์ต ศิลปินรุ่นใหม่ ฟังได้ไม่มีเบื่อ',
    icon: 'newgen',
    artists: [
      'Three Man Down', 'Tilly Birds', 'PAPER PLANES', 'COCKTAIL', 'MEYOU',
      'GETSUNOVA', 'KLEAR', 'LOMOSONIC', 'NUM KALA', 'เป๊ก ผลิตโชค',
      'อะตอม ชนกันต์', 'ป๊อบ ปองกูล', 'มนต์แคน แก่นคูน', 'เบียร์ พร้อมพงษ์', 'ลำเพลิน วงศกร',
    ],
  },
  {
    id: 'mix',
    name: 'รวมฮิตสุ่มอัตโนมัติ',
    line: 'คัดสรรและสุ่มรวมเพลงดังทุกแนวจากคลังกว่า 8,000 เพลง ฟังยาวไม่ซ้ำ',
    icon: 'mix',
    any: true,
  },
]

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()

const pools = new Map<string, CatalogSong[]>()

function getPool(rule: Rule): CatalogSong[] {
  const cached = pools.get(rule.id)
  if (cached) return cached
  if (rule.any) {
    pools.set(rule.id, catalog)
    return catalog
  }
  const genreSet = new Set(rule.genres ?? [])
  const artistKeys = (rule.artists ?? []).map(norm)
  const matched = catalog.filter((s) => {
    if (s.genre && genreSet.has(s.genre)) return true
    const a = norm(s.artist)
    return artistKeys.some((k) => a.includes(k))
  })
  pools.set(rule.id, matched)
  return matched
}

function toPick(s: CatalogSong): Pick {
  return { video: s.id, title: s.title, artist: s.artist, lead: s.lead }
}

/** Fisher-Yates shuffle returning up to `limit` items without mutating the source pool. */
function sample(pool: CatalogSong[], limit: number, exclude: Set<string>): Pick[] {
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
