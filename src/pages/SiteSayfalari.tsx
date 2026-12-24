// Sitenin yazıları: her bölüm aynı formla düzenlenir; alanlar aşağıdaki şemadan gelir.
// Yeni bir alan açmak için şemaya satır eklemek yeter (sitenin de onu okuması gerekir).
import { useState } from 'react'
import { VARSAYILAN_SAYFALAR, type SiteKayit } from '../data/siteSayfalar'
import { useS } from '../store'
import { I } from '../ui'
import { Foto, KaydetSatiri } from './WebSitesi'

/** tur: kısa yazı (boş), uzun yazı, satır satır liste, fotoğraf, ya da alt kayıt listesi */
interface Alan { k: string; ad: string; tur?: 'uzun' | 'satirlar' | 'foto' | 'liste'; alt?: Alan[]; sabit?: boolean }
type Nesne = Record<string, unknown>

const baslikli: Alan[] = [{ k: 'baslik', ad: 'Başlık' }, { k: 'aciklama', ad: 'Açıklama', tur: 'uzun' }]

interface Sema { not: string; alanlar: Alan[]; liste?: boolean; sabit?: boolean }
export const SEMALAR: Record<SiteKayit, Sema> = {
  site_iletisim: { not: 'İletişim sayfasında ve sayfa altında görünür. E-posta boş bırakılırsa sitede gizlenir, yalnız KVKK sayfasında kalır.', alanlar: [{ k: 'eposta', ad: 'E-posta' }, { k: 'adres', ad: 'Adres', tur: 'uzun' }, { k: 'haritaUrl', ad: 'Harita bağlantısı' }, { k: 'instagram', ad: 'Instagram' }, { k: 'youtube', ad: 'YouTube' }, { k: 'linkedin', ad: 'LinkedIn' }, { k: 'tiktok', ad: 'TikTok' }] },
  site_sponsor_sayfasi: { not: 'Sponsor sayfalarındaki yazılar. Paket yoksa paket bölümü sitede görünmez.', alanlar: [
    { k: 'turler', ad: 'Destek türleri', tur: 'liste', alt: baslikli },
    { k: 'nereye', ad: 'Destek nereye gidiyor', tur: 'liste', alt: baslikli },
    { k: 'sunulanlar', ad: 'Sponsora sunulanlar', tur: 'liste', alt: baslikli },
    { k: 'paketler', ad: 'Sponsorluk paketleri', tur: 'liste', alt: [{ k: 'ad', ad: 'Paket adı' }, { k: 'icerik', ad: 'İçindekiler (her satıra bir madde)', tur: 'satirlar' }] },
  ] },
  site_birimler: { not: 'Birim sayfaları. Yeni birim sitenin koduna eklenir. Birim adı ya da küçük fotoğraf boş bırakılırsa hazır olan kalır.', liste: true, sabit: true, alanlar: [{ k: 'ad', ad: 'Birim adı' }, { k: 'ozet', ad: 'Girişteki tek cümle', tur: 'uzun' }, { k: 'aciklama', ad: 'Kısa açıklama', tur: 'uzun' }, { k: 'detayAciklama', ad: 'Uzun açıklama', tur: 'uzun' }, { k: 'alanlar', ad: 'Çalışma alanları (her satıra bir alan)', tur: 'satirlar' }, { k: 'kart', ad: 'Küçük fotoğraf', tur: 'foto' }, { k: 'banner', ad: 'Geniş fotoğraf', tur: 'foto' }, { k: 'altSistemler', ad: 'Ne yapıyoruz', tur: 'liste', alt: baslikli }] },
  site_gecmis: { not: 'Takımın yıl yıl geçmişi, en yenisi üstte. Yalnız kesinleşmiş sonuçları yazın.', liste: true, alanlar: [{ k: 'yil', ad: 'Yıl' }, { k: 'arac', ad: 'Araç (isteğe bağlı)' }, { k: 'olay', ad: 'Ne oldu', tur: 'uzun' }] },
  site_sorular: { not: 'Başvuru sayfasındaki soru ve cevaplar. Liste boşken bölüm görünmez.', liste: true, alanlar: [{ k: 'soru', ad: 'Soru' }, { k: 'cevap', ad: 'Cevap', tur: 'uzun' }] },
}

const bosKayit = (alanlar: Alan[]): Nesne => Object.fromEntries(alanlar.map((a) => [a.k, a.tur === 'liste' || a.tur === 'satirlar' ? [] : '']))

