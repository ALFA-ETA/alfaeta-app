// Mesaj parçaları: tepkiler, üstüne gelince araç çubuğu, sağ tık menüsü, anket, sesli mesaj, + menüsü, zamanlama
import { useEffect, useRef, useState } from 'react'
import { type Anket, type Ek, type Mesaj, type TakimEmoji } from './data/demo'
import { useS } from './store'
import { Av, ekleriYukle, I, MenuAyrac, MenuOge, Pencere, SaatSecici, SagMenu, TarihSecici } from './ui'
import { Emj, EmojiSecici, HIZLI, sonaEkle } from './emoji'
import { kanalIzin, kanalListesi } from './hesap'
import { yeniId } from './hesap'
import { sesAdresi, sesKaydet } from './sesDepo'

export const simdiStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }

export function useMesajIslem() {
  const s = useS()
  const ben = s.ben!
  const kIzin = (kanalId: string, izin: string) => { const k = kanalListesi(s.veri).find((x) => x.id === kanalId); return !k || kanalIzin(k, ben, izin) }
  const tepki = (id: string, e: string) => {
    const mm = s.veri.mesajlar.find((x) => x.id === id)
    if (mm && !kIzin(mm.kanal, 'tepki') && !mm.tepkiler?.[e]) return s.tost('Bu kanalda yeni tepki ekleme iznin yok')
    sonaEkle(e)
    s.guncelle((v) => ({
      ...v, mesajlar: v.mesajlar.map((m) => {
        if (m.id !== id) return m
        const t = { ...(m.tepkiler ?? {}) }
        const l = t[e] ?? []
        t[e] = l.includes(ben.id) ? l.filter((x) => x !== ben.id) : [...l, ben.id]
        if (!t[e].length) delete t[e]
        return { ...m, tepkiler: t }
      }),
    }))
  }
  const sabitle = (m: Mesaj) => { s.guncelle((v) => ({ ...v, mesajlar: v.mesajlar.map((x) => (x.id === m.id ? { ...x, sabit: !m.sabit } : x)) })); s.tost(m.sabit ? 'Sabitleme kaldırıldı' : 'Mesaj sabitlendi') }
  const sil = (m: Mesaj) => { s.guncelle((v) => ({ ...v, mesajlar: v.mesajlar.filter((x) => x.id !== m.id) })); s.tost('Mesaj silindi') }
  return { tepki, sabitle, sil, kIzin }
}

/** Mesajın altındaki tepki çipleri */
export function Tepkiler({ m, emojiler, ekle }: { m: Mesaj; emojiler: TakimEmoji[]; ekle: (x: number, y: number) => void }) {
  const s = useS()
  const { tepki } = useMesajIslem()
  const l = Object.entries(m.tepkiler ?? {})
  if (!l.length) return null
  return (
    <div className="tepkiler">
      {l.map(([e, kim]) => {
        const benim = kim.includes(s.ben!.id)
        const adlar = kim.map((id) => (id === s.ben!.id ? 'Sen' : s.uye(id)?.ad.split(' ')[0])).filter(Boolean)
        return (
          <button key={e} className={`tepki ${benim ? 'benim' : ''}`} onClick={() => tepki(m.id, e)} data-ipucu={`${adlar.slice(0, 4).join(', ')}${adlar.length > 4 ? ` ve ${adlar.length - 4} kişi` : ''} tepki verdi`}>
            <Emj e={e} emojiler={emojiler} s={17} /><span>{kim.length}</span>
          </button>
        )
      })}
      <button className="tepki ekle" data-ipucu="Tepki ekle" onClick={(ev) => { const r = ev.currentTarget.getBoundingClientRect(); ekle(r.left, r.bottom) }}><I n="smile-plus" s={15} /></button>
    </div>
  )
}

