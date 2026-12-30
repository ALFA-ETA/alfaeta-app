// Votol sürücüleri (02.12.2026): takımın VotolStudio aracının uygulama içindeki karşılığı.
// Alanlar, açıklamalar ve arıza kodları VotolStudio'dan (ui/schema.py, backend/protocol.py) alındı.
// Kural: yarışta pit araca veri gönderemez. Yazma sadece garajda USB kabloyla ve yetkili kişiyle.
// Enes, 30.12.2026: "Sürücüye yaz" şimdilik gizli (uygulamadan araca komut yok). Açmak için true yap.
const YAZMA_DUGMESI: boolean = false
// DEMO: bağlantı "Sanal sürücü" ile benzetilir. Gerçek seri port (Tauri eklentisi + protokol) sonraki sürümde.
import { useEffect, useMemo, useRef, useState } from 'react'
import * as L from 'lucide-react'
import { aktifSezon, gun } from '../data/demo'
import { yeniId } from '../hesap'
import { useS } from '../store'
import { Pencere } from '../ui'
import { sesBaglandi, sesTik, sesYazildi } from '../ses'
import { useArac } from './AracAyar'

type Surucu = 'sol' | 'sag'
type Bolum = 'gosterge' | 'batarya' | 'akim' | 'motor' | 'ariza'
type Baglanti = 'sanal' | 'usb' | 'lora'
interface Alan { k: string; ad: string; tur?: 'sayi' | 'acik' | 'secim'; lo?: number; hi?: number; adim?: number; ondalik?: number; birim?: string; ne?: string; oneri?: string; secenek?: [number, string][]; salt?: boolean }
interface Kart { baslik: string; alanlar: Alan[] }

