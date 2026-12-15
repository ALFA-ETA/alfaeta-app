// Rozet sistemi: takımdaki gerçek çalışmadan hesaplanır, ayrıca kaydedilmez.
// Kademeli rozetler bronz → gümüş → altın → elmas; tek seferlik rozetlerin tek kademesi var.
// Görseller public/rozetler/ (kademeli: <id>-1..4.webp, tek: <id>.webp).
import { useState } from 'react'
import { sezonYili, type DemoVeri, type Uye } from './data/demo'
import { kidem, Pencere } from './ui'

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
const ROZET_ACIKLAMA: Record<string, string> = {
  gorev: 'Görev tamamladı.', rapor: 'Rapor paylaştı.', katilim: 'Çalışmaya katıldı.',
  test: 'Teste katıldı.', envanter: 'Malzeme işlemi yaptı.', kidem: 'Bir sezon takımda kaldı.',
  'ilk-rapor': 'İlk raporunu paylaştı.', sohbet: '100 mesaj gönderdi.',
  gece: 'Gece 5 mesaj gönderdi.', yaris: 'Yarış haftasında takımdaydı.',
  kurucu: 'İlk sezonda takımdaydı.',
}
const ROZET_KATEGORI: Record<string, string> = {
  gorev: 'GÖREVLER', rapor: 'RAPORLAR', katilim: 'TAKIM ÇALIŞMALARI', test: 'TESTLER',
  envanter: 'MALZEME', kidem: 'TAKIM KIDEMİ', 'ilk-rapor': 'İLKLER', sohbet: 'TAKIM KANALLARI',
  gece: 'TAKIM KANALLARI', yaris: 'YARIŞ', kurucu: 'TAKIM TARİHİ',
}
const ROZET_EYLEM: Record<string, string> = {
  gorev: 'görev tamamla', rapor: 'rapor yaz', katilim: 'çalışmaya katıl', test: 'test veya arıza kaydına katıl',
  envanter: 'malzeme işlemi yap', kidem: 'sezon takımda kal', sohbet: 'mesaj gönder', gece: 'gece mesajı gönder',
}
/** Kazanılan rozetlerin küçük resimleri (profil kartı, açılır kart) */
export function RozetSerit({ v, u, en = 8, s = 30 }: { v: DemoVeri; u: Uye; en?: number; s?: number }) {
  const l = kazanilan(v, u)
  const [acik, setAcik] = useState(false)
  const [seciliId, setSeciliId] = useState<string | undefined>()
  if (!l.length) return null
  return (
    <>
      <div className="rozet-serit">
      {l.slice(0, en).map((r) => {
        return (
          <span key={r.t.id} className="rozet-ipucu">
            <button className="rozet-tikla" onClick={() => { setSeciliId(r.t.id); setAcik(true) }} aria-label={`${r.t.ad} rozet ayrıntıları`}><img src={resim(r)} alt={r.t.ad} title="Ayrıntıları aç" style={{ width: s, height: s }} /></button>
            <span className="rozet-ipucu-kutu" role="tooltip">
              <img src={resim(r)} alt="" />
              <b>{r.t.ad}</b>
              <span className="rozet-ipucu-aciklama">{r.t.esik.length > 1 && r.sonraki ? `${r.sonraki} ${ROZET_EYLEM[r.t.id]}.` : ROZET_ACIKLAMA[r.t.id]}</span>
              <i className="rozet-ipucu-ok" />
            </span>
          </span>
        )
      })}
      {l.length > en && <span className="etk" style={{ fontSize: 12 }}>+{l.length - en}</span>}
      </div>
      {acik && <RozetTakip v={v} u={u} ilk={seciliId} kapat={() => setAcik(false)} />}
    </>
  )
}

