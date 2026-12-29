import { izinVar } from '../roller'
import { useState } from 'react'
import { birim, BIRIMLER, bugunStr, gunStr, strTarih, ETKINLIK_RENK, TOPLANTI_RENK, aktifSezonGuncelle, type BirimId, type Etkinlik, type SinavHaftasi } from '../data/demo'
import { etkinlikBenim, etkinlikGorur, siraliEtkinlik, yeniId } from '../hesap'
import { beklenenler, YanitDugmeleri, YanitOzeti, yanitVerilir } from '../yanit'
import { useS } from '../store'
import { EtkinlikSil, gunEkle as ekle, gunFarki, KapsamSecimi, seriKayitlari, seriSonu, SINAV_RENK, sinavGunu, sinavlariAl, tekrarTarihleri, type Kapsam } from '../tekrar'
import { Anahtar, Av, birimSecenek, disAc, I, Pencere, Rozet, SaatSecici, Secici, Sekme, servis, TarihSecici, TurRozet, useTarih, Ust, yerYazi } from '../ui'

const renk = (e: Etkinlik) => (e.toplanti ? TOPLANTI_RENK : e.etkinlik ? ETKINLIK_RENK : birim(e.birim).renk)
const pzt = (s: string) => { const d = strTarih(s); return ekle(s, -((d.getDay() + 6) % 7)) }

const SINAV_ZEMIN = `color-mix(in srgb, ${SINAV_RENK} 7%, var(--panel))`

