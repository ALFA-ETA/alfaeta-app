// Pit Duvarı (15.12.2026): üç modlu çalışma alanı. Atölye (görev, yoklama, malzeme, sohbet),
// Pist (YANKI üstten görünüm, telemetri + geri sarma, arıza), Yönetim (rapor, TTR, sezon, ekip).
// Paneller başlığından sürüklenip yer değiştirir, genişliği değişir, eklenip kaldırılır.
// Düzen kişi + mod başına tarayıcıda saklanır; her birimin kendi hazır düzeni var.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { aktifSezon, aracParcalari, birim, bugunStr, gorevBittiMi, sezonTeslimleri, type AracParca, type BirimId, type Test } from '../data/demo'
import { TTR_DURUM, ttrIlerleme, ttrListesi } from '../data/ttr'
import { kanalListesi, yeniId } from '../hesap'
import { isiTamamla, onayYetkisi } from '../gorev'
import { useS } from '../store'
import { Av, I, SagMenu, MenuOge, Ust, useTarih } from '../ui'

export type PitMod = 'atolye' | 'pist' | 'yonetim'
type PanelId = 'gorev' | 'yoklama' | 'malzeme' | 'sohbet' | 'arac' | 'telemetri' | 'ariza' | 'rapor' | 'ttr' | 'sezon' | 'ekip'
interface Yer { id: PanelId; genis: boolean }

const PANEL: Record<PanelId, [string, string]> = {
  gorev: ['Görevler', 'list-checks'], yoklama: ['Yoklama', 'users'], malzeme: ['Azalan malzeme', 'package'], sohbet: ['Birim sohbeti', 'message-square'],
  arac: ['YANKI', 'car'], telemetri: ['Telemetri', 'activity'], ariza: ['Açık arızalar', 'alert'],
  rapor: ['Haftalık raporlar', 'file-text'], ttr: ['TTR', 'bar-chart'], sezon: ['Sezon takvimi', 'flag'], ekip: ['Ekip durumu', 'users'],
}
const MOD: [PitMod, string, string][] = [['atolye', 'Atölye', 'wrench'], ['pist', 'Pist', 'gauge'], ['yonetim', 'Yönetim', 'bar-chart']]
const MOD_PANEL: Record<PitMod, PanelId[]> = {
  atolye: ['gorev', 'yoklama', 'malzeme', 'sohbet', 'ariza'],
  pist: ['arac', 'telemetri', 'ariza', 'sohbet', 'gorev'],
  yonetim: ['rapor', 'ttr', 'sezon', 'ekip', 'gorev', 'yoklama'],
}
/** Birim başına hazır düzenler: ilk panel geniş açılır */
function hazirDuzen(mod: PitMod, b: BirimId): Yer[] {
  const l: PanelId[] = mod === 'atolye'
    ? (b === 'sosyal' ? ['gorev', 'sohbet', 'yoklama'] : b === 'genel' ? ['gorev', 'yoklama', 'malzeme', 'sohbet'] : ['gorev', 'malzeme', 'sohbet', 'yoklama'])
    : mod === 'pist'
      ? (b === 'elektronik' ? ['telemetri', 'arac', 'ariza', 'sohbet'] : ['arac', 'ariza', 'telemetri', 'sohbet'])
      : ['rapor', 'ttr', 'sezon', 'ekip']
  return l.map((id, i) => ({ id, genis: i === 0 }))
}
const anahtar = (u: string, m: PitMod) => `alfaeta-pit:${u}:${m}`