/** Tüm rozetler: her rozet koşulunu, mevcut ilerleyişi ve sonraki kademeyi gösterir. */
export function RozetListe({ v, u }: { v: DemoVeri; u: Uye }) {
  return (
    <div className="rozet-liste">
      {rozetDurumu(v, u).map((r) => {
        const once = r.t.esik[r.kademe - 1] ?? 0
        const hedef = r.sonraki ?? r.t.esik.at(-1)!
        const oran = r.sonraki ? Math.min(1, Math.max(0, (r.deger - once) / (r.sonraki - once))) : 1
        const nasil = r.t.esik.length > 1
          ? `${r.t.olcu} sayını artır. Kademeler: ${r.t.esik.map((e, i) => `${KADEME[i]} ${e}`).join(' · ')}`
          : `${r.t.olcu[0].toLocaleUpperCase('tr')}${r.t.olcu.slice(1)}.`
        return (
          <div key={r.t.id} className={`rozet-oge ${r.kademe ? '' : 'kilitli'}`}>
            <img src={resim(r)} alt="" />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="rozet-ad">{r.t.ad}{kademeAdi(r) && <span style={{ color: KADEME_RENK[r.kademe - 1] }}>{kademeAdi(r)}</span>}</div>
              <div className="rozet-nasil">{nasil}</div>
              <div className="rozet-ilerleme-bas">{r.sonraki ? `${r.deger} / ${hedef} ${r.t.olcu}` : `${r.deger} ${r.t.olcu} · ${r.kademe ? 'Tamamlandı' : 'Kilitli'}`}</div>
              <div className="rozet-cubuk"><i style={{ width: `${r.sonraki ? oran * 100 : r.kademe ? 100 : 0}%`, background: KADEME_RENK[Math.min(r.kademe, KADEME_RENK.length - 1)] }} /></div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function RozetTakip({ v, u, ilk, kapat }: { v: DemoVeri; u: Uye; ilk?: string; kapat: () => void }) {
  const liste = rozetDurumu(v, u)
  const kazanilanlar = liste.filter((r) => r.kademe > 0)
  const kilitli = liste.filter((r) => r.kademe === 0)
  const [seciliId, setSeciliId] = useState(ilk ?? kazanilanlar[0]?.t.id ?? liste[0]?.t.id)
  const secili = liste.find((r) => r.t.id === seciliId) ?? liste[0]
  const once = secili.t.esik[secili.kademe - 1] ?? 0
  const hedef = secili.sonraki
  const oran = hedef ? Math.min(1, Math.max(0, (secili.deger - once) / (hedef - once))) : 1
  const kalan = hedef ? Math.max(0, hedef - secili.deger) : 0
  const kademeli = secili.t.esik.length > 1
  const kademeGorsel = (i: number) => `/rozetler/${secili.t.id}-${i + 1}.webp`
  return (
    <Pencere kapat={kapat} genislik={900} style={{ width: 'min(900px, calc(100vw - 48px))', height: 'min(640px, calc(100vh - 48px))', minHeight: 460, padding: 0, display: 'grid', gridTemplateColumns: 'minmax(280px, .78fr) minmax(0, 1.22fr)', overflow: 'hidden' }}>
      <aside className="rozet-sol">
        <header className="rozet-sol-bas">
          <h2>Rozetlerin</h2>
          <p>Rozetlerini görüntüle ve açabileceğin yeni rozetleri keşfet.</p>
          <span>{kazanilanlar.length} / {ROZETLER.length} kazanıldı</span>
        </header>
        <div className="rozet-sol-icerik">
          <h3>Kazandıkların</h3>
          <div className="rozet-kareler">
            {kazanilanlar.map((r) => <button key={r.t.id} className={`rozet-kare ${r.t.id === secili.t.id ? 'secili' : ''}`} title={r.t.ad} aria-label={r.t.ad} onClick={() => setSeciliId(r.t.id)}><img src={resim(r)} alt="" /></button>)}
            {kazanilanlar.length === 0 && <span className="etk">Henüz kazanılmış rozet yok.</span>}
          </div>
          <h3 className="rozet-kilit-bas">Kilidi açılabilir</h3>
          <div className="rozet-kareler">
            {kilitli.map((r) => <button key={r.t.id} className={`rozet-kare kilitli ${r.t.id === secili.t.id ? 'secili' : ''}`} title={r.t.ad} aria-label={r.t.ad} onClick={() => setSeciliId(r.t.id)}><img src={resim(r)} alt="" /></button>)}
          </div>
        </div>
      </aside>
      <section className="rozet-detay">
        <div className="rozet-detay-ust">
          <img src={resim(secili)} alt="" />
          <div className="rozet-detay-kategori">{ROZET_KATEGORI[secili.t.id]}</div>
          <h2>{secili.t.ad}</h2>
          <div className="etk">{secili.kademe ? kademeAdi(secili) || 'Kazanıldı' : 'Henüz kazanılmadı'}</div>
        </div>
        <div className="rozet-detay-icerik">
          <div className="rozet-ilerleme-kutu">
            <h3>{kademeli ? 'İlerlemen' : 'Kazanma durumu'}</h3>
            <div className="rozet-ilerleme-satir">
              <img src={kademeli ? kademeGorsel(Math.max(0, secili.kademe - 1)) : resim(secili)} alt="" />
              <div className="rozet-ilerleme-orta">
                <b>{hedef ? `Bir sonraki kademeye ${kalan} ${secili.t.olcu} kaldı` : secili.kademe ? 'Tamamlandı' : `${secili.deger} / ${secili.t.esik[0]} ${secili.t.olcu}`}</b>
                <div className="rozet-cubuk buyuk"><i style={{ width: `${hedef ? oran * 100 : secili.kademe ? 100 : 0}%` }} /></div>
              </div>
              {hedef && <img src={kademeli ? kademeGorsel(secili.kademe) : resim(secili)} alt="Sonraki rozet" />}
            </div>
            <p>{ROZET_ACIKLAMA[secili.t.id]}</p>
            {kademeli && <div className="rozet-kademe-listesi">{secili.t.esik.map((esik, i) => <div key={esik} className={secili.kademe > i ? 'acildi' : ''}><img src={kademeGorsel(i)} alt="" /><b>{KADEME[i]}</b><span>{esik} {secili.t.olcu}</span></div>)}</div>}
          </div>
        </div>
      </section>
    </Pencere>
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
        <button className="etk rozet-tumu" onClick={() => setAcik(true)}>Tüm rozetler</button>
      </div>
      {n ? <RozetSerit v={v} u={u} en={10} s={34} /> : <button className="rozet-bos etk" onClick={() => setAcik(true)}>Henüz rozet yok. İlerleyişi gör</button>}
      {acik && <RozetTakip v={v} u={u} ilk={kazanilan(v, u)[0]?.t.id} kapat={() => setAcik(false)} />}
    </div>
  )
}