/** Mesajın üstüne gelince sağ üstte çıkan araç çubuğu */
export function MesajArac({ m, emojiler, secici, menu, duzenle, yanitla }: { m: Mesaj; emojiler: TakimEmoji[]; secici: (x: number, y: number) => void; menu: (x: number, y: number) => void; duzenle?: () => void; yanitla?: () => void }) {
  const { tepki } = useMesajIslem()
  return (
    <div className="mesaj-arac">
      {HIZLI.slice(0, 4).map((e) => <button key={e} className="ma-btn emoji" data-ipucu={`${e} ile tepki ver`} onClick={() => tepki(m.id, e)}><Emj e={e} emojiler={emojiler} s={18} /></button>)}
      <span className="ma-ayrac" />
      {yanitla && <button className="ma-btn" data-ipucu="Yanıtla" onClick={yanitla}><I n="reply" s={16} /></button>}
      <button className="ma-btn" data-ipucu="Tepki ekle" onClick={(ev) => { const r = ev.currentTarget.getBoundingClientRect(); secici(r.right, r.bottom) }}><I n="smile-plus" s={17} /></button>
      {duzenle && <button className="ma-btn" data-ipucu="Düzenle" onClick={duzenle}><I n="pencil" s={16} /></button>}
      <button className="ma-btn" data-ipucu="Diğer" onClick={(ev) => { const r = ev.currentTarget.getBoundingClientRect(); menu(r.right - 220, r.bottom + 4) }}><I n="more" s={17} /></button>
    </div>
  )
}

/** Mesaja sağ tık (ya da ... ) menüsü */
export function MesajMenu({ m, x, y, kapat, secici, duzenle, yanitla }: { m: Mesaj; x: number; y: number; kapat: () => void; secici: () => void; duzenle?: () => void; yanitla?: () => void }) {
  const s = useS()
  const { tepki, sabitle, sil, kIzin } = useMesajIslem()
  const [silOnay, setSilOnay] = useState(false)
  const benim = m.yazar === s.ben!.id
  if (silOnay) return (
    <Pencere kapat={kapat} genislik={420}>
      <h2>Mesajı sil?</h2>
      <div className="blok" style={{ margin: '10px 0 16px', background: 'var(--panel2)', fontSize: 13 }}>{m.metin || (m.anket ? `Anket: ${m.anket.soru}` : m.ses ? 'Sesli mesaj' : m.ek?.ad)}</div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn kirmizi" onClick={() => { sil(m); kapat() }}>Sil</button></div>
    </Pencere>
  )
  return (
    <SagMenu x={x} y={y} kapat={kapat} genislik={220}>
      <div className="mm-hizli">{HIZLI.slice(0, 5).map((e) => <button key={e} onClick={() => { tepki(m.id, e); kapat() }}>{e}</button>)}</div>
      {yanitla && <MenuOge ad="Yanıtla" ikon="reply" onClick={() => { kapat(); yanitla() }} />}
      <MenuOge ad="Tepki ekle" ikon="smile-plus" onClick={() => { kapat(); secici() }} />
      {duzenle && <MenuOge ad="Mesajı düzenle" ikon="pencil" onClick={() => { kapat(); duzenle() }} />}
      {m.metin && <MenuOge ad="Metni kopyala" ikon="copy" onClick={() => { void navigator.clipboard?.writeText(m.metin); s.tost('Metin kopyalandı'); kapat() }} />}
      {kIzin(m.kanal, 'sabitle') && <MenuOge ad={m.sabit ? 'Sabitlemeyi kaldır' : 'Mesajı sabitle'} ikon={m.sabit ? 'pin-off' : 'pin'} onClick={() => { sabitle(m); kapat() }} />}
      {(benim || kIzin(m.kanal, 'mesajYonet')) && <><MenuAyrac /><MenuOge ad="Mesajı sil" ikon="trash" tehlike onClick={() => setSilOnay(true)} /></>}
    </SagMenu>
  )
}

/** Sabit konumlu emoji seçici sarmalayıcı */
export function SeciciKatman({ x, y, kapat, sec, emojiler }: { x: number; y: number; kapat: () => void; sec: (e: string) => void; emojiler: TakimEmoji[] }) {
  const W = 360, H = 420
  const left = Math.max(8, Math.min(x - W, innerWidth - W - 8))
  const top = y + H + 12 > innerHeight ? Math.max(8, y - H - 10) : y + 6
  return <EmojiSecici emojiler={emojiler} kapat={kapat} sec={(e) => { sec(e); kapat() }} stil={{ position: 'fixed', left, top, zIndex: 150 }} />
}