function Kayit({ alanlar, deger, degis }: { alanlar: Alan[]; deger: Nesne; degis: (y: Nesne) => void }) {
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {alanlar.map((a) => {
        const v = deger[a.k]
        const yaz = (y: unknown) => degis({ ...deger, [a.k]: y })
        return (
          <div key={a.k} style={{ display: 'grid', gap: 4 }}>
            <label className="s" style={{ fontSize: 12.5 }}>{a.ad}</label>
            {a.tur === 'liste' ? <Liste alanlar={a.alt!} deger={(v as Nesne[]) ?? []} degis={yaz} />
              : a.tur === 'foto' ? <Foto yol={v as string} klasor="birimler" degis={yaz} />
                : a.tur === 'uzun' ? <textarea className="alan" aria-label={a.ad} style={{ minHeight: 64 }} value={(v as string) ?? ''} onChange={(e) => yaz(e.target.value)} />
                  : a.tur === 'satirlar' ? <textarea className="alan" aria-label={a.ad} style={{ minHeight: 64 }} value={((v as string[]) ?? []).join('\n')} onChange={(e) => yaz(e.target.value.split('\n'))} />
                    : <input className="alan" aria-label={a.ad} value={(v as string) ?? ''} onChange={(e) => yaz(e.target.value)} />}
          </div>
        )
      })}
    </div>
  )
}

function Liste({ alanlar, deger, degis, sabit }: { alanlar: Alan[]; deger: Nesne[]; degis: (y: Nesne[]) => void; sabit?: boolean }) {
  const tasi = (i: number, j: number) => { const y = [...deger]; [y[i], y[j]] = [y[j], y[i]]; degis(y) }
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {deger.map((x, i) => (
        <div key={i} className="blok" style={{ display: 'grid', gap: 8 }}>
          <Kayit alanlar={alanlar} deger={x} degis={(y) => degis(deger.map((z, n) => (n === i ? y : z)))} />
          {!sabit && <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
            <button className="btn ince kucuk" aria-label="Yukarı taşı" title="Yukarı taşı" disabled={!i} onClick={() => tasi(i, i - 1)}>↑</button>
            <button className="btn ince kucuk" aria-label="Aşağı taşı" title="Aşağı taşı" disabled={i === deger.length - 1} onClick={() => tasi(i, i + 1)}>↓</button>
            <button className="btn ince kucuk" aria-label="Kaldır" title="Kaldır" onClick={() => degis(deger.filter((_, n) => n !== i))}><I n="trash" s={13} /></button>
          </div>}
        </div>
      ))}
      {!sabit && <button className="btn ince kucuk" style={{ justifySelf: 'start' }} onClick={() => degis([...deger, bosKayit(alanlar)])}><I n="plus" s={13} /> Ekle</button>}
    </div>
  )
}

export function SiteSayfasi({ kayit }: { kayit: SiteKayit }) {
  const s = useS()
  const sema = SEMALAR[kayit]
  const canli = s.veri[kayit] ?? VARSAYILAN_SAYFALAR[kayit]
  // Taslak: kaydedilene kadar siteye gitmez; biz düzenlerken kayıt değiştiyse üstüne yazmaz
  const [taslak, setTaslak] = useState<{ ilk: unknown; deger: unknown }>()
  const deger = taslak?.deger ?? canli
  const degis = (y: unknown) => setTaslak((t) => ({ ilk: t?.ilk ?? canli, deger: y }))
  const kaydet = () => {
    if (JSON.stringify(taslak!.ilk) !== JSON.stringify(canli)) return s.tost('Bu bölüm sen düzenlerken değişti. Vazgeç deyip yeniden yap.')
    const turler = ((deger as Nesne).turler as Nesne[] | undefined)?.map((x) => String(x.baslik).trim().toLocaleLowerCase('tr')).filter(Boolean) ?? []
    if (new Set(turler).size < turler.length) return s.tost('Aynı başlıklı iki destek türü olamaz')
    // Boş satırlar ve baş/son boşlukları gitmesin
    const temiz = JSON.parse(JSON.stringify(deger, (_, v) => (typeof v === 'string' ? v.trim() : Array.isArray(v) ? v.filter((x) => typeof x !== 'string' || x.trim()) : v)))
    s.guncelle((v) => ({ ...v, [kayit]: temiz }))
    s.kaydet('uye', 'Web sitesindeki yazıları güncelledi')
    s.tost('Kaydedildi')
    setTaslak(undefined)
  }
  return (
    <div style={{ maxWidth: 760, display: 'grid', gap: 10 }}>
      <div className="s">{sema.not} Değiştirdiğiniz yazı sitenin İngilizce sayfasında da Türkçe görünür.</div>
      {sema.liste
        ? <Liste alanlar={sema.alanlar} sabit={sema.sabit} deger={deger as Nesne[]} degis={degis} />
        : <div className="blok"><Kayit alanlar={sema.alanlar} deger={deger as Nesne} degis={degis} /></div>}
      <KaydetSatiri degisti={!!taslak} vazgec={() => setTaslak(undefined)} kaydet={kaydet} />
    </div>
  )
}
