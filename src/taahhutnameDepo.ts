// İmzalı taahhütname kayıt katmanı: Online (Supabase taahhutnameler + korumalı Storage) ve Demo (localStorage + IndexedDB)
import { dosyaUrl, dosyaYukle } from './depo'
import { ONLINE, sb } from './online'
import { sha256Hex } from './taahhutnamePdf'

export type TaahhutnameDurum = 'bekliyor' | 'onayli' | 'reddedildi'

export interface TaahhutnameKayit {
  id: string
  sezon: string
  uye_id: string
  tam_ad: string
  dosya_adi: string
  ref: string
  belge_hash: string
  durum: TaahhutnameDurum
  onaylayan?: string | null
  onay_tarihi?: string | null
  red_notu?: string | null
  imza_tarihi: string
  veri?: {
    birim?: string
    okul?: string
    ogrenciNo?: string
    boyut?: string
    /** Aşağısı yalnız üç adımlı imzada vardır ve sunucuda yazılır */
    metinSurum?: number
    metinOzet?: string
    izinler?: RizaSecim
    dogrulama?: { yontem: string; mail: string; zaman: string }
    /** İmzalı PDF'in üyenin mailine giden kopyası */
    mail?: { zaman?: string; hata?: boolean }
  }
}

export interface RizaSecim { siteAd: boolean; siteFoto: boolean; sosyal: boolean }

/** Taahhütname metninin bir sürümü. Taslağı kaptanlar görür; takım kaptanı açınca bir daha değişmez. */
export interface TaahhutnameMetin {
  surum: number
  metin: string
  durum: 'taslak' | 'yayinda'
  ozet?: string | null
  onaylayan?: string | null
  onay_tarihi?: string | null
}

const DEMO_ANAHTAR = 'alfaeta-taahhutnameler-v1'

function demoOku(): TaahhutnameKayit[] {
  try {
    const ham = localStorage.getItem(DEMO_ANAHTAR)
    if (!ham) return []
    const d = JSON.parse(ham) as TaahhutnameKayit[]
    return Array.isArray(d) ? d.map((x) => ({ ...x, durum: x.durum ?? 'bekliyor' })) : []
  } catch { return [] }
}

function demoYaz(liste: TaahhutnameKayit[]) {
  try { localStorage.setItem(DEMO_ANAHTAR, JSON.stringify(liste)) } catch { /* */ }
}

/** RLS'e takılan güncelleme hata vermez, yalnız 0 satır değiştirir; bu da başarısızlık sayılır */
function satirDegisti(data: { id: string }[] | null, error: { message: string } | null) {
  if (error) throw new Error(error.message)
  if (!data?.length) throw new Error('Kayıt değiştirilemedi. Belge kilitlenmiş olabilir, sayfayı yenileyip tekrar dene.')
}

export async function taahhutnameListele(sezonId?: string): Promise<TaahhutnameKayit[]> {
  if (ONLINE && sb) {
    let q = sb.from('taahhutnameler').select('*').order('imza_tarihi', { ascending: false })
    if (sezonId) q = q.eq('sezon', sezonId)
    const { data, error } = await q
    if (error) throw new Error(error.message)
    return ((data ?? []) as TaahhutnameKayit[]).map((x) => ({ ...x, durum: x.durum ?? 'bekliyor' }))
  }
  const liste = demoOku()
  return sezonId ? liste.filter((x) => x.sezon === sezonId) : liste
}

export async function taahhutnameYukleVeKaydet(p: {
  sezon: string
  uyeId: string
  tamAd: string
  dosyaAdi: string
  blob: Blob
  belgeHash: string
  imzaTarihi: string
  birim?: string
  okul?: string
  ogrenciNo?: string
  boyut?: string
  yenidenMi?: boolean
}): Promise<TaahhutnameKayit> {
  const ref = await dosyaYukle(p.blob, p.dosyaAdi, `taahhutnameler/${p.sezon}/${p.uyeId}`)
  const kayit: TaahhutnameKayit = {
    id: `th-${p.sezon}-${p.uyeId}`,
    sezon: p.sezon,
    uye_id: p.uyeId,
    tam_ad: p.tamAd,
    dosya_adi: p.dosyaAdi,
    ref,
    belge_hash: p.belgeHash,
    durum: 'bekliyor',
    onaylayan: null,
    onay_tarihi: null,
    red_notu: null,
    imza_tarihi: p.imzaTarihi,
    veri: {
      birim: p.birim,
      okul: p.okul,
      ogrenciNo: p.ogrenciNo,
      boyut: p.boyut,
    },
  }

  if (ONLINE && sb) {
    if (p.yenidenMi) {
      const { data, error } = await sb
        .from('taahhutnameler')
        .update({
          tam_ad: kayit.tam_ad,
          dosya_adi: kayit.dosya_adi,
          ref: kayit.ref,
          belge_hash: kayit.belge_hash,
          durum: 'bekliyor',
          red_notu: null,
          imza_tarihi: kayit.imza_tarihi,
          veri: kayit.veri,
        })
        .eq('id', kayit.id)
        .select('id')
      satirDegisti(data, error)
      return kayit
    }
    const { error } = await sb.from('taahhutnameler').insert(kayit)
    if (error) throw new Error(error.message)
    return kayit
  }

  const mevcut = demoOku().filter((x) => x.id !== kayit.id)
  demoYaz([kayit, ...mevcut])
  return kayit
}

