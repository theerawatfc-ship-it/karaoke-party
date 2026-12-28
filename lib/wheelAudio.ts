/**
 * Synthesized Web Audio sound effects and upbeat game-show spin music
 * for SingerWheel and PrizeWheel (zero external audio files, zero latency).
 */
export function createWheelAudio(variant: 'singer' | 'prize' = 'singer', initialVolume = 0.8) {
  let ctx: AudioContext | null = null
  let musicTimer: ReturnType<typeof setInterval> | null = null
  let masterMusic: GainNode | null = null
  let noiseBuf: AudioBuffer | null = null
  let volume = Math.max(0, Math.min(1, initialVolume))

  const getCtx = () => {
    if (!ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (AC) ctx = new AC()
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume()
    return ctx
  }

  const getNoise = (c: AudioContext) => {
    if (noiseBuf) return noiseBuf
    const len = Math.floor(c.sampleRate * 0.08)
    const buf = c.createBuffer(1, len, c.sampleRate)
    const ch = buf.getChannelData(0)
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1
    noiseBuf = buf
    return buf
  }

  const stopMusic = () => {
    if (musicTimer !== null) {
      clearInterval(musicTimer)
      musicTimer = null
    }
    if (masterMusic && ctx) {
      const g = masterMusic
      const now = ctx.currentTime
      try {
        g.gain.cancelScheduledValues(now)
        g.gain.setValueAtTime(g.gain.value, now)
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)
      } catch { /* ignore */ }
      masterMusic = null
    }
  }

  const startMusic = () => {
    stopMusic()
    const c = getCtx()
    if (!c) return

    const master = c.createGain()
    master.gain.setValueAtTime(0.001, c.currentTime)
    master.gain.linearRampToValueAtTime(0.28 * volume, c.currentTime + 0.12)
    master.connect(c.destination)
    masterMusic = master

    // Bright major-pentatonic game-show melody (singer in C major, prize in D major)
    const shift = variant === 'prize' ? Math.pow(2, 2 / 12) : 1
    const leadNotes = [
      523.25, 659.25, 783.99, 880.0, 1046.5, 880.0, 783.99, 659.25,
      587.33, 783.99, 880.0, 1046.5, 1174.66, 1046.5, 880.0, 783.99,
    ]
    const bassNotes = [130.81, 196.0, 146.83, 196.0] // C3, G3, D3, G3
    let step = 0

    const playStep = () => {
      if (!ctx || !masterMusic) return
      const now = ctx.currentTime
      const hz = leadNotes[step % leadNotes.length]! * shift

      // Marimba / bell lead tone
      const osc = ctx.createOscillator()
      const osc2 = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc2.type = 'sine'
      osc.frequency.setValueAtTime(hz, now)
      osc2.frequency.setValueAtTime(hz * 2, now)
      gain.gain.setValueAtTime(0.28, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17)
      osc.connect(gain)
      const hiGain = ctx.createGain()
      hiGain.gain.value = 0.25
      osc2.connect(hiGain).connect(gain)
      gain.connect(masterMusic)
      osc.start(now)
      osc2.start(now)
      osc.stop(now + 0.18)
      osc2.stop(now + 0.18)

      // Bouncy bass on every 2nd step
      if (step % 2 === 0) {
        const bHz = bassNotes[Math.floor(step / 4) % bassNotes.length]! * shift
        const bOsc = ctx.createOscillator()
        const bGain = ctx.createGain()
        bOsc.type = 'sine'
        bOsc.frequency.setValueAtTime(bHz, now)
        bGain.gain.setValueAtTime(0.32, now)
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22)
        bOsc.connect(bGain).connect(masterMusic)
        bOsc.start(now)
        bOsc.stop(now + 0.24)
      }

      // Crisp shaker / hi-hat on off-beats
      if (step % 2 === 1) {
        const src = ctx.createBufferSource()
        src.buffer = getNoise(ctx)
        const hp = ctx.createBiquadFilter()
        hp.type = 'highpass'
        hp.frequency.value = 5500
        const sGain = ctx.createGain()
        sGain.gain.setValueAtTime(0.11, now)
        sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045)
        src.connect(hp).connect(sGain).connect(masterMusic)
        src.start(now)
        src.stop(now + 0.05)
      }

      step++
    }

    playStep()
    musicTimer = setInterval(playStep, 185) // ~162 BPM eighth-note groove
  }

  const setVolume = (v: number) => {
    volume = Math.max(0, Math.min(1, v))
    if (masterMusic && ctx) {
      try { masterMusic.gain.setTargetAtTime(0.28 * volume, ctx.currentTime, 0.04) } catch { /* ignore */ }
    }
  }

  return {
    startMusic,
    stopMusic,
    setVolume,
    tick() {
      const c = getCtx()
      if (!c || volume <= 0) return
      const now = c.currentTime
      const osc = c.createOscillator()
      const gain = c.createGain()
      osc.type = 'triangle'
      const base = variant === 'prize' ? 1060 : 980
      osc.frequency.setValueAtTime(base, now)
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.03)
      gain.gain.setValueAtTime(0.2 * volume, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.034)
      osc.connect(gain).connect(c.destination)
      osc.start(now)
      osc.stop(now + 0.04)
    },
    win() {
      stopMusic()
      const c = getCtx()
      if (!c || volume <= 0) return
      const now = c.currentTime
      const notes = variant === 'prize'
        ? [587.33, 739.99, 880, 1174.66] // D5, F#5, A5, D6
        : [523.25, 659.25, 783.99, 1046.5] // C5, E5, G5, C6
      notes.forEach((hz, i) => {
        const osc = c.createOscillator()
        const gain = c.createGain()
        osc.type = 'triangle'
        const t = now + i * 0.085
        osc.frequency.setValueAtTime(hz, t)
        gain.gain.setValueAtTime(0.3 * volume, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6)
        osc.connect(gain).connect(c.destination)
        osc.start(t)
        osc.stop(t + 0.65)
      })
    },
  }
}
