// Rozet sistemi: takımdaki gerçek çalışmadan hesaplanır, ayrıca kaydedilmez.
// Kademeli rozetler bronz → gümüş → altın → elmas; tek seferlik rozetlerin tek kademesi var.
// Görseller public/rozetler/ (kademeli: <id>-1..4.webp, tek: <id>.webp).
import { useState } from 'react'
import { sezonYili, type DemoVeri, type Uye } from './data/demo'
import { kidem } from './ui'

export const KADEME = ['Bronz', 'Gümüş', 'Altın', 'Elmas'] as const
const KADEME_RENK = ['#B87333', '#9AA3AD', '#D4A72C', '#5BB8D9']

interface Tanim { id: string; ad: string; olcu: string; esik: number[]; hesap: (v: DemoVeri, u: Uye) => number }

const ilkYil = (v: DemoVeri) => Math.min(...v.sezonlar.map((z) => parseInt(z.id)).filter((n) => n > 1900), sezonYili())

export const ROZETLER: Tanim[] = [
  { id: 'gorev', ad: 'Anahtar Teslim', olcu: 'biten görev', esik: [5, 15, 40, 100], hesap: (v, u) => v.gorevler.filter((g) => g.atanan === u.id && g.durum === 'bitti').length },
  { id: 'rapor', ad: 'Kayıt Defteri', olcu: 'yazılan rapor', esik: [5, 20, 50, 120], hesap: (v, u) => v.raporlar.filter((r) => r.uye === u.id).length },
  { id: 'katilim', ad: 'Tam Vaktinde', olcu: 'katıldığı çalışma', esik: [10, 30, 75, 150], hesap: (v, u) => Object.values(v.yoklama).filter((l) => l.includes(u.id)).length },
  { id: 'test', ad: 'Test Pilotu', olcu: 'katıldığı test ve arıza kaydı', esik: [3, 10, 25, 60], hesap: (v, u) => v.testler.filter((t) => t.yapanlar.includes(u.id)).length },
  { id: 'envanter', ad: 'Alet Çantası', olcu: 'malzeme listesinde yaptığı işlem', esik: [10, 40, 100, 250], hesap: (v, u) => (v.malzemeler ?? []).reduce((n, m) => n + m.gecmis.filter((h) => h.kisi === u.id).length, 0) },
  { id: 'kidem', ad: 'Direksiyon Başında', olcu: 'takımdaki sezon', esik: [1, 2, 3, 4], hesap: (_v, u) => kidem(u) },
  { id: 'ilk-rapor', ad: 'İlk Tur', olcu: 'ilk raporunu yazdı', esik: [1], hesap: (v, u) => Math.min(1, v.raporlar.filter((r) => r.uye === u.id).length) },
  { id: 'sohbet', ad: 'Telsiz Açık', olcu: 'kanallara yazdığı mesaj', esik: [100], hesap: (v, u) => v.mesajlar.filter((m) => m.yazar === u.id).length },
  { id: 'gece', ad: 'Gece Vardiyası', olcu: 'gece 00.00 ile 05.00 arası yazdığı mesaj', esik: [5], hesap: (v, u) => v.mesajlar.filter((m) => m.yazar === u.id && Number(m.zaman.slice(11, 13)) < 5 && m.zaman.length > 12).length },
  {
    id: 'yaris', ad: 'Yarış Haftası', olcu: 'yarışa katılan sezonda takımdaydı', esik: [1],
    hesap: (v, u) => Number(
      v.testler.some((t) => t.nerede === 'yaris' && t.yapanlar.includes(u.id)) ||
      v.sezonlar.some((z) => !z.aktif && z.arac && z.arac !== '—' && (z.kadro?.some((k) => k.uye === u.id) || u.gecmis?.some((g) => g.sezon === z.ad))),
    ),
  },
  { id: 'kurucu', ad: 'Kurucu Kadro', olcu: 'takımın ilk sezonunda vardı', esik: [1], hesap: (v, u) => Number(u.katilis <= ilkYil(v)) },
]

export interface RozetDurum { t: Tanim; deger: number; kademe: number; sonraki?: number }

