// Gerçek telemetri: araç → LoRa → alıcı kart → USB → bu bilgisayar → (Supabase Realtime) → takımın diğer cihazları.
// TEK YÖNLÜ: bu dosyada araca ya da alıcı karta yazan hiçbir şey yoktur ve eklenmemelidir (TEKNOFEST Bölüm 3, 9.2a).
// Satır biçimi ve eşikler alfaeta-elektronik reposundan: ortak/haberlesme/lora-telemetri.yaml (alanlar, CSV başlığı, 115200 baud),
// aks/firmware-eski/README.md 5.6 (TLM satırı), kurallar/2026/elektrik-kurallari.md (55 °C uyarı, 70 °C kesme, 5 sn, 60 sn).
// Alıcı kartın kodu henüz repoda olmadığı için USB'den hangi metnin geleceği kesin değil; aşağıdaki iki biçim okunur, kalanı
// "okunamayan satır" diye ekranda gösterilir. Tahminle çözülmez.
import { useEffect, useState, useSyncExternalStore } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import type { Uye } from './data/demo'
import { ONLINE, sb } from './online'

export const SICAK_UYARI = 55, SICAK_KESME = 70
/** Kural: kayıtlar arası en fazla 5 sn, kesinti en fazla 60 sn */
const GECIKME_MS = 5000, KESINTI_MS = 60_000
export const BAUD = 115200
const CSV_BASLIK = 'zaman_ms;hiz_kmh;T_bat_C;V_bat_C;kalan_enerji_Wh'

/** t: bu cihaza geldiği an (ms). arac: araç açılışından beri geçen süre (satırda yoksa null). null değer = araçta o ölçüm yok. */
export interface Paket { t: number; arac: number | null; hiz: number; sicak: number | null; gerilim: number | null; enerji: number | null }
type Kaynak = 'yok' | 'usb' | 'yayin' | 'ornek'
export interface TelemetriDurum {
  kaynak: Kaynak; son: Paket | null; gecmis: Paket[]
  /** Çözülemeyen satır sayısı ve sonuncusu (alıcının biçimi farklıysa buradan görülür) */
  bozuk: number; bozukSatir: string
  /** Kaydedilen CSV dosyası (yalnız alıcının bağlı olduğu bilgisayarda) */
  dosya: string; kayitHata: string
  hata: string
  /** Yayını gönderen üyenin id'si */
  gonderen: string
  yayin: 'kapali' | 'acik' | 'hata'
}

let d: TelemetriDurum = { kaynak: 'yok', son: null, gecmis: [], bozuk: 0, bozukSatir: '', dosya: '', kayitHata: '', hata: '', gonderen: '', yayin: 'kapali' }
const dinleyen = new Set<() => void>()
const deg = (x: Partial<TelemetriDurum>) => { d = { ...d, ...x }; dinleyen.forEach((f) => f()) }
export const telemetriAl = () => d

// ---------- Satır çözme ----------
const SAYI = /^[+-]?\d+(\.\d+)?$/
/** Fiziksel olarak mümkün olmayan değer bozuk paket sayılır (paket 18S, en çok 75,6 V) */
const aralikta = (h: number, s: number, v: number, e: number) => h >= 0 && h <= 200 && s >= -50 && s <= 200 && v >= 0 && v <= 100 && e >= 0 && e <= 20_000

/** 'baslik': CSV başlığı ya da boş satır (sayılmaz), null: okunamadı */
export function satirCoz(ham: string, t: number): { paket: Paket; ham: number[] } | 'baslik' | null {
  const s = ham.trim()
  if (!s || s.startsWith('zaman_ms')) return 'baslik'
  let p: string[], arac: number | null = null
  if (s.startsWith('TLM,')) { p = s.slice(4).split(','); if (p.length !== 4) return null }
  else { p = s.split(';'); if (p.length !== 5) return null; p = p.map((x) => x.replace(',', '.')) }
  p = p.map((x) => x.trim())
  if (!p.every((x) => SAYI.test(x))) return null
  const n = p.map(Number)
  if (n.length === 5) { arac = n.shift()!; if (arac < 0) return null }
  const [hiz, sicak, gerilim, enerji] = n
  if (!aralikta(hiz, sicak, gerilim, enerji)) return null
  // AKS, BMS'ten veri alamayınca üç alanı da 0 yollar (firmware-eski main.c, bmsOk): 0 °C ve 0 V ölçüm gibi gösterilmez
  const bms = gerilim > 0
  return { paket: { t, arac, hiz, sicak: bms ? sicak : null, gerilim: bms ? gerilim : null, enerji: bms ? enerji : null }, ham: n }
}

