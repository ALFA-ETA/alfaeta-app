// Malzeme siparişleri (22.12.2026): Onay bekliyor → Sipariş verilecek → Yolda → Geldi.
// Talebi ve teslimi birimin her üyesi girer; onayı ve "sipariş verildi"yi yalnız o birimin kaptanı işaretler
// (veritabanında malzeme_koru() tetikleyicisi de aynı kuralı uygular). Stoğu azalan malzeme talep beklemeden listeye düşer.
import { useState } from 'react'
import { birim, bugunStr, gun, malzemeDurum, type BirimId, type Malzeme, type MalzemeBirim } from '../data/demo'
import { useS } from '../store'
import { I, Pencere, Rozet, Secici, Sekme, TarihSecici, useTarih } from '../ui'

export const OLCU: MalzemeBirim[] = ['adet', 'm', 'm²', 'kg', 'L', 'paket', 'makara', 'rulo']
export const miktarYaz = (n: number) => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
const para = (n: number) => `₺${n.toLocaleString('tr-TR', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`
export type SiparisAsama = 'onay' | 'verilecek' | 'yolda' | 'geldi'
export const SIPARIS_DURUM: Record<SiparisAsama, [string, string]> = {
  onay: ['Onay bekliyor', '#E5A11B'], verilecek: ['Sipariş verilecek', '#E0782E'], yolda: ['Yolda', '#3E7BE0'], geldi: ['Geldi', '#2E9E5B'],
}
/** Malzemenin siparişteki yeri; siparişle ilgisi yoksa undefined. Teslimler 30 gün görünür. */
export const siparisAsama = (m: Malzeme): SiparisAsama | undefined =>
  m.arsiv ? undefined : m.siparis ? 'yolda' : m.talep ? (m.talep.onay ? 'verilecek' : 'onay') : malzemeDurum(m) !== 'yeterli' ? 'verilecek' : m.teslim && m.teslim.tarih >= gun(-30) ? 'geldi' : undefined
