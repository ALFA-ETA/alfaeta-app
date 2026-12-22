import { izinVar } from '../roller'
import { useState } from 'react'
import { birim, BIRIMLER, bugunStr, gunStr, strTarih, ETKINLIK_RENK, TOPLANTI_RENK, type BirimId, type Etkinlik } from '../data/demo'
import { etkinlikGorur, siraliEtkinlik, yeniId } from '../hesap'
import { YanitDugmeleri, YanitOzeti, yanitVerilir } from '../yanit'
import { useS } from '../store'
import { Anahtar, Av, birimSecenek, disAc, I, Pencere, Rozet, SaatSecici, Secici, Sekme, servis, TarihSecici, TurRozet, useTarih, Ust, yerYazi } from '../ui'

const renk = (e: Etkinlik) => (e.toplanti ? TOPLANTI_RENK : e.etkinlik ? ETKINLIK_RENK : birim(e.birim).renk)
const ekle = (s: string, n: number) => { const d = strTarih(s); d.setDate(d.getDate() + n); return gunStr(d) }
const pzt = (s: string) => { const d = strTarih(s); return ekle(s, -((d.getDay() + 6) % 7)) }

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
  const gorunen = veri.etkinlikler.filter((e) => etkinlikGorur(e, ben!))
  const gunun = (g: string) => siraliEtkinlik(gorunen.filter((e) => e.tarih === g))
  const od = strTarih(odak)
  const ayBas = gunStr(new Date(od.getFullYear(), od.getMonth(), 1))
  const izgBas = pzt(ayBas)
  const hucreler = Array.from({ length: 42 }, (_, i) => ekle(izgBas, i))
  const haftaBas = pzt(odak)
  const kaydir = (n: number) => { if (gorunum === 'ay') setOdak(gunStr(new Date(od.getFullYear(), od.getMonth() + n, 1))); else setOdak(ekle(odak, 7 * n)) }
  const baslik = gorunum === 'hafta' ? `${tr.kisa(haftaBas)} – ${tr.kisa(ekle(haftaBas, 6))}` : `${tr.ay(od.getMonth())} ${od.getFullYear()}`
  const sec = (e: Etkinlik) => { setSecGun(e.tarih); setSecEtk(e.id) }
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
          {BIRIMLER.filter((x) => x.id !== 'sosyal').map((x) => <Rozet key={x.id} c={x.renk}><i style={{ width: 7, height: 7, borderRadius: 9, background: x.renk }} />{x.kisa}</Rozet>)}
          <Rozet c={TOPLANTI_RENK}><I n="users" s={11} /> Canlı Toplantı</Rozet>
          <Rozet c={ETKINLIK_RENK}><I n="party-popper" s={11} /> Etkinlik</Rozet>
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
                    const l = gunun(g); const disari = g.slice(0, 7) !== ayBas.slice(0, 7)
                    return (
                      <button key={g} className="takvim-hucre" onClick={() => { setSecGun(g); setSecEtk(undefined) }} style={{ opacity: disari ? 0.45 : 1, background: g === secGun ? 'color-mix(in srgb, var(--ton) 7%, var(--panel))' : undefined }}>
                        <span style={{ fontSize: 12, fontWeight: 600, ...(g === b ? { background: 'var(--ton)', color: '#fff', borderRadius: 99, padding: '0 6px' } : {}) }}>{tr.gunNo(g)}</span>
                        {l.slice(0, 3).map((e) => <div key={e.id} className="olay" style={{ ['--c' as string]: renk(e) }} onClick={(x) => { x.stopPropagation(); sec(e) }}>{e.link && <I n="video" s={10} />} {e.baslik}</div>)}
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
                  <div key={g} style={{ borderRight: '1px solid var(--cizgi)', padding: 8, background: g === b ? 'color-mix(in srgb, var(--ton) 6%, var(--panel))' : undefined }} onClick={() => { setSecGun(g); setSecEtk(undefined) }}>
                    <div className="etk" style={{ fontWeight: 600 }}>{tr.kisaGun(g)}</div>
                    <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, color: g === b ? 'var(--ton)' : undefined }}>{tr.gunNo(g)}</div>
                    {gunun(g).map((e) => (
                      <button key={e.id} onClick={(x) => { x.stopPropagation(); sec(e) }} style={{ display: 'block', width: '100%', textAlign: 'left', borderLeft: `3px solid ${renk(e)}`, background: `color-mix(in srgb, ${renk(e)} 10%, var(--panel))`, borderRadius: 6, padding: '5px 7px', marginBottom: 6, fontSize: 12 }}>
                        <b style={{ display: 'block' }}>{e.baslik}</b><span className="etk">{e.saat}–{e.bitis}</span>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
            {gorunum === 'liste' && (
              <div style={{ padding: '6px 16px' }}>
                {siraliEtkinlik(gorunen.filter((e) => e.tarih >= ekle(odak, -3))).slice(0, 25).map((e) => (
                  <button key={e.id} className="gun" style={{ width: '100%', textAlign: 'left' }} onClick={() => sec(e)}>
                    <div className="tarih">{tr.kisaGun(e.tarih)}<b>{tr.gunNo(e.tarih)}</b></div>
                    <div style={{ minWidth: 0, flex: 1 }}><b>{e.baslik}</b><div className="etk">{e.saat}–{e.bitis} · {yerYazi(e)}</div></div>
                    <TurRozet e={e} />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="izgara" style={{ gap: 12 }}>
            {secili ? <EtkinlikDetay e={secili} kapat={() => setSecEtk(undefined)} /> : (
              <div className="blok">
                <h3>{tr.uzun(secGun)}</h3>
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
            {!kaptan && <div className="blok etk" style={{ fontSize: 12.5 }}><I n="lock" s={12} /> Çalışma ve toplantıları sadece kaptanlar ekler. Toplantılar sana bildirim olarak da gelir.</div>}
          </div>
        </div>
      </div>
      {ekleAcik && <EtkinlikEkle kapat={() => setEkleAcik(false)} tarih={secGun >= b ? secGun : b} />}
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
  const [duzenle, setDuzenle] = useState(false)
  const [silOnay, setSilOnay] = useState(false)
  const yetkili = izinVar(ben, 'takvim') && (ana || e.duzenleyen === ben!.id || e.birim === ben!.birim)
  const sil = () => {
    s.guncelle((v) => ({ ...v, etkinlikler: v.etkinlikler.filter((x) => x.id !== e.id), ...(v.yanitlar ? { yanitlar: v.yanitlar.filter((y) => y.etkinlik !== e.id) } : {}) }))
    s.kaydet('takvim', `Takvimden sildi: ${e.baslik}`, `${e.tarih} ${e.saat}`)
    s.tost('Takvim kaydı silindi')
    setSilOnay(false)
    kapat()
  }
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
          <div><I n={e.link ? 'video' : 'map-pin'} s={13} /> {yerYazi(e)}</div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Av u={s.uye(e.duzenleyen)} s={18} /> {s.uye(e.duzenleyen)?.ad} düzenliyor</div>
          {e.toplanti && <div><I n="users" s={13} /> Katılımcı: {e.katilimci === 'kaptanlar' ? 'Kaptanlar' : e.katilimci === 'genel' ? 'Tüm takım' : `${birim(e.katilimci).kisa} birimi`}</div>}
        </div>
        {e.gundem && <div style={{ marginTop: 10, background: 'var(--dolgu)', borderRadius: 9, padding: '8px 10px', fontSize: 13 }}><b>Gündem: </b>{e.gundem}</div>}
        {e.link && !gecti && <button className="btn" style={{ width: '100%', marginTop: 12, background: TOPLANTI_RENK }} onClick={() => disAc(e.link!)}><I n="video" s={15} /> Toplantıya katıl{servis(e.link) !== 'Online toplantı' && ` · ${servis(e.link)}`}</button>}
        {e.link && !gecti && <div className="etk" style={{ marginTop: 6, textAlign: 'center' }}>Bağlantı tarayıcında açılır</div>}
        {gecti && !e.toplanti && !e.etkinlik && yok && <div style={{ marginTop: 12 }}>{yok.includes(ben!.id) ? <Rozet c="#2E9E5B"><I n="check" s={11} /> Katıldın</Rozet> : <Rozet c="#D93838">Katılmadın</Rozet>} <span className="etk">{yok.length} kişi geldi</span></div>}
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
      {silOnay && (
        <Pencere kapat={() => setSilOnay(false)} genislik={400}>
          <h2>Kaydı sil</h2>
          <p style={{ margin: '8px 0 16px', fontSize: 13.5, lineHeight: 1.5 }}><b>{e.baslik}</b> ({tr.kisa(e.tarih)} {e.saat}) kaydını takvimden kaldırmak istediğine emin misin?</p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button className="btn ince" onClick={() => setSilOnay(false)}>Vazgeç</button>
            <button className="btn kirmizi" onClick={sil}><I n="trash" s={14} /> Sil</button>
          </div>
        </Pencere>
      )}
    </>
  )
}

type Tur = 'calisma' | 'toplanti' | 'etkinlik'
const TUR_AD: Record<Tur, string> = { calisma: 'çalışma', toplanti: 'toplantı', etkinlik: 'etkinlik' }
export function EtkinlikEkle({ kapat, tarih, tur: ilkTur = 'calisma', duzenle }: { kapat: () => void; tarih?: string; tur?: Tur; duzenle?: Etkinlik }) {
  const s = useS()
  const { ben, ana } = s
  const [tur, setTur] = useState<Tur>(duzenle ? (duzenle.toplanti ? 'toplanti' : duzenle.etkinlik ? 'etkinlik' : 'calisma') : ilkTur)
  const [baslik, setBaslik] = useState(duzenle?.baslik ?? '')
  const [gun, setGun] = useState(duzenle?.tarih ?? tarih ?? bugunStr())
  const [saat, setSaat] = useState(duzenle?.saat ?? '18:00')
  const [bitis, setBitis] = useState(duzenle?.bitis ?? '20:00')
  const birimler: BirimId[] = ana ? ['genel', 'elektronik', 'mekanik', 'kompozit', 'sosyal'] : [ben!.birim]
  const [bir, setBir] = useState<BirimId | 'kaptanlar'>(duzenle ? (duzenle.katilimci ?? duzenle.birim) : birimler[0])
  const [yer, setYer] = useState(duzenle ? (duzenle.yer ?? '') : 'Atölye')
  const [gundem, setGundem] = useState(duzenle?.gundem ?? '')
  const [link, setLink] = useState(duzenle?.link ?? '')
  const [bild, setBild] = useState(duzenle?.hatirlat ?? { simdi: true, onbes: true, baslarken: true })
  const kaydet = () => {
    if (!baslik.trim()) return s.tost('Başlık yaz')
    const e: Etkinlik = {
      id: duzenle?.id ?? yeniId(tur === 'toplanti' ? 't' : tur === 'etkinlik' ? 'ey' : 'c'),
      tarih: gun, saat, bitis, baslik: baslik.trim(), birim: bir === 'kaptanlar' ? 'genel' : bir,
      toplanti: tur === 'toplanti' || undefined, etkinlik: tur === 'etkinlik' || undefined,
      yer: yer.trim() || undefined, link: link.trim() || undefined, gundem: gundem.trim() || undefined,
      duzenleyen: duzenle?.duzenleyen ?? ben!.id, katilimci: bir, hatirlat: bild,
    }
    if (duzenle) {
      s.guncelle((v) => ({ ...v, etkinlikler: v.etkinlikler.map((x) => (x.id === duzenle.id ? e : x)) }))
      s.kaydet('takvim', `Takvim kaydını düzenledi: ${e.baslik}`, `${gun} ${saat}`)
      s.tost('Takvim kaydı güncellendi')
    } else {
      s.guncelle((v) => ({ ...v, etkinlikler: [...v.etkinlikler, e] }))
      s.kaydet('takvim', `Takvime ${TUR_AD[tur]} ekledi`, `${baslik.trim()} · ${gun} ${saat}`)
      s.tost(tur === 'etkinlik' ? 'Etkinlik takvime eklendi' : tur === 'calisma' ? 'Çalışma takvime eklendi' : bild.simdi ? 'Online toplantı planlandı, katılımcılara bildirim gitti' : 'Online toplantı planlandı')
    }
    kapat()
  }
  return (
    <Pencere kapat={kapat} genislik={520}>
      <h2>{duzenle ? `${tur === 'toplanti' ? 'Canlı toplantıyı' : tur === 'etkinlik' ? 'Etkinliği' : 'Çalışmayı'} düzenle` : (tur === 'toplanti' ? 'Online toplantı planla' : tur === 'etkinlik' ? 'Etkinlik ekle' : 'Çalışma ekle')}</h2>
      {!duzenle && <div className="etk" style={{ marginBottom: 14 }}>{tur === 'toplanti' ? 'Takvime eklenir ve katılımcılara bildirim gider.' : 'Katılımcıların takviminde görünür.'}</div>}
      <div className="form-satir"><Sekme secenek={[['calisma', 'Çalışma'], ['toplanti', 'Canlı Toplantı'], ['etkinlik', 'Etkinlik']]} deger={tur} degis={setTur} /></div>
      <div className="form-satir"><label>Başlık</label><input className="alan" autoFocus value={baslik} onChange={(e) => setBaslik(e.target.value)} placeholder={tur === 'toplanti' ? 'Örn. TTR planlama toplantısı' : tur === 'etkinlik' ? 'Örn. Takım yemeği' : 'Örn. BMS hücre testi'} /></div>
      <div className="yan-yana">
        <div className="form-satir"><label>Tarih</label><TarihSecici deger={gun} degis={setGun} /></div>
        <div className="form-satir"><label>Başlangıç</label><SaatSecici deger={saat} degis={setSaat} genislik="100%" /></div>
        <div className="form-satir"><label>Bitiş</label><SaatSecici deger={bitis} degis={setBitis} genislik="100%" /></div>
      </div>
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
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn" onClick={kaydet} style={tur === 'toplanti' ? { background: TOPLANTI_RENK } : tur === 'etkinlik' ? { background: ETKINLIK_RENK } : undefined}>{duzenle ? 'Kaydet' : (tur === 'toplanti' ? 'Planla' : 'Ekle')}</button></div>
    </Pencere>
  )
}