const M = (k: string, ad: string, lo: number, hi: number, birim = '', ne = '', oneri = '', adim = 1, ondalik = 0): Alan => ({ k, ad, tur: 'sayi', lo, hi, birim, ne, oneri, adim, ondalik })
const A = (k: string, ad: string, ne = '', oneri = ''): Alan => ({ k, ad, tur: 'acik', ne, oneri })
const SAYFALAR: Record<Exclude<Bolum, 'gosterge' | 'ariza'>, Kart[]> = {
  batarya: [
    { baslik: 'Sürücü ve batarya', alanlar: [
      { k: 'model', ad: 'Sürücü modeli', tur: 'secim', secenek: [[5, 'EM-30S'], [10, 'EM-50'], [20, 'EM-100'], [30, 'EM-150'], [40, 'EM-200']], salt: true, ne: 'Sürücünün donanım modeli. Sürücüden okunur.', oneri: 'Değiştirmeyin.' },
      { k: 'batarya', ad: 'Batarya voltajı', tur: 'secim', secenek: [[0, '48V'], [1, '60V'], [2, '72V'], [3, '84V'], [4, '96V']], ne: 'Nominal batarya voltajı. Koruma eşiklerinin aralığını belirler.', oneri: 'Paketin nominal voltajı. 18S Li-ion için 72V.' },
    ] },
    { baslik: 'Batarya koruması', alanlar: [
      M('asiriV', 'Aşırı voltaj', 20, 150, 'V', 'Bu voltajın üstünde sürücü motoru durdurur.', 'Tam dolu paketin biraz üstü. 18S × 4,2 V = 75,6 V.', 0.1, 1),
      M('dusukV', 'Düşük voltaj', 10, 150, 'V', 'Bu voltajın altında sürücü çalışmayı durdurur.', 'BMS kesme voltajının üstünde olmalı. 18S × 3,0 V = 54 V.', 0.1, 1),
      M('yumusakV', 'Yumuşak düşük voltaj', 10, 150, 'V', 'Bunun altında akım ve hız kademeli düşürülür.', 'Düşük voltajdan yaklaşık 3 V yüksek.', 0.1, 1),
      M('histerezis', 'Düşük voltaj histerezisi', 0, 25, 'V', 'Düşük voltaj arızasından çıkmak için gereken fark.', 'Genellikle 1.', 0.1, 1),
      M('rejen', 'Rejeneratif akım', 0, 500, 'A', 'Frende bataryaya geri verilen en yüksek şarj akımı.', 'Çok yüksek değer BMS korumasını tetikleyebilir.'),
      M('faz', 'Faz akımı sınırı', 0, 2000, 'A', 'Motora verilen en yüksek faz akımı.', 'Üreticinin model için verdiği değeri aşmayın.'),
    ] },
    { baslik: 'Gaz kolu', alanlar: [
      M('gazDusuk', 'Düşük koruma', 0, 5.5, 'V', 'Kontak açılırken gaz sinyali bunun altındaysa gaz arızası verilir.', 'Genellikle 0,3 – 0,8 V.', 0.01, 2),
      M('gazBas', 'Başlangıç voltajı', 0, 5.5, 'V', 'Motorun dönmeye başladığı gaz voltajı.', 'Boştaki voltajdan biraz yüksek. Örnek: 1,2 – 1,3 V.', 0.01, 2),
      M('gazSon', 'Tam gaz voltajı', 0, 5.5, 'V', 'Tam çıkışa ulaşılan gaz voltajı.', 'En yüksek gaz voltajından biraz düşük. Örnek: 4,2 – 4,3 V.', 0.01, 2),
      M('gazYuksek', 'Yüksek koruma', 0, 5.5, 'V', 'Gaz voltajı bunun üstüne çıkarsa motor durur (kopuk kablo koruması).', 'Örnek: 4,6 – 4,8 V.', 0.01, 2),
    ] },
    { baslik: 'Kalkış', alanlar: [
      M('yukselis', 'Hızlanma eğimi', 10, 255, '', 'Gaz açıldığında torkun artış hızı. Yüksek değer daha sert kalkış.', '10 – 255.'),
      M('dusus', 'Yavaşlama eğimi', 10, 200, '', 'Gaz bırakıldığında torkun düşüş hızı.', '10 – 200.'),
    ] },
  ],
  akim: [
    { baslik: 'Akım ve akı zayıflatma', alanlar: [
      M('bara', 'Ana bara akımı', 0, 2000, 'A', 'Bataryadan çekilecek en yüksek akım.', 'Fazla yüksek değer MOSFET\'leri yakabilir. Takımın sınırı burada.'),
      M('kalkisFaz', 'Kalkış faz akımı', 0, 2000, 'A', 'İlk hızlanmadaki en yüksek faz akımı.', 'Faz akımı sınırından küçük veya eşit olmalı.'),
      M('aki', 'Akı zayıflatma', 0, 5000, '', 'Motoru nominal hızın üstünde döndürmek için alan zayıflatma.', 'Hub motorda hız artışı %120 – %135\'i geçmemeli.', 10),
      M('ki', 'KI', 100, 1200, '', 'Yüksek hızdaki titreşim ayarı. Titreşim varsa artırın.', '100 – 1200, 50\'şer adım.', 50),
      M('kp', 'KP', 0, 65535, '', 'Kalkıştaki motor sesi ve rezonans. Ses yüksekse küçültün.', '', 10),
      M('mtpa', 'MTPA', 0, 255, '', 'Amper başına en yüksek tork eşleşmesi.', 'Hub motor için 15.'),
    ] },
    { baslik: 'Üç vites', alanlar: [
      M('v1', '1. vites hız', 0, 100, '%', 'Düşük vites hızı = oran × en yüksek devir.'),
      M('v2', '2. vites hız', 0, 100, '%'),
      M('v3', '3. vites hız', 0, 100, '%'),
      M('v1a', '1. vites akım', 0, 100, '%', 'Düşük vites akımı = oran × ana bara akımı.'),
      M('v2a', '2. vites akım', 0, 100, '%'),
    ] },
    { baslik: 'Kalkış ve hız sınırı', alanlar: [
      A('yumusak', 'Yumuşak kalkış', 'Kapalıysa sert kalkış.'),
      A('hizSiniri', 'Hız sınırı', 'Sınır hız = oran × en yüksek devir.', 'Yarış kuralına göre açık tutun.'),
      M('hizOran', 'Hız sınırı oranı', 0, 100, '%'),
      M('maxRpm', 'En yüksek devir', 0, 65535, 'rpm', 'Motorun ulaşacağı en yüksek devir.', 'Genellikle motor nominal devri + akı zayıflatma.', 10),
      A('hhc', 'Yokuşta tutma (HHC)', 'Yokuşta geri kaymayı önleyen park desteği.'),
    ] },
  ],
  motor: [
    { baslik: 'Motor', alanlar: [
      M('kutup', 'Kutup çifti', 1, 255, '', 'Motorun kutup çifti sayısı. Hız ve devir hesabı buna göre yapılır.', 'Motor etiketinden ya da üreticiden.'),
      M('hallAci', 'Hall kayma açısı', -360, 360, '°', 'Hall sensörü ile rotor arasındaki açı farkı.', 'Otomatik öğrenmeyle bulunur.'),
      { k: 'yon', ad: 'Dönüş yönü', tur: 'secim', secenek: [[0, 'İleri (FWD)'], [1, 'Geri (REV)']], ne: 'Motor ters dönüyorsa değiştirin.' },
      M('geriHiz', 'Geri vites hız sınırı', 0, 100, '%'),
      M('ebs', 'EBS (motor freni) oranı', 0, 100, '%', 'Gaz bırakınca motorla frenleme gücü.', 'Rejeneratif akım 0 ise etkisiz.'),
    ] },
    { baslik: 'Sıcaklık koruması', alanlar: [
      M('sicakBas', 'Koruma başlangıcı', 0, 255, '°C', 'Bu sıcaklıktan sonra güç azaltılmaya başlar.'),
      M('sicak2', 'İkinci kademe', 0, 255, '°C'),
      M('sicakKes', 'Kesme sıcaklığı', 0, 255, '°C', 'Bu sıcaklıkta motor durdurulur.'),
      M('tc1', 'Sürücü koruma (T.C.1)', 0, 255, '°C', 'Sürücünün kendi sıcaklık koruması.'),
    ] },
    { baslik: 'Sürüm', alanlar: [
      { ...M('sw', 'Yazılım sürümü', 0, 2.55, '', '', '', 0.01, 2), salt: true },
      { ...M('hw', 'Donanım sürümü', 0, 2.55, '', '', '', 0.01, 2), salt: true },
    ] },
  ],
}
const TUM_ALAN = Object.values(SAYFALAR).flat().flatMap((k) => k.alanlar)
const VARSAYILAN: Record<string, number> = {
  model: 20, batarya: 2, asiriV: 78, dusukV: 54, yumusakV: 57, histerezis: 1, rejen: 10, faz: 120,
  gazDusuk: 0.8, gazBas: 1.25, gazSon: 4.25, gazYuksek: 4.7, yukselis: 60, dusus: 40,
  bara: 25, kalkisFaz: 100, aki: 0, ki: 400, kp: 200, mtpa: 15, v1: 40, v2: 70, v3: 100, v1a: 50, v2a: 80,
  yumusak: 1, hizSiniri: 1, hizOran: 100, maxRpm: 650, hhc: 0,
  kutup: 15, hallAci: 0, yon: 0, geriHiz: 30, ebs: 0, sicakBas: 80, sicak2: 90, sicakKes: 100, tc1: 75, sw: 1.25, hw: 1.1,
}
// VotolStudio backend/protocol.py ERROR_CODES ve FAULT_LAMPS
const ARIZALAR: [number, string, string][] = [
  [0x1, 'E_BRAKE_ON', 'Fren devrede'], [0x2, 'OVER_CURRENT', 'Donanımsal aşırı akım'], [0x4, 'UNDER_VOLTAGE', 'Düşük voltaj'], [0x8, 'HALL_ERROR', 'Hall sensör hatası'],
  [0x10, 'OVER_VOLTAGE', 'Aşırı voltaj'], [0x20, 'MCU_ERROR', 'Sürücü hatası'], [0x40, 'MOTOR_BLOCK', 'Motor kilitlendi'], [0x80, 'FOOTPLATE_ERR', 'Gaz kolu hatası'],
  [0x100, 'SPEED_CONTROL', 'Kontrolsüz hızlanma'], [0x1000, 'OVERHEAT', 'Sürücü aşırı ısındı'], [0x2000, 'OVER_CURRENT1', 'Yazılımsal aşırı akım'], [0x4000, 'ACCELERATE_PADAL_ERR', 'Gaz kolu arızası'],
  [0x8000, 'ICS1_ERR', 'Akım sensörü 1 hatası'], [0x10000, 'ICS2_ERR', 'Akım sensörü 2 hatası'], [0x20000, 'BREAK_ERR', 'Fren arızası'], [0x80000, 'MOSFET_DRIVER_FAULT', 'MOSFET sürücü arızası'],
  [0x100000, 'MOSFET_HIGH_SHORT', 'MOSFET kısa devre'], [0x200000, 'PHASE_OPEN', 'Faz kablosu kopuk'], [0x400000, 'PHASE_SHORT', 'Faz kısa devre'], [0x1000000, 'PRE_CHARGE_ERROR', 'Ön şarj hatası'], [0x8000000, 'OVERHEAT1', 'Motor aşırı ısındı'],
]
const LAMBALAR: [string, number][] = [['Gaz kolu', 0x80], ['Fren', 0x01], ['Motor hall', 0x08], ['Düşük voltaj', 0x04], ['Aşırı voltaj', 0x10], ['Aşırı akım', 0x02], ['Sürücü arızası', 0x800200], ['Kontrolsüz', 0x800], ['Aşırı ısınma', 0x1000]]
const BAGLANTI: [Baglanti, string][] = [['sanal', 'Sanal sürücü (donanımsız test)'], ['usb', 'USB kablo · garaj'], ['lora', 'LoRa telemetri · salt okunur']]
const MENU: [Bolum, string, L.LucideIcon, string][] = [
  ['gosterge', 'Gösterge', L.Gauge, "Sürücüden 250 ms'de bir alınan canlı veriler."],
  ['batarya', 'Batarya ve gaz', L.BatteryCharging, 'Batarya koruması, gaz kolu voltajları ve kalkış eğimi.'],
  ['akim', 'Akım ve vites', L.Activity, 'Akım sınırları, akı zayıflatma, 3 vites ve hız sınırı.'],
  ['motor', 'Motor', L.Cog, 'Kutup çifti, hall açısı, dönüş yönü ve sıcaklık koruması.'],
  ['ariza', 'Arızalar', L.TriangleAlert, 'Sürücü komutları ve üretici arıza kodları.'],
]
const yaz = (a: Alan, v: number) => (a.tur === 'acik' ? (v ? 'Açık' : 'Kapalı') : a.tur === 'secim' ? a.secenek?.find((x) => x[0] === v)?.[1] ?? String(v) : `${v.toLocaleString('tr-TR', { minimumFractionDigits: a.ondalik ?? 0, maximumFractionDigits: a.ondalik ?? 0 })}${a.birim ? ' ' + a.birim : ''}`)

