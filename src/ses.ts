// Araç Modu ses efektleri (02.12.2026). Dosya yok: hepsi Web Audio ile anlık üretilir (lisans derdi yok, uygulama boyutu artmaz).
// Zamanlar animasyonlarla (styles.css: gg-*, yg-*) eşleşir. Kapatma: Araç Modu üst çubuğundaki hoparlör düğmesi.

const ANAHTAR = 'alfaeta-ses'
export const sesAcik = () => { try { return localStorage.getItem(ANAHTAR) !== 'kapali' } catch { return true } }
export const sesEsitle = (acik: boolean) => { try { localStorage.setItem(ANAHTAR, acik ? 'acik' : 'kapali') } catch { /* yok */ } }
export const sesAyarla = (acik: boolean) => {
  sesEsitle(acik)
  try { dispatchEvent(new Event('alfaeta-tercih-degisti')) } catch { /* */ }
}

let ctx: AudioContext | null = null
let ana: GainNode | null = null
const aktif = new Set<AudioScheduledSourceNode>()
function baglam() {
  if (!sesAcik()) return null
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!C) return null
    ctx = new C(); ana = ctx.createGain(); ana.gain.value = 0.55
    const sik = ctx.createDynamicsCompressor(); ana.connect(sik); sik.connect(ctx.destination)
  }
  if (ana) { ana.gain.cancelScheduledValues(ctx.currentTime); ana.gain.setValueAtTime(0.55, ctx.currentTime) }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}
const kaydet = <T extends AudioScheduledSourceNode>(n: T) => { aktif.add(n); n.onended = () => aktif.delete(n); return n }
/** Çalan tüm sesleri keser (animasyon atlanınca ya da ses kapatılınca) */
export function sesDurdur() {
  aktif.forEach((n) => { try { n.stop() } catch { /* zaten bitti */ } }); aktif.clear()
  if (ctx && ana) {
    const t = ctx.currentTime
    ana.gain.cancelScheduledValues(t)
    ana.gain.setTargetAtTime(0, t, 0.003)
  }
}

function gurultu(c: AudioContext, sure: number) {
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * sure), c.sampleRate), d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const n = kaydet(c.createBufferSource()); n.buffer = b; return n
}
/** Ses zarfı. birak verilirse ses sonuna kadar tepe seviyede tutulur, son `birak` saniyede söner. */
function zarf(c: AudioContext, t: number, tepe: number, atak: number, sure: number, cikis: AudioNode = ana!, birak?: number) {
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(tepe, t + atak)
  if (birak !== undefined) g.gain.setValueAtTime(tepe, Math.max(t + atak, t + sure - birak))
  g.gain.exponentialRampToValueAtTime(0.0001, t + sure); g.connect(cikis); return g
}
function ton(c: AudioContext, t: number, frekans: number, sure: number, tur: OscillatorType = 'sine', ses = 0.3, atak = 0.005) {
  const o = kaydet(c.createOscillator()); o.type = tur; o.frequency.value = frekans
  o.connect(zarf(c, t, ses, atak, sure)); o.start(t); o.stop(t + sure + 0.02); return o
}
/** Metal çarpma / alet tıkırtısı */
function tik(c: AudioContext, t: number, frekans = 2400, ses = 0.25) {
  const n = gurultu(c, 0.12), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = frekans; f.Q.value = 8
  n.connect(f); f.connect(zarf(c, t, ses, 0.002, 0.11)); n.start(t)
  ton(c, t, frekans * 0.53, 0.18, 'triangle', ses * 0.25)
}