// ---------- Anket ----------
export function AnketKart({ m }: { m: Mesaj & { anket: Anket } }) {
  const s = useS()
  const ben = s.ben!
  const a = m.anket
  const toplam = new Set(a.secenekler.flatMap((x) => x.oy)).size
  const oyum = a.secenekler.findIndex((x) => x.oy.includes(ben.id))
  const oyla = (i: number) => s.guncelle((v) => ({
    ...v, mesajlar: v.mesajlar.map((x) => (x.id !== m.id || !x.anket ? x : { ...x, anket: { ...x.anket, secenekler: x.anket.secenekler.map((o, j) => ({ ...o, oy: j === i && oyum !== i ? [...o.oy.filter((y) => y !== ben.id), ben.id] : o.oy.filter((y) => y !== ben.id) })) } })),
  }))
  const enCok = Math.max(...a.secenekler.map((x) => x.oy.length))
  const [goster, setGoster] = useState(false)
  return (
    <div className="anket">
      {goster && <OylarPenceresi a={a} kapat={() => setGoster(false)} />}
      <div className="anket-ust"><I n="bar-chart" s={15} /> Anket</div>
      <div className="anket-soru">{a.soru}</div>
      <div className="etk" style={{ fontSize: 12, marginBottom: 8 }}>{oyum < 0 ? 'Bir seçenek seç' : 'Oyunu değiştirmek için başka seçeneğe tıkla'}</div>
      {a.secenekler.map((o, i) => {
        const y = toplam ? Math.round((o.oy.length / toplam) * 100) : 0
        return (
          <button key={i} className={`anket-oge ${oyum === i ? 'secili' : ''}`} onClick={() => oyla(i)}>
            <i style={{ width: `${y}%`, opacity: o.oy.length === enCok && enCok > 0 ? 1 : 0.6 }} />
            <span className={`anket-radyo ${oyum === i ? 'secili' : ''}`}>{oyum === i && <I n="check" s={11} w={3} />}</span>
            <span style={{ flex: 1, fontWeight: 550 }}>{o.ad}</span>
            <span className="anket-avlar">{o.oy.slice(0, 3).map((id) => <Av key={id} u={s.uye(id)} s={18} />)}</span>
            <span className="etk" style={{ minWidth: 64, textAlign: 'right' }}>{o.oy.length} oy · %{y}</span>
          </button>
        )
      })}
      <div className="anket-alt">
        <span className="etk" style={{ fontSize: 12 }}>{toplam} kişi oy verdi</span>
        {toplam > 0 && <button className="anket-oylar" onClick={() => setGoster(true)}>Oyları görüntüle</button>}
      </div>
    </div>
  )
}

/** Kim hangi seçeneğe oy verdi: seçeneklere göre sekmeli pencere */
function OylarPenceresi({ a, kapat }: { a: Anket; kapat: () => void }) {
  const s = useS()
  const [sec, setSec] = useState(Math.max(0, a.secenekler.findIndex((x) => x.oy.length > 0)))
  const o = a.secenekler[sec]
  return (
    <Pencere kapat={kapat} genislik={520}>
      <h2 style={{ marginBottom: 4 }}>Anket sonuçları</h2>
      <div className="etk" style={{ marginBottom: 14 }}>{a.soru}</div>
      <div className="oy-pencere">
        <div className="oy-sekmeler">
          {a.secenekler.map((x, i) => (
            <button key={i} className={i === sec ? 'secili' : ''} onClick={() => setSec(i)}>
              <span>{x.ad}</span><b>{x.oy.length}</b>
            </button>
          ))}
        </div>
        <div className="oy-liste">
          {o.oy.length === 0 && <div className="etk" style={{ padding: 16 }}>Bu seçeneğe henüz kimse oy vermedi.</div>}
          {o.oy.map((id) => { const u = s.uye(id); return (
            <div key={id} className="oy-kisi"><Av u={u} s={28} /><div><div style={{ fontWeight: 600 }}>{u?.ad ?? 'Ayrılmış üye'}</div>{u && <div className="etk" style={{ fontSize: 12 }}>{u.etiketler[0] ?? ''}</div>}</div></div>
          ) })}
        </div>
      </div>
    </Pencere>
  )
}