export async function taahhutnameOnayla(id: string, kaptanAd: string): Promise<void> {
  const simdi = new Date().toISOString()
  if (ONLINE && sb) {
    const { data, error } = await sb
      .from('taahhutnameler')
      .update({ durum: 'onayli', onaylayan: kaptanAd, onay_tarihi: simdi, red_notu: null })
      .eq('id', id)
      .select('id')
    satirDegisti(data, error)
    return
  }
  const liste = demoOku().map((x) => (x.id === id ? { ...x, durum: 'onayli' as const, onaylayan: kaptanAd, onay_tarihi: simdi, red_notu: null } : x))
  demoYaz(liste)
}

export async function taahhutnameGeriGonder(id: string, kaptanAd: string, not?: string): Promise<void> {
  const redNotu = not?.trim() || `${kaptanAd} yeniden imzalanması için geri gönderdi.`
  if (ONLINE && sb) {
    const { data, error } = await sb
      .from('taahhutnameler')
      .update({ durum: 'reddedildi', red_notu: redNotu, onaylayan: null, onay_tarihi: null })
      .eq('id', id)
      .select('id')
    satirDegisti(data, error)
    return
  }
  const liste = demoOku().map((x) => (x.id === id ? { ...x, durum: 'reddedildi' as const, red_notu: redNotu, onaylayan: null, onay_tarihi: null } : x))
  demoYaz(liste)
}

export async function taahhutnameBaytOku(ref: string): Promise<Uint8Array> {
  const url = await dosyaUrl(ref)
  if (!url) throw new Error('PDF bağlantısı alınamadı')
  const r = await fetch(url)
  if (!r.ok) throw new Error(`PDF indirilemedi (${r.status})`)
  return new Uint8Array(await r.arrayBuffer())
}

// ---------- Üç adımlı imza ----------
const DEMO_METIN = 'alfaeta-taahhutname-metin-v1'
const DEMO_TASLAK: TaahhutnameMetin = { surum: 1, durum: 'taslak', metin: `1. GENEL ESASLAR
1.1. Üyeler takımın çalışma düzenine ve bu taahhütnamedeki kurallara uyar.
1.2. Üyeler görevlerini zamanında yapar, gecikecekse kaptanına önceden haber verir.
2. GÜVENLİK
2.1. Yüksek gerilim çalışmaları en az iki kişiyle ve koruyucu donanımla yapılır.
3. KİŞİSEL BİLGİLER
3.1. Üyeler uygulamada gördükleri diğer üyelere ait kişisel bilgileri takım dışında paylaşamaz.
4. KABUL
Bu taahhütnameyi okuduğumu, anladığımı ve kurallara uyacağımı kabul ederim.` }
const demoMetinler = (): TaahhutnameMetin[] => { try { return JSON.parse(localStorage.getItem(DEMO_METIN) ?? 'null') ?? [DEMO_TASLAK] } catch { return [DEMO_TASLAK] } }

/** Yeni sürüm önce. Tablo henüz kurulmadıysa boş döner, uygulama eski imza ekranını kullanır. */
export async function metinleriOku(): Promise<TaahhutnameMetin[]> {
  if (ONLINE && sb) {
    const { data, error } = await sb.from('taahhutname_metinleri').select('surum, metin, durum, ozet, onaylayan, onay_tarihi').order('surum', { ascending: false })
    if (error) { if (['42P01', 'PGRST205'].includes(error.code)) return []; throw new Error(error.message) }
    return data as TaahhutnameMetin[]
  }
  return demoMetinler().sort((a, b) => b.surum - a.surum)
}
export const acikMetin = (l: TaahhutnameMetin[]) => l.find((x) => x.durum === 'yayinda') ?? null