/** Bir üyenin tüm rozetleri; kademe 0 = henüz kazanılmadı */
export function rozetDurumu(v: DemoVeri, u: Uye): RozetDurum[] {
  return ROZETLER.map((t) => {
    const deger = t.hesap(v, u)
    const kademe = t.esik.filter((e) => deger >= e).length
    return { t, deger, kademe, sonraki: t.esik[kademe] }
  })
}
export const kazanilan = (v: DemoVeri, u: Uye) => rozetDurumu(v, u).filter((r) => r.kademe > 0).sort((a, b) => b.kademe - a.kademe)

const resim = (r: RozetDurum) => `/rozetler/${r.t.esik.length > 1 ? `${r.t.id}-${Math.max(1, r.kademe)}` : r.t.id}.webp`
const kademeAdi = (r: RozetDurum) => (r.t.esik.length > 1 && r.kademe ? KADEME[r.kademe - 1] : '')
const ipucu = (r: RozetDurum) => [r.t.ad, kademeAdi(r)].filter(Boolean).join(' · ') + (r.t.esik.length > 1 ? `\n${r.deger} ${r.t.olcu}` : `\n${r.t.olcu[0].toLocaleUpperCase('tr')}${r.t.olcu.slice(1)}`)

/** Kazanılan rozetlerin küçük resimleri (profil kartı, açılır kart) */
export function RozetSerit({ v, u, en = 8, s = 30 }: { v: DemoVeri; u: Uye; en?: number; s?: number }) {
  const l = kazanilan(v, u)
  if (!l.length) return null
  return (
    <div className="rozet-serit">
      {l.slice(0, en).map((r) => <img key={r.t.id} src={resim(r)} alt={r.t.ad} title={ipucu(r)} style={{ width: s, height: s }} />)}
      {l.length > en && <span className="etk" style={{ fontSize: 12 }}>+{l.length - en}</span>}
    </div>
  )
}

/** Tüm rozetler: kazanılmayanlar soluk, kademeli olanlarda sonraki kademeye ilerleme */
export function RozetListe({ v, u }: { v: DemoVeri; u: Uye }) {
  return (
    <div className="rozet-liste">
      {rozetDurumu(v, u).map((r) => {
        const once = r.t.esik[r.kademe - 1] ?? 0
        const oran = r.sonraki ? Math.min(1, (r.deger - once) / (r.sonraki - once)) : 1
        return (
          <div key={r.t.id} className={`rozet-oge ${r.kademe ? '' : 'kilitli'}`}>
            <img src={resim(r)} alt="" />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="rozet-ad">{r.t.ad}{kademeAdi(r) && <span style={{ color: KADEME_RENK[r.kademe - 1] }}>{kademeAdi(r)}</span>}</div>
              {r.t.esik.length > 1 ? (
                <>
                  <div className="etk">{r.sonraki ? `${r.deger} / ${r.sonraki} ${r.t.olcu}` : `${r.deger} ${r.t.olcu}, en üst kademe`}</div>
                  {r.sonraki && <div className="rozet-cubuk"><i style={{ width: `${oran * 100}%`, background: KADEME_RENK[r.kademe] }} /></div>}
                </>
              ) : <div className="etk">{r.kademe ? `${r.t.olcu[0].toLocaleUpperCase('tr')}${r.t.olcu.slice(1)}` : `Henüz yok: ${r.t.olcu}`}</div>}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Üye kartındaki bölüm: kazanılanlar şerit, "Tümü" ile liste */
export function RozetBolum({ v, u }: { v: DemoVeri; u: Uye }) {
  const [acik, setAcik] = useState(false)
  const n = kazanilan(v, u).length
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 6 }}>
        <span className="etk" style={{ fontWeight: 600 }}>ROZETLER</span>
        <span className="etk" style={{ marginLeft: 6 }}>{n} / {ROZETLER.length}</span>
        <button className="etk rozet-tumu" onClick={() => setAcik(!acik)}>{acik ? 'Kapat' : 'Tümü'}</button>
      </div>
      {acik ? <RozetListe v={v} u={u} /> : n ? <RozetSerit v={v} u={u} en={10} s={34} /> : <div className="etk">Henüz rozet yok.</div>}
    </div>
  )
}