export function AnketPenceresi({ kapat, gonder }: { kapat: () => void; gonder: (a: Anket) => void }) {
  const s = useS()
  const [soru, setSoru] = useState('')
  const [l, setL] = useState(['', ''])
  const tamam = () => {
    const sec = l.map((x) => x.trim()).filter(Boolean)
    if (!soru.trim()) return s.tost('Soruyu yaz')
    if (sec.length < 2) return s.tost('En az iki seçenek yaz')
    gonder({ soru: soru.trim(), secenekler: sec.map((ad) => ({ ad, oy: [] })) }); kapat()
  }
  return (
    <Pencere kapat={kapat} genislik={480}>
      <h2><I n="bar-chart" s={19} c="var(--ton)" style={{ verticalAlign: -3 }} /> Anket oluştur</h2>
      <div className="etk" style={{ marginBottom: 14 }}>Kanalda herkes tek oy verir, sonuçlar canlı görünür.</div>
      <div className="form-satir"><label>Soru</label><input className="alan" autoFocus value={soru} onChange={(e) => setSoru(e.target.value)} placeholder="ör. Cumartesi çalışmaya gelebilir misin?" /></div>
      <div className="form-satir"><label>Seçenekler</label>
        {l.map((x, i) => (
          <div key={i} style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
            <input className="alan" value={x} onChange={(e) => setL(l.map((y, j) => (j === i ? e.target.value : y)))} placeholder={`${i + 1}. seçenek`} />
            {l.length > 2 && <button className="ikon-btn" onClick={() => setL(l.filter((_, j) => j !== i))}><I n="x" s={14} /></button>}
          </div>
        ))}
        {l.length < 6 && <button className="etk" onClick={() => setL([...l, ''])}>+ seçenek ekle</button>}
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn" onClick={tamam}><I n="send" s={14} /> Gönder</button></div>
    </Pencere>
  )
}