/** Garaj kapısı: yumuşak kilit, düşük motor, makara, duruş ve oda havası. */
export function sesGaraj() {
  const c = baglam(); if (!c) return
  const t0 = c.currentTime + 0.02
  const out = c.createGain(), dry = c.createGain(), wet = c.createGain()
  const room = c.createConvolver(), panDry = c.createStereoPanner(), panWet = c.createStereoPanner()
  const impulseLength = Math.floor(c.sampleRate * 1.2), impulse = c.createBuffer(2, impulseLength, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch)
    for (let i = 0; i < impulseLength; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / impulseLength, 2.8) * (ch === 0 ? 1 : 0.92)
  }
  room.buffer = impulse
  dry.gain.value = 0.82; wet.gain.value = 0.18
  panDry.pan.value = 0.06; panWet.pan.value = -0.12
  out.connect(panDry); panDry.connect(dry); dry.connect(ana!)
  out.connect(room); room.connect(wet); wet.connect(panWet); panWet.connect(ana!)

  const envelope = (t: number, duration: number, peak: number, attack: number, release: number, target: AudioNode = out) => {
    const g = c.createGain(), end = t + duration
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(peak, t + attack)
    g.gain.setValueAtTime(peak, Math.max(t + attack, end - release))
    g.gain.linearRampToValueAtTime(0, end)
    g.connect(target)
    return g
  }
  const sine = (start: number, duration: number, frequency: number, peak: number, attack = 0.012, shape: OscillatorType = 'sine', target: AudioNode = out) => {
    const o = kaydet(c.createOscillator()); o.type = shape; o.frequency.setValueAtTime(frequency, start)
    o.connect(envelope(start, duration, peak, attack, Math.min(0.08, duration * 0.65), target))
    o.start(start); o.stop(start + duration + 0.01)
    return o
  }
  const pink = (duration: number) => {
    const frames = Math.ceil(c.sampleRate * duration), buffer = c.createBuffer(1, frames, c.sampleRate), data = buffer.getChannelData(0)
    const rows = new Float32Array(16); let running = 0
    for (let i = 0; i < frames; i++) {
      let n = i, row = 0
      while ((n & 1) === 0 && row < rows.length - 1) { rows[row] = Math.random() * 2 - 1; n >>= 1; row++ }
      running = 0
      for (let j = 0; j < rows.length; j++) running += rows[j]
      data[i] = (running + Math.random() * 2 - 1) / (rows.length + 1)
    }
    const src = kaydet(c.createBufferSource()); src.buffer = buffer; return src
  }
  const noise = (start: number, duration: number, peak: number, high: number, low: number, attack: number, release: number) => {
    const src = pink(duration), hp = c.createBiquadFilter(), lp = c.createBiquadFilter()
    hp.type = 'highpass'; hp.frequency.value = low; hp.Q.value = 0.7
    lp.type = 'lowpass'; lp.frequency.value = high; lp.Q.value = 0.7
    src.connect(hp); hp.connect(lp); lp.connect(envelope(start, duration, peak, attack, release))
    src.start(start); src.stop(start + duration + 0.01)
    return src
  }

  // Yumuşak röle tıkı ve kilidin kısa açılma sesi.
  sine(t0 + 0.15, 0.12, 920, 0.045, 0.025)
  noise(t0 + 0.75, 0.14, 0.075, 2100, 650, 0.008, 0.09)
  sine(t0 + 0.75, 0.16, 780, 0.045, 0.008)
  sine(t0 + 0.75, 0.24, 70, 0.12, 0.035)

  // Motorun üç yumuşak harmonisi; frekans ve seviye kapıyla birlikte artıp azalır.
  const move = t0 + 1.05, stop = t0 + 2.1, moveLength = stop - move
  const motor = (frequency: number, peak: number, type: OscillatorType = 'sine') => {
    const o = kaydet(c.createOscillator()), g = c.createGain(), f = c.createBiquadFilter()
    o.type = type
    o.frequency.setValueAtTime(frequency * 0.91, move)
    o.frequency.linearRampToValueAtTime(frequency * 1.06, move + moveLength * 0.58)
    o.frequency.linearRampToValueAtTime(frequency * 0.96, stop)
    f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = 0.55
    g.gain.setValueAtTime(0, move)
    g.gain.linearRampToValueAtTime(peak * 0.7, move + 0.28)
    g.gain.linearRampToValueAtTime(peak, move + moveLength * 0.58)
    g.gain.setValueAtTime(peak * 0.76, stop - 0.24)
    g.gain.linearRampToValueAtTime(0, stop)
    o.connect(f); f.connect(g); g.connect(out)
    o.start(move); o.stop(stop + 0.01)
  }
  motor(48, 0.18)
  motor(96, 0.075)
  motor(144, 0.012, 'triangle')

  // Süzülmüş pembe makara sesi, yalnızca 250–900 Hz bandında.
  noise(move, moveLength, 0.055, 900, 250, 0.34, 0.34)
  // Panel ekleri: eşit aralıklı olmayan, çok kısık ve yumuşak dört tık.
  ;[[1.29, 540], [1.53, 670], [1.79, 490], [1.98, 610]].forEach(([offset, frequency]) => {
    sine(t0 + offset, 0.075, frequency, 0.022, 0.018)
  })

  // Lastik takoz yumuşakça yük alır; tiz atak veya sert gürültü yok.
  const settle = t0 + 2.1, thud = kaydet(c.createOscillator()), thudGain = c.createGain()
  thud.type = 'sine'; thud.frequency.setValueAtTime(55, settle); thud.frequency.exponentialRampToValueAtTime(38, settle + 0.52)
  thudGain.gain.setValueAtTime(0, settle); thudGain.gain.linearRampToValueAtTime(0.24, settle + 0.09); thudGain.gain.setValueAtTime(0.24, settle + 0.18); thudGain.gain.linearRampToValueAtTime(0, settle + 0.62)
  thud.connect(thudGain); thudGain.connect(out); thud.start(settle); thud.stop(settle + 0.63)

  // Oda havası kapı açıldıktan sonra yavaşça belirip kaybolur.
  const airStart = t0 + 1.4, airDuration = 2.2, air = pink(airDuration), airFilter = c.createBiquadFilter(), airGain = c.createGain()
  airFilter.type = 'lowpass'; airFilter.frequency.value = 620; airFilter.Q.value = 0.45
  airGain.gain.setValueAtTime(0, airStart); airGain.gain.linearRampToValueAtTime(0.024, airStart + 1.15)
  airGain.gain.setValueAtTime(0.024, airStart + 1.45); airGain.gain.linearRampToValueAtTime(0, airStart + airDuration)
  air.connect(airFilter); airFilter.connect(airGain); airGain.connect(out)
  air.start(airStart); air.stop(airStart + airDuration + 0.01)
}

