// WebAudio 实时合成，零音频文件。
export class Sfx {
  constructor() {
    this.ctx = null
    this.on = true
    this.scrubGain = null
  }

  ensure() {
    if (this.ctx) return this.ctx
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    this.ctx = new AC()
    const c = this.ctx
    // 底噪：低频嗡鸣
    this.hum = c.createGain()
    this.hum.gain.value = 0.012
    this.hum.connect(c.destination)
    const osc = c.createOscillator()
    osc.type = 'sine'; osc.frequency.value = 58
    osc.connect(this.hum); osc.start()
    const osc2 = c.createOscillator()
    osc2.type = 'sine'; osc2.frequency.value = 116.5
    const g2 = c.createGain(); g2.gain.value = 0.3
    osc2.connect(g2); g2.connect(this.hum); osc2.start()
    // 刷显影：带通白噪声，音量随速度
    const len = Math.floor(c.sampleRate * 2)
    const buf = c.createBuffer(1, len, c.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    this.noise = buf
    const src = c.createBufferSource()
    src.buffer = buf; src.loop = true
    const bp = c.createBiquadFilter()
    bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.8
    const sg = c.createGain(); sg.gain.value = 0
    src.connect(bp); bp.connect(sg); sg.connect(c.destination)
    src.start()
    this.scrubGain = sg
    this.scrubFilter = bp
    return c
  }

  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume() }

  setEnabled(on) {
    this.on = on
    if (this.ctx) this.hum.gain.value = on ? 0.012 : 0
    if (!on && this.scrubGain) this.scrubGain.gain.value = 0
  }

  // speed 0..1
  scrub(speed) {
    if (!this.on || !this.scrubGain) return
    const target = Math.min(0.16, speed * 0.22)
    this.scrubGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05)
    if (this.scrubFilter) {
      this.scrubFilter.frequency.setTargetAtTime(900 + speed * 2600, this.ctx.currentTime, 0.06)
    }
  }

  scrubStop() {
    if (this.scrubGain) this.scrubGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08)
  }

  _bell(freq, when, dur, type = 'triangle', vol = 0.14) {
    const c = this.ctx
    const o = c.createOscillator()
    o.type = type; o.frequency.value = freq
    const g = c.createGain()
    g.gain.setValueAtTime(0, when)
    g.gain.linearRampToValueAtTime(vol, when + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0008, when + dur)
    o.connect(g); g.connect(c.destination)
    o.start(when); o.stop(when + dur + 0.05)
  }

  correct(streak) {
    if (!this.on) return
    const c = this.ensure(); if (!c) return
    const t0 = c.currentTime
    const base = 523.25 * Math.pow(2, Math.min(streak, 8) / 12)
    this._bell(base, t0, 0.9)
    this._bell(base * 1.5, t0 + 0.06, 0.7, 'sine', 0.08)
  }

  wrong() {
    if (!this.on) return
    const c = this.ensure(); if (!c) return
    const t0 = c.currentTime
    const o = c.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(150, t0)
    o.frequency.exponentialRampToValueAtTime(58, t0 + 0.24)
    const g = c.createGain()
    g.gain.setValueAtTime(0.20, t0)
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28)
    o.connect(g); g.connect(c.destination)
    o.start(t0); o.stop(t0 + 0.3)
  }

  flash() {
    if (!this.on) return
    const c = this.ensure(); if (!c) return
    const t0 = c.currentTime
    const src = c.createBufferSource()
    src.buffer = this.noise
    const g = c.createGain()
    g.gain.setValueAtTime(0.22, t0)
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22)
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1200
    src.connect(hp); hp.connect(g); g.connect(c.destination)
    src.start(t0); src.stop(t0 + 0.25)
  }

  tick() {
    if (!this.on) return
    const c = this.ensure(); if (!c) return
    this._bell(2200, c.currentTime, 0.05, 'square', 0.03)
  }

  // 显影扣分：一声短促下滑的提示音，越擦越低
  drain(f) {
    if (!this.on) return
    const c = this.ensure(); if (!c) return
    const t0 = c.currentTime
    const o = c.createOscillator()
    o.type = 'triangle'
    const hi = 520 + 380 * Math.max(0, Math.min(1, f))
    o.frequency.setValueAtTime(hi, t0)
    o.frequency.exponentialRampToValueAtTime(Math.max(120, hi * 0.72), t0 + 0.07)
    const g = c.createGain()
    g.gain.setValueAtTime(0.055, t0)
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.09)
    o.connect(g); g.connect(c.destination)
    o.start(t0); o.stop(t0 + 0.1)
  }

  // 快门：一记高频咔 + 一记低频冲击
  shutter() {
    if (!this.on) return
    const c = this.ensure(); if (!c) return
    const t0 = c.currentTime
    const src = c.createBufferSource()
    src.buffer = this.noise
    const hp = c.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 2400
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(0.20, t0 + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.085)
    src.connect(hp); hp.connect(g); g.connect(c.destination)
    src.start(t0); src.stop(t0 + 0.12)

    const osc = c.createOscillator()
    osc.type = 'square'
    osc.frequency.setValueAtTime(190, t0)
    osc.frequency.exponentialRampToValueAtTime(90, t0 + 0.05)
    const g2 = c.createGain()
    g2.gain.setValueAtTime(0.0001, t0)
    g2.gain.exponentialRampToValueAtTime(0.09, t0 + 0.005)
    g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07)
    osc.connect(g2); g2.connect(c.destination)
    osc.start(t0); osc.stop(t0 + 0.09)
  }

  // 倒药水：一段下滑的带通噪声
  pour() {
    if (!this.on) return
    const c = this.ensure(); if (!c) return
    const t0 = c.currentTime
    const src = c.createBufferSource()
    src.buffer = this.noise
    const bp = c.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 1.1
    bp.frequency.setValueAtTime(950, t0)
    bp.frequency.exponentialRampToValueAtTime(300, t0 + 0.5)
    const g = c.createGain()
    g.gain.setValueAtTime(0.001, t0)
    g.gain.linearRampToValueAtTime(0.13, t0 + 0.07)
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.55)
    src.connect(bp); bp.connect(g); g.connect(c.destination)
    src.start(t0); src.stop(t0 + 0.6)
  }

  // 按钮：厚实的木头"咚"
  thud(freq = 220) {
    if (!this.on) return
    const c = this.ensure(); if (!c) return
    const t0 = c.currentTime
    const o = c.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(freq, t0)
    o.frequency.exponentialRampToValueAtTime(freq * 0.6, t0 + 0.09)
    const g = c.createGain()
    g.gain.setValueAtTime(0.12, t0)
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12)
    o.connect(g); g.connect(c.destination)
    o.start(t0); o.stop(t0 + 0.14)
  }
}
