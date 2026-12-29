// Tekrarlayan takvim kayıtları ve sınav haftaları (Enes 22.12.2026, fikir 26).
// Tekrarlayan kayıt tek bir "kural" olarak saklanmaz: her tarih ayrı bir etkinlik kaydıdır, ortak `seri` alanıyla bağlanır.
// Böylece yoklama, "Geliyorum / Gelemem", raporlar, sunucudaki toplantı hatırlatması ve eski sürümler değişmeden çalışır.
import { useState } from 'react'
import { aktifSezon, bugunStr, gunStr, sezonSinavlari, strTarih, type DemoVeri, type Etkinlik, type SinavHaftasi } from './data/demo'
import { siraliEtkinlik } from './hesap'
import { useS } from './store'
import { I, Pencere, Sekme, useTarih } from './ui'

/** Sınav haftası ne birim ne durum: nötr gri */
export const SINAV_RENK = '#6B7280'
/** Bir seri en fazla bu kadar gün sürer (ücretsiz veritabanı gereksiz kayıtla dolmasın) */
const EN_UZUN_SERI = 365

export const gunEkle = (s: string, n: number) => { const d = strTarih(s); d.setDate(d.getDate() + n); return gunStr(d) }
export const gunFarki = (a: string, b: string) => Math.round((strTarih(b).getTime() - strTarih(a).getTime()) / 864e5)
export const seriSonu = (bas: string, son: string) => { const sinir = gunEkle(bas, EN_UZUN_SERI); return son > sinir ? sinir : son }

export const sinavGunu = (l: SinavHaftasi[], g: string) => l.find((x) => x.bas <= g && g <= x.son)

/** bas'tan son'a (son dahil) her `hafta` haftada bir düşen tarihler; atla açıksa sınav haftasına gelenler ayrılır */
export function tekrarTarihleri(bas: string, son: string, hafta: number, sinavlar: SinavHaftasi[], atla: boolean) {
  const tarihler: string[] = []
  let atlanan = 0
  for (let g = bas, bitis = seriSonu(bas, son); g <= bitis; g = gunEkle(g, 7 * hafta)) {
    if (atla && sinavGunu(sinavlar, g)) atlanan++
    else tarihler.push(g)
  }
  return { tarihler, atlanan }
}

export type Kapsam = 'tek' | 'sonraki'
/** Değişecek kayıtlar: kaydın kendisi, 'sonraki' ise serinin ondan sonraki kayıtları da. Geçmiş kayıtlara (yoklaması olabilir) dokunulmaz. */
export function seriKayitlari(v: DemoVeri, e: Etkinlik, kapsam: Kapsam): Etkinlik[] {
  if (kapsam === 'tek' || !e.seri) return [e]
  const b = bugunStr()
  return siraliEtkinlik(v.etkinlikler.filter((x) => x.id === e.id || (x.seri === e.seri && x.tarih > e.tarih && x.tarih >= b)))
}

export function KapsamSecimi({ sayi, deger, degis }: { sayi: number; deger: Kapsam; degis: (k: Kapsam) => void }) {
  return <Sekme<Kapsam> secenek={[['tek', 'Yalnız bu kayıt'], ['sonraki', `Bu ve sonrakiler (${sayi})`]]} deger={deger} degis={degis} />
}

/** Takvim kaydını silme onayı (Takvim ve Kaptan Paneli ortak kullanır) */
export function EtkinlikSil({ e, kapat, silindi }: { e: Etkinlik; kapat: () => void; silindi?: () => void }) {
  const s = useS()
  const tr = useTarih()
  const [kapsam, setKapsam] = useState<Kapsam>('tek')
  const sonrakiler = seriKayitlari(s.veri, e, 'sonraki')
  const sil = () => {
    const l = seriKayitlari(s.veri, e, kapsam), idler = new Set(l.map((x) => x.id))
    s.guncelle((v) => ({ ...v, etkinlikler: v.etkinlikler.filter((x) => !idler.has(x.id)), ...(v.yanitlar ? { yanitlar: v.yanitlar.filter((y) => !idler.has(y.etkinlik)) } : {}) }))
    s.kaydet('takvim', `Takvimden sildi: ${e.baslik}`, `${e.tarih} ${e.saat}${l.length > 1 ? ` ve sonraki ${l.length - 1} kayıt` : ''}`)
    s.tost(l.length > 1 ? `${l.length} takvim kaydı silindi` : 'Takvim kaydı silindi')
    kapat(); silindi?.()
  }
  return (
    <Pencere kapat={kapat} genislik={400}>
      <h2>Kaydı sil</h2>
      <p style={{ margin: '8px 0 16px', fontSize: 13.5, lineHeight: 1.5 }}><b translate="no">{e.baslik}</b> ({tr.kisa(e.tarih)} {e.saat}) kaydını takvimden kaldırmak istediğine emin misin?</p>
      {sonrakiler.length > 1 && <div className="form-satir"><KapsamSecimi sayi={sonrakiler.length} deger={kapsam} degis={setKapsam} /></div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button className="btn ince" onClick={kapat}>Vazgeç</button>
        <button className="btn kirmizi" onClick={sil}><I n="trash" s={14} /> Sil</button>
      </div>
    </Pencere>
  )
}

/** Aktif sezonun sınav haftaları, tarih sırasıyla */
export const sinavlariAl = (v: DemoVeri) => [...sezonSinavlari(aktifSezon(v))].sort((a, b) => a.bas.localeCompare(b.bas))