export default function Takvim() {
  const s = useS()
  const { ben, veri, t, kaptan, konum } = s
  const tr = useTarih()
  const b = bugunStr()
  const ilkEtk = konum.sekme ? veri.etkinlikler.find((e) => e.id === konum.sekme) : undefined
  const [gorunum, setGorunum] = useState<'ay' | 'hafta' | 'liste'>('ay')
  const [secGun, setSecGun] = useState(ilkEtk?.tarih ?? b)
  const [secEtk, setSecEtk] = useState<string | undefined>(ilkEtk?.id)
  const [odak, setOdak] = useState(ilkEtk?.tarih ?? b)
  const [ekleAcik, setEkleAcik] = useState(false)
  const [sinavAcik, setSinavAcik] = useState<SinavHaftasi>()
  const sinavlar = sinavlariAl(veri)
  // Çalışmaları bütün takım görür (Enes 29.12.2026); toplantıyı yalnız katılımcıları ve kaptanlar
  const gorunen = veri.etkinlikler.filter((e) => !e.toplanti || etkinlikGorur(e, ben!))
  // Birimi olmayan takım kaptanında bütün birimler eşit durur
  const digerBirim = (e: Etkinlik) => ben!.birim !== 'genel' && !etkinlikBenim(e, ben!)
  const gunun = (g: string) => siraliEtkinlik(gorunen.filter((e) => e.tarih === g))
  const od = strTarih(odak)
  const ayBas = gunStr(new Date(od.getFullYear(), od.getMonth(), 1))
  const izgBas = pzt(ayBas)
  const hucreler = Array.from({ length: 42 }, (_, i) => ekle(izgBas, i))
  const haftaBas = pzt(odak)
  const kaydir = (n: number) => { if (gorunum === 'ay') setOdak(gunStr(new Date(od.getFullYear(), od.getMonth() + n, 1))); else setOdak(ekle(odak, 7 * n)) }
  const baslik = gorunum === 'hafta' ? `${tr.kisa(haftaBas)} – ${tr.kisa(ekle(haftaBas, 6))}` : `${tr.ay(od.getMonth())} ${od.getFullYear()}`
  const sec = (e: Etkinlik) => { setSecGun(e.tarih); setSecEtk(e.id) }
  // Liste görünümü: kayıtlar ve sınav haftaları tarih sırasıyla karışık
  const listeEtk = siraliEtkinlik(gorunen.filter((e) => e.tarih >= ekle(odak, -3))).slice(0, 25)
  const listeSon = listeEtk.length === 25 ? listeEtk[24].tarih : '9999'
  const listeSatirlari: { tarih: string; e?: Etkinlik; x?: SinavHaftasi }[] = [
    ...sinavlar.filter((x) => x.son >= ekle(odak, -3) && x.bas <= listeSon).map((x) => ({ tarih: x.bas, x })),
    ...listeEtk.map((e) => ({ tarih: e.tarih, e })),
  ].sort((p, q) => p.tarih.localeCompare(q.tarih))
  const secSinav = sinavGunu(sinavlar, secGun)
  const secili = secEtk ? gorunen.find((e) => e.id === secEtk) : undefined

  return (
    <>
      <Ust baslik={t('Takvim')}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: 8 }}>
          <button className="ikon-btn" onClick={() => kaydir(-1)}><I n="chevron-left" s={17} /></button>
          <b style={{ minWidth: 130, textAlign: 'center' }}>{baslik}</b>
          <button className="ikon-btn" onClick={() => kaydir(1)}><I n="chevron-right" s={17} /></button>
          <button className="btn ince kucuk" onClick={() => { setOdak(b); setSecGun(b); setSecEtk(undefined) }}>{t('Bugün')}</button>
        </div>
        <div className="sag" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <Sekme secenek={[['ay', t('Ay')], ['hafta', t('Hafta')], ['liste', t('Liste')]]} deger={gorunum} degis={setGorunum} />
          {izinVar(s.ben, 'takvim') && <button className="btn" onClick={() => setEkleAcik(true)}><I n="calendar-plus" s={15} /> {t('Ekle')}</button>}
        </div>
      </Ust>
      <div className="icerik">
        <div className="etiket-satir" style={{ marginBottom: 12 }}>
          {BIRIMLER.map((x) => <Rozet key={x.id} c={x.renk}><i style={{ width: 7, height: 7, borderRadius: 9, background: x.renk }} />{x.kisa}</Rozet>)}
          <Rozet c={TOPLANTI_RENK}><I n="users" s={11} /> Canlı Toplantı</Rozet>
          <Rozet c={ETKINLIK_RENK}><I n="party-popper" s={11} /> Etkinlik</Rozet>
          {sinavlar.length > 0 && <Rozet c={SINAV_RENK}><I n="graduation-cap" s={11} /> Sınav haftası</Rozet>}
        </div>
        <div className="izgara" style={{ gridTemplateColumns: '2.5fr 1fr' }}>
          <div className="blok" style={{ padding: 0, overflow: 'hidden' }}>
            {gorunum === 'ay' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', borderBottom: '1px solid var(--cizgi)' }}>
                  {[1, 2, 3, 4, 5, 6, 0].map((g) => <div key={g} className="etk" style={{ padding: '7px 8px', fontWeight: 600 }}>{tr.kisaGunNo(g)}</div>)}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)' }}>
                  {hucreler.map((g) => {
                    const l = gunun(g).sort((x, y) => +digerBirim(x) - +digerBirim(y)); const disari = g.slice(0, 7) !== ayBas.slice(0, 7)
                    const sinav = sinavGunu(sinavlar, g)
                    return (
                      <button key={g} className="takvim-hucre" onClick={() => { setSecGun(g); setSecEtk(undefined) }} style={{ opacity: disari ? 0.45 : 1, background: g === secGun ? 'color-mix(in srgb, var(--ton) 7%, var(--panel))' : sinav ? SINAV_ZEMIN : undefined }}>
                        <span style={{ fontSize: 12, fontWeight: 600, ...(g === b ? { background: 'var(--ton)', color: '#fff', borderRadius: 99, padding: '0 6px' } : {}) }}>{tr.gunNo(g)}</span>
                        {sinav && (g === sinav.bas || strTarih(g).getDay() === 1) && <div className="olay" style={{ ['--c' as string]: SINAV_RENK }} title={sinav.ad}><span translate="no">{sinav.ad}</span></div>}
                        {l.slice(0, 3).map((e) => <div key={e.id} className={`olay ${digerBirim(e) ? 'diger' : ''}`} style={{ ['--c' as string]: renk(e) }} onClick={(x) => { x.stopPropagation(); sec(e) }}>{e.link && <I n="video" s={10} />} {e.baslik}</div>)}
                        {l.length > 3 && <div className="etk" style={{ fontSize: 11 }}>+{l.length - 3}</div>}
                      </button>
                    )
                  })}
                </div>
              </>
            )}
            {gorunum === 'hafta' && (
              <div className="hafta-izgara" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', minHeight: 420 }}>
                {Array.from({ length: 7 }, (_, i) => ekle(haftaBas, i)).map((g) => (
                  <div key={g} style={{ borderRight: '1px solid var(--cizgi)', padding: 8, background: g === b ? 'color-mix(in srgb, var(--ton) 6%, var(--panel))' : sinavGunu(sinavlar, g) ? SINAV_ZEMIN : undefined }} onClick={() => { setSecGun(g); setSecEtk(undefined) }}>
                    <div className="etk" style={{ fontWeight: 600 }}>{tr.kisaGun(g)}</div>
                    <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, color: g === b ? 'var(--ton)' : undefined }}>{tr.gunNo(g)}</div>
                    {sinavGunu(sinavlar, g) && <div className="etk" style={{ fontSize: 12, margin: '-4px 0 8px' }} translate="no">{sinavGunu(sinavlar, g)!.ad}</div>}
                    {gunun(g).map((e) => (
                      <button key={e.id} onClick={(x) => { x.stopPropagation(); sec(e) }} style={{ display: 'block', width: '100%', textAlign: 'left', borderLeft: `3px solid ${renk(e)}`, background: digerBirim(e) ? 'none' : `color-mix(in srgb, ${renk(e)} 10%, var(--panel))`, borderRadius: 6, padding: '5px 7px', marginBottom: 6, fontSize: 12 }}>
                        <b style={{ display: 'block', ...(digerBirim(e) ? { fontWeight: 500 } : {}) }}>{e.baslik}</b><span className="etk">{e.saat}–{e.bitis}</span>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
            {gorunum === 'liste' && (
              <div style={{ padding: '6px 16px' }}>
                {listeSatirlari.map(({ e, x }) => (e ? (
                    <button key={e.id} className="gun" style={{ width: '100%', textAlign: 'left' }} onClick={() => sec(e)}>
                      <div className="tarih">{tr.kisaGun(e.tarih)}<b>{tr.gunNo(e.tarih)}</b></div>
                      <div style={{ minWidth: 0, flex: 1 }}><b>{e.baslik}</b><div className="etk">{e.saat}–{e.bitis} · {yerYazi(e)}</div></div>
                      <TurRozet e={e} />
                    </button>
                ) : x && (
                    <button key={x.id} className="gun" style={{ width: '100%', textAlign: 'left' }} onClick={() => { setSecGun(x.bas); setSecEtk(undefined) }}>
                      <div className="tarih">{tr.kisaGun(x.bas)}<b>{tr.gunNo(x.bas)}</b></div>
                      <div style={{ minWidth: 0, flex: 1 }}><b translate="no">{x.ad}</b><div className="etk">{tr.kisa(x.bas)} – {tr.kisa(x.son)}</div></div>
                      <Rozet c={SINAV_RENK}><I n="graduation-cap" s={11} /> Sınav haftası</Rozet>
                    </button>
                )))}
              </div>
            )}
          </div>
          <div className="izgara" style={{ gap: 12 }}>
            {secili ? <EtkinlikDetay e={secili} kapat={() => setSecEtk(undefined)} /> : (
              <div className="blok">
                <h3>{tr.uzun(secGun)}</h3>
                {secSinav && (
                  <div className="satir">
                    <i style={{ width: 4, alignSelf: 'stretch', borderRadius: 4, background: SINAV_RENK }} />
                    <div style={{ minWidth: 0 }}><b translate="no">{secSinav.ad}</b><div className="etk">{tr.kisa(secSinav.bas)} – {tr.kisa(secSinav.son)}</div></div>
                    {s.ana && <button className="ikon-btn sag" title="Sınav haftasını düzenle" aria-label="Sınav haftasını düzenle" onClick={() => setSinavAcik(secSinav)}><I n="pencil" s={14} /></button>}
                  </div>
                )}
                {gunun(secGun).length === 0 && <div className="bos">Bu gün etkinlik yok.</div>}
                {gunun(secGun).map((e) => (
                  <button key={e.id} className="satir" style={{ width: '100%', textAlign: 'left' }} onClick={() => setSecEtk(e.id)}>
                    <i style={{ width: 4, alignSelf: 'stretch', borderRadius: 4, background: renk(e) }} />
                    <div style={{ minWidth: 0 }}><b>{e.baslik}</b><div className="etk">{e.saat}–{e.bitis} · {yerYazi(e)}</div></div>
                    <I n="chevron-right" s={15} style={{ marginLeft: 'auto', opacity: 0.5 }} />
                  </button>
                ))}
              </div>
            )}
            {!kaptan && <div className="blok etk" style={{ fontSize: 12.5 }}><I n="lock" s={12} /> Çalışma ve toplantıları sadece kaptanlar ekler. Genel ve kendi birimindekiler sana bildirim olarak da gelir.</div>}
          </div>
        </div>
      </div>
      {ekleAcik && <EtkinlikEkle kapat={() => setEkleAcik(false)} tarih={secGun >= b ? secGun : b} />}
      {sinavAcik && <EtkinlikEkle kapat={() => setSinavAcik(undefined)} tur="sinav" sinav={sinavAcik} />}
    </>
  )
}

function EtkinlikDetay({ e, kapat }: { e: Etkinlik; kapat: () => void }) {
  const s = useS()
  const { ben, ana, veri } = s
  const tr = useTarih()
  const b = bugunStr()
  const gecti = e.tarih < b
  const yok = veri.yoklama[e.id]
  const seriSon = e.seri ? veri.etkinlikler.reduce((x, y) => (y.seri === e.seri && y.tarih > x ? y.tarih : x), e.tarih) : e.tarih
  const [duzenle, setDuzenle] = useState(false)
  const [silOnay, setSilOnay] = useState(false)
  const yetkili = izinVar(ben, 'takvim') && (ana || e.duzenleyen === ben!.id || e.birim === ben!.birim)
  return (
    <>
      <div className="blok" style={{ borderTop: `4px solid ${renk(e)}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
          <TurRozet e={e} ek=" çalışması" />
          <button className="ikon-btn sag" style={{ width: 26, height: 26 }} onClick={kapat}><I n="x" s={14} /></button>
        </div>
        <h3 style={{ fontSize: 16, margin: '2px 0 8px' }}>{e.baslik}</h3>
        <div style={{ display: 'grid', gap: 6, fontSize: 13 }}>
          <div><I n="calendar" s={13} /> {tr.uzun(e.tarih)}</div>
          <div><I n="clock" s={13} /> {e.saat} – {e.bitis}</div>
          {seriSon > e.tarih && <div><I n="repeat" s={13} /> Tekrarlanıyor, son tarih {tr.kisa(seriSon)}</div>}
          <div><I n={e.link ? 'video' : 'map-pin'} s={13} /> {yerYazi(e)}</div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Av u={s.uye(e.duzenleyen)} s={18} /> {s.uye(e.duzenleyen)?.ad} düzenliyor</div>
          {e.toplanti && <div><I n="users" s={13} /> Katılımcı: {e.katilimci === 'kaptanlar' ? 'Kaptanlar' : e.katilimci === 'genel' ? 'Tüm takım' : `${birim(e.katilimci).kisa} birimi`}</div>}
        </div>
        {e.gundem && <div style={{ marginTop: 10, background: 'var(--dolgu)', borderRadius: 9, padding: '8px 10px', fontSize: 13 }}><b>Gündem: </b>{e.gundem}</div>}
        {e.link && !gecti && <button className="btn" style={{ width: '100%', marginTop: 12, background: TOPLANTI_RENK }} onClick={() => disAc(e.link!)}><I n="video" s={15} /> Toplantıya katıl{servis(e.link) !== 'Online toplantı' && ` · ${servis(e.link)}`}</button>}
        {e.link && !gecti && <div className="etk" style={{ marginTop: 6, textAlign: 'center' }}>Bağlantı tarayıcında açılır</div>}
        {gecti && !e.toplanti && !e.etkinlik && yok && <div style={{ marginTop: 12 }}>{yok.includes(ben!.id) ? <Rozet c="#2E9E5B"><I n="check" s={11} /> Katıldın</Rozet> : beklenenler(veri, e).some((u) => u.id === ben!.id) && <Rozet c="#D93838">Katılmadın</Rozet>} <span className="etk">{yok.length} kişi geldi</span></div>}
        {yanitVerilir(veri, e, ben!) && <div className="cizgi-ust" style={{ marginTop: 12, paddingTop: 12 }}><div style={{ fontWeight: 600, marginBottom: 8 }}>Bu çalışmaya geliyor musun?</div><YanitDugmeleri e={e} /></div>}
        {!gecti && !e.toplanti && !e.etkinlik && s.kaptan && veri.yanitlar && <div className="cizgi-ust" style={{ marginTop: 12, paddingTop: 12 }}><YanitOzeti e={e} /></div>}
        {yetkili && (
          <div className="cizgi-ust" style={{ marginTop: 12, paddingTop: 10, display: 'flex', gap: 8 }}>
            <button className="btn ince kucuk" style={{ flex: 1 }} onClick={() => setDuzenle(true)}><I n="pencil" s={13} /> Düzenle</button>
            <button className="btn kirmizi-cizgi kucuk" onClick={() => setSilOnay(true)}><I n="trash" s={13} /> Sil</button>
          </div>
        )}
      </div>
      {duzenle && <EtkinlikEkle duzenle={e} kapat={() => setDuzenle(false)} />}
      {silOnay && <EtkinlikSil e={e} kapat={() => setSilOnay(false)} silindi={kapat} />}
    </>
  )
}

type Tur = 'calisma' | 'toplanti' | 'etkinlik' | 'sinav'
const TUR_AD: Record<Tur, string> = { calisma: 'çalışma', toplanti: 'toplantı', etkinlik: 'etkinlik', sinav: 'sınav haftası' }
const TEKRAR = [{ id: 0, ad: 'Tekrarlanmaz' }, { id: 1, ad: 'Her hafta' }, { id: 2, ad: 'İki haftada bir' }]
export function EtkinlikEkle({ kapat, tarih, tur: ilkTur = 'calisma', duzenle, sinav }: { kapat: () => void; tarih?: string; tur?: Tur; duzenle?: Etkinlik; sinav?: SinavHaftasi }) {
  const s = useS()
  const { ben, ana, veri } = s
  const tr = useTarih()
  const [tur, setTur] = useState<Tur>(duzenle ? (duzenle.toplanti ? 'toplanti' : duzenle.etkinlik ? 'etkinlik' : 'calisma') : ilkTur)
  const [baslik, setBaslik] = useState(duzenle?.baslik ?? sinav?.ad ?? '')
  const [gun, setGun] = useState(duzenle?.tarih ?? sinav?.bas ?? tarih ?? bugunStr())
  const [saat, setSaat] = useState(duzenle?.saat ?? '18:00')
  const [bitis, setBitis] = useState(duzenle?.bitis ?? '20:00')
  const birimler: BirimId[] = ana ? ['genel', 'elektronik', 'mekanik', 'kompozit', 'sosyal'] : [ben!.birim]
  const [bir, setBir] = useState<BirimId | 'kaptanlar'>(duzenle ? (duzenle.katilimci ?? duzenle.birim) : birimler[0])
  const [yer, setYer] = useState(duzenle ? (duzenle.yer ?? '') : 'Atölye')
  const [gundem, setGundem] = useState(duzenle?.gundem ?? '')
  const [link, setLink] = useState(duzenle?.link ?? '')
  const [bild, setBild] = useState({ ...(duzenle?.hatirlat ?? { simdi: true, onbes: true, baslarken: true }), ...(duzenle?.seri ? { simdi: true } : {}) })
  const [tekrar, setTekrar] = useState(0)
  const [seriSon, setSeriSon] = useState(() => ekle(gun, 12 * 7))
  const [atla, setAtla] = useState(true)
  const [kapsam, setKapsam] = useState<Kapsam>('tek')
  const [sinavSon, setSinavSon] = useState(sinav?.son ?? ekle(gun, 4))
  const sinavlar = sinavlariAl(veri)
  const denk = sinavGunu(sinavlar, gun)
  const plan = tekrarTarihleri(gun, seriSon, tekrar || 1, sinavlar, atla)
  // Var olan bir kayıt tekrarlanır yapılırsa kendisi hep kalır, yalnız sonrakiler eklenir
  const eklenecek = duzenle ? plan.tarihler.filter((g) => g > gun) : plan.tarihler
  const sonrakiSayi = duzenle ? seriKayitlari(veri, duzenle, 'sonraki').length : 1
  const sinavYaz = (f: (l: SinavHaftasi[]) => SinavHaftasi[]) => s.guncelle((v) => ({ ...v, sezonlar: aktifSezonGuncelle(v.sezonlar, (z) => ({ ...z, sinavlar: f(z.sinavlar ?? []) })) }))
  const sinavKaydet = () => {
    if (sinavSon < gun) return s.tost('Bitiş günü başlangıçtan önce olamaz')
    const x: SinavHaftasi = { id: sinav?.id ?? yeniId('sn'), ad: baslik.trim(), bas: gun, son: sinavSon }
    sinavYaz((l) => (l.some((y) => y.id === x.id) ? l.map((y) => (y.id === x.id ? x : y)) : [...l, x]))
    s.kaydet('takvim', sinav ? `Sınav haftasını düzenledi: ${x.ad}` : `Takvime sınav haftası ekledi: ${x.ad}`, `${x.bas} – ${x.son}`)
    s.tost(sinav ? 'Sınav haftası güncellendi' : 'Sınav haftası takvime eklendi')
    kapat()
  }
  const sinavKaldir = () => {
    sinavYaz((l) => l.filter((y) => y.id !== sinav!.id))
    s.kaydet('takvim', `Sınav haftasını kaldırdı: ${sinav!.ad}`, `${sinav!.bas} – ${sinav!.son}`)
    s.tost('Sınav haftası kaldırıldı')
    kapat()
  }
  const kaydet = () => {
    if (!baslik.trim()) return s.tost('Başlık yaz')
    if (tur === 'sinav') return sinavKaydet()
    if (tekrar && !eklenecek.length) return s.tost('Bu tarihler arasında eklenecek gün yok')
    const seri = duzenle?.seri ?? (tekrar ? yeniId('sr') : undefined)
    const e: Etkinlik = {
      id: duzenle?.id ?? yeniId(tur === 'toplanti' ? 't' : tur === 'etkinlik' ? 'ey' : 'c'),
      tarih: gun, saat, bitis, baslik: baslik.trim(), birim: bir === 'kaptanlar' ? 'genel' : bir,
      toplanti: tur === 'toplanti' || undefined, etkinlik: tur === 'etkinlik' || undefined,
      yer: yer.trim() || undefined, link: link.trim() || undefined, gundem: gundem.trim() || undefined,
      duzenleyen: duzenle?.duzenleyen ?? ben!.id, katilimci: bir, hatirlat: bild, ...(seri ? { seri } : {}),
    }
    // Serinin her tarihi ayrı kayıt. "Şimdi haber ver" yalnız ilkinde açık: 12 toplantı 12 bildirim göndermesin (0015, toplanti_bildirim)
    const kopya = (g: string, i: number): Etkinlik => ({ ...e, id: `${seri}-${i}`, tarih: g, hatirlat: { ...bild, simdi: false } })
    if (duzenle) {
      const kaydir = gunFarki(duzenle.tarih, gun)
      const degisen = new Set(seriKayitlari(veri, duzenle, kapsam).map((x) => x.id))
      const yeniler = tekrar ? eklenecek.map(kopya) : []
      s.guncelle((v) => ({ ...v, etkinlikler: [...v.etkinlikler.map((x) => (x.id === duzenle.id ? e : degisen.has(x.id) ? { ...e, id: x.id, tarih: ekle(x.tarih, kaydir), duzenleyen: x.duzenleyen, hatirlat: { ...bild, simdi: false } } : x)), ...yeniler] }))
      s.kaydet('takvim', `Takvim kaydını düzenledi: ${e.baslik}`, `${gun} ${saat}${degisen.size > 1 ? ` ve sonraki ${degisen.size - 1} kayıt` : ''}`)
      s.tost(degisen.size > 1 ? `${degisen.size} takvim kaydı güncellendi` : yeniler.length ? `${yeniler.length} kayıt daha eklendi` : 'Takvim kaydı güncellendi')
    } else if (tekrar) {
      const l = eklenecek.map((g, i) => (i ? kopya(g, i) : { ...e, id: `${seri}-0`, tarih: g }))
      s.guncelle((v) => ({ ...v, etkinlikler: [...v.etkinlikler, ...l] }))
      s.kaydet('takvim', `Takvime tekrarlayan ${TUR_AD[tur]} ekledi`, `${e.baslik} · ${l[0].tarih} – ${l[l.length - 1].tarih} · ${l.length} kayıt`)
      s.tost(`${l.length} kayıt takvime eklendi`)
    } else {
      s.guncelle((v) => ({ ...v, etkinlikler: [...v.etkinlikler, e] }))
      s.kaydet('takvim', `Takvime ${TUR_AD[tur]} ekledi`, `${baslik.trim()} · ${gun} ${saat}`)
      s.tost(tur === 'etkinlik' ? 'Etkinlik takvime eklendi' : tur === 'calisma' ? 'Çalışma takvime eklendi' : bild.simdi ? 'Online toplantı planlandı, katılımcılara bildirim gitti' : 'Online toplantı planlandı')
    }
    kapat()
  }
  return (
    <Pencere kapat={kapat} genislik={520}>
      <h2>{tur === 'sinav' ? (sinav ? 'Sınav haftasını düzenle' : 'Sınav haftası ekle') : duzenle ? `${tur === 'toplanti' ? 'Canlı toplantıyı' : tur === 'etkinlik' ? 'Etkinliği' : 'Çalışmayı'} düzenle` : (tur === 'toplanti' ? 'Online toplantı planla' : tur === 'etkinlik' ? 'Etkinlik ekle' : 'Çalışma ekle')}</h2>
      {!duzenle && !sinav && <div className="etk" style={{ marginBottom: 14 }}>{tur === 'toplanti' ? 'Takvime eklenir ve katılımcılara bildirim gider.' : tur === 'sinav' ? 'Bütün takımın takviminde görünür.' : tur === 'calisma' ? 'Takvimde herkes görür, bildirim yalnız seçtiğin birime gider.' : 'Takvimde herkes görür.'}</div>}
      {!sinav && <div className="form-satir"><Sekme<Tur> secenek={[['calisma', 'Çalışma'], ['toplanti', 'Canlı Toplantı'], ['etkinlik', 'Etkinlik'], ...(ana && !duzenle ? [['sinav', 'Sınav haftası'] as [Tur, string]] : [])]} deger={tur} degis={setTur} /></div>}
      {tur === 'sinav' ? (
        <>
          <div className="form-satir"><label>Ad</label><input className="alan" autoFocus value={baslik} onChange={(e) => setBaslik(e.target.value)} placeholder="Örn. Vize haftası" /></div>
          <div className="yan-yana">
            <div className="form-satir"><label>Başlangıç günü</label><TarihSecici deger={gun} degis={(g) => { setGun(g); if (sinavSon < g) setSinavSon(ekle(g, 4)) }} /></div>
            <div className="form-satir"><label>Bitiş günü</label><TarihSecici deger={sinavSon} degis={setSinavSon} min={gun} /></div>
          </div>
          <div className="etk" style={{ marginBottom: 14 }}>Bu tarihlerde planlı çalışmalar takvimde kalır. Yeni tekrarlayan çalışma eklerken bu haftalar atlanabilir.</div>
        </>
      ) : (<>
      {sonrakiSayi > 1 && <div className="form-satir"><label>Değişiklik</label><KapsamSecimi sayi={sonrakiSayi} deger={kapsam} degis={setKapsam} /></div>}
      <div className="form-satir"><label>Başlık</label><input className="alan" autoFocus value={baslik} onChange={(e) => setBaslik(e.target.value)} placeholder={tur === 'toplanti' ? 'Örn. TTR planlama toplantısı' : tur === 'etkinlik' ? 'Örn. Takım yemeği' : 'Örn. BMS hücre testi'} /></div>
      <div className="yan-yana">
        <div className="form-satir"><label>Tarih</label><TarihSecici deger={gun} degis={setGun} /></div>
        <div className="form-satir"><label>Başlangıç</label><SaatSecici deger={saat} degis={setSaat} genislik="100%" /></div>
        <div className="form-satir"><label>Bitiş</label><SaatSecici deger={bitis} degis={setBitis} genislik="100%" /></div>
      </div>
      {denk && !tekrar && <div className="etk" style={{ margin: '-4px 0 12px' }}><I n="graduation-cap" s={12} /> Bu gün sınav haftasına denk geliyor: <span translate="no">{denk.ad}</span></div>}
      {!duzenle?.seri && (
        <div className="yan-yana">
          <div className="form-satir"><label>Tekrar</label><Secici<number> deger={tekrar} degis={setTekrar} secenekler={TEKRAR} /></div>
          {tekrar > 0 && <div className="form-satir"><label>Son tarih</label><TarihSecici deger={seriSon} degis={(g) => setSeriSon(seriSonu(gun, g))} min={gun} /></div>}
        </div>
      )}
      {tekrar > 0 && (
        <div className="form-satir">
          {sinavlar.length > 0 && <div style={{ display: 'flex', alignItems: 'center' }}>Sınav haftalarını atla<span className="sag"><Anahtar acik={atla} degis={setAtla} /></span></div>}
          <div className="etk">{eklenecek.length ? `${eklenecek.length} kayıt eklenecek, sonuncusu ${tr.kisa(eklenecek[eklenecek.length - 1])}.` : 'Bu tarihler arasında eklenecek gün yok.'}{plan.atlanan > 0 && ` ${plan.atlanan} gün sınav haftasına geldiği için atlanacak.`}</div>
        </div>
      )}
      <div className="yan-yana">
        <div className="form-satir"><label>{tur === 'toplanti' ? 'Katılımcılar' : 'Birim'}</label>
          <Secici<string> deger={bir} degis={(v) => setBir(v as BirimId)} secenekler={[...birimSecenek(birimler as BirimId[], tur === 'toplanti' ? 'Tüm takım' : 'Genel (tüm takım)'), ...(tur === 'toplanti' ? [{ id: 'kaptanlar', ad: 'Sadece kaptanlar', ikon: <I n="crown" s={14} c="#E5A11B" /> }] : [])]} /></div>
        <div className="form-satir"><label>Yer</label><input className="alan" value={yer} onChange={(e) => setYer(e.target.value)} placeholder={tur === 'toplanti' ? 'Atölye ya da boş bırak' : ''} /></div>
      </div>
      <div className="form-satir"><label>Toplantı linki <span className="etk" style={{ fontWeight: 400 }}>(isteğe bağlı)</span></label><input className="alan" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" /><div className="etk" style={{ marginTop: 4 }}>Online yapılacaksa Meet, Zoom, Teams ya da Discord linkini yapıştır, takvimde "Toplantıya katıl" butonu çıkar.</div></div>
      <div className="form-satir"><label>{tur === 'etkinlik' ? 'Açıklama' : 'Gündem'}</label><textarea className="alan" style={{ minHeight: 60 }} value={gundem} onChange={(e) => setGundem(e.target.value)} placeholder={tur === 'etkinlik' ? 'Ne yapılacak, ne getirilecek' : 'Konuşulacaklar'} /></div>
      {tur === 'toplanti' && (
        <div className="form-satir"><label>Bildirimler</label>
          {([['simdi', 'Şimdi haber ver'], ['onbes', '15 dakika önce hatırlat'], ['baslarken', 'Başlarken bildir']] as const).map(([k, a]) => (
            <div key={k} style={{ display: 'flex', alignItems: 'center' }}>{a}<span className="sag"><Anahtar acik={bild[k]} degis={(v) => setBild({ ...bild, [k]: v })} /></span></div>
          ))}
        </div>
      )}
      </>)}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>{sinav && <button className="btn kirmizi-cizgi" style={{ marginRight: 'auto' }} onClick={sinavKaldir}><I n="trash" s={14} /> Kaldır</button>}<button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn" onClick={kaydet} style={tur === 'toplanti' ? { background: TOPLANTI_RENK } : tur === 'etkinlik' ? { background: ETKINLIK_RENK } : undefined}>{duzenle || sinav ? 'Kaydet' : (tur === 'toplanti' ? 'Planla' : 'Ekle')}</button></div>
    </Pencere>
  )
}
