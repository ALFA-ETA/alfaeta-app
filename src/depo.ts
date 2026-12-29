// Dosya deposu (11.12.2026, online öncesi şart): dosyanın kendisi saklanır, kayıtta sadece referansı durur.
//  - Demo: tarayıcının IndexedDB'si → "idb:<id>" (sadece o cihazda)
//  - Online: Supabase Storage, özel "dosyalar" kovası → "sb:<yol>" (takım üyeleri imzalı, süreli adresle açar)
//  - Online, büyük dosyalar: Azure Blob → "az:<yol>" (VITE_AZURE=1 iken; adresi az-imza işlevi verir, kurallar 0027'de)
// Eski kayıtlarda data: ya da http adresi olabilir, olduğu gibi kullanılır.
import { videoMu } from './medya'
import { ONLINE, sb } from './online'

const DB = 'alfaeta-ses', DEPO = 'kayitlar' // sesli mesajlar için açılan veritabanı, tüm dosyalar için kullanılır
const KOVA = 'dosyalar'
export const DOSYA_SINIR = 50 * 1024 * 1024 // Supabase ücretsiz planda dosya başı 50 MB
export const AZ_ACIK = ONLINE && import.meta.env.VITE_AZURE === '1'
const AZ_SINIR = 500 * 1024 * 1024 // 0027'deki sınırla aynı; indirirken dosyanın tamamı belleğe alınır
/** Arşiv, rapor ve TTR dosyaları hep Azure'a; sohbet ve test ekleri 5 MB'tan büyükse. Kalanlar Supabase'de. */
const azureMi = (klasor: string, boyut: number) => AZ_ACIK && boyut > 0 && (/^(arsiv|rapor|ttr)\//.test(klasor) || (/^(kanal|test)(\/|$)/.test(klasor) && boyut > 5 * 1024 * 1024))
export const VIDEO_SINIR = 25 * 1024 * 1024 // yalnız Supabase'e gidenlere: ücretsiz depo toplam 1 GB, videolar onu hızla doldurur

function ac(): Promise<IDBDatabase> {
  return new Promise((ok, hata) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(DEPO)
    r.onsuccess = () => ok(r.result); r.onerror = () => hata(r.error)
  })
}
const yeniAnahtar = () => `${Date.now().toString(36)}${Math.floor(Math.random() * 1e8).toString(36)}`
/** Depoda güvenli dosya adı: Türkçe harfler sadeleşir, boşluk tire olur */
const guvenliAd = (ad: string) => ad.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(-80) || 'dosya'

/** Klasör adında Türkçe harf ve özel karakter kalmaz (çalışma alanı adları: "Şasi/Rollcage Sistemi"); iki depo da kabul etmez */
const guvenliKlasor = (k: string) => k.replace(/^\/+|\/+$/g, '').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w ./-]+/g, '-')

async function azImza(islem: 'oku' | 'yukle', yol: string, boyut?: number): Promise<string> {
  const { data, error } = await sb!.functions.invoke('az-imza', { body: { islem, yol, boyut } })
  if (error) {
    const g = await (error as { context?: Response }).context?.json?.().catch(() => null) as { hata?: string } | null
    throw new Error(g?.hata ?? error.message)
  }
  return data.url
}

/** Dosyayı saklar ve referansını döndürür. klasor: ör. "arsiv/2026-27/elektronik", "rapor", "ses" */
export async function dosyaYukle(blob: Blob, ad: string, klasor: string): Promise<string> {
  const azure = azureMi(klasor, blob.size), sinir = azure ? AZ_SINIR : DOSYA_SINIR
  if (blob.size > sinir) throw new Error(`Dosya ${Math.round(sinir / 1048576)} MB sınırını aşıyor`)
  if (!azure && videoMu(ad) && blob.size > VIDEO_SINIR) throw new Error(`Video ${VIDEO_SINIR / 1048576} MB sınırını aşıyor. Kısaltıp ya da düşük kalitede tekrar dene.`)
  const id = yeniAnahtar()
  if (ONLINE && sb) {
    const yol = `${guvenliKlasor(klasor)}/${id}-${guvenliAd(ad)}`
    if (azure) {
      const url = await azImza('yukle', yol, blob.size)
      const r = await fetch(url, { method: 'PUT', body: blob, headers: { 'x-ms-blob-type': 'BlockBlob', 'Content-Type': blob.type || 'application/octet-stream' } })
      if (!r.ok) throw new Error(`Dosya yüklenemedi: Azure ${r.status}`)
      return `az:${yol}`
    }
    const { error } = await sb.storage.from(KOVA).upload(yol, blob, { contentType: blob.type || undefined, upsert: false, cacheControl: '31536000' })
    if (error) throw new Error(`Dosya yüklenemedi: ${error.message}`)
    return `sb:${yol}`
  }
  const db = await ac()
  await new Promise<void>((ok, hata) => { const t = db.transaction(DEPO, 'readwrite'); t.objectStore(DEPO).put(blob, id); t.oncomplete = () => ok(); t.onerror = () => hata(t.error) })
  db.close()
  return `idb:${id}`
}

async function yerelOku(id: string): Promise<Blob | undefined> {
  const db = await ac()
  const b = await new Promise<Blob | undefined>((ok, hata) => { const r = db.transaction(DEPO).objectStore(DEPO).get(id); r.onsuccess = () => ok(r.result as Blob | undefined); r.onerror = () => hata(r.error) })
  db.close(); return b
}