/** Taslağı kaydeder; taslak yoksa bir sonraki sürümü açar */
export async function taslakKaydet(l: TaahhutnameMetin[], metin: string): Promise<void> {
  const taslak = l.find((x) => x.durum === 'taslak')
  const surum = taslak?.surum ?? Math.max(0, ...l.map((x) => x.surum)) + 1
  if (ONLINE && sb) {
    const { data, error } = taslak
      ? await sb.from('taahhutname_metinleri').update({ metin }).eq('surum', surum).select('surum')
      : await sb.from('taahhutname_metinleri').insert({ surum, metin }).select('surum')
    if (error) throw new Error(error.message)
    if (!data?.length) throw new Error('Taslak değiştirilemedi, sayfayı yenileyip tekrar dene.')
    return
  }
  localStorage.setItem(DEMO_METIN, JSON.stringify([{ surum, metin, durum: 'taslak' }, ...l.filter((x) => x.surum !== surum)]))
}

/** Metni üyelere açar. Yetkiyi ve onay kaydını veritabanı denetler (migration 0023). */
export async function metniAc(m: TaahhutnameMetin, kaptanAd: string): Promise<void> {
  if (ONLINE && sb) {
    // İmza işlevi ve mail hazır değilken açılırsa kimse imzalayamaz
    await islev({ is: 'hazir' }).catch((e: Error) => {
      throw new Error(e.message === 'Bağlantı kurulamadı, tekrar dene.' ? 'İmza işlevine ulaşılamadı, metin açılmadı. İşlevin kurulu olduğundan emin ol.' : e.message)
    })
    // metin koşulu: ekrandaki metinle sunucudaki aynı değilse (başka kaptan değiştirdiyse) açılmaz
    const { data, error } = await sb.from('taahhutname_metinleri').update({ durum: 'yayinda', metin: m.metin }).eq('surum', m.surum).select('surum')
    if (error) throw new Error(error.message)
    if (!data?.length) throw new Error('Metin açılamadı, sayfayı yenileyip tekrar dene.')
    return
  }
  const ozet = await sha256Hex(m.metin)
  localStorage.setItem(DEMO_METIN, JSON.stringify(demoMetinler().map((x) => (x.surum === m.surum ? { ...x, durum: 'yayinda', ozet, onaylayan: kaptanAd, onay_tarihi: new Date().toISOString() } : x))))
}

/** Edge Function hatasındaki açıklama. kodGerek: mail kodu eskidi, yenisi istenmeli */
export class ImzaHatasi extends Error { kodGerek = false }
async function islev(govde: Record<string, unknown>): Promise<TaahhutnameKayit> {
  const { data, error } = await sb!.functions.invoke('taahhutname-imzala', { body: govde })
  if (error) {
    const c = (error as { context?: unknown }).context
    const d = c instanceof Response ? await c.json().catch(() => null) as { hata?: string; kodGerek?: boolean } | null : null
    const h = new ImzaHatasi(d?.hata ?? 'Bağlantı kurulamadı, tekrar dene.')
    h.kodGerek = !!d?.kodGerek
    throw h
  }
  return (data as { kayit: TaahhutnameKayit }).kayit
}

export async function ucAdimliImzala(p: {
  sezon: string; uyeId: string; mail: string; kodJeton: string; tamAd: string; okul?: string; ogrenciNo?: string; birim?: string
  dosyaAdi: string; blob: Blob; boyut: string; icerikKodu: string; metin: TaahhutnameMetin; aydinlatmaSurum: number; rizaSurum: number; izinler: RizaSecim
}): Promise<TaahhutnameKayit> {
  const ref = await dosyaYukle(p.blob, p.dosyaAdi, `taahhutnameler/${p.sezon}/${p.uyeId}`)
  if (ONLINE && sb) {
    return islev({
      is: 'imzala', kodJeton: p.kodJeton, tamAd: p.tamAd, okul: p.okul, ogrenciNo: p.ogrenciNo, dosyaAdi: p.dosyaAdi, ref, boyut: p.boyut, icerikKodu: p.icerikKodu,
      metinSurum: p.metin.surum, metinOzet: p.metin.ozet, aydinlatmaSurum: p.aydinlatmaSurum, rizaSurum: p.rizaSurum, izinler: p.izinler,
    })
  }
  const simdi = new Date().toISOString()
  const kayit: TaahhutnameKayit = {
    id: `th-${p.sezon}-${p.uyeId}`, sezon: p.sezon, uye_id: p.uyeId, tam_ad: p.tamAd, dosya_adi: p.dosyaAdi, ref,
    belge_hash: await sha256Hex(new Uint8Array(await p.blob.arrayBuffer())), durum: 'bekliyor', imza_tarihi: simdi,
    veri: { birim: p.birim, okul: p.okul, ogrenciNo: p.ogrenciNo, boyut: p.boyut, metinSurum: p.metin.surum, metinOzet: p.metin.ozet ?? undefined, izinler: p.izinler, dogrulama: { yontem: 'mail-kodu', mail: p.mail, zaman: simdi }, mail: { zaman: simdi } },
  }
  demoYaz([kayit, ...demoOku().filter((x) => x.id !== kayit.id)])
  return kayit
}
export const kopyaGonder = () => islev({ is: 'kopya' })