/** "₺3.400", "3400 TL", "1.250,50" gibi elle yazılan tutarı sayıya çevirir; okunamazsa 0 */
export function tutarOku(f?: string) {
  const m = f?.match(/\d[\d.,]*/)?.[0]
  if (!m) return 0
  const n = Number(m.replace(/[.,](?=\d{3}(?!\d))/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}
export type Guncelle = (id: string, p: Partial<Malzeme>, metin: string, degisim?: number) => void
export interface Talep { ad: string; olcu: MalzemeBirim; adet?: number; fiyat?: string; link?: string; not?: string; gerek?: string }

function GeldiPencere({ m, kapat, guncelle }: { m: Malzeme; kapat: () => void; guncelle: Guncelle }) {
  const s = useS()
  const [adet, setAdet] = useState(String(m.talep?.adet ?? Math.max(1, Math.ceil(m.min - m.miktar + 1))))
  const n = Number(adet.replace(',', '.')), tamam = Number.isFinite(n) && n > 0
  return (
    <Pencere kapat={kapat} genislik={380}>
      <form onSubmit={(e) => {
        e.preventDefault()
        if (!tamam) return
        guncelle(m.id, { miktar: +(m.miktar + n).toFixed(3), siparis: undefined, talep: undefined, teslim: { kisi: s.ben!.id, tarih: bugunStr(), adet: n } }, 'teslim aldı', n)
        s.kaydet('malzeme', 'Sipariş teslim alındı', `${m.ad} (+${miktarYaz(n)} ${m.olcu})`)
        s.tost(`Stoğa ${miktarYaz(n)} ${m.olcu} eklendi`)
        kapat()
      }}>
        <h2 style={{ marginBottom: 4 }}>Ne kadar geldi?</h2>
        <div className="etk" style={{ marginBottom: 14, fontSize: 13 }} translate="no">{m.ad}</div>
        <div className="form-satir"><label>Gelen miktar ({m.olcu})</label><input className="alan" autoFocus inputMode="decimal" value={adet} onChange={(e) => setAdet(e.target.value)} /></div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button type="button" className="btn ince" onClick={kapat}>Vazgeç</button><button type="submit" className="btn" disabled={!tamam}>Stoğa ekle</button></div>
      </form>
    </Pencere>
  )
}

/** Sıradaki adımın düğmesi. Yetkisi olmayana düğme yerine kimin yapacağı yazılır. */
export function SiparisEylem({ m, guncelle }: { m: Malzeme; guncelle: Guncelle }) {
  const s = useS()
  const [geldi, setGeldi] = useState(false)
  const a = siparisAsama(m), ben = s.ben!
  const uye = ben.birim === m.birim, kaptan = uye && ben.rol === 'kaptan'
  if (!a || a === 'geldi') return null
  if (a === 'yolda') return uye ? <><button type="button" className="btn ince" onClick={() => setGeldi(true)}>Geldi</button>{geldi && <GeldiPencere m={m} kapat={() => setGeldi(false)} guncelle={guncelle} />}</> : null
  if (!kaptan) return <span className="etk">{a === 'onay' ? 'Birim kaptanı onaylar' : 'Birim kaptanı verir'}</span>
  if (a === 'onay') return <button type="button" className="btn" onClick={() => { guncelle(m.id, { talep: { ...m.talep!, onay: { kisi: ben.id, tarih: bugunStr() } } }, 'talebi onayladı'); s.kaydet('malzeme', 'Malzeme talebini onayladı', m.ad); s.tost('Talep onaylandı') }}>Onayla</button>
  return <button type="button" className="btn ince" onClick={() => { guncelle(m.id, { siparis: { kisi: ben.id, tarih: bugunStr() } }, 'sipariş verildi olarak işaretledi'); s.kaydet('malzeme', 'Malzeme siparişini işaretledi', m.ad); s.tost('Sipariş verildi olarak işaretlendi') }}>Sipariş verildi</button>
}

export function MalzemeIste({ b, ilk, liste, kapat, gonder }: { b: BirimId; ilk?: Malzeme; liste: Malzeme[]; kapat: () => void; gonder: (t: Talep, m?: Malzeme) => void }) {
  const s = useS()
  const [mId, setMId] = useState(ilk?.id ?? '')
  const [f, setF] = useState<Talep>({ ad: '', olcu: 'adet' })
  const [adet, setAdet] = useState('')
  const set = (p: Partial<Talep>) => setF((x) => ({ ...x, ...p }))
  const secilebilir = liste.filter((m) => m.birim === b && !m.arsiv && !m.siparis && !m.talep)
  const m = ilk ?? secilebilir.find((x) => x.id === mId)
  const tamam = () => {
    if (!m && !f.ad.trim()) return s.tost('Listeden malzeme seç ya da adını yaz')
    const n = Number(adet.replace(',', '.'))
    if (!Number.isFinite(n) || n <= 0) return s.tost('Kaç tane gerektiğini yaz')
    const link = f.link?.trim()
    if (link && !/^https?:\/\//i.test(link)) return s.tost('Ürün linki https:// ile başlamalı')
    gonder({ ...f, ad: f.ad.trim(), adet: n, fiyat: f.fiyat?.trim() || undefined, link: link || undefined, not: f.not?.trim() || undefined }, m)
  }
  return (
    <Pencere kapat={kapat} genislik={500}>
      <h2 style={{ marginBottom: 2 }}>Malzeme iste</h2>
      <div className="etk" style={{ marginBottom: 14, fontSize: 13 }}>{birim(b).ad} · birim kaptanı onaylar</div>
      {ilk ? <div className="form-satir"><label>Malzeme</label><b translate="no">{ilk.ad}</b></div> : (
        <>
          <div className="form-satir"><label>Malzeme</label><Secici<string> ara genislik="100%" deger={mId} degis={setMId} secenekler={[{ id: '', ad: 'Listede yok, yeni malzeme' }, ...secilebilir.map((x) => ({ id: x.id, ad: x.ad, alt: `${miktarYaz(x.miktar)} ${x.olcu} var` }))]} /></div>
          {!m && <div className="form-satir"><label>Malzemenin adı</label><input className="alan" value={f.ad} onChange={(e) => set({ ad: e.target.value })} placeholder="Ör. LoRa anteni 868 MHz" /></div>}
        </>
      )}
      <div className="yan-yana">
        <div className="form-satir"><label>Miktar{m ? ` (${m.olcu})` : ''}</label><input className="alan" inputMode="decimal" value={adet} onChange={(e) => setAdet(e.target.value)} /></div>
        {!m && <div className="form-satir"><label>Ölçü</label><Secici<MalzemeBirim> genislik="100%" deger={f.olcu} degis={(olcu) => set({ olcu })} secenekler={OLCU.map((x) => ({ id: x, ad: x }))} /></div>}
        <div className="form-satir"><label>Tahmini tutar (₺)</label><input className="alan" inputMode="decimal" value={f.fiyat ?? ''} onChange={(e) => set({ fiyat: e.target.value })} placeholder="İsteğe bağlı" /></div>
      </div>
      <div className="form-satir"><label>Ne zamana lazım</label>{f.gerek ? <div style={{ display: 'flex', gap: 8 }}><TarihSecici deger={f.gerek} degis={(gerek) => set({ gerek })} min={bugunStr()} /><button type="button" className="btn ince" onClick={() => set({ gerek: undefined })}>Kaldır</button></div> : <button type="button" className="btn ince" onClick={() => set({ gerek: gun(7) })}><I n="calendar" s={14} /> Tarih seç</button>}</div>
      <div className="form-satir"><label>Neden lazım</label><input className="alan" maxLength={200} value={f.not ?? ''} onChange={(e) => set({ not: e.target.value })} placeholder="İsteğe bağlı" /></div>
      <div className="form-satir"><label>Ürün linki</label><input className="alan" type="url" value={f.link ?? ''} onChange={(e) => set({ link: e.target.value })} placeholder="https://…" /></div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button type="button" className="btn ince" onClick={kapat}>Vazgeç</button><button type="button" className="btn" onClick={tamam}>İsteği gönder</button></div>
    </Pencere>
  )
}

export default function Siparisler({ tum, b, guncelle, sec }: { tum: Malzeme[]; b: BirimId | 'hepsi'; guncelle: Guncelle; sec: (id: string) => void }) {
  const s = useS()
  const tr = useTarih()
  const [suz, setSuz] = useState<'bekleyen' | SiparisAsama>('bekleyen')
  const SIRA: SiparisAsama[] = ['onay', 'verilecek', 'yolda', 'geldi']
  const l = tum.filter((m) => b === 'hepsi' || m.birim === b).flatMap((m) => { const a = siparisAsama(m); return a ? [{ m, a }] : [] })
    .sort((x, y) => SIRA.indexOf(x.a) - SIRA.indexOf(y.a) || (x.a === 'geldi' ? y.m.teslim!.tarih.localeCompare(x.m.teslim!.tarih) : (x.m.talep?.gerek ?? '9').localeCompare(y.m.talep?.gerek ?? '9')) || x.m.ad.localeCompare(y.m.ad, 'tr'))
  const say = (a: SiparisAsama) => l.filter((x) => x.a === a).length
  const liste = l.filter((x) => (suz === 'bekleyen' ? x.a !== 'geldi' : x.a === suz))
  const onayTutar = l.filter((x) => x.a === 'onay').reduce((t, x) => t + tutarOku(x.m.talep?.fiyat), 0)
  const kim = (id: string) => s.uye(id)?.ad ?? 'Biri'
  const aciklama = (m: Malzeme, a: SiparisAsama) => a === 'geldi' ? `${kim(m.teslim!.kisi)} teslim aldı` : m.talep ? m.talep.not || `${kim(m.talep.kisi)} istedi` : m.miktar <= 0 ? 'Stok bitti' : `Stokta ${miktarYaz(m.miktar)} ${m.olcu} kaldı`
  return (
    <>
      <div className="sp-ust">
        <Sekme secenek={[['bekleyen', `Bekleyenler ${l.length - say('geldi')}`], ['onay', `Onay ${say('onay')}`], ['verilecek', `Verilecek ${say('verilecek')}`], ['yolda', `Yolda ${say('yolda')}`], ['geldi', 'Geldi']]} deger={suz} degis={setSuz} />
        {onayTutar > 0 && <span className="etk sag" style={{ fontSize: 13 }}>Onay bekleyen tutar <b style={{ color: 'var(--yazi)' }}>{para(onayTutar)}</b></span>}
      </div>
      <div className="blok" style={{ padding: '6px 14px' }}>
        {liste.length === 0 ? <div className="bos">{suz === 'geldi' ? 'Son 30 günde gelen sipariş yok.' : 'Bekleyen sipariş yok.'}</div> : (
          <table className="tablo sp-tablo">
            <thead><tr><th>Malzeme</th><th>Birim</th><th>Miktar</th><th>Tutar</th><th>{suz === 'geldi' ? 'Geliş' : 'Ne zamana'}</th><th>Durum</th>{suz !== 'geldi' && <th>Sıradaki adım</th>}</tr></thead>
            <tbody>{liste.map(({ m, a }) => {
              const adet = a === 'geldi' ? m.teslim!.adet : m.talep?.adet, tutar = a === 'geldi' ? 0 : tutarOku(m.talep?.fiyat), tarih = a === 'geldi' ? m.teslim!.tarih : m.talep?.gerek
              return (
                <tr key={m.id}>
                  <td className="sp-ad"><button type="button" onClick={() => sec(m.id)}><b translate="no">{m.ad}</b><span className="etk">{aciklama(m, a)}</span></button></td>
                  <td className="sp-birim"><span className="gp-birim"><i style={{ background: birim(m.birim).renk }} />{birim(m.birim).kisa}</span></td>
                  <td>{adet ? `${miktarYaz(adet)} ${m.olcu}` : <span className="etk sp-bos">—</span>}</td>
                  <td>{tutar ? para(tutar) : <span className="etk sp-bos">—</span>}</td>
                  <td>{tarih ? <span style={a !== 'geldi' && tarih < bugunStr() ? { fontWeight: 650 } : undefined}>{tr.kisa(tarih)}</span> : <span className="etk sp-bos">—</span>}</td>
                  <td className="sp-durum"><Rozet c={SIPARIS_DURUM[a][1]}>{SIPARIS_DURUM[a][0]}</Rozet></td>
                  {suz !== 'geldi' && <td className="sp-eylem"><SiparisEylem m={m} guncelle={guncelle} /></td>}
                </tr>
              )
            })}</tbody>
          </table>
        )}
      </div>
    </>
  )
}