const adresler = new Map<string, { url: string; bitis: number }>()
const bekleyen = new Map<string, Promise<string | null>>()
const IMZA_SURE_SN = 86400 // 24 saat
const ONBELLEK_MS = 23 * 60 * 60 * 1000

/** Süresi dolan veya hata veren imzalı adresi önbellekten temizler (yeniden imzalamak için) */
export function depoSifirla(ref: string) {
  adresler.delete(ref)
  bekleyen.delete(ref)
}

/** Birden fazla sb: referansını tek toplu istekte önceden imzalar (profil foto/banner gecikmesini önler) */
export async function depoOnHazirla(refs: (string | undefined | null)[]): Promise<void> {
  if (!ONLINE || !sb) return
  const simdi = Date.now()
  const eksik = [...new Set(refs.filter((r): r is string => !!r && r.startsWith('sb:')))]
    .filter((r) => { const v = adresler.get(r); return !v || v.bitis <= simdi })
  if (!eksik.length) return
  try {
    const yollar = eksik.map((r) => r.slice(3))
    const { data, error } = await sb.storage.from(KOVA).createSignedUrls(yollar, IMZA_SURE_SN)
    if (error || !data) return
    const bitis = Date.now() + ONBELLEK_MS
    for (let i = 0; i < data.length; i++) {
      const signed = data[i]?.signedUrl
      if (signed && eksik[i]) adresler.set(eksik[i], { url: signed, bitis })
    }
  } catch { /* sessizce geç, tekil istek yine çalışır */ }
}

/** Gösterilebilir/oynatılabilir adres. sb: için 24 saatlik imzalı adres üretilir, eşzamanlı istekler tekilleştirilir. */
export async function dosyaUrl(ref: string): Promise<string | null> {
  if (!depoRef(ref)) return ref
  const v = adresler.get(ref); if (v && v.bitis > Date.now()) return v.url
  const suruyor = bekleyen.get(ref); if (suruyor) return suruyor
  const istek = (async (): Promise<string | null> => {
    try {
      if (ref.startsWith('idb:')) {
        const b = await yerelOku(ref.slice(4)); if (!b) return null
        const url = URL.createObjectURL(b); adresler.set(ref, { url, bitis: Infinity }); return url
      }
      if (!sb) return null
      if (ref.startsWith('az:')) {
        const url = await azImza('oku', ref.slice(3)).catch(() => null)
        if (url) adresler.set(ref, { url, bitis: Date.now() + ONBELLEK_MS })
        return url
      }
      const { data, error } = await sb.storage.from(KOVA).createSignedUrl(ref.slice(3), IMZA_SURE_SN)
      if (error || !data) return null
      adresler.set(ref, { url: data.signedUrl, bitis: Date.now() + ONBELLEK_MS })
      return data.signedUrl
    } finally {
      bekleyen.delete(ref)
    }
  })()
  bekleyen.set(ref, istek)
  return istek
}

/** Önbellekte hazır adres varsa hemen döndürür (resim titremesin diye) */
export const depoOnbellek = (ref: string): string | null => { const v = adresler.get(ref); return v && v.bitis > Date.now() ? v.url : null }
export const depoRef = (r?: string | null) => !!r && /^(sb|az|idb):/.test(r)

/** Küçültülmüş resim (data: adresi) online'da depoya yüklenir ve referansı döner; demoda olduğu gibi kayıtta kalır.
 *  Profil fotoğrafı, emoji, galeri ve kapak böylece her satırda base64 taşımaz (realtime ve ilk yükleme hafifler). */
export async function resimYukle(dataUrl: string, ad: string, klasor: string): Promise<string> {
  if (!ONLINE || !sb || !dataUrl.startsWith('data:')) return dataUrl
  const blob = await (await fetch(dataUrl)).blob()
  const uz = blob.type.split('/')[1] ?? 'img'
  return dosyaYukle(blob, `${ad}.${uz}`, klasor)
}

/** Dosyanın içeriği (indirme ve açma için) */
export async function dosyaOku(ref: string): Promise<Blob | null> {
  if (ref.startsWith('idb:')) return (await yerelOku(ref.slice(4))) ?? null
  if (ref.startsWith('sb:')) { if (!sb) return null; const { data } = await sb.storage.from(KOVA).download(ref.slice(3)); return data ?? null }
  try {
    const url = await dosyaUrl(ref); if (!url) return null
    const r = await fetch(url); return r.ok || !ref.startsWith('az:') ? await r.blob() : null
  } catch { return null }
}

/** Azure'daki toplam kullanım (bayt); Azure kapalıysa null */
export async function depoDurum(): Promise<{ kullanilan: number; kota: number } | null> {
  if (!AZ_ACIK || !sb) return null
  return (await sb.rpc('az_durum')).data ?? null
}

/** Dosyayı bilgisayara kaydeder (uygulamada İndirilenler, tarayıcıda indirme). Bulunamazsa false. */
export async function dosyaIndirRef(ref: string | undefined, ad: string): Promise<'tamam' | 'yok' | string> {
  if (!ref) return 'yok'
  const b = await dosyaOku(ref); if (!b) return 'yok'
  const { dosyaIndir } = await import('./xlsx')
  const yol = await dosyaIndir(ad, b)
  return yol ?? 'tamam'
}
