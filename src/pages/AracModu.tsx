// Araç Modu (ÖRNEK TASARIM, 02.12.2026): YANKI'nın canlı telemetrisi tam ekran kokpit görünümünde.
// Gerçekte veri: araç (LoRa) → çadır bilgisayarı → Supabase Realtime. Şimdilik sahte veri üretilir.
// Sadece izleme: yarışta uygulamadan araca hiçbir komut gitmez (kaptanlar dahil, telemetri tek yönlü).
// Tek istisna Votol sürücüler sayfası: garajda USB kabloyla, yetkili kişi sürücü ayarı yazabilir.
import { useEffect, useRef, useState } from 'react'
import * as L from 'lucide-react'
import { useS } from '../store'
import { sesAcik, sesAyarla, sesDurdur, sesGaraj, sesYaris } from '../ses'
import { aktifSezon, aracParcalari, birim, type AracKurulum, type BirimId } from '../data/demo'
import Arac3D from './Arac3D'

type Durum = 'iyi' | 'uyari' | 'ariza'
interface Ornek { t: number; hiz: number; akim: number }
interface BotNot { id: number; saat: string; tur: Durum | 'bilgi'; metin: string; taslak?: boolean }

const RENK: Record<Durum, string> = { iyi: '#2FD29A', uyari: '#F5B53D', ariza: '#FF4D5E' }
const saatYaz = (d = new Date()) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`
const sinir = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))

/** Sahte telemetri: tur boyunca hızlanıp yavaşlayan araç (YANKI: 18S16P, 2×Votol EM100 25 A sınırı, 2×2 kW arka göbek motoru) */
function useTelemetri(ariza: boolean) {
  const [t, setT] = useState(0)
  useEffect(() => { const z = setInterval(() => setT((x) => x + 1), 500); return () => clearInterval(z) }, [])
  const s = t / 2
  const gaz = 0.55 + 0.4 * Math.sin(s / 7) + 0.08 * Math.sin(s * 1.3)
  const hiz = sinir(38 + 18 * Math.sin(s / 7 - 0.6) + 2 * Math.sin(s), 8, 58)
  const akimSol = sinir(14 + 9 * gaz + Math.sin(s * 2.1), 0, 25)
  const akimSag = ariza ? 0 : sinir(14.5 + 9 * gaz + Math.cos(s * 1.7), 0, 25)
  const soc = 78 - t * 0.004
  const paket = 45 + (75.6 - 45) * (soc / 100) - (akimSol + akimSag) * 0.035
  const hucre = paket / 18
  const moduller = Array.from({ length: 9 }, (_, i) => ({ v: hucre - 0.012 * ((i * 7) % 5) + 0.004 * Math.sin(s + i), c: 31 + ((i * 5) % 7) + 1.5 * Math.sin(s / 5 + i) + (i === 6 ? 4 : 0) }))
  const votolSagC = ariza ? 86 : 61 + 6 * Math.sin(s / 9)
  return {
    t, hiz, akimSol, akimSag, soc, paket, moduller,
    hucreMin: Math.min(...moduller.map((m) => m.v)), hucreMax: Math.max(...moduller.map((m) => m.v)),
    sicakMax: Math.max(...moduller.map((m) => m.c)),
    votolSolC: 54 + 5 * Math.sin(s / 8), votolSagC,
    motorSolC: 48 + 4 * Math.sin(s / 11), motorSagC: ariza ? 52 : 49 + 4 * Math.cos(s / 10),
    rpmSol: hiz * 9.15, rpmSag: ariza ? 0 : hiz * 9.15,
    imd: 612 + 20 * Math.sin(s / 13), yardimci: 12.6 + 0.05 * Math.sin(s),
    rssi: -91 + Math.round(3 * Math.sin(s / 4)), paketYas: 0.2 + 0.25 * Math.abs(Math.sin(s * 3)),
  }
}

export default function AracModu() {
  const s = useS()
  const k = aktifSezon(s.veri).aracModu
  return k?.durum === 'hazir' ? <Kokpit k={k} /> : <Atolye k={k} />
}

/** Araç hazır değilken: garaj kepengi açılır, atölye ortamı. Birimlerin parça ilerlemesi görünür; kaptan Araç ayarları'na gider. */
function Atolye({ k }: { k?: AracKurulum }) {
  const s = useS()
  const z = aktifSezon(s.veri)
  const [giris, setGiris] = useState(s.katman !== 'arac:geri')
  const [ses, setSes] = useState(sesAcik)
  useEffect(() => { if (giris) sesGaraj(); return sesDurdur }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [atla, setAtla] = useState(s.katman === 'arac:geri')
  const [cikis, setCikis] = useState(false)
  const girisBitti = (erken = true) => { setGiris(false); if (erken) { setAtla(true); sesDurdur() } }
  const sesDegis = () => { const y = !ses; sesAyarla(y); setSes(y); if (!y) sesDurdur() }
  const kapat = () => { setCikis(true); setTimeout(() => s.katmanAc(null), 260) }
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (giris) girisBitti(); else kapat() } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f) }) // eslint-disable-line react-hooks/exhaustive-deps
  const parcalar = aracParcalari(k)
  const birimler = (['elektronik', 'mekanik', 'kompozit'] as BirimId[]).map((b) => { const l = parcalar.filter((p) => p.birim === b); return { b, l, ok: l.filter((p) => p.durum === 'takildi' || p.durum === 'test').length } })
  const ad = k?.ad || (z.arac && !/tasar/i.test(z.arac) ? z.arac : `${z.ad} aracı`)
  const benimBirim = s.ben && ['elektronik', 'mekanik', 'kompozit'].includes(s.ben.birim) ? s.ben.birim : null
  return (
    <div className={`am at ${cikis ? 'am-cik' : ''} ${atla ? 'am-atla' : ''}`}>
      <GarajOrtam />
      <div className="am-ust">
        <div className="am-baslik"><span className="am-logo"><img src="/logo-k.png" alt="" /></span><div><b>ATÖLYE</b><span>Araç Modu</span></div></div>
        <span className="am-cip canli uyari"><i />ATÖLYEDE</span>
        <span className="am-bosluk" />
        <span className="am-cip izle"><L.Eye size={14} /> Sadece izleme</span>
        <button className="am-btn" onClick={() => s.katmanAc('votol:sag')}><L.Cpu size={14} /> Votol</button>
        {s.kaptan && <button className="am-btn" onClick={() => s.katmanAc(`arac-ayar${s.ana ? '' : benimBirim ? ':' + benimBirim : ''}`)}><L.Settings2 size={14} /> Araç ayarları</button>}
        <button className="am-btn am-ses" onClick={sesDegis} title={ses ? 'Sesleri kapat' : 'Sesleri aç'}>{ses ? <L.Volume2 size={15} /> : <L.VolumeX size={15} />}</button>
        <button className="am-btn" onClick={kapat}><L.X size={15} /> Çık <kbd>Esc</kbd></button>
      </div>
      <div className="am-izgara at-govde">
        <div className="at-sahne">
          <svg viewBox="0 0 640 300" className="at-cizim" aria-hidden>
            <path className="at-hat" d="M70 200 C 90 150, 150 120, 230 104 C 300 90, 380 70, 440 92 C 500 112, 560 150, 580 196 L 580 214 L 70 214 Z" />
            <path className="at-hat at-ic" d="M250 106 C 300 96, 370 86, 420 100 L 430 150 L 240 150 Z" />
            <circle className="at-hat at-teker" cx="170" cy="214" r="38" /><circle className="at-hat at-teker" cx="480" cy="214" r="38" />
            <circle className="at-jant" cx="170" cy="214" r="18" /><circle className="at-jant" cx="480" cy="214" r="18" />
            <rect x="90" y="254" width="460" height="9" rx="2" className="at-lift" />
            <rect x="118" y="263" width="12" height="37" className="at-lift-ayak" /><rect x="510" y="263" width="12" height="37" className="at-lift-ayak" />
            <path className="at-olcu" d="M70 238 H580 M70 232 V244 M580 232 V244" /><text x="325" y="232" className="at-olcu-y">ÖLÇÜLER BELİRLENİYOR</text>
          </svg>
          <div className="at-anahtar"><L.Wrench size={30} strokeWidth={1.6} /></div>
          {[0, 1, 2, 3, 4, 5].map((i) => <i key={i} className="at-kivilcim" style={{ animationDelay: `${i * 0.37}s`, left: `${46 + (i % 3) * 3}%` }} />)}
        </div>
        <div className="at-pano">
          <div className="at-pano-ust"><span>İŞ EMRİ</span><b>{z.ad}</b></div>
          <h1>{ad} atölyede</h1>
          <p>Araç henüz hazır değil. Birimler parçalarını girip bilgisayar araca bağlanınca Araç Modu canlı açılır ve arızalar izlenmeye başlar.</p>
          <div className="at-birimler">
            {birimler.map(({ b, l, ok }) => (
              <div key={b} className="at-birim">
                <div className="at-birim-ust"><i style={{ background: birim(b).renk }} /><b>{birim(b).ad}</b><span>{ok}/{l.length} parça araçta</span></div>
                <div className="at-cubuk"><i style={{ width: `${l.length ? (ok / l.length) * 100 : 0}%`, background: birim(b).renk }} /></div>
              </div>
            ))}
            <div className="at-birim"><div className="at-birim-ust"><L.Box size={13} /><b>3D model</b><span>{k?.model ? k.model.dosya : 'Yüklenmedi'}</span></div></div>
            <div className="at-birim"><div className="at-birim-ust"><L.Cable size={13} /><b>Araca bağlantı</b><span>Bekliyor</span></div></div>
          </div>
          {s.kaptan
            ? <button className="at-kur" onClick={() => s.katmanAc(`arac-ayar${s.ana ? '' : benimBirim ? ':' + benimBirim : ''}`)}><L.Settings2 size={15} /> {s.ana ? 'Araç ayarları' : `${birim((benimBirim ?? 'elektronik') as BirimId).ad} parçalarını gir`}</button>
            : <div className="at-bilgi"><L.Info size={14} /> Araç hazır olunca buradan canlı izleyebileceksin. Yarışta uygulamadan araca hiçbir şey gönderilmez.</div>}
        </div>
      </div>
      {giris && <GarajGiris bitti={girisBitti} />}
    </div>
  )
}

/** Atölye arka planı: delikli alet panosu, asılı aletler, tavan lambaları, zemin, alet arabası, lastikler */
function GarajOrtam() {
  const aletler: [L.LucideIcon, number, number, number, number][] = [
    [L.Wrench, 6, 15, 46, -30], [L.Hammer, 11, 13, 50, 12], [L.Ruler, 16, 16, 44, 80], [L.Drill, 21, 14, 52, 0], [L.Scissors, 26.5, 16, 38, 90],
    [L.Cable, 72, 14, 48, 0], [L.PlugZap, 77, 16, 40, 0], [L.SprayCan, 82, 14, 42, 0], [L.Wrench, 86.5, 15, 40, 60], [L.HardHat, 91.5, 14, 46, 0],
  ]
  return (
    <div className="at-ortam" aria-hidden>
      <div className="at-pano-duvar" />
      {aletler.map(([C, x, y, s, r], i) => (
        <div key={i} className={`at-alet ${i % 4 === 1 ? 'sallan' : ''}`} style={{ left: `${x}%`, top: `${y}%`, ["--r" as string]: `${r}deg`, animationDelay: `${i * 0.3}s` }}>
          <span className="at-golge"><C size={s} strokeWidth={1.4} /></span><C size={s} strokeWidth={1.4} />
        </div>
      ))}
      {[22, 50, 78].map((x, i) => <div key={x} className="at-lamba" style={{ left: `${x}%`, animationDelay: `${i * 0.9}s` }}><i /><span /></div>)}
      <div className="at-zemin"><div className="at-serit" /></div>
      <div className="at-araba">{[0, 1, 2, 3].map((i) => <i key={i} />)}<span /><span /></div>
      <div className="at-lastik l1" /><div className="at-lastik l2" /><div className="at-lastik l3" />
    </div>
  )
}

/** Araç hazır değilken giriş: tavan lambaları titreyerek yanar, garaj kepengi yukarı açılır */
function GarajGiris({ bitti }: { bitti: (erken?: boolean) => void }) {
  useEffect(() => { const z = setTimeout(() => bitti(false), 2500) ; return () => clearTimeout(z) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="gg" onClick={() => bitti()}>
      <div className="gg-kepenk">
        <div className="gg-lambalar">{[0, 1, 2].map((i) => <i key={i} style={{ animationDelay: `${0.1 + i * 0.12}s` }} />)}</div>
        <div className="gg-yazi"><b>ATÖLYE</b><span>ALFA ETA · ARAÇ MODU</span></div>
        <div className="gg-kulp" />
        <div className="gg-serit" />
      </div>
      <div className="gg-isik" />
    </div>
  )
}

function Kokpit({ k }: { k: AracKurulum }) {
  const s = useS()
  const [ariza, setAriza] = useState(false)
  const [cikis, setCikis] = useState(false)
  const [giris, setGiris] = useState(s.katman !== 'arac:geri')
  const [ses, setSes] = useState(sesAcik)
  useEffect(() => { if (giris) sesYaris(); return sesDurdur }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [atla, setAtla] = useState(s.katman === 'arac:geri')
  const girisBitti = (erken = true) => { setGiris(false); if (erken) { setAtla(true); sesDurdur() } }
  const sesDegis = () => { const y = !ses; sesAyarla(y); setSes(y); if (!y) sesDurdur() }
  const d = useTelemetri(ariza)
  const [gecmis, setGecmis] = useState<Ornek[]>([])
  const [notlar, setNotlar] = useState<BotNot[]>(() => [
    { id: 1, saat: '14:02:11', tur: 'bilgi', metin: 'Test sürüşü başladı. Pilot: Mustafa. Hava 17 °C, pist kuru.' },
    { id: 2, saat: '14:05:40', tur: 'iyi', metin: 'Hücre farkı 38 mV. Dengeleme normal, BMS aktif balans çalışıyor.' },
    { id: 3, saat: '14:09:02', tur: 'uyari', metin: 'Modül 7 diğerlerinden 4 °C sıcak. Fan devrede, izlemeye aldım.' },
  ])
  const nid = useRef(10)
  const kapat = () => { setCikis(true); setTimeout(() => s.katmanAc(null), 260) }

  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (giris) girisBitti(); else kapat() } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f) }) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setGecmis((g) => [...g.slice(-119), { t: d.t, hiz: d.hiz, akim: d.akimSol + d.akimSag }]) }, [d.t]) // eslint-disable-line react-hooks/exhaustive-deps

  const arizaYap = () => {
    if (ariza) { setAriza(false); setNotlar((l) => [{ id: nid.current++, saat: saatYaz(), tur: 'iyi', metin: 'Sağ Votol yeniden başladı, akım normale döndü. Arıza kaydı kaptan onayında duruyor.' }, ...l]); return }
    setAriza(true)
    setNotlar((l) => [
      { id: nid.current++, saat: saatYaz(), tur: 'ariza', metin: 'Sağ arka sürücüde aşırı sıcaklık (86 °C) ve akım kesildi. Araç tek motorla gidiyor, hız düşebilir.', taslak: true },
      ...l,
    ])
  }

  const genel: Durum = ariza ? 'ariza' : d.sicakMax > 37 ? 'uyari' : 'iyi'
  const votolSag: Durum = ariza ? 'ariza' : d.votolSagC > 65 ? 'uyari' : 'iyi'
  const modulD = (c: number): Durum => (c >= 45 ? 'ariza' : c >= 37 ? 'uyari' : 'iyi')
  const batD: Durum = d.sicakMax >= 45 ? 'ariza' : d.sicakMax >= 37 ? 'uyari' : 'iyi'
  const kw = (d.paket * (d.akimSol + d.akimSag)) / 1000

  return (
    <div className={`am ${cikis ? 'am-cik' : ''} ${ariza ? 'am-ariza' : ''} ${atla ? 'am-atla' : ''}`}>
      <div className="am-ust">
        <div className="am-baslik"><span className="am-logo"><img src="/logo-k.png" alt="" /></span><div><b>{k.ad.toLocaleUpperCase('tr')}</b><span>Araç Modu</span></div></div>
        <span className={`am-cip canli ${genel}`}><i />{ariza ? 'ARIZA' : 'CANLI'}</span>
        <span className="am-cip"><L.Radio size={14} /> LoRa {d.rssi} dBm</span>
        <span className="am-cip"><L.Timer size={14} /> Son veri {d.paketYas.toFixed(1)} sn önce</span>
        <span className="am-cip"><L.Flag size={14} /> Tur 3 · {String(12 + Math.floor(d.t / 120)).padStart(2, '0')}:{String(Math.floor(d.t / 2) % 60).padStart(2, '0')}</span>
        <span className="am-bosluk" />
        <span className="am-cip izle" data-ipucu="Yarışta uygulamadan araca komut gönderilemez. Votol ayarı sadece garajda USB ile yazılır."><L.Eye size={14} /> Sadece izleme</span>
        <button className="am-btn" onClick={() => s.katmanAc('votol:sag')}><L.Cpu size={14} /> Votol</button>
        {s.kaptan && <button className="am-btn" onClick={() => s.katmanAc('arac-ayar')}><L.Settings2 size={14} /> Ayarlar</button>}
        {s.kaptan && !s.online && <button className="am-btn" onClick={arizaYap}>{ariza ? <><L.RotateCcw size={14} /> Arızayı kaldır</> : <><L.Zap size={14} /> Demo: arıza oluştur</>}</button>}
        <button className="am-btn am-ses" onClick={sesDegis} title={ses ? 'Sesleri kapat' : 'Sesleri aç'}>{ses ? <L.Volume2 size={15} /> : <L.VolumeX size={15} />}</button>
        <button className="am-btn" onClick={kapat}><L.X size={15} /> Çık <kbd>Esc</kbd></button>
      </div>

      <div className="am-izgara">
        {/* Sol: batarya */}
        <section className="am-kart am-batarya">
          <h4><L.BatteryCharging size={15} /> Batarya <em className={batD}>{batD === 'iyi' ? 'Normal' : 'Sıcak modül'}</em></h4>
          <div className="am-halka-satir">
            <Halka yuzde={d.soc} renk={RENK[batD === 'iyi' ? 'iyi' : 'uyari']} />
            <div className="am-degerler">
              <Deger ad="Paket" d={`${d.paket.toFixed(1)} V`} />
              <Deger ad="Akım" d={`${(d.akimSol + d.akimSag).toFixed(1)} A`} />
              <Deger ad="Güç" d={`${kw.toFixed(2)} kW`} />
              <Deger ad="Kalan" d={`${((2935 * d.soc) / 100 / 1000).toFixed(2)} kWh`} />
            </div>
          </div>
          <div className="am-alt-baslik">Modüller <span>{k.seri}S{k.paralel}P · {k.modul} modül</span></div>
          <div className="am-moduller">
            {d.moduller.map((m, i) => (
              <div key={i} className={`am-modul ${modulD(m.c)}`} style={{ ['--k' as string]: `${sinir((m.c - 28) / 20, 0, 1)}` }}>
                <b>M{i + 1}</b><span>{m.v.toFixed(3)} V</span><span>{m.c.toFixed(1)} °C</span>
              </div>
            ))}
          </div>
          <div className="am-satirlar">
            <div><span>En düşük hücre</span><b>{d.hucreMin.toFixed(3)} V</b></div>
            <div><span>En yüksek hücre</span><b>{d.hucreMax.toFixed(3)} V</b></div>
            <div><span>Hücre farkı</span><b>{Math.round((d.hucreMax - d.hucreMin) * 1000)} mV</b></div>
            <div><span>En sıcak</span><b>{d.sicakMax.toFixed(1)} °C <small>uyarı 55 · kesme 70</small></b></div>
          </div>
        </section>

        {/* Orta: araç şeması ve hız */}
        <section className="am-orta">
          <Arac3D bolgeler={[
            { grup: 1, birim: 'elektronik', ad: 'Batarya', alt: `%${d.soc.toFixed(0)} · ${d.paket.toFixed(1)} V`, durum: batD, m: [-440, 465, 480] },
            { grup: 7, birim: 'elektronik', ad: 'BMS', alt: k.bms, durum: batD === 'ariza' ? 'ariza' : 'iyi', m: [-470, 490, 30] },
            { grup: 4, birim: 'elektronik', ad: 'Sol Votol', alt: `${d.akimSol.toFixed(0)} A · ${d.votolSolC.toFixed(0)} °C`, durum: 'iyi', m: [-305, 785, 60] },
            { grup: 3, birim: 'elektronik', ad: 'Sağ Votol', alt: ariza ? 'ÇIKIŞ KESİK' : `${d.akimSag.toFixed(0)} A · ${d.votolSagC.toFixed(0)} °C`, durum: votolSag, m: [-295, 290, 60] },
            { grup: 6, birim: 'elektronik', ad: 'Sol motor', alt: `${Math.round(d.rpmSol)} rpm`, durum: 'iyi', m: [-604, 1240, 340] },
            { grup: 5, birim: 'elektronik', ad: 'Sağ motor', alt: `${Math.round(d.rpmSag)} rpm`, durum: ariza ? 'uyari' : 'iyi', m: [-604, -160, 340] },
            { grup: 2, birim: 'elektronik', ad: 'Sigorta', alt: '50 A', durum: 'iyi', m: [-441, 465, 650] },
            { grup: 8, birim: 'elektronik', ad: 'AKS', alt: 'STM32', durum: 'iyi', m: [-620, 540, 30] },
            { grup: 20, birim: 'mekanik', ad: 'Şasi', alt: `Titreşim ${(0.25 + Math.abs(Math.sin(d.t / 3)) * 0.35).toFixed(2)} g`, durum: 'iyi', m: [150, 538, 180] },
            { grup: 21, birim: 'mekanik', ad: 'Fren', alt: `${Math.max(0, 22 * Math.sin(d.t / 9)).toFixed(0)} bar`, durum: 'iyi', m: [1000, 1000, 300] },
            { grup: 22, birim: 'mekanik', ad: 'Direksiyon', alt: `${(14 * Math.sin(d.t / 6)).toFixed(0)}°`, durum: 'iyi', m: [700, 538, 560] },
            { grup: 23, birim: 'mekanik', ad: 'Ön tekerlekler', alt: 'Kontrol listesi tamam', durum: 'iyi', m: [1000, 80, 300] },
            { grup: 24, birim: 'mekanik', ad: 'Roll cage', alt: 'Kontrol listesi tamam', durum: 'iyi', m: [-80, 538, 1000] },
            { grup: 30, birim: 'kompozit', ad: 'Kabuk', alt: 'Kontrol: çatlak yok', durum: 'iyi', m: [500, 538, 900] },
            { grup: 31, birim: 'kompozit', ad: 'Kapı', alt: 'Kapalı', durum: 'iyi', m: [80, 1020, 650] },
            { grup: 32, birim: 'kompozit', ad: 'Pilot koltuğu', alt: 'Kemer takılı', durum: 'iyi', m: [-60, 538, 420] },
          ]} />
          <div className="am-hiz">
            <div className="am-hiz-sayi"><b>{Math.round(d.hiz)}</b><span>km/s</span></div>
            <div className="am-hiz-bar"><i style={{ width: `${(d.hiz / 63.4) * 100}%` }} /></div>
            <div className="am-hiz-alt"><span>0</span><span>Azami 63 km/s</span></div>
          </div>
        </section>

        {/* Sağ: sürücüler ve güvenlik */}
        <section className="am-sag">
          <div className="am-kart">
            <h4><L.Cpu size={15} /> Sürücüler <span className="am-not">{k.surucu.replace(/^\d+×\s*/, '')} · {k.akimSinir} A sınır</span></h4>
            <Surucu ad="Sol arka" akim={d.akimSol} c={d.votolSolC} rpm={d.rpmSol} motorC={d.motorSolC} durum="iyi" />
            <Surucu ad="Sağ arka" akim={d.akimSag} c={d.votolSagC} rpm={d.rpmSag} motorC={d.motorSagC} durum={votolSag} hata={ariza ? 'Hata: aşırı sıcaklık, çıkış kesildi' : undefined} />
          </div>
          <div className="am-kart">
            <h4><L.ShieldCheck size={15} /> Güvenlik</h4>
            <div className="am-guv"><span>İzolasyon (IMD)</span><b className="iyi">{Math.round(d.imd)} kΩ</b><small>alarm ≤ 50 kΩ</small></div>
            <div className="am-guv"><span>Ana kontaktör</span><b className="iyi">Kapalı</b><small>BMS 70 °C'de açar</small></div>
            <div className="am-guv"><span>Acil durdurma</span><b className="iyi">Hazır</b><small>3 buton</small></div>
            <div className="am-guv"><span>12 V yardımcı</span><b className="iyi">{d.yardimci.toFixed(2)} V</b><small>DC-DC</small></div>
          </div>
        </section>

        {/* Alt: grafik ve AlfaEta bot */}
        <section className="am-kart am-grafik">
          <h4><L.Activity size={15} /> Son 60 saniye <span className="am-lejant"><i style={{ background: '#5AA9FF' }} />Hız <i style={{ background: '#F5B53D' }} />Toplam akım</span></h4>
          <Grafik g={gecmis} />
        </section>
        <section className="am-kart am-bot">
          <h4><span className="am-bot-av"><img src="/logo-k.png" alt="" /></span> AlfaEta bot <span className="am-not">aracı izliyor</span></h4>
          <div className="am-notlar">
            {notlar.map((n) => (
              <div key={n.id} className={`am-bnot ${n.tur}`}>
                <span className="am-saat">{n.saat}</span>
                <div>
                  {n.metin}
                  {n.taslak && (
                    <div className="am-taslak">
                      <L.FileWarning size={14} /> Test ve Arıza Günlüğü'ne <b>taslak arıza kaydı</b> hazırladım.
                      {s.kaptan ? <button className="am-mini">Kaydı incele</button> : <span> Kaptan onayı bekliyor.</span>}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
      {giris && <YarisGiris bitti={girisBitti} />}
    </div>
  )
}

/** Giriş: 5 kırmızı start ışığı sırayla yanar, hepsi birden yeşile döner, YANKI ekranı yararak geçer ve kokpit arkasından açılır. Tıklayınca ya da Esc ile geçilir. */
function YarisGiris({ bitti }: { bitti: (erken?: boolean) => void }) {
  useEffect(() => { const z = setTimeout(() => bitti(false), 2650); return () => clearTimeout(z) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="yg" onClick={() => bitti()}>
      <div className="yg-perde" />
      <div className="yg-isiklar">{[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ animationDelay: `${0.15 + i * 0.18}s, 1.05s` }} />)}</div>
      <div className="yg-yazi">ARAÇ MODU</div>
      <div className="yg-cizgiler">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ top: `${(i * 37) % 100}%`, animationDelay: `${1.55 + ((i * 7) % 10) * 0.025}s`, width: `${20 + ((i * 13) % 40)}%` }} />)}</div>
      <img className="yg-arac" src="/yanki.png" alt="" />
    </div>
  )
}

function Halka({ yuzde, renk }: { yuzde: number; renk: string }) {
  const r = 52, c = 2 * Math.PI * r
  return (
    <div className="am-halka">
      <svg width="132" height="132" viewBox="0 0 132 132">
        <circle cx="66" cy="66" r={r} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="11" />
        <circle cx="66" cy="66" r={r} fill="none" stroke={renk} strokeWidth="11" strokeLinecap="round" strokeDasharray={`${(c * yuzde) / 100} ${c}`} transform="rotate(-90 66 66)" style={{ transition: 'stroke-dasharray .5s' }} />
      </svg>
      <div><b>%{yuzde.toFixed(1)}</b><span>şarj</span></div>
    </div>
  )
}

const Deger = ({ ad, d }: { ad: string; d: string }) => <div className="am-deger"><span>{ad}</span><b>{d}</b></div>

function Surucu({ ad, akim, c, rpm, motorC, durum, hata }: { ad: string; akim: number; c: number; rpm: number; motorC: number; durum: Durum; hata?: string }) {
  return (
    <div className={`am-surucu ${durum}`}>
      <div className="am-surucu-ust"><b>{ad}</b><em className={durum}>{durum === 'iyi' ? 'Normal' : durum === 'uyari' ? 'Sıcak' : 'Arıza'}</em></div>
      <div className="am-akim"><i style={{ width: `${(akim / 25) * 100}%` }} /></div>
      <div className="am-surucu-d"><span><b>{akim.toFixed(1)}</b> A</span><span><b>{c.toFixed(0)}</b> °C sürücü</span><span><b>{motorC.toFixed(0)}</b> °C motor</span><span><b>{Math.round(rpm)}</b> rpm</span></div>
      {hata && <div className="am-hata"><L.TriangleAlert size={13} /> {hata}</div>}
    </div>
  )
}

function Grafik({ g }: { g: Ornek[] }) {
  const W = 560, H = 120
  const n = 120
  const x = (i: number) => ((i + (n - g.length)) / (n - 1)) * W
  const yol = (f: (o: Ornek) => number, max: number) => g.map((o, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${(H - (f(o) / max) * (H - 8) - 4).toFixed(1)}`).join(' ')
  return (
    <svg className="am-cizgi" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      {[0.25, 0.5, 0.75].map((k) => <line key={k} x1="0" x2={W} y1={H * k} y2={H * k} stroke="rgba(255,255,255,.06)" />)}
      <path d={yol((o) => o.hiz, 64)} fill="none" stroke="#5AA9FF" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <path d={yol((o) => o.akim, 50)} fill="none" stroke="#F5B53D" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