// ---------- CSV kaydı ----------
// Masaüstünde İndirilenler/Alfa Eta Telemetri klasörüne satır satır yazılır; tarayıcıda IndexedDB'de birikir, düğmeyle indirilir.
const TAURI = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
const cagir = async <T,>(ad: string, arg?: Record<string, unknown>) => (await import('@tauri-apps/api/core')).invoke<T>(ad, arg)
let vtSoz: Promise<IDBDatabase> | null = null
const vt = () => (vtSoz ??= new Promise<IDBDatabase>((ok, red) => {
  const r = indexedDB.open('alfaeta-telemetri', 1)
  r.onupgradeneeded = () => { r.result.createObjectStore('parca', { autoIncrement: true }).createIndex('dosya', 'dosya') }
  r.onsuccess = () => ok(r.result); r.onerror = () => { vtSoz = null; red(r.error) }
}))
async function kayitYaz(dosya: string, metin: string) {
  if (TAURI) { await cagir('telemetri_kaydet', { ad: dosya, metin }); return }
  const v = await vt()
  await new Promise<void>((ok, red) => { const i = v.transaction('parca', 'readwrite'); i.objectStore('parca').add({ dosya, metin }); i.oncomplete = () => ok(); i.onerror = () => red(i.error) })
}
export async function kayitOku(dosya: string): Promise<string> {
  const v = await vt()
  return new Promise((ok, red) => { const r = v.transaction('parca').objectStore('parca').index('dosya').getAll(dosya); r.onsuccess = () => ok((r.result as { metin: string }[]).map((x) => x.metin).join('')); r.onerror = () => red(r.error) })
}
export const KAYIT_MASAUSTU = TAURI

let dosyaBas = 0, sonArac: number | null = null, sonDosya = '', yazma: Promise<void> = Promise.resolve()
function yeniDosya(t: number) {
  const z = new Date(t), i = (n: number) => String(n).padStart(2, '0')
  const kok = `telemetri_${z.getFullYear()}-${i(z.getMonth() + 1)}-${i(z.getDate())}_${i(z.getHours())}-${i(z.getMinutes())}-${i(z.getSeconds())}`
  sonDosya = sonDosya.startsWith(kok) ? `${kok}_${t % 1000}.csv` : `${kok}.csv`
  dosyaBas = t
  return sonDosya
}
function kaydet(p: Paket, ham: number[]) {
  // Araç yeniden başlayınca zaman sayacı geri döner: kural gereği yeni dosya açılır
  const ac = !d.dosya || (p.arac !== null && sonArac !== null && p.arac < sonArac)
  const dosya = ac ? yeniDosya(p.t) : d.dosya
  sonArac = p.arac
  // Satırda araç zamanı yoksa ilk paketten beri geçen süre yazılır
  const satir = `${ac ? CSV_BASLIK + '\n' : ''}${[p.arac ?? p.t - dosyaBas, ...ham].join(';')}\n`
  if (ac) deg({ dosya })
  yazma = yazma.then(() => kayitYaz(dosya, satir)).then(() => { if (d.kayitHata) deg({ kayitHata: '' }) }, (e) => deg({ kayitHata: e instanceof Error ? e.message : String(e) }))
}

// ---------- Paket akışı ----------
const GECMIS = 7200
const ekle = (p: Paket, x: Partial<TelemetriDurum> = {}) => deg({ ...x, son: p, gecmis: [...d.gecmis.slice(1 - GECMIS), p] })

let ilkSatir = true
function satirGeldi(satir: string) {
  const s = satirCoz(satir, Date.now()), ilk = ilkSatir
  ilkSatir = false
  if (!s && ilk) return   // hat satırın ortasında açılmış olabilir
  if (s === 'baslik') return
  if (!s) { deg({ bozuk: d.bozuk + 1, bozukSatir: satir.trim().slice(0, 80) }); return }
  kaydet(s.paket, s.ham)
  ekle(s.paket)
  yayinla(s.paket)
}

// ---------- USB ----------
interface SeriHat { open(o: { baudRate: number }): Promise<void>; close(): Promise<void>; readable: ReadableStream<Uint8Array> | null }
const tarayiciSeri = () => (navigator as unknown as { serial?: { requestPort(): Promise<SeriHat> } }).serial
/** Bu cihaz alıcıyı USB'den okuyabilir mi (masaüstü uygulaması, Chrome ya da Edge) */
export const usbVar = () => TAURI || !!tarayiciSeri()
export interface SeriPort { ad: string; aciklama: string }
export const portlar = () => cagir<SeriPort[]>('seri_portlar')

