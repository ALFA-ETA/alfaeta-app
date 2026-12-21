// İmzalı taahhütname kayıt katmanı: Online (Supabase taahhutnameler + korumalı Storage) ve Demo (localStorage + IndexedDB)
import { dosyaUrl, dosyaYukle } from './depo'
import { ONLINE, sb } from './online'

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
  }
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
