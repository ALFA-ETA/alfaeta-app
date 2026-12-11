// Araç Modu ses efektleri (02.12.2026). Dosya yok: hepsi Web Audio ile anlık üretilir (lisans derdi yok, uygulama boyutu artmaz).
// Zamanlar animasyonlarla (styles.css: gg-*, yg-*) eşleşir. Kapatma: Araç Modu üst çubuğundaki hoparlör düğmesi.

const ANAHTAR = 'alfaeta-ses'
export const sesAcik = () => { try { return localStorage.getItem(ANAHTAR) !== 'kapali' } catch { return true } }
export const sesAyarla = (acik: boolean) => { try { localStorage.setItem(ANAHTAR, acik ? 'acik' : 'kapali') } catch { /* yok */ } }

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
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}
const kaydet = <T extends AudioScheduledSourceNode>(n: T) => { aktif.add(n); n.onended = () => aktif.delete(n); return n }
/** Çalan tüm sesleri keser (animasyon atlanınca ya da ses kapatılınca) */
export function sesDurdur() { aktif.forEach((n) => { try { n.stop() } catch { /* zaten bitti */ } }); aktif.clear() }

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

/** Garaj girişi: floresan lambalar titreyerek yanar, kepenk sarsılır, zincirli motorla yukarı sarılır, sonunda tok bir durma sesi. */
export function sesGaraj() {
  const c = baglam(); if (!c) return
  const t0 = c.currentTime + 0.02
  // floresan: her lamba için çıt + 100 Hz vızıltı
  ;[0.1, 0.22, 0.34].forEach((d) => {
    tik(c, t0 + d + 0.14, 3200, 0.18); tik(c, t0 + d + 0.315, 2800, 0.14)
    const v = kaydet(c.createOscillator()); v.type = 'sawtooth'; v.frequency.value = 100
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700
    v.connect(f); f.connect(zarf(c, t0 + d + 0.32, 0.018, 0.03, 1.1)); v.start(t0 + d + 0.3); v.stop(t0 + d + 1.5)
  })
  // kepenk sarsılması (0,85 s)
  ;[0.85, 1.03].forEach((d) => { const n = gurultu(c, 0.25), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; n.connect(f); f.connect(zarf(c, t0 + d, 0.5, 0.01, 0.22)); n.start(t0 + d) })
  // açılış (1,05 – 2,1 s): lameller takırdar + motor uğultusu
  const sure = 1.1, ac = t0 + 1.05
  const n = gurultu(c, sure + 0.2), bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(900, ac); bp.frequency.linearRampToValueAtTime(1500, ac + sure); bp.Q.value = 1.2
  const lfo = kaydet(c.createOscillator()), lg = c.createGain(), mod = c.createGain()
  lfo.type = 'square'; lfo.frequency.setValueAtTime(14, ac); lfo.frequency.linearRampToValueAtTime(26, ac + sure); lg.gain.value = 0.5; mod.gain.value = 0.5
  lfo.connect(lg); lg.connect(mod.gain); n.connect(bp); bp.connect(mod); mod.connect(zarf(c, ac, 0.7, 0.08, sure + 0.05, ana!, 0.12))
  n.start(ac); lfo.start(ac); lfo.stop(ac + sure + 0.2)
  const m = kaydet(c.createOscillator()), mf = c.createBiquadFilter(); m.type = 'sawtooth'; m.frequency.setValueAtTime(55, ac); m.frequency.linearRampToValueAtTime(72, ac + sure); mf.type = 'lowpass'; mf.frequency.value = 260
  m.connect(mf); mf.connect(zarf(c, ac, 0.3, 0.12, sure + 0.1, ana!, 0.15)); m.start(ac); m.stop(ac + sure + 0.2)
  // tepeye vurma
  const vur = gurultu(c, 0.4), vf = c.createBiquadFilter(); vf.type = 'lowpass'; vf.frequency.value = 300; vur.connect(vf); vf.connect(zarf(c, ac + sure, 0.7, 0.005, 0.35)); vur.start(ac + sure)
  ton(c, ac + sure, 62, 0.3, 'sine', 0.35)
  tik(c, ac + sure + 0.05, 1900, 0.2)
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
export const sesHazirla = () => { baglam() }