let usbKes: (() => Promise<void>) | null = null
const kopunca = (neden: string) => { usbKes = null; deg({ kaynak: 'yok', hata: neden }); kanalAyarla() }

/** port: masaüstünde seçilen port adı; tarayıcıda boş (tarayıcı kendi seçim penceresini açar) */
export async function usbBaglan(port: string, ben: string, baud = BAUD) {
  await kaynakKapat()
  ilkSatir = true
  let kes: () => Promise<void>
  if (TAURI) {
    const { listen } = await import('@tauri-apps/api/event')
    const birak = await Promise.all([
      listen<string>('seri-satir', (e) => satirGeldi(e.payload)),
      listen<string>('seri-kapandi', (e) => { birak.forEach((f) => f()); kopunca(e.payload) }),
    ])
    try { await cagir('seri_ac', { port, baud }) } catch (e) { birak.forEach((f) => f()); throw e }
    kes = async () => { birak.forEach((f) => f()); await cagir('seri_kapat') }
  } else {
    const hat = await tarayiciSeri()!.requestPort()
    await hat.open({ baudRate: baud })
    const okur = hat.readable!.getReader(), coz = new TextDecoder()
    let tampon = '', bitti = false
    const dongu = (async () => {
      let neden = 'Bağlantı kapandı'
      try {
        for (;;) {
          const { value, done } = await okur.read()
          if (done) break
          tampon += coz.decode(value, { stream: true })
          const l = tampon.split('\n'); tampon = l.pop()!.slice(-512)
          if (!bitti) l.forEach(satirGeldi)
        }
      } catch (e) { neden = e instanceof Error ? e.message : String(e) }
      okur.releaseLock(); await hat.close().catch(() => {})
      if (!bitti) kopunca(neden)
    })()
    kes = async () => { bitti = true; await okur.cancel().catch(() => {}); await dongu }
  }
  usbKes = kes; benId = ben; sonArac = null
  deg({ kaynak: 'usb', son: null, gecmis: [], bozuk: 0, bozukSatir: '', dosya: '', kayitHata: '', hata: '', gonderen: '' })
  kanalAyarla()
}

// ---------- Örnek veri (yalnız demo modunda, düğmeyle başlar; kaydedilmez, yayınlanmaz) ----------
let ornekZaman = 0
export async function ornekBaslat() {
  if (ONLINE) return
  await kaynakKapat()
  const bas = Date.now()
  const uret = (t: number): Paket => {
    const s = (t - bas) / 1000 + 300
    return { t, arac: Math.round(s * 1000), hiz: Math.max(0, 36 + 14 * Math.sin(s / 14) + 3 * Math.sin(s / 3)), sicak: 38 + s / 90 + Math.sin(s / 20), gerilim: 71 - s / 600 + 0.4 * Math.sin(s / 9), enerji: 2300 - s * 0.45 }
  }
  deg({ kaynak: 'ornek', gecmis: Array.from({ length: 299 }, (_, i) => uret(bas - (299 - i) * 1000)), son: uret(bas), dosya: '', hata: '', bozuk: 0 })
  ornekZaman = window.setInterval(() => ekle(uret(Date.now())), 1000)
}

/** Bu cihazdaki kaynağı (USB ya da örnek) kapatır */
export async function kaynakKapat() {
  clearInterval(ornekZaman)
  const k = usbKes; usbKes = null
  if (k) await k()
  if (d.kaynak === 'usb' || d.kaynak === 'ornek') deg({ kaynak: 'yok', ...(d.kaynak === 'ornek' ? { son: null, gecmis: [] } : {}) })
  kanalAyarla()
}