/** Yarış girişi: 5 kırmızı ışık bip, hepsi yeşile dönünce yüksek ton, araç motor sesiyle hızlanıp soldan sağa geçer. */
export function sesYaris() {
  const c = baglam(); if (!c) return
  const t0 = c.currentTime + 0.02
  ;[0, 1, 2, 3, 4].forEach((i) => ton(c, t0 + 0.15 + i * 0.18, 523, 0.14, 'square', 0.2))
  ton(c, t0 + 1.05, 1047, 0.42, 'square', 0.22); ton(c, t0 + 1.05, 1568, 0.36, 'sine', 0.12)
  // elektrikli araç: inverter vınlaması yükselir (1,05 – 2,3 s)
  const bas = t0 + 1.1, son = t0 + 2.3
  const pan = c.createStereoPanner(); pan.pan.setValueAtTime(-0.9, t0 + 1.5); pan.pan.linearRampToValueAtTime(0.9, t0 + 2.2); pan.connect(ana!)
  ;[[1, 0.16], [2, 0.06], [3.01, 0.04]].forEach(([kat, s]) => {
    const o = kaydet(c.createOscillator()); o.type = 'sawtooth'
    o.frequency.setValueAtTime(90 * kat, bas); o.frequency.exponentialRampToValueAtTime(620 * kat, son)
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(600, bas); f.frequency.linearRampToValueAtTime(4000, son)
    o.connect(f); f.connect(zarf(c, bas, s * 1.4, 0.25, son - bas + 0.25, pan, 0.3)); o.start(bas); o.stop(son + 0.3)
  })
  // geçiş rüzgârı (1,55 s)
  const w = gurultu(c, 1), wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.Q.value = 0.8
  wf.frequency.setValueAtTime(500, t0 + 1.5); wf.frequency.exponentialRampToValueAtTime(3200, t0 + 1.85); wf.frequency.exponentialRampToValueAtTime(700, t0 + 2.35)
  w.connect(wf); wf.connect(zarf(c, t0 + 1.5, 0.55, 0.3, 0.9, pan)); w.start(t0 + 1.5)
  // kokpit açılır: yumuşak elektrik "ding"
  ton(c, t0 + 2.3, 784, 0.5, 'sine', 0.09, 0.02); ton(c, t0 + 2.36, 1175, 0.55, 'sine', 0.07, 0.02)
}

/** Votol ve diğer sayfalar için kısa geri bildirimler */
export function sesTik() { const c = baglam(); if (c) tik(c, c.currentTime + 0.01, 2600, 0.12) }
export function sesBaglandi() { const c = baglam(); if (!c) return; const t = c.currentTime + 0.01; ton(c, t, 660, 0.12, 'sine', 0.12); ton(c, t + 0.09, 990, 0.2, 'sine', 0.12) }
export function sesYazildi() { const c = baglam(); if (!c) return; const t = c.currentTime + 0.01; [523, 659, 784].forEach((f, i) => ton(c, t + i * 0.08, f, 0.22, 'sine', 0.1)) }
/** Atölye kablo ucundaki kısa, çok kısık ve süzülmüş elektrik cızırtısı. */
export function sesKivilcim() {
  const c = baglam(); if (!c) return
  const t = c.currentTime + 0.005, sure = 0.25
  const src = gurultu(c, sure), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), g = c.createGain()
  hp.type = 'highpass'; hp.frequency.value = 3600; hp.Q.value = 0.7
  lp.type = 'lowpass'; lp.frequency.value = 7600; lp.Q.value = 0.8
  g.gain.setValueAtTime(0.0001, t)
  let offset = 0.008
  while (offset < 0.19) {
    const width = 0.012 + Math.random() * 0.022, peak = 0.012 + Math.random() * 0.009
    g.gain.setValueAtTime(0.0001, t + offset)
    g.gain.linearRampToValueAtTime(peak, t + offset + 0.003)
    g.gain.exponentialRampToValueAtTime(0.0001, t + offset + width)
    offset += width + 0.012 + Math.random() * 0.022
  }
  src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(ana!)
  src.start(t); src.stop(t + sure + 0.01)
}
export const sesHazirla = () => { baglam() }
/** Rozet kazanma: kısa, yumuşak metalik çan (tek tık tını + iki üst ton) */
export function sesRozet() {
  const c = baglam(); if (!c) return
  const t = c.currentTime + 0.02
  tik(c, t, 3200, 0.06)
  ;[784, 1175, 1568].forEach((f, i) => ton(c, t + 0.05 + i * 0.07, f, 0.6 - i * 0.12, 'sine', 0.09 - i * 0.02, 0.008))
}