// ---------- Sesli mesaj: gerçek kayıt (MediaRecorder), canlı dalga (AnalyserNode RMS), önizleme ----------
const DALGA = Array.from({ length: 34 }, (_, i) => 0.25 + Math.abs(Math.sin(i * 1.7) * 0.55 + Math.sin(i * 0.6) * 0.25))
const saniye = (t: string) => { const [a, b] = t.split(':').map(Number); return a * 60 + b }
const sureYaz = (sn: number) => `${Math.floor(sn / 60)}:${String(Math.floor(sn % 60)).padStart(2, '0')}`
const SUTUN = 40
/** Dalga geçmişini sabit sayıda çubuğa indirir (her parçanın en yüksek değeri) */
function ozetle(l: number[], n = SUTUN) {
  if (!l.length) return Array(n).fill(0)
  return Array.from({ length: n }, (_, i) => { const a = Math.floor((i * l.length) / n), b = Math.max(a + 1, Math.floor(((i + 1) * l.length) / n)); return Math.max(...l.slice(a, b)) })
}
function Dalga({ l, oran = 0, canli }: { l: number[]; oran?: number; canli?: boolean }) {
  return <div className={`ses-dalga ${canli ? 'kayitta' : ''}`}>{l.map((h, i) => <i key={i} style={{ height: `${Math.max(12, Math.min(1, h) * 100)}%`, background: !canli && i / l.length < oran ? 'var(--ton)' : undefined }} />)}</div>
}
/** Oynatıcı: gerçek kayıt varsa onu çalar, yoksa (örnek veri) süre kadar ilerleme gösterir */
function useOynat(sure: number, veri?: string) {
  const [oran, setOran] = useState(0)
  const [cal, setCal] = useState(false)
  const ses = useRef<HTMLAudioElement | null>(null)
  useEffect(() => () => { ses.current?.pause() }, [])
  useEffect(() => {
    if (!cal) return
    if (veri) {
      let t = 0, bitti = false
      const basla = (au: HTMLAudioElement) => {
        if (bitti) return
        au.onended = () => { setCal(false); setOran(0) }
        au.play().catch(() => setCal(false))
        t = window.setInterval(() => setOran(au.currentTime / (isFinite(au.duration) && au.duration > 0 ? au.duration : sure || 1)), 50)
      }
      if (ses.current) basla(ses.current)
      else sesAdresi(veri).then((url) => { if (!url) { setCal(false); return } ses.current = new Audio(url); basla(ses.current) }).catch(() => setCal(false))
      return () => { bitti = true; clearInterval(t); ses.current?.pause() }
    }
    const top = Math.max(1, sure) * 1000, bas = Date.now() - oran * top
    const t = setInterval(() => { const o = (Date.now() - bas) / top; if (o >= 1) { setOran(0); setCal(false) } else setOran(o) }, 60)
    return () => clearInterval(t)
  }, [cal]) // eslint-disable-line react-hooks/exhaustive-deps
  return { oran, cal, degistir: () => setCal((x) => !x) }
}
export function SesKart({ sure, veri, dalga }: { sure: string; veri?: string; dalga?: number[] }) {
  const sn = saniye(sure)
  const o = useOynat(sn, veri)
  const l = dalga?.length ? dalga : DALGA
  return (
    <div className="ses">
      <button className="ses-btn" onClick={o.degistir} aria-label={o.cal ? 'Durdur' : 'Dinle'}><I n={o.cal ? 'square' : 'play'} s={14} /></button>
      <Dalga l={l} oran={o.oran} />
      <span className="ses-sure">{o.cal || o.oran ? sureYaz(o.oran * sn) : sure}</span>
    </div>
  )
}
const ENUZUN = 120
export function SesKayit({ bitti, iptal }: { bitti: (sure: string, veri?: string, dalga?: number[]) => void; iptal: () => void }) {
  const s = useS()
  const [durum, setDurum] = useState<'izin' | 'kayit' | 'onizle'>('izin')
  const [sn, setSn] = useState(0)
  const [gecmis, setGecmis] = useState<number[]>([])
  const [veri, setVeri] = useState<string>()
  const kaynak = useRef<{ akis?: MediaStream; ctx?: AudioContext; kayit?: MediaRecorder; parca: Blob[]; blob?: Blob; bas: number; dalga: number[]; sure: number }>({ parca: [], bas: 0, dalga: [], sure: 0 })
  const kapat = () => { const k = kaynak.current; k.akis?.getTracks().forEach((t) => t.stop()); k.ctx?.close().catch(() => {}) }
  useEffect(() => {
    let iptalEdildi = false, t = 0
    const k = kaynak.current
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { s.tost('Bu cihazda ses kaydı desteklenmiyor'); iptal(); return }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx(); k.ctx = ctx
    void ctx.resume().catch(() => {})
    const mikrofonAl = () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      .catch(() => navigator.mediaDevices.getUserMedia({ audio: true }))
    mikrofonAl().then(async (akis) => {
      if (iptalEdildi) { akis.getTracks().forEach((x) => x.stop()); return }
      k.akis = akis
      if (ctx.state === 'suspended') await ctx.resume().catch(() => {})
      if (iptalEdildi) return   // beklerken kapatıldı: kapat() mikrofonu zaten bıraktı
      const an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.4
      const src = ctx.createMediaStreamSource(akis)
      // WKWebView/Safari'de destination'a bağlı olmayan AnalyserNode örnek çekmez; sessiz GainNode ile bağlanır.
      const sessiz = ctx.createGain(); sessiz.gain.value = 0
      src.connect(an); an.connect(sessiz); sessiz.connect(ctx.destination)
      const fbuf = new Float32Array(an.fftSize)
      const bbuf = new Uint8Array(an.fftSize)
      const tur = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find((x) => MediaRecorder.isTypeSupported?.(x))
      let kayit: MediaRecorder
      try { kayit = new MediaRecorder(akis, { ...(tur ? { mimeType: tur } : {}), audioBitsPerSecond: 128000 }) }
      catch { kayit = tur ? new MediaRecorder(akis, { mimeType: tur }) : new MediaRecorder(akis) }
      k.kayit = kayit
      kayit.ondataavailable = (e) => { if (e.data.size) k.parca.push(e.data) }
      kayit.onstop = () => {
        const blob = new Blob(k.parca, { type: kayit.mimeType || tur || 'audio/webm' })
        k.blob = blob; setVeri(URL.createObjectURL(blob))
        kapat(); setDurum('onizle')
      }
      kayit.start(250); k.bas = Date.now(); setDurum('kayit')
      t = window.setInterval(() => {
        if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
        let top = 0
        if (typeof an.getFloatTimeDomainData === 'function') {
          an.getFloatTimeDomainData(fbuf)
          for (const x of fbuf) top += x * x
          top /= fbuf.length
        } else {
          an.getByteTimeDomainData(bbuf)
          for (const x of bbuf) { const v = (x - 128) / 128; top += v * v }
          top /= bbuf.length
        }
        const rms = Math.sqrt(top)
        const h = rms < 0.003 ? 0 : Math.min(1, Math.pow(rms * 8, 0.75))
        k.dalga.push(h); k.sure = (Date.now() - k.bas) / 1000
        setGecmis(k.dalga.slice(-SUTUN)); setSn(k.sure)
        if (k.sure >= ENUZUN) { clearInterval(t); kayit.state === 'recording' && kayit.stop() }
      }, 100)
    }).catch(() => { s.tost('Mikrofon izni verilmedi. Sistem Ayarları > Gizlilik > Mikrofon kısmından izin verip tekrar dene.'); iptal() })
    return () => { iptalEdildi = true; clearInterval(t); const r = k.kayit; if (r && r.state === 'recording') { r.onstop = null; r.stop() } kapat() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const durdur = () => { const r = kaynak.current.kayit; if (r?.state === 'recording') r.stop() }
  const son = Math.max(1, Math.round(kaynak.current.sure))
  const ozet = ozetle(kaynak.current.dalga)
  const o = useOynat(son, veri)
  if (durum === 'onizle') return (
    <div className="ses-kayit">
      <button className="ses-btn" disabled={!veri} onClick={o.degistir} aria-label="Dinle"><I n={o.cal ? 'square' : 'play'} s={14} /></button>
      <Dalga l={ozet} oran={o.oran} />
      <b className="ses-sure">{o.cal || o.oran ? sureYaz(o.oran * son) : sureYaz(son)}</b>
      <span className="ses-ayrac" />
      <button className="ikon-btn" title="Sil" onClick={iptal}><I n="trash" s={16} /></button>
      <button className="btn kucuk" disabled={!veri} onClick={() => { const b = kaynak.current.blob; if (!b) return; setVeri(undefined); sesKaydet(b).then((ref) => bitti(sureYaz(son), ref, ozet.map((x) => Math.round(x * 100) / 100))).catch(() => { s.tost('Ses kaydı saklanamadı, tekrar dene'); iptal() }) }}><I n="send" s={13} /> Gönder</button>
    </div>
  )
  const canli = [...Array(Math.max(0, SUTUN - gecmis.length)).fill(0), ...gecmis]
  return (
    <div className="ses-kayit">
      <span className="kayit-nokta" />
      <b className="ses-sure" style={{ color: 'var(--yazi)' }}>{durum === 'izin' ? 'Mikrofon açılıyor…' : sureYaz(sn)}</b>
      <Dalga l={canli} canli />
      <button className="btn ince kucuk" onClick={iptal}>İptal</button>
      <button className="btn kucuk kirmizi" disabled={durum !== 'kayit' || sn < 0.5} onClick={durdur}><I n="square" s={12} /> Durdur</button>
    </div>
  )
}

export function ZamanlaPenceresi({ ilkMetin, kapat, gonder }: { ilkMetin: string; kapat: () => void; gonder: (metin: string, zaman: string) => void }) {
  const s = useS()
  const yarin = new Date(Date.now() + 864e5)
  const [metin, setMetin] = useState(ilkMetin)
  const [gun, setGun] = useState(`${yarin.getFullYear()}-${String(yarin.getMonth() + 1).padStart(2, '0')}-${String(yarin.getDate()).padStart(2, '0')}`)
  const [saat, setSaat] = useState('09:00')
  const tamam = () => {
    if (!metin.trim()) return s.tost('Mesajı yaz')
    const z = `${gun}T${saat}`
    if (z <= simdiStr()) return s.tost('İleri bir zaman seç')
    gonder(metin.trim(), z); kapat()
  }
  return (
    <Pencere kapat={kapat} genislik={460}>
      <h2><I n="clock-send" s={19} c="var(--ton)" style={{ verticalAlign: -3 }} /> Mesaj zamanla</h2>
      <div className="etk" style={{ marginBottom: 14 }}>Mesaj seçtiğin zamanda kanala gönderilir. O zamana kadar sadece sen görürsün, iptal edebilirsin.</div>
      <div className="form-satir"><label>Mesaj</label><textarea className="alan" autoFocus style={{ minHeight: 70 }} value={metin} onChange={(e) => setMetin(e.target.value)} placeholder="ör. @herkes yarın 10.00'da atölyedeyiz" /></div>
      <div className="yan-yana">
        <div className="form-satir"><label>Gün</label><TarihSecici deger={gun} degis={setGun} min={simdiStr().slice(0, 10)} /></div>
        <div className="form-satir"><label>Saat</label><SaatSecici deger={saat} degis={setSaat} genislik="100%" /></div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn" onClick={tamam}><I n="clock" s={14} /> Zamanla</button></div>
    </Pencere>
  )
}

// ---------- + menüsü ----------
export function ArtiMenu({ kanalId, metin, setMetin, setEk, sesBasla }: { kanalId: string; metin: string; setMetin: (v: string) => void; setEk: (e: Ek) => void; sesBasla: () => void }) {
  const s = useS()
  const { kIzin } = useMesajIslem()
  const [acik, setAcik] = useState(false)
  const [pencere, setPencere] = useState<'anket' | 'zaman' | null>(null)
  const dosya = useRef<HTMLInputElement>(null)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!acik) return
    const f = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setAcik(false) }
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setAcik(false) }
    document.addEventListener('mousedown', f); document.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', k) }
  }, [acik])
  const ekle = (p: Partial<Mesaj>) => s.guncelle((v) => ({ ...v, mesajlar: [...v.mesajlar, { id: yeniId('m'), kanal: kanalId, yazar: s.ben!.id, zaman: simdiStr(), metin: '', ...p }] }))
  const oge = (ik: string, ad: string, alt: string, f: () => void) => (
    <button className="arti-oge" onClick={() => { setAcik(false); f() }}><span className="arti-ik"><I n={ik} s={18} /></span><div style={{ textAlign: 'left' }}><div style={{ fontWeight: 600 }}>{ad}</div><div className="etk" style={{ fontSize: 12 }}>{alt}</div></div></button>
  )
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button className={`ikon-btn arti-btn ${acik ? 'acik' : ''}`} data-ipucu={acik ? undefined : 'Ekle'} onClick={() => setAcik(!acik)}><I n="plus" s={18} /></button>
      <input ref={dosya} type="file" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; const [x] = await ekleriYukle([f], `kanal/${kanalId}`, s.tost, s.ben!.id); if (x) setEk(x) }} />
      {acik && (
        <div className="arti-menu">
          {kIzin(kanalId, 'dosya') && oge('upload', 'Dosya ya da fotoğraf yükle', 'Dosya Arşivi\'ne de eklenir', () => dosya.current?.click())}
          {kIzin(kanalId, 'anket') && oge('bar-chart', 'Anket oluştur', 'ör. cumartesi gelebilir misin?', () => setPencere('anket'))}
          {oge('flask', 'Test kaydı ekle', 'Test Günlüğü\'nde yeni kayıt açar', () => s.git({ sayfa: 'test', sekme: 'yeni' }))}
          {oge('clock-send', 'Mesaj zamanla', 'İleri bir saatte gönderilir', () => setPencere('zaman'))}
          {kIzin(kanalId, 'ses') && oge('mic', 'Sesli mesaj kaydet', 'Konuşarak anlat', sesBasla)}
        </div>
      )}
      {pencere === 'anket' && <AnketPenceresi kapat={() => setPencere(null)} gonder={(a) => { ekle({ anket: a }); s.tost('Anket gönderildi') }} />}
      {pencere === 'zaman' && <ZamanlaPenceresi ilkMetin={metin} kapat={() => setPencere(null)} gonder={(m, z) => { ekle({ metin: m, zaman: z, zamanli: z }); setMetin(''); s.tost('Mesaj zamanlandı') }} />}
    </div>
  )
}