// ---------- Takıma yayın ----------
// Veritabanına yazılmaz. Özel (private) kanal: kimin dinleyip kimin gönderebileceğini 0020 migration'ındaki kurallar belirler.
// Ücretsiz kota ayda 2 milyon mesaj: 2 sn'de bir yayın, 25 izleyiciyle 8 saatte yaklaşık 375 bin mesaj eder. Kanal yalnız
// telemetri ekranı açıkken ya da alıcı bu bilgisayara bağlıyken açık tutulur.
const YAYIN_MS = 2000
let kanal: RealtimeChannel | null = null, izleyen = 0, benId = '', sonYayin = 0
function kanalAyarla() {
  const gerek = !!sb && (izleyen > 0 || !!usbKes)
  if (gerek && !kanal) {
    const c = sb!.channel('telemetri', { config: { private: true } })
    kanal = c
    c.on('broadcast', { event: 'paket' }, ({ payload }) => yayinGeldi(payload))
    void sb!.realtime.setAuth().then(() => {
      if (kanal !== c) return
      c.subscribe((x) => { if (kanal === c) deg({ yayin: x === 'SUBSCRIBED' ? 'acik' : x === 'CLOSED' ? 'kapali' : 'hata' }) })
    })
  } else if (!gerek && kanal) {
    const c = kanal; kanal = null
    void sb!.removeChannel(c)
    deg({ yayin: 'kapali' })
  }
}
function yayinla(p: Paket) {
  if (!kanal || d.yayin !== 'acik' || p.t - sonYayin < YAYIN_MS - 100) return
  sonYayin = p.t
  void kanal.send({ type: 'broadcast', event: 'paket', payload: { g: benId, a: p.arac, h: p.hiz, s: p.sicak, v: p.gerilim, e: p.enerji } })
}
const sayi = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const bos = (x: unknown): x is number | null => x === null || sayi(x)
function yayinGeldi(x: Record<string, unknown>) {
  if (d.kaynak === 'usb' || d.kaynak === 'ornek') return
  if (typeof x.g !== 'string' || !sayi(x.h) || !bos(x.a) || !bos(x.s) || !bos(x.v) || !bos(x.e)) return
  // İki bilgisayar birden yayınlarsa değerler karışmasın: ilk yayınlayan susana kadar o izlenir
  const t = Date.now()
  if (d.kaynak === 'yayin' && d.gonderen !== x.g && d.son && t - d.son.t < 10_000) return
  ekle({ t, arac: x.a, hiz: x.h, sicak: x.s, gerilim: x.v, enerji: x.e }, { kaynak: 'yayin', gonderen: x.g, hata: '' })
}

/** Oturum kapanırken: alıcıyı bırakır, eldeki veriyi siler */
export async function telemetriSifirla() {
  await kaynakKapat()
  deg({ kaynak: 'yok', son: null, gecmis: [], gonderen: '', dosya: '', hata: '', bozuk: 0, bozukSatir: '' })
}

// ---------- React ----------
function abone(f: () => void) {
  dinleyen.add(f); izleyen++; kanalAyarla()
  // Sayfa değişirken kanal hemen kapanıp açılmasın
  return () => { dinleyen.delete(f); setTimeout(() => { izleyen--; kanalAyarla() }, 3000) }
}
export const useTelemetri = () => useSyncExternalStore(abone, telemetriAl)

/** Saniyede bir yenilenen saat (sayaç ve "kaç sn önce" için) */
export function useSaat() {
  const [t, setT] = useState(Date.now)
  useEffect(() => { const z = setInterval(() => setT(Date.now()), 1000); return () => clearInterval(z) }, [])
  return t
}

export type Tazelik = 'yok' | 'canli' | 'gecikti' | 'kesildi'
export function tazelik(son: Paket | null, simdi: number): Tazelik {
  if (!son) return 'yok'
  const f = simdi - son.t
  return f > KESINTI_MS ? 'kesildi' : f > GECIKME_MS ? 'gecikti' : 'canli'
}

/** Alıcı bağlama, yayın ve sürüş kaydı: kaptanlar ve elektronik birimi (0020'deki pist_yetkisi ile aynı) */
export const pistYetkisi = (u: Uye) => u.rol !== 'uye' || u.birim === 'elektronik'

/** Bir turun özeti. Turun başında ya da sonunda veri yoksa harcanan enerji hesaplanmaz. */
export function turOzeti(l: Paket[], bas: number, son: number): { ortHiz?: number; maxSicak?: number; enerji?: number } {
  const p = l.filter((x) => x.t >= bas && x.t <= son)
  if (!p.length) return {}
  const sicak = p.flatMap((x) => (x.sicak === null ? [] : [x.sicak]))
  const a = p[0], b = p[p.length - 1], uc = 10_000
  return {
    ortHiz: p.reduce((n, x) => n + x.hiz, 0) / p.length,
    ...(sicak.length ? { maxSicak: Math.max(...sicak) } : {}),
    ...(a.enerji !== null && b.enerji !== null && a.t - bas < uc && son - b.t < uc ? { enerji: a.enerji - b.enerji } : {}),
  }
}
