// İmzalı taahhütname kayıt katmanı: Online (Supabase taahhutnameler + korumalı Storage) ve Demo (localStorage + IndexedDB)
import { dosyaUrl, dosyaYukle } from './depo'
import { ONLINE, sb } from './online'

export interface TaahhutnameKayit {
  id: string
  sezon: string
  uye_id: string
  tam_ad: string
  dosya_adi: string
  ref: string
  belge_hash: string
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
    return Array.isArray(d) ? d : []
  } catch { return [] }
}

function demoYaz(liste: TaahhutnameKayit[]) {
  try { localStorage.setItem(DEMO_ANAHTAR, JSON.stringify(liste)) } catch { /* */ }
}

export async function taahhutnameListele(sezonId?: string): Promise<TaahhutnameKayit[]> {
  if (ONLINE && sb) {
    let q = sb.from('taahhutnameler').select('*').order('imza_tarihi', { ascending: false })
    if (sezonId) q = q.eq('sezon', sezonId)
    const { data, error } = await q
    if (error) throw new Error(error.message)
    return (data ?? []) as TaahhutnameKayit[]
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
    imza_tarihi: p.imzaTarihi,
    veri: {
      birim: p.birim,
      okul: p.okul,
      ogrenciNo: p.ogrenciNo,
      boyut: p.boyut,
    },
  }

  if (ONLINE && sb) {
    const { error } = await sb.from('taahhutnameler').insert(kayit)
    if (error) throw new Error(error.message)
    return kayit
  }

  const mevcut = demoOku().filter((x) => x.id !== kayit.id)
  demoYaz([kayit, ...mevcut])
  return kayit
}

export async function taahhutnameBaytOku(ref: string): Promise<Uint8Array> {
  const url = await dosyaUrl(ref)
  if (!url) throw new Error('PDF bağlantısı alınamadı')
  const r = await fetch(url)
  if (!r.ok) throw new Error(`PDF indirilemedi (${r.status})`)
  return new Uint8Array(await r.arrayBuffer())
}

export function blobIndir(blob: Blob, dosyaAdi: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = dosyaAdi
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
