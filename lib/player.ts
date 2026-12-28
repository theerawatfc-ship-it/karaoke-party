'use client'

type YtPlayer = {
  loadVideoById(o: { videoId: string; startSeconds?: number }): void
  playVideo(): void; pauseVideo(): void; stopVideo(): void; seekTo(s: number, ahead: boolean): void
  getCurrentTime(): number; getDuration(): number; getPlayerState(): number; destroy(): void
  unloadModule?(name: string): void; mute(): void; unMute(): void; setPlaybackRate(r: number): void; setVolume?(v: number): void
}
type YtApi = { Player: new (el: HTMLElement, o: Record<string, unknown>) => YtPlayer }
type YtWindow = Window & { YT?: YtApi; onYouTubeIframeAPIReady?: () => void }

export const PLAYING = 1
export const PAUSED = 2
export const BUFFERING = 3

let api: Promise<YtApi> | null = null, tries = 0
function loadApi(): Promise<YtApi> {
  return (api ??= new Promise((resolve, reject) => {
    const w = window as YtWindow
    if (w.YT?.Player) return resolve(w.YT)
    w.YT = undefined                                     // half of an earlier try would keep YouTube from fetching the rest again
    w.onYouTubeIframeAPIReady = () => { if (w.YT) resolve(w.YT) }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api' + (tries ? `?try=${tries}` : '')      // the same address again would only wait for the one that hangs
    tries++
    s.onerror = () => { api = null; s.remove(); reject(new Error('youtube')) }
    document.head.append(s)
  }))
}

type Hears = { ended(): void; playing(): void; halted(): void; refused(): void; offline(): void; ready?(): void }
/** A phone on a slow line needs ten to fifteen seconds for YouTube's player the first time. After three times that it is not coming. */
const SLOW = 45_000, REST = 3000

/** One YouTube player that lives as long as its page. Commands given before it is ready are kept. A `silent` one may start without a click. */
export class Player {
  private yt: YtPlayer | null = null
  private wanted: { video: string; at: number; paused: boolean } | null = null
  private dead = false
  private rate = 1
  private vol = 100
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(private readonly host: HTMLElement, private readonly on: Hears, private silent = false) { this.fetch(silent) }

  /** The player may fail to arrive, or never finish arriving. Says so, clears up and tries again, until it works. */
  private fetch(mute: boolean) {
    const slot = document.createElement('div')           // YouTube swaps this element for its iframe, so React must not own it
    this.host.replaceChildren(slot)
    let over = false, code = false
    const again = () => {
      if (over || this.dead) return
      over = true; clearTimeout(this.timer)
      this.on.offline()
      this.timer = setTimeout(() => this.fetch(mute), REST)
    }
    this.timer = setTimeout(() => { if (!code) api = null; again() }, SLOW)
    loadApi().then((YT) => {
      code = true
      if (over || this.dead) return
      const p = new YT.Player(slot, {
        width: '100%', height: '100%', playerVars: { controls: 0, rel: 0, playsinline: 1, iv_load_policy: 3, ...(mute && { mute: 1 }) },
        events: {
          onReady: () => {
            if (over || this.dead) return
            clearTimeout(this.timer); this.yt = p; this.rate = 1
            if (mute) this.sound(!this.silent)
            this.yt.setVolume?.(this.vol)
            this.on.ready?.()
            const w = this.wanted; if (w) this.load(w.video, w.at, w.paused)
          },
          onStateChange: (e: { data: number }) => { if (e.data === 0) this.on.ended(); if (e.data === PLAYING) {
            p.unloadModule?.('captions')                   // machine-made captions would sit on top of the clip's own lyrics
            this.on.playing()
          }
          if (e.data === 2) this.on.halted() },
          onError: () => this.on.refused(),
        },
      })
    }).catch(again)
  }

  load(video: string, at = 0, paused = false) {
    this.wanted = { video, at, paused }
    if (!this.yt) return
    this.yt.loadVideoById({ videoId: video, startSeconds: at })
    if (paused) this.yt.pauseVideo()
  }
  play() { if (this.wanted) this.wanted.paused = false; this.yt?.playVideo() }
  pause() { if (this.wanted) this.wanted.paused = true; this.yt?.pauseVideo() }
  sound(on: boolean) { this.silent = !on; if (on) this.yt?.unMute(); else this.yt?.mute() }
  setVolume(v: number) {
    this.vol = Math.max(0, Math.min(100, Math.round(v)))
    this.yt?.setVolume?.(this.vol)
    if (this.vol === 0) this.yt?.mute()
    else if (!this.silent) this.yt?.unMute()
  }
  speed(r: number) { if (r !== this.rate) { this.rate = r; this.yt?.setPlaybackRate(r) } }
  seek(s: number) { if (this.wanted) this.wanted.at = s; this.yt?.seekTo(s, true) }
  stop() { this.wanted = null; this.yt?.stopVideo() }
  get time() { return this.yt?.getCurrentTime?.() ?? 0 }
  get length() { return this.yt?.getDuration?.() ?? 0 }
  get state() { return this.yt?.getPlayerState?.() ?? -1 }
  get ready() { return this.yt !== null }
  destroy() { this.dead = true; clearTimeout(this.timer); this.yt?.destroy(); this.yt = null }
}