/** Üstten görünümdeki tıklanabilir noktalar (görselin yüzdesi) → parça id ve arama kelimeleri */
const NOKTA: { p: string; x: number; y: number }[] = [
  { p: 'p4', x: 17, y: 33 }, { p: 'p4', x: 17, y: 67 }, { p: 'p3', x: 26, y: 42 }, { p: 'p3', x: 26, y: 62 },
  { p: 'p2', x: 40, y: 50 }, { p: 'p1', x: 50, y: 50 }, { p: 'p7', x: 34, y: 76 }, { p: 'p10', x: 64, y: 44 },
  { p: 'p15', x: 69, y: 58 }, { p: 'p9', x: 80, y: 19 }, { p: 'p11', x: 80, y: 82 }, { p: 'p13', x: 94, y: 50 }, { p: 'p8', x: 30, y: 89 },
]
const KELIME: Record<string, string[]> = {
  p1: ['batarya', 'hücre', 'modül', 'ön şarj'], p2: ['bms', 'dengeleme'], p3: ['votol', 'sürücü'], p4: ['motor'], p5: ['aks'], p6: ['izolasyon'],
  p7: ['telemetri', 'lora', 'can'], p8: ['şasi', 'kaynak'], p9: ['fren'], p10: ['direksiyon'], p11: ['lastik', 'tekerlek'], p12: ['roll cage'], p13: ['kabuk', 'kalıp', 'laminasyon'], p14: ['kapı'], p15: ['koltuk'],
}
const icerir = (metin: string | undefined, l: string[]) => { const m = (metin ?? '').toLocaleLowerCase('tr'); return l.some((k) => m.includes(k)) }