const IZ = 160 // grafik: son 40 sn (250 ms)
export default function Votol() {
  const s = useS()
  const { k, yaz: aracYaz } = useArac()
  const [surucu, setSurucu] = useState<Surucu>((s.katman?.split(':')[1] as Surucu) || 'sag')
  const [bolum, setBolum] = useState<Bolum>('gosterge')
  const [baglanti, setBaglanti] = useState<Baglanti>('sanal')
  const [baud, setBaud] = useState(9600)
  const [bagli, setBagli] = useState(false)
  const [okunan, setOkunan] = useState<Record<string, number> | null>(null)
  const [duzen, setDuzen] = useState<Record<string, number>>({})
  const [yazPencere, setYazPencere] = useState(false)
  const [ariza, setAriza] = useState(0)
  const [mesaj, setMesaj] = useState('Bağlı değil. Bağlantı türünü seçip Bağlan\'a bas.')
  const [t, setT] = useState(0)
  const [tx, setTx] = useState(0)
  const [grafik, setGrafik] = useState<'rpm' | 'v' | 'a' | 'motC'>('rpm')
  const gecmis = useRef<{ rpm: number; v: number; a: number; motC: number }[]>([])
  const yetkili = !!s.ben && (s.ana || (s.ben.birim === 'elektronik' && (s.ben.rol === 'kaptan' || s.ben.etiketler.includes('Motor Sürücü'))))
  const yazilabilir = bagli && baglanti !== 'lora' && yetkili && !!okunan
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.ortu')) s.katmanAc('arac:geri') }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [s])
  useEffect(() => { if (!bagli) return; const z = setInterval(() => setT((x) => x + 1), 250); return () => clearInterval(z) }, [bagli])
  const kayitli = { ...VARSAYILAN, ...k.votol?.[surucu] }
  const ad = surucu === 'sag' ? 'Sağ' : 'Sol'
  const baglan = () => {
    if (bagli) { setBagli(false); setOkunan(null); setDuzen({}); gecmis.current = []; setMesaj('Bağlantı kesildi.'); return }
    setBagli(true); sesBaglandi(); setOkunan(kayitli); setDuzen({}); setAriza(surucu === 'sag' ? 0x1000 : 0); setTx((x) => x + 8)
    setMesaj(`Parametreler okundu (${yaz(TUM_ALAN.find((a) => a.k === 'model')!, kayitli.model)}).`)
  }
  useEffect(() => { setBagli(false); setOkunan(null); setDuzen({}); gecmis.current = [] }, [surucu])
  const deger = (a: Alan) => duzen[a.k] ?? okunan?.[a.k] ?? kayitli[a.k]
  const degisen = TUM_ALAN.filter((a) => okunan && duzen[a.k] !== undefined && duzen[a.k] !== okunan[a.k])
  // Canlı veri (SHOW, 250 ms). Demo: araç sehpada, tekerlek havada dönüyor.
  const rpm = bagli ? Math.max(0, Math.round(380 + 260 * Math.sin(t / 14) + 40 * Math.sin(t / 3))) : 0
  const canli = { rpm, v: 67.2 - rpm / 900 + Math.sin(t / 7) * 0.05, a: bagli ? Math.max(0, 2 + rpm / 60 + Math.sin(t / 2)) : 0, surC: surucu === 'sag' && ariza ? 86 : 41 + (t % 120) / 40, motC: 38 + (t % 160) / 40 }
  useEffect(() => { if (!bagli) return; gecmis.current = [...gecmis.current.slice(-IZ + 1), { rpm: canli.rpm, v: canli.v, a: canli.a, motC: canli.motC }] }, [t]) // eslint-disable-line react-hooks/exhaustive-deps
  const durum = !bagli ? '' : ariza ? 'Arıza (FAULT)' : rpm > 30 ? 'Çalışıyor (RUN)' : 'Beklemede (IDLE)'
  const m = MENU.find((x) => x[0] === bolum)!
  const model = yaz(TUM_ALAN.find((a) => a.k === 'model')!, kayitli.model)
  return (
    <div className="vs">
      <aside className="vs-yan">
        <button className="vs-geri" onClick={() => s.katmanAc('arac:geri')}><L.ChevronLeft size={16} />Araç Modu'na dön</button>
        <div className="vs-logo"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M3 4l6 16L15 4M13 4l4 10 4-10" fill="none" stroke="#2DD4BF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg><b>VotolStudio</b></div>
        <div className="vs-surucu">{(['sol', 'sag'] as Surucu[]).map((x) => <button key={x} className={surucu === x ? 'secili' : ''} onClick={() => setSurucu(x)}>{x === 'sol' ? 'Sol arka' : 'Sağ arka'}</button>)}</div>
        <nav>{MENU.map(([b, a, Ik]) => <button key={b} className={bolum === b ? 'secili' : ''} onClick={() => setBolum(b)}><Ik size={17} />{a}{b === 'ariza' && bagli && ariza ? <i className="vs-rozet" /> : null}</button>)}</nav>
        <div className="vs-yan-alt">
          <div>{model} · {yaz(TUM_ALAN.find((a) => a.k === 'batarya')!, kayitli.batarya)}</div>
          <div>SW {kayitli.sw.toFixed(2)} · HW {kayitli.hw.toFixed(2)}</div>
          <span>{k.ad || 'Araç'} · EM_V60 protokolü</span>
        </div>
      </aside>
      <div className="vs-ana">
        <header className="vs-ust">
          <label className="vs-sec"><select value={baglanti} disabled={bagli} onChange={(e) => setBaglanti(e.target.value as Baglanti)}>{BAGLANTI.map(([b, a]) => <option key={b} value={b}>{a}</option>)}</select><L.ChevronDown size={14} /></label>
          <label className="vs-sec"><select value={baud} disabled={bagli || baglanti === 'lora'} onChange={(e) => setBaud(+e.target.value)}><option value={9600}>9600 (CAN'sız kablo)</option><option value={115200}>115200 (CAN'lı kablo)</option></select><L.ChevronDown size={14} /></label>
          <button className="vs-btn" onClick={baglan}><L.Plug size={15} />{bagli ? 'Bağlantıyı kes' : 'Bağlan'}</button>
          <span className={`vs-durum ${bagli ? (ariza ? 'ariza' : 'bagli') : ''}`}><i />{bagli ? `Bağlı · ${ad} ${model} · ${baglanti === 'sanal' ? 'sanal' : baglanti === 'usb' ? 'USB' : 'LoRa'}` : 'Bağlı değil'}</span>
          <span className="vs-bosluk" />
          <button className="vs-btn" disabled={!bagli} onClick={() => { setOkunan(kayitli); setDuzen({}); setTx((x) => x + 8); setMesaj(`Parametreler okundu (${model}).`) }}><L.Download size={15} />Sürücüden oku</button>
          <button className="vs-btn" onClick={() => s.katmanAc('arac:geri')} title="Araç Modu'na dön (Esc)"><L.ArrowLeft size={15} />Araç Modu<kbd>Esc</kbd></button>
        </header>
        <main className="vs-icerik">
          <div className="vs-baslik">
            <div><h1>{m[1]}</h1><p>{m[3]}</p></div>
            {bagli && <span className="vs-canli"><i />{baglanti === 'lora' ? 'Telemetriden okunuyor' : 'Canlı veri geliyor'}</span>}
          </div>
          {baglanti === 'lora' && <div className="vs-not"><L.Lock size={14} /> LoRa'da sadece okunur. Yarışta pit araca veri gönderemez; ayar sadece garajda USB kabloyla yazılır.</div>}
          {baglanti !== 'lora' && !yetkili && <div className="vs-not"><L.Lock size={14} /> Okuyabilirsin. Yazma yetkisi motor sürücü sorumlusu, elektronik kaptanları ve takım kaptanında.</div>}

          {bolum === 'gosterge' && <Gosterge c={canli} bagli={bagli} ariza={ariza} durum={durum} gecmis={gecmis.current} grafik={grafik} setGrafik={setGrafik} />}
          {bolum === 'ariza' && <Arizalar ariza={ariza} bagli={bagli} yazilabilir={yazilabilir} temizle={() => { sesTik(); setAriza(0); setTx((x) => x + 1); setMesaj('Arızalar temizlendi (CLERR).') }} />}
          {bolum in SAYFALAR && (
            <div className="vs-kartlar">
              {SAYFALAR[bolum as keyof typeof SAYFALAR].map((kart) => (
                <section key={kart.baslik} className="vs-kart">
                  <h3>{kart.baslik}</h3>
                  {kart.alanlar.map((a) => {
                    const v = deger(a), d = okunan && duzen[a.k] !== undefined && duzen[a.k] !== okunan[a.k]
                    const kapali = !yazilabilir || a.salt
                    return (
                      <div key={a.k} className={`vs-alan ${kapali ? 'kapali' : ''}`}>
                        <label>{a.ad}{(a.ne || a.oneri) && <span className="vs-bilgi" data-ipucu={[a.ne, a.oneri && `Öneri: ${a.oneri}`].filter(Boolean).join(' ')}><L.Info size={13} /></span>}</label>
                        <i className={`vs-nokta ${d ? 'var' : ''}`} />
                        {a.tur === 'acik' ? <button disabled={kapali} className={`vs-anahtar ${v ? 'acik' : ''}`} onClick={() => setDuzen((x) => ({ ...x, [a.k]: v ? 0 : 1 }))}><i /></button>
                          : a.tur === 'secim' ? <label className="vs-sec kucuk"><select disabled={kapali} value={v} onChange={(e) => setDuzen((x) => ({ ...x, [a.k]: +e.target.value }))}>{a.secenek!.map(([n, ad]) => <option key={n} value={n}>{ad}</option>)}</select><L.ChevronDown size={13} /></label>
                          : <input className="vs-sayi" disabled={kapali} type="number" step={a.adim} min={a.lo} max={a.hi} value={v} onChange={(e) => { const n = Number(e.target.value); if (!Number.isNaN(n)) setDuzen((x) => ({ ...x, [a.k]: Math.min(a.hi ?? n, Math.max(a.lo ?? n, n)) })) }} />}
                        <span className="vs-birim">{a.tur === 'sayi' ? a.birim : ''}</span>
                      </div>
                    )
                  })}
                </section>
              ))}
            </div>
          )}
        </main>
        <footer className="vs-alt">
          {degisen.length > 0 ? <><span className="vs-bekleyen">{degisen.length} değişiklik sürücüye yazılmadı</span><button className="vs-link" onClick={() => setDuzen({})}><L.Undo2 size={14} />Geri al</button></> : null}
          <span className="vs-mesaj">{mesaj}</span>
          <span className="vs-bosluk" />
          <span className="vs-sayac">TX {tx} · RX {bagli ? tx + t : tx} · Hata 0</span>
          {YAZMA_DUGMESI && <button className="vs-yaz" disabled={!yazilabilir || !degisen.length} onClick={() => setYazPencere(true)}><L.ArrowUpToLine size={15} />Sürücüye yaz</button>}
        </footer>
      </div>
      {yazPencere && okunan && <YazPencere surucu={surucu} degisen={degisen.map((a) => [a, okunan[a.k], duzen[a.k]] as [Alan, number, number])} kapat={() => setYazPencere(false)} bitti={() => {
        const yeni = { ...okunan, ...duzen }
        setOkunan(yeni); setDuzen({}); setYazPencere(false); sesYazildi(); setTx((x) => x + 9)
        aracYaz((x) => ({ ...x, votol: { ...x.votol, [surucu]: yeni } }))
        s.guncelle((v) => ({ ...v, testler: [{ id: yeniId('ts'), tarih: gun(0), saat: new Date().toTimeString().slice(0, 5), baslik: `${ad} Votol ayarları değiştirildi`, altSistem: 'Motor Sürücü', birim: 'elektronik', tur: 'test', sonuc: 'basarili', yapanlar: s.ben ? [s.ben.id] : [], amac: `Araç Modu › Votol sürücüler üzerinden ${baglanti === 'usb' ? 'USB kabloyla garajda yazıldı' : 'sanal sürücüde denendi (demo, araca gitmedi)'} (${aktifSezon(v).ad}).`, olcumler: degisen.map((a) => ({ ad: a.ad, deger: `${yaz(a, okunan[a.k])} → ${yaz(a, duzen[a.k])}` })), ekler: [] }, ...v.testler] }))
        s.kaydet('arac', `${ad} Votol ayarlarını yazdı`, degisen.map((a) => a.ad).join(', '))
        setMesaj(`${degisen.length} ayar yazıldı ve geri okunarak doğrulandı. Test Günlüğü'ne kaydedildi.`)
      }} />}
    </div>
  )
}

function Kadran({ ad, v, max, birim, ondalik = 0 }: { ad: string; v: number | null; max: number; birim: string; ondalik?: number }) {
  const r = 82, cevre = 2 * Math.PI * r, yay = cevre * 0.75, oran = v == null ? 0 : Math.min(1, Math.max(0, v / max))
  return (
    <div className="vs-kart vs-kadran">
      <svg viewBox="0 0 200 170">
        <circle cx="100" cy="100" r={r} fill="none" stroke="#2a3040" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${yay} ${cevre}`} transform="rotate(135 100 100)" />
        <circle cx="100" cy="100" r={r} fill="none" stroke="#2DD4BF" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${yay * oran} ${cevre}`} transform="rotate(135 100 100)" style={{ transition: 'stroke-dasharray .25s linear' }} />
      </svg>
      <div><span>{ad}</span><b>{v == null ? '—' : v.toFixed(ondalik)} <small>{birim}</small></b></div>
    </div>
  )
}