export default function PitDuvari() {
  const s = useS()
  const { ben, ayar } = s
  const mod: PitMod = ayar.pitMod ?? 'atolye'
  const modSec = (m: PitMod) => { if (m === mod) return; s.ayarla({ pitMod: m }); if (m === 'pist') s.tost('Pist modu: genel sohbet sessize alındı') }
  const [duzen, setDuzen] = useState<Yer[]>([])
  useEffect(() => {
    try { const x = JSON.parse(localStorage.getItem(anahtar(ben!.id, mod)) ?? 'null'); setDuzen(Array.isArray(x) ? x.filter((y: Yer) => PANEL[y.id]) : hazirDuzen(mod, ben!.birim)) } catch { setDuzen(hazirDuzen(mod, ben!.birim)) }
  }, [mod, ben])
  const yaz = (d: Yer[]) => { setDuzen(d); try { localStorage.setItem(anahtar(ben!.id, mod), JSON.stringify(d)) } catch { /* yok */ } }
  const [suruklenen, setSuruklenen] = useState<number | null>(null)
  const [hedef, setHedef] = useState<number | null>(null)
  const [ekle, setEkle] = useState<{ x: number; y: number } | null>(null)
  const [parca, setParca] = useState<AracParca | null>(null)
  const birak = (i: number) => {
    if (suruklenen === null || suruklenen === i) return
    const d = [...duzen]; const [p] = d.splice(suruklenen, 1); d.splice(i, 0, p); yaz(d)
  }
  const eksik = MOD_PANEL[mod].filter((p) => !duzen.some((y) => y.id === p))
  const govde = (id: PanelId): ReactNode => {
    switch (id) {
      case 'gorev': return <GorevPanel />
      case 'yoklama': return <YoklamaPanel />
      case 'malzeme': return <MalzemePanel />
      case 'sohbet': return <SohbetPanel kanal={kanalListesi(s.veri).some((k) => k.id === ben!.birim) ? ben!.birim : 'genel'} />
      case 'arac': return <AracPanel sec={setParca} />
      case 'telemetri': return <TelemetriPanel />
      case 'ariza': return <ArizaPanel />
      case 'rapor': return <RaporPanel />
      case 'ttr': return <TTRPanel />
      case 'sezon': return <SezonPanel />
      case 'ekip': return <EkipPanel />
    }
  }

  return (
    <>
      <Ust baslik="Pit Duvarı">
        <div className="pit-mod">
          {MOD.map(([m, a, ik]) => <button key={m} className={mod === m ? 'secili' : ''} onClick={() => modSec(m)}><I n={ik} s={14} />{a}</button>)}
        </div>
        <div className="sag" style={{ display: 'flex', gap: 6 }}>
          <button className="btn ince kucuk" disabled={!eksik.length} onClick={(e) => setEkle({ x: e.clientX - 200, y: e.clientY + 14 })}><I n="plus" s={13} /> Panel ekle</button>
          <button className="btn ince kucuk" onClick={() => { localStorage.removeItem(anahtar(ben!.id, mod)); setDuzen(hazirDuzen(mod, ben!.birim)); s.tost(`${birim(ben!.birim).kisa} için hazır düzene dönüldü`) }} data-ipucu="Birimin hazır düzenine dön"><I n="rotate" s={13} /></button>
        </div>
      </Ust>
      {mod === 'pist' && <SaglikSeridi />}
      <div className="icerik">
        <div className="pit-izgara">
          {duzen.map((y, i) => (
            <section key={y.id} className={`pit-panel ${y.genis ? 'genis' : ''} ${hedef === i && suruklenen !== i ? 'hedef' : ''} ${suruklenen === i ? 'tasinan' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setHedef(i) }} onDragLeave={() => setHedef(null)} onDrop={() => { birak(i); setHedef(null); setSuruklenen(null) }}>
              <header draggable onDragStart={() => setSuruklenen(i)} onDragEnd={() => { setSuruklenen(null); setHedef(null) }}>
                <I n="grip" s={14} style={{ opacity: 0.35, cursor: 'grab' }} />
                <I n={PANEL[y.id][1]} s={15} />
                <b>{PANEL[y.id][0]}</b>
                <span style={{ flex: 1 }} />
                <button className="ikon-btn" onClick={() => yaz(duzen.map((x, j) => (j === i ? { ...x, genis: !x.genis } : x)))} data-ipucu={y.genis ? 'Daralt' : 'Genişlet'}><I n={y.genis ? 'chevron-left' : 'chevron-right'} s={14} /></button>
                <button className="ikon-btn" onClick={() => yaz(duzen.filter((_, j) => j !== i))} data-ipucu="Paneli kaldır"><I n="x" s={14} /></button>
              </header>
              <div className="pit-govde">{govde(y.id)}</div>
            </section>
          ))}
          {!duzen.length && <div className="bos" style={{ gridColumn: '1 / -1' }}>Bu modda panel yok. Panel ekle ile başla.</div>}
        </div>
      </div>
      {ekle && (
        <SagMenu x={ekle.x} y={ekle.y} kapat={() => setEkle(null)}>
          {eksik.map((p) => <MenuOge key={p} ikon={PANEL[p][1]} ad={PANEL[p][0]} onClick={() => { yaz([...duzen, { id: p, genis: false }]); setEkle(null) }} />)}
        </SagMenu>
      )}
      {parca && <ParcaCekmece p={parca} kapat={() => setParca(null)} />}
    </>
  )
}

// ---------- Atölye panelleri ----------
function GorevPanel() {
  const s = useS()
  const tr = useTarih()
  const b = bugunStr()
  const kapsam = s.kaptan ? s.veri.gorevler.filter((g) => s.ana || s.kapsam.includes(s.uye(g.atanan)?.birim ?? 'genel')) : s.veri.gorevler.filter((g) => g.atanan === s.ben!.id)
  const gor = new Set<string>()
  const l = kapsam.filter((g) => {
    if (gorevBittiMi(s.veri, g)) return false
    const k = g.grup ?? g.id
    if (gor.has(k)) return false
    gor.add(k)
    return true
  }).sort((a, c) => a.son.localeCompare(c.son)).slice(0, 7)
  if (!l.length) return <div className="bos">Bekleyen görev yok</div>
  return <>{l.map((g) => (
    <div key={g.grup ?? g.id} className="pit-satir">
      {g.atanan === s.ben!.id
        ? (g.test
            ? <button className="pit-kutu" onClick={() => s.git({ sayfa: 'gorevler', sekme: g.id })} data-ipucu="Test kaydı gir" />
            : <button className="pit-kutu" onClick={() => isiTamamla(s, g)} disabled={g.asama === 'kontrol'} data-ipucu={g.asama === 'kontrol' ? 'Kaptanın onayını bekliyor' : onayYetkisi(s.ben!, g) ? 'Bitti olarak işaretle' : 'Kontrole gönder'} />)
        : <Av u={s.uye(g.atanan)} s={20} />}
      <span className="pit-ad">{g.baslik}</span>
      <span className="etk" style={g.son < b ? { color: '#d93838' } : undefined}>{g.son < b ? 'gecikti' : tr.kisa(g.son)}</span>
    </div>
  ))}<button className="pit-alt" onClick={() => s.git({ sayfa: s.kaptan ? 'kaptan' : 'gorevler' })}>Tümünü gör</button></>
}

function YoklamaPanel() {
  const s = useS()
  const b = bugunStr()
  const gecmis = s.veri.etkinlikler.filter((e) => e.tarih <= b && !e.toplanti && !e.etkinlik && (s.ana || e.birim === s.ben!.birim)).sort((a, c) => (c.tarih + c.saat).localeCompare(a.tarih + a.saat))
  const e = gecmis.find((x) => s.veri.yoklama[x.id]) ?? gecmis[0]
  if (!e) return <div className="bos">Henüz çalışma yok</div>
  const kisiler = s.veri.uyeler.filter((u) => e.birim === 'genel' || u.birim === e.birim)
  const gelen = s.veri.yoklama[e.id] ?? []
  return (
    <>
      <div className="pit-satir" style={{ borderTop: 0 }}><span className="pit-ad"><b>{e.baslik}</b></span><span className="etk">{e.tarih === b ? 'bugün' : e.tarih.slice(8) + '.' + e.tarih.slice(5, 7)} · {gelen.length}/{kisiler.length}</span></div>
      <div className="pit-yuzler">{kisiler.map((u) => <span key={u.id} style={{ opacity: gelen.includes(u.id) ? 1 : 0.3 }} title={`${u.ad}${gelen.includes(u.id) ? '' : ' · gelmedi'}`}><Av u={u} s={26} /></span>)}</div>
      {s.kaptan && <button className="pit-alt" onClick={() => s.git({ sayfa: 'kaptan', sekme: 'yoklama' })}>Yoklama al</button>}
    </>
  )
}

function MalzemePanel() {
  const s = useS()
  const l = (s.veri.malzemeler ?? []).filter((m) => !m.arsiv && m.miktar <= m.min && (s.ana || m.birim === s.ben!.birim)).slice(0, 7)
  if (!l.length) return <div className="bos">Stok eşiğinin altında malzeme yok</div>
  return <>{l.map((m) => (
    <div key={m.id} className="pit-satir">
      <span className="pit-ad">{m.ad}</span>
      {m.siparis ? <span className="rozet" style={{ ['--c' as string]: '#3E7BE0' }}>sipariş verildi</span> : <span className="etk" style={{ color: m.miktar ? undefined : '#d93838' }}>{m.miktar} / {m.min} {m.olcu}</span>}
    </div>
  ))}<button className="pit-alt" onClick={() => s.git({ sayfa: 'malzeme' })}>Malzeme listesi</button></>
}

function SohbetPanel({ kanal }: { kanal: string }) {
  const s = useS()
  const [m, setM] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const l = s.veri.mesajlar.filter((x) => x.kanal === kanal).slice(-12)
  useEffect(() => { ref.current?.scrollTo(0, ref.current.scrollHeight) }, [l.length])
  const gonder = () => { const t = m.trim(); if (!t) return; s.guncelle((v) => ({ ...v, mesajlar: [...v.mesajlar, { id: yeniId('m'), kanal, yazar: s.ben!.id, zaman: new Date().toISOString(), metin: t }] })); setM('') }
  const ad = `#${kanalListesi(s.veri).find((k) => k.id === kanal)?.ad ?? kanal}`
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div ref={ref} className="pit-mesajlar">
        {!l.length && <div className="bos">Mesaj yok</div>}
        {l.map((x) => <div key={x.id} className="pit-mesaj"><Av u={s.uye(x.yazar)} s={22} /><div><b>{s.uye(x.yazar)?.ad.split(' ')[0]}</b> <span className="etk">{x.zaman.slice(11, 16)}</span><div>{x.metin}</div></div></div>)}
      </div>
      <input className="alan" style={{ marginTop: 8 }} placeholder={`${ad} yaz…`} value={m} onChange={(e) => setM(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') gonder() }} />
    </div>
  )
}

// ---------- Pist panelleri ----------
interface Ornek { t: number; hiz: number; akim: number; sicak: number; soc: number }
const sinir = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
const ornek = (t: number): Ornek => {
  const s = t / 2
  const hiz = sinir(38 + 18 * Math.sin(s / 7 - 0.6) + 2 * Math.sin(s), 8, 58)
  return { t, hiz, akim: sinir(28 + 18 * Math.sin(s / 7) + 2 * Math.sin(s * 2.1), 0, 50), sicak: 34 + 4 * Math.sin(s / 15) + (t % 160 > 120 ? (t % 160 - 120) * 0.55 : 0), soc: 78 - t * 0.01 }
}
/** Sahte telemetri akışı (gerçekte araç → LoRa → çadır bilgisayarı → Supabase Realtime). Tüm paneller aynı akışı paylaşır. */
let akisT = 120
let akis: Ornek[] = Array.from({ length: 120 }, (_, i) => ornek(i))
const dinleyen = new Set<() => void>()
let zaman = 0
function useAkis() {
  const [, setN] = useState(0)
  useEffect(() => {
    const f = () => setN((n) => n + 1); dinleyen.add(f)
    if (!zaman) zaman = window.setInterval(() => { akis = [...akis, ornek(akisT++)].slice(-240); dinleyen.forEach((g) => g()) }, 500)
    return () => { dinleyen.delete(f); if (!dinleyen.size) { clearInterval(zaman); zaman = 0 } }
  }, [])
  return akis
}
const ESIK = 45

function SaglikSeridi() {
  const l = useAkis()
  const o = l[l.length - 1] ?? ornek(0)
  const renk = (k: boolean) => (k ? '#d93838' : undefined)
  return (
    <div className="pit-serit">
      <span><I n="battery" s={14} /> SOC <b>%{o.soc.toFixed(0)}</b></span>
      <span style={{ color: renk(o.sicak > ESIK) }}><I n="activity" s={14} /> En sıcak modül <b>{o.sicak.toFixed(1)} °C</b></span>
      <span><I n="gauge" s={14} /> Hız <b>{o.hiz.toFixed(0)} km/s</b></span>
      <span><I n="wifi" s={14} /> LoRa <b>bağlı</b></span>
      <span className="etk" style={{ marginLeft: 'auto' }}><I n="bell-off" s={13} /> Genel sohbet sessizde</span>
    </div>
  )
}

function TelemetriPanel() {
  const s = useS()
  const canli = useAkis()
  const [donuk, setDonuk] = useState<Ornek[] | null>(null)
  const [imlec, setImlec] = useState(0)
  const l = donuk ?? canli
  const i = donuk ? imlec : l.length - 1
  const o = l[i]
  if (!o) return <div className="bos">Veri bekleniyor…</div>
  const G = 300, Y = 90
  const cizgi = (f: (x: Ornek) => number, max: number) => l.map((x, j) => `${(j / Math.max(1, l.length - 1)) * G},${Y - (f(x) / max) * Y}`).join(' ')
  const asim = o.sicak > ESIK
  const arizaAc = () => {
    const id = yeniId('ts')
    const ar: Test = { id, tarih: bugunStr(), saat: new Date().toTimeString().slice(0, 5), baslik: `Modül sıcaklığı ${o.sicak.toFixed(1)} °C`, altSistem: 'Batarya', birim: 'elektronik', tur: 'ariza', sonuc: 'acik', yapanlar: [s.ben!.id], amac: `Pist sürüşünde ${ESIK} °C eşiği aşıldı.`, olcumler: [{ ad: 'Sıcaklık', deger: o.sicak.toFixed(1), birim: '°C', max: String(ESIK) }, { ad: 'Akım', deger: o.akim.toFixed(1), birim: 'A' }, { ad: 'Hız', deger: o.hiz.toFixed(0), birim: 'km/s' }], ekler: [], nerede: 'surus', onem: 'orta', sorumlu: s.ben!.id }
    s.guncelle((v) => ({ ...v, testler: [ar, ...v.testler] })); s.kaydet('gorev', `Telemetriden arıza kaydı açtı: ${ar.baslik}`); s.tost('Arıza kaydı açıldı')
  }
  return (
    <div>
      <div className="pit-sayilar">
        <div><span className="etk">Hız</span><b>{o.hiz.toFixed(0)}<small> km/s</small></b></div>
        <div><span className="etk">Akım</span><b>{o.akim.toFixed(1)}<small> A</small></b></div>
        <div style={{ color: asim ? '#d93838' : undefined }}><span className="etk">Modül sıc.</span><b>{o.sicak.toFixed(1)}<small> °C</small></b></div>
        <div><span className="etk">SOC</span><b>%{o.soc.toFixed(0)}</b></div>
      </div>
      <svg viewBox={`0 0 ${G} ${Y}`} preserveAspectRatio="none" className="pit-grafik">
        <line x1="0" x2={G} y1={Y - (ESIK / 60) * Y} y2={Y - (ESIK / 60) * Y} stroke="#d93838" strokeOpacity=".35" strokeWidth="1" />
        <polyline points={cizgi((x) => x.hiz, 60)} fill="none" stroke="var(--ton)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
        <polyline points={cizgi((x) => x.sicak, 60)} fill="none" stroke="#E0782E" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
        {donuk && <line x1={(i / Math.max(1, l.length - 1)) * G} x2={(i / Math.max(1, l.length - 1)) * G} y1="0" y2={Y} stroke="var(--yazi)" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
      </svg>
      <div className="etk" style={{ display: 'flex', gap: 12, margin: '2px 0 8px' }}><span style={{ color: 'var(--ton)' }}>— hız</span><span style={{ color: '#E0782E' }}>— modül sıcaklığı</span><span style={{ color: '#d93838' }}>— {ESIK} °C eşik</span></div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button className="btn ince kucuk" onClick={() => { if (donuk) setDonuk(null); else { setDonuk(canli); setImlec(canli.length - 1) } }}><I n={donuk ? 'play' : 'rotate'} s={13} />{donuk ? 'Canlıya dön' : 'Geri sar'}</button>
        {donuk ? <input type="range" min={0} max={l.length - 1} value={i} onChange={(e) => setImlec(+e.target.value)} style={{ flex: 1 }} /> : <span className="etk" style={{ flex: 1 }}>Canlı · son {Math.round(l.length / 2)} sn</span>}
        {asim && <button className="btn kirmizi kucuk" onClick={arizaAc}><I n="alert" s={13} /> Arıza kaydı aç</button>}
      </div>
    </div>
  )
}

function AracPanel({ sec }: { sec: (p: AracParca) => void }) {
  const s = useS()
  const parcalar = aracParcalari(aktifSezon(s.veri).aracModu)
  const acikAriza = (p: string) => s.veri.testler.some((t) => t.tur === 'ariza' && !['cozuldu'].includes(t.sonuc) && (icerir(t.altSistem, KELIME[p] ?? []) || icerir(t.baslik, KELIME[p] ?? [])))
  return (
    <div className="pit-arac">
      <img src="/arac/yanki-ust.webp" alt="YANKI üstten görünüm" draggable={false} />
      {NOKTA.map((n, i) => { const p = parcalar.find((x) => x.id === n.p); if (!p) return null; return (
        <button key={i} className={`pit-nokta ${acikAriza(p.id) ? 'ariza' : ''}`} style={{ left: `${n.x}%`, top: `${n.y}%` }} onClick={() => sec(p)} data-ipucu={p.ad} />
      ) })}
    </div>
  )
}

function ParcaCekmece({ p, kapat }: { p: AracParca; kapat: () => void }) {
  const s = useS()
  const k = KELIME[p.id] ?? [p.ad.toLocaleLowerCase('tr')]
  const gorevler = s.veri.gorevler.filter((g) => g.durum === 'bekliyor' && (icerir(g.baslik, k) || icerir(g.aciklama, k)))
  const testler = s.veri.testler.filter((t) => icerir(t.altSistem, k) || icerir(t.baslik, k)).slice(0, 6)
  const mesajlar = s.veri.mesajlar.filter((m) => icerir(m.metin, k)).slice(-5)
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape') kapat() }; addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [kapat])
  const baslik = (a: string, n: number) => <div className="pit-cek-baslik">{a}<span className="etk">{n}</span></div>
  return (
    <>
      <div style={{ position: 'fixed', inset: 0, zIndex: 90 }} onClick={kapat} />
      <aside className="pit-cekmece">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><b style={{ fontSize: 16 }}>{p.ad}</b><span className="rozet" style={{ ['--c' as string]: birim(p.birim).renk }}>{birim(p.birim).kisa}</span><button className="ikon-btn" style={{ marginLeft: 'auto' }} onClick={kapat}><I n="x" s={15} /></button></div>
        <div className="etk" style={{ margin: '2px 0 10px' }}>{p.model || 'Model girilmedi'} · ölçülen: {p.olcum}</div>
        {baslik('Açık görevler', gorevler.length)}
        {gorevler.map((g) => <div key={g.id} className="pit-satir"><Av u={s.uye(g.atanan)} s={20} /><span className="pit-ad">{g.baslik}</span></div>)}
        {!gorevler.length && <div className="etk pit-yok">Bu parçaya bağlı açık görev yok</div>}
        {baslik('Test ve arızalar', testler.length)}
        {testler.map((t) => <button key={t.id} className="pit-satir" style={{ width: '100%' }} onClick={() => { s.git({ sayfa: 'test', sekme: t.id }); kapat() }}><I n={t.tur === 'ariza' ? 'alert' : 'flask'} s={14} c={t.tur === 'ariza' && t.sonuc !== 'cozuldu' ? '#d93838' : undefined} /><span className="pit-ad">{t.baslik}</span><span className="etk">{t.tarih.slice(5).split('-').reverse().join('.')}</span></button>)}
        {!testler.length && <div className="etk pit-yok">Kayıt yok</div>}
        {baslik('Sohbette geçenler', mesajlar.length)}
        {mesajlar.map((m) => <button key={m.id} className="pit-mesaj" style={{ width: '100%', textAlign: 'left' }} onClick={() => { s.git({ sayfa: 'kanal', kanal: m.kanal }); kapat() }}><Av u={s.uye(m.yazar)} s={20} /><div style={{ minWidth: 0 }}><span className="etk">#{kanalListesi(s.veri).find((x) => x.id === m.kanal)?.ad ?? m.kanal}</span><div className="pit-tek">{m.metin}</div></div></button>)}
        {!mesajlar.length && <div className="etk pit-yok">Mesaj yok</div>}
      </aside>
    </>
  )
}

function ArizaPanel() {
  const s = useS()
  const l = s.veri.testler.filter((t) => t.tur === 'ariza' && t.sonuc !== 'cozuldu')
  const ONEM: Record<string, string> = { dusuk: '#6B7280', orta: '#E5A11B', yuksek: '#E0782E', kritik: '#d93838' }
  const ilet = (a: Test) => {
    const testId = yeniId('ts')
    const son = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10)
    const sorumlu = a.sorumlu ?? s.ben!.id
    s.guncelle((v) => ({
      ...v,
      testler: [{ id: testId, tarih: bugunStr(), baslik: `${a.baslik}: doğrulama testi`, altSistem: a.altSistem, birim: a.birim, tur: 'test', sonuc: 'acik', yapanlar: [sorumlu], amac: `"${a.baslik}" arızasının giderildiğini doğrulamak.`, olcumler: a.olcumler.map((o) => ({ ...o, deger: '' })), ekler: [], iliskili: a.id }, ...v.testler.map((t) => (t.id === a.id && t.sonuc === 'acik' ? { ...t, sonuc: 'inceleniyor' as const } : t))],
      gorevler: [{ id: yeniId('gr'), baslik: `${a.baslik} arızasını gider`, aciklama: [a.belirtiler, a.olasiNeden && `Olası neden: ${a.olasiNeden}`].filter(Boolean).join('\n') || a.amac, atayan: s.ben!.id, atanan: sorumlu, son, durum: 'bekliyor' }, ...v.gorevler],
    }))
    s.kaydet('gorev', `${a.baslik} arızası için test kaydı ve görev açtı`)
    s.tost(`Test kaydı ve görev açıldı (${s.uye(sorumlu)?.ad.split(' ')[0]})`)
  }
  if (!l.length) return <div className="bos">Açık arıza yok</div>
  return <>{l.map((a) => {
    const bagli = s.veri.testler.some((t) => t.iliskili === a.id && t.tur === 'test' && t.tarih >= a.tarih)
    return (
      <div key={a.id} className="pit-satir">
        <i className="pit-onem" style={{ background: ONEM[a.onem ?? 'orta'] }} />
        <button className="pit-ad" style={{ textAlign: 'left' }} onClick={() => s.git({ sayfa: 'test', sekme: a.id })}>{a.baslik}<div className="etk">{a.altSistem} · {s.uye(a.sorumlu ?? '')?.ad.split(' ')[0] ?? 'sorumlu yok'}</div></button>
        {bagli ? <span className="etk">testi açık</span> : <button className="btn ince kucuk" onClick={() => ilet(a)} data-ipucu="Doğrulama testi kaydı ve sorumluya görev açar"><I n="plus" s={12} /> Test + görev</button>}
      </div>
    )
  })}</>
}

// ---------- Yönetim panelleri ----------
function RaporPanel() {
  const s = useS()
  const once = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)
  const kisiler = s.veri.uyeler.filter((u) => s.ana || s.kapsam.includes(u.birim))
  const yazan = new Set(s.veri.raporlar.filter((r) => r.tarih >= once).map((r) => r.uye))
  const yazmayan = kisiler.filter((u) => !yazan.has(u.id))
  const oran = kisiler.length ? (kisiler.length - yazmayan.length) / kisiler.length : 0
  return (
    <>
      <div className="pit-buyuk"><b>{kisiler.length - yazmayan.length}</b><span className="etk"> / {kisiler.length} kişi bu hafta rapor yazdı</span></div>
      <div className="pit-cubuk"><i style={{ width: `${oran * 100}%` }} /></div>
      {yazmayan.length > 0 && <><div className="etk" style={{ margin: '10px 0 6px' }}>Yazmayanlar</div><div className="pit-yuzler">{yazmayan.map((u) => <span key={u.id} title={u.ad}><Av u={u} s={26} /></span>)}</div></>}
    </>
  )
}

function TTRPanel() {
  const s = useS()
  const l = ttrListesi(s.veri)
  const yuzde = Math.round(ttrIlerleme(l) * 100)
  const geciken = l.filter((b) => b.durum !== 'bitti').sort((a, c) => a.son.localeCompare(c.son))
  return (
    <>
      <div className="pit-buyuk"><b>%{yuzde}</b><span className="etk"> tamamlandı · {l.filter((b) => b.durum === 'bitti').length}/{l.length} bölüm</span></div>
      <div className="pit-cubuk"><i style={{ width: `${yuzde}%` }} /></div>
      {geciken.slice(0, 4).map((b) => <div key={b.id} className="pit-satir"><span className="pit-ad">{b.ad}</span><span className="rozet" style={{ ['--c' as string]: TTR_DURUM[b.durum][1] }}>{TTR_DURUM[b.durum][0]}</span></div>)}
      <button className="pit-alt" onClick={() => s.git({ sayfa: 'ttr' })}>TTR ilerleyişi</button>
    </>
  )
}

function SezonPanel() {
  const s = useS()
  const tr = useTarih()
  const b = bugunStr()
  const l = sezonTeslimleri(aktifSezon(s.veri)).filter((x) => x.tarih >= b).slice(0, 5)
  const gun = (t: string) => Math.ceil((new Date(t).getTime() - new Date(b).getTime()) / 864e5)
  if (!l.length) return <div className="bos">Yaklaşan teslim yok</div>
  return <>{l.map((x) => <div key={x.id} className="pit-satir"><i className="pit-onem" style={{ background: x.renk }} /><span className="pit-ad">{x.ad}<div className="etk">{tr.kisa(x.tarih)}</div></span><b>{gun(x.tarih)}</b><span className="etk">gün</span></div>)}</>
}

function EkipPanel() {
  const s = useS()
  const b = bugunStr()
  const birimler = (['elektronik', 'mekanik', 'kompozit', 'sosyal'] as BirimId[]).filter((x) => s.ana || s.kapsam.includes(x))
  return <>{birimler.map((x) => {
    const u = s.veri.uyeler.filter((y) => y.birim === x)
    const g = s.veri.gorevler.filter((y) => y.durum === 'bekliyor' && u.some((z) => z.id === y.atanan))
    const gec = g.filter((y) => y.son < b).length
    return <div key={x} className="pit-satir"><i className="pit-onem" style={{ background: birim(x).renk }} /><span className="pit-ad">{birim(x).kisa}<div className="etk">{u.length} kişi</div></span><span className="etk">{g.length} açık görev{gec ? <b style={{ color: '#d93838' }}> · {gec} gecikmiş</b> : null}</span></div>
  })}</>
}