type Canli = { rpm: number; v: number; a: number; surC: number; motC: number }
function Gosterge({ c, bagli, ariza, durum, gecmis, grafik, setGrafik }: { c: Canli; bagli: boolean; ariza: number; durum: string; gecmis: { rpm: number; v: number; a: number; motC: number }[]; grafik: 'rpm' | 'v' | 'a' | 'motC'; setGrafik: (g: 'rpm' | 'v' | 'a' | 'motC') => void }) {
  const aktif = ARIZALAR.filter(([m]) => ariza & m)
  const seri = gecmis.map((g) => g[grafik])
  const lo = seri.length ? Math.min(...seri) : 0, hi = seri.length ? Math.max(...seri) : 1, ara = hi - lo || 1
  const x0 = IZ - seri.length
  const nokta = seri.map((y, i) => `${((x0 + i) / (IZ - 1)) * 1000},${190 - ((y - lo) / ara) * 170}`).join(' ')
  const etiket = [hi, lo + ara * 2 / 3, lo + ara / 3, lo].map((x) => (grafik === 'v' ? x.toFixed(1) : Math.round(x)))
  return (
    <>
      <div className="vs-kadranlar">
        <Kadran ad="Devir" v={bagli ? c.rpm : null} max={1000} birim="rpm" />
        <Kadran ad="Voltaj" v={bagli ? c.v : null} max={84} birim="V" ondalik={1} />
        <Kadran ad="Akım" v={bagli ? c.a : null} max={60} birim="A" ondalik={1} />
        <div className="vs-kart vs-sicak">{([['Sürücü', c.surC], ['Motor', c.motC]] as [string, number][]).map(([ad, v]) => <div key={ad}><div className={`vs-cubuk ${v > 80 ? 'sicak' : ''}`}><i style={{ height: bagli ? `${Math.min(100, v)}%` : 0 }} /></div><span>{ad}</span><b>{bagli ? `${v.toFixed(0)}°C` : '—'}</b></div>)}</div>
      </div>
      <div className="vs-ikili">
        <section className="vs-kart">
          <h3>Vites ve durum</h3>
          <div className="vs-vites">{['L', 'M', 'H', 'S'].map((x) => <span key={x} className={bagli && x === 'H' ? 'secili' : ''}>{x}</span>)}<em className={ariza ? 'ariza' : ''}>{bagli ? durum : 'Bağlı değil'}</em></div>
          <div className="vs-cipler">{['Fren', 'Geri', 'Park', 'Rejen', 'Yan ayak', 'Alarm'].map((x) => <span key={x}>{x}</span>)}</div>
          <div className="vs-satir"><span>Sıcaklık katsayısı: {bagli ? 1650 : '—'}</span><span>Arıza kodu: 0x{(bagli ? ariza : 0).toString(16).toUpperCase().padStart(8, '0')}</span></div>
        </section>
        <section className="vs-kart">
          <h3>Arızalar</h3>
          <div className="vs-cipler">{LAMBALAR.map(([ad, m]) => <span key={ad} className={bagli && ariza & m ? 'yanik' : ''}>{ad}</span>)}</div>
          <div className="vs-satir">{!bagli ? <span>Bağlı değil.</span> : aktif.length ? <span className="kirmizi">{aktif.map(([, kod, ad]) => `${ad} (${kod})`).join(', ')}</span> : <span>Arıza yok.</span>}</div>
        </section>
      </div>
      <section className="vs-kart vs-grafik">
        <h3>Canlı grafik<span className="vs-sekme">{([['rpm', 'Devir'], ['v', 'Voltaj'], ['a', 'Akım'], ['motC', 'Motor °C']] as const).map(([g, a]) => <button key={g} className={grafik === g ? 'secili' : ''} onClick={() => setGrafik(g)}>{a}</button>)}</span></h3>
        <div className="vs-grafik-ic">
          <div className="vs-eksen">{seri.length > 1 ? etiket.map((e, i) => <span key={i}>{e}</span>) : null}</div>
          <svg viewBox="0 0 1000 200" preserveAspectRatio="none">
            {[20, 77, 133, 190].map((y) => <line key={y} x1="0" x2="1000" y1={y} y2={y} stroke="#252b38" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
            {seri.length > 1 && <><polygon points={`${(x0 / (IZ - 1)) * 1000},200 ${nokta} 1000,200`} fill="url(#vsg)" /><polyline points={nokta} fill="none" stroke="#2DD4BF" strokeWidth="2" vectorEffect="non-scaling-stroke" /></>}
            <defs><linearGradient id="vsg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#2DD4BF" stopOpacity=".28" /><stop offset="1" stopColor="#2DD4BF" stopOpacity="0" /></linearGradient></defs>
          </svg>
          {!bagli && <div className="vs-bos">Grafik için sürücüye bağlan.</div>}
        </div>
        <div className="vs-zaman"><span>−40 s</span><span>şimdi</span></div>
      </section>
    </>
  )
}

function Arizalar({ ariza, bagli, yazilabilir, temizle }: { ariza: number; bagli: boolean; yazilabilir: boolean; temizle: () => void }) {
  return (
    <>
      <section className="vs-kart">
        <h3>Sürücü komutları<span className="vs-sag">Sadece garajda, USB ile</span></h3>
        <div className="vs-komut">
          <button className="vs-btn" disabled={!yazilabilir || !ariza} onClick={temizle}><L.Check size={15} />Arızaları temizle (CLERR)</button>
          <button className="vs-btn" disabled><L.RotateCcw size={15} />Yeniden başlat (RESET)</button>
          <button className="vs-btn" disabled><L.TriangleAlert size={15} />Fabrika ayarı (RSFSE)</button>
        </div>
        <div className="vs-satir"><span>Yeniden başlatma ve fabrika ayarı riskli olduğu için şimdilik sadece masaüstü VotolStudio'da.{!bagli && ' Komutlar için önce bağlan.'}</span></div>
      </section>
      <section className="vs-kart" style={{ marginTop: 16 }}>
        <h3>Arıza kodları<span className="vs-sag">Üretici kılavuzu, bölüm 4.1</span></h3>
        <table className="vs-tablo"><thead><tr><th>Bit</th><th>Kod</th><th>Anlamı</th><th /></tr></thead>
          <tbody>{ARIZALAR.map(([m, kod, ad]) => { const a = bagli && ariza & m; return <tr key={m} className={a ? 'aktif' : ''}><td>0x{m.toString(16).toUpperCase().padStart(8, '0')}</td><td>{kod}</td><td>{ad}</td><td>{a ? 'AKTİF' : ''}</td></tr> })}</tbody></table>
      </section>
    </>
  )
}

function YazPencere({ surucu, degisen, kapat, bitti }: { surucu: Surucu; degisen: [Alan, number, number][]; kapat: () => void; bitti: () => void }) {
  const [adim, setAdim] = useState(-1)
  const adimlar = useMemo(() => ['Motor durduruluyor, devir 0 bekleniyor', ...Array.from({ length: 7 }, (_, i) => `Sayfa ${i + 1}/7 yazılıyor (P${i + 1})`), 'Sürücü onayı (PN) bekleniyor', 'Geri okunup doğrulanıyor'], [])
  useEffect(() => {
    if (adim < 0) return
    if (adim >= adimlar.length) { const z = setTimeout(bitti, 400); return () => clearTimeout(z) }
    const z = setTimeout(() => setAdim((a) => a + 1), adim === 0 ? 700 : 260)
    return () => clearTimeout(z)
  }, [adim]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Pencere kapat={adim < 0 ? kapat : () => {}} genislik={520}>
      <h2 style={{ margin: '0 0 4px' }}>{surucu === 'sag' ? 'Sağ' : 'Sol'} Votol'a yaz</h2>
      <div className="vs-p-alt">{degisen.length} ayar değişecek. Yazdıktan sonra kontağı kapatıp aç.</div>
      <div className="vs-fark">{degisen.map(([a, eski, yeni]) => <div key={a.k}><span>{a.ad}</span><s>{yaz(a, eski)}</s><L.ArrowRight size={13} /><b>{yaz(a, yeni)}</b></div>)}</div>
      {adim >= 0 && <div className="vs-adimlar">{adimlar.map((b, i) => <div key={b} className={i < adim ? 'ok' : i === adim ? 'simdi' : ''}><span>{i < adim ? <L.Check size={13} /> : i === adim ? <i /> : null}</span>{b}</div>)}</div>}
      <div className="vs-p-butonlar">
        {adim < 0 ? <><button className="vs-btn" onClick={kapat}>Vazgeç</button><button className="vs-yaz" onClick={() => setAdim(0)}><L.ArrowUpToLine size={15} />Onayla ve yaz</button></>
          : <span className="vs-p-alt">{adim >= adimlar.length ? 'Doğrulandı' : 'Yazılıyor, kabloyu çıkarma…'}</span>}
      </div>
    </Pencere>
  )
}
