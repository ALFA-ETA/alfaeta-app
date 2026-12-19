import { useEffect, useRef, useState } from 'react'
import { aktifSezon, aktifSezonGuncelle, ALT_SISTEMLER, birim, bugunStr, gorevBittiMi, gun, sezonTeslimleri, VARSAYILAN_TAKVIM_NOT, VARSAYILAN_YARISMA, type BirimId, type Ek } from '../data/demo'
import { ttrListesi } from '../data/ttr'
import { duyuruGorur, etkinlikGorur, siraliEtkinlik, yeniId } from '../hesap'
import { beniEtiketliyor } from '../etiket'
import { useS } from '../store'
import { Av, ekleriYukle, EkKart, I, Pencere, Secici, TarihSecici, TurRozet, useTarih, Ust, yerYazi } from '../ui'
import { OzelGunSerit } from '../ozelGun'

export default function Bugun() {
  const s = useS()
  const { ben, veri, t } = s
  const tr = useTarih()
  const [bildirimAcik, setBildirimAcik] = useState(s.konum.sekme === 'bildirim')
  useEffect(() => { if (s.konum.sekme === 'bildirim') setBildirimAcik(true) }, [s.konum.sekme])
  const bildirimKapat = () => { setBildirimAcik(false); if (s.konum.sekme === 'bildirim') s.git({ sayfa: 'bugun' }) }
  const gorevler = veri.gorevler.filter((g) => g.atanan === ben!.id && !gorevBittiMi(veri, g)).sort((a, b) => a.son.localeCompare(b.son))
  const b = bugunStr()
  const hafta = siraliEtkinlik(veri.etkinlikler.filter((e) => e.tarih >= b && e.tarih <= gun(7) && etkinlikGorur(e, ben!))).slice(0, 5)
  const sonDuyuru = veri.duyurular.filter((d) => duyuruGorur(d, ben!)).sort((a, c) => c.zaman.localeCompare(a.zaman))[0]
  const [okunan, setOkunan] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(`alfaeta-bildirim-${ben!.id}`) || '[]') } catch { return [] } })
  const okundu = (ids: string[]) => { const y = [...new Set([...okunan, ...ids])]; setOkunan(y); try { localStorage.setItem(`alfaeta-bildirim-${ben!.id}`, JSON.stringify(y)) } catch { /* */ } }
  const bt = s.ayar.bildirim
  const tumBildirim = [
    ...veri.mesajlar.filter((m) => m.yazar !== ben!.id && beniEtiketliyor(m.metin, ben!) && s.kanalGorunur(m.kanal)).map((m) => ({ id: `m-${m.id}`, ik: 'message-square', u: s.uye(m.yazar), baslik: `${m.yazar === 'alfaeta' || m.hosGeldin ? 'ZETA' : s.uye(m.yazar)?.ad} seni etiketledi`, alt: `#${m.kanal} · ${m.metin.replace(/@herkes |@[^\s]+ /g, '').slice(0, 60)}`, zaman: m.zaman, git: () => s.git({ sayfa: 'kanal', kanal: m.kanal }) })),
    ...veri.duyurular.filter((d) => bt.duyuru && d.yazar !== ben!.id && duyuruGorur(d, ben!)).slice(0, 3).map((d) => ({ id: `d-${d.id}`, ik: 'megaphone', u: s.uye(d.yazar), baslik: `Duyuru: ${d.baslik}`, alt: s.uye(d.yazar)?.ad ?? '', zaman: d.zaman, git: () => s.git({ sayfa: 'kanal', kanal: 'duyurular' }) })),
    ...(bt.gorev ? gorevler.slice(0, 2) : []).map((g) => ({ id: `g-${g.id}`, ik: 'list-checks', u: s.uye(g.atayan), baslik: `Yeni görev: ${g.baslik}`, alt: `${s.uye(g.atayan)?.ad} verdi · son gün ${tr.kisa(g.son)}`, zaman: `${g.son}T00:00`, git: () => s.git({ sayfa: 'gorevler' }) })),
    ...veri.etkinlikler.filter((e) => bt.toplanti && e.hatirlat?.simdi !== false && e.toplanti && e.tarih >= b && etkinlikGorur(e, ben!)).slice(0, 1).map((e) => ({ id: `t-${e.id}`, ik: 'users', u: s.uye(e.duzenleyen), baslik: `Toplantı: ${e.baslik}`, alt: `${tr.kisa(e.tarih)} ${e.saat} · ${yerYazi(e)}`, zaman: `${e.tarih}T${e.saat}`, git: () => s.git({ sayfa: 'takvim', sekme: e.id }) })),
  ]
  const gecTTR = ttrListesi(veri).filter((x) => x.durum !== 'bitti' && x.son < b && (x.sorumlu.includes(ben!.id) || ben!.rol !== 'uye'))
  tumBildirim.push(...gecTTR.map((x) => ({ id: `ttr-${x.id}-${x.son}`, ik: 'alert', u: undefined, baslik: `TTR: ${x.ad} bölümü gecikti`, alt: `Son gün ${tr.kisa(x.son)} · ${x.sorumlu.map((id) => s.uye(id)?.ad.split(' ')[0]).join(', ') || 'sorumlu yok'}`, zaman: `${x.son}T00:00`, git: () => s.git({ sayfa: 'ttr', sekme: x.id }) })))
  const bildirimler = tumBildirim.filter((x) => !okunan.includes(x.id))
  const bitir = (id: string) => {
    s.guncelle((v) => ({ ...v, gorevler: v.gorevler.map((g) => (g.id === id ? { ...g, durum: 'bitti', bitis: bugunStr() } : g)) }))
    const g = veri.gorevler.find((x) => x.id === id)
    s.kaydet('gorev', `${g?.baslik} görevini bitirdi`, g && `Veren: ${s.uye(g.atayan)?.ad ?? '—'} · Son gün: ${g.son}`)
    s.tost('Görev tamamlandı, kaptanın görecek')
  }

  return (
    <>
      <Ust baslik={t('Bugün')} alt={tr.uzun(b)}>
        <div className="sag" style={{ position: 'relative' }}>
          <button className={`ikon-btn ${bildirimAcik ? 'secili' : ''}`} onClick={() => bildirimAcik ? bildirimKapat() : setBildirimAcik(true)} data-ipucu={bildirimAcik ? undefined : t('Bildirimler')}>
            <I n="bell" s={19} />{bildirimler.length > 0 && <span className="zil-sayi">{bildirimler.length}</span>}
          </button>
          {bildirimAcik && (
            <>
              <div style={{ position: 'fixed', inset: 0, zIndex: 80 }} onClick={bildirimKapat} />
              <div className="acilir bildirim-pop">
                <div className="arac-baslik"><I n="bell" s={14} /> {t('Bildirimler')}{bildirimler.length > 0 && <span className="etk" style={{ marginLeft: 'auto', fontWeight: 500 }}>{bildirimler.length} okunmamış</span>}</div>
                {bildirimler.map((x) => (
                  <div key={x.id} className="bildirim" onClick={() => { okundu([x.id]); setBildirimAcik(false); x.git() }}>
                    <span className="bl-av">{x.u ? <Av u={x.u} s={36} /> : <span className="bot-av av" style={{ width: 36, height: 36 }}><img src="/logo-k.png" alt="" /></span>}<span className="bl-ik"><I n={x.ik} s={10} w={2.4} /></span></span>
                    <div style={{ minWidth: 0, flex: 1 }}><div className="bl-baslik">{x.baslik}</div><div className="etk bl-alt">{x.alt}</div><div className="etk" style={{ fontSize: 11 }}>{tr.goreli(x.zaman.slice(0, 10))}{x.zaman.slice(11, 16) !== '00:00' ? ` ${x.zaman.slice(11, 16)}` : ''}</div></div>
                    <button className="bl-tik" data-ipucu="Okundu" onClick={(e) => { e.stopPropagation(); okundu([x.id]) }}><I n="check" s={15} /></button>
                  </div>
                ))}
                {bildirimler.length === 0 && <div className="bos" style={{ padding: '30px 10px' }}><I n="circle-check" s={28} c="#2E9E5B" /><div style={{ marginTop: 8, fontWeight: 600, color: 'var(--yazi)' }}>Yeni bildirimin yok</div><div>Hepsini okudun.</div></div>}
                {bildirimler.length > 0 && <button className="bl-hepsi" onClick={() => okundu(bildirimler.map((x) => x.id))}><I n="check-check" s={15} /> Tümünü okundu olarak işaretle</button>}
              </div>
            </>
          )}
        </div>
      </Ust>
      <div className="icerik">
        <OzelGunSerit />
        <div className="bugun-grid">
          <PitDuvari />
          <div className="bugun-sol">
            <div className="blok">
              <h3>{t('Sana verilen görevler')} <button className="a" onClick={() => s.git({ sayfa: 'gorevler' })}>{t('Tümü')}</button></h3>
              {gorevler.length === 0 && <div className="bos">Bekleyen görevin yok.</div>}
              {gorevler.map((g) => {
                const gec = g.son < b
                return (
                  <div className="satir" key={g.id}>
                    <div style={{ minWidth: 0 }}><b>{g.baslik}</b><div className="etk" style={gec ? { color: '#D93838' } : undefined}>{s.uye(g.atayan)?.ad.split(' ')[0]} verdi · {gec ? 'süresi geçti' : tr.goreli(g.son)} ({tr.kisa(g.son)})</div></div>
                    {g.test
                      ? <button className="sag btn ince" onClick={() => s.git({ sayfa: 'gorevler', sekme: g.id })}><I n="flask" s={14} /> Test kaydı gir</button>
                      : <button className="sag btn ince" onClick={() => bitir(g.id)}><I n="check" s={14} /> {t('Bitti')}</button>}
                  </div>
                )
              })}
            </div>
            <RaporFormu />
          </div>
          <div className="bugun-sag">
            <div className="blok bugun-hafta" data-tur="takvim-ozet">
              <h3>{t('Bu hafta')} <button className="a" onClick={() => s.git({ sayfa: 'takvim' })}>{t('Takvim')}</button></h3>
              {hafta.map((e) => (
                <button key={e.id} className="gun" style={{ width: '100%', textAlign: 'left' }} onClick={() => s.git({ sayfa: 'takvim', sekme: e.id })}>
                  <div className="tarih">{tr.kisaGun(e.tarih)}<b>{tr.gunNo(e.tarih)}</b></div>
                  <div style={{ minWidth: 0 }}><b>{e.baslik}</b><div className="etk">{e.saat} · {yerYazi(e)}</div></div>
                  <span className="sag"><TurRozet e={e} /></span>
                </button>
              ))}
            </div>
            {sonDuyuru && (
              <button className="blok bugun-duyuru" style={{ textAlign: 'left' }} onClick={() => s.git({ sayfa: 'kanal', kanal: 'duyurular' })}>
                <h3>{t('Son duyuru')}</h3>
                <div style={{ display: 'flex', gap: 10 }}><Av u={s.uye(sonDuyuru.yazar)} s={30} /><div><b>{s.uye(sonDuyuru.yazar)?.ad}</b> <span className="etk">{tr.goreli(sonDuyuru.zaman)}</span><div style={{ fontWeight: 600, marginTop: 2 }}>{sonDuyuru.baslik}</div><div className="etk" style={{ fontSize: 13 }}>{sonDuyuru.metin}</div></div></div>
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

export function RaporFormu({ kapat }: { kapat?: () => void }) {
  const s = useS()
  const { ben, veri, t } = s
  const tr = useTarih()
  const b = bugunStr()
  const calismalar = veri.etkinlikler.filter((e) => e.tarih <= b && e.tarih >= gun(-14) && !e.toplanti && !e.etkinlik && (e.birim === 'genel' || e.birim === ben!.birim)).sort((a, c) => c.tarih.localeCompare(a.tarih))
  const alanlar = ben!.birim === 'genel' ? [] : ((veri.alanlar ?? ALT_SISTEMLER)[ben!.birim] ?? [])
  const [calisma, setCalisma] = useState(calismalar[0]?.id ?? '')
  const [alan, setAlan] = useState(() => ben!.etiketler.find((x) => alanlar.includes(x)) ?? '')
  const [metin, setMetin] = useState('')
  const [ekler, setEkler] = useState<Ek[]>([])
  const [yukleniyor, setYukleniyor] = useState(false)
  const dosyaRef = useRef<HTMLInputElement>(null)
  const gonder = () => {
    if (!metin.trim()) return s.tost('Önce ne yaptığını yaz')
    if (yukleniyor) return s.tost('Dosyalar yükleniyor, birazdan tekrar dene')
    const id = yeniId('r')
    const e = veri.etkinlikler.find((x) => x.id === calisma)
    s.guncelle((v) => ({
      ...v,
      raporlar: [{ id, uye: ben!.id, tarih: b, calisma: calisma || undefined, metin: metin.trim(), ekler }, ...v.raporlar],
      dosyalar: [...ekler.map((x, i) => ({ id: `${id}f${i}`, ad: x.ad, klasor: 'rapor', tur: x.tur, boyut: x.boyut, ref: x.ref, yukleyen: ben!.id, tarih: b, rapor: id, sezon: aktifSezon(v).id, ...(alan ? { alan } : {}) })), ...v.dosyalar],
    }))
    setMetin(''); setEkler([])
    s.kaydet('rapor', 'Haftalık rapor yazdı', `${metin.trim().slice(0, 80)}${ekler.length ? `, ${ekler.length} ek` : ''}`)
    s.tost(ekler.length ? `Rapor gönderildi, ${ekler.length} dosya Dosya Arşivi'ne${alan ? ` (${alan})` : ''} eklendi` : 'Rapor gönderildi')
    void e
    kapat?.()
  }
  return (
    <div className="blok" data-tur="rapor">
      <h3>{t('Haftalık rapor')}</h3>
      <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
        <div style={{ flex: 1.4, minWidth: 180 }}>
          <Secici<string> genislik="100%" deger={calisma} degis={setCalisma} secenekler={[...calismalar.map((e) => ({ id: e.id, ad: e.baslik, alt: `${tr.kisaGun(e.tarih)} ${tr.kisa(e.tarih)}`, ikon: <i className="secici-nokta" style={{ background: e.birim === 'genel' ? '#B51C29' : birim(e.birim as BirimId).renk }} /> })), { id: '', ad: 'Çalışma dışı', alt: 'Evde, kendi başıma', ikon: <I n="laptop" s={14} /> }]} />
        </div>
        {alanlar.length > 0 && (
          <div style={{ flex: 1, minWidth: 150 }}>
            <Secici<string>
              genislik="100%"
              deger={alan}
              degis={setAlan}
              secenekler={[
                { id: '', ad: 'Alt sistem seç…', alt: 'Genel birim klasörü' },
                ...alanlar.map((a) => ({ id: a, ad: a, alt: `${birim(ben!.birim).kisa} › ${a}`, ikon: <I n="folder" s={13} /> })),
              ]}
            />
          </div>
        )}
      </div>
      <textarea className="alan" placeholder="Bu hafta ne yaptın, ne kaldı? Bir iki cümle yeter." value={metin} onChange={(e) => setMetin(e.target.value)} />
      {ekler.length > 0 && <div className="etiket-satir" style={{ marginTop: 8 }}>{ekler.map((x, i) => <span key={i} style={{ display: 'inline-flex', alignItems: 'center' }}><EkKart e={x} /><button className="ikon-btn" style={{ width: 22, height: 22 }} onClick={() => setEkler(ekler.filter((_, j) => j !== i))}><I n="x" s={12} /></button></span>)}</div>}
      <div style={{ display: 'flex', gap: 8, marginTop: 10, alignItems: 'center' }}>
        <button className="btn ince" onClick={() => dosyaRef.current?.click()} title={t('Dosya ekle')}><I n="plus" s={15} /> {yukleniyor ? 'Yükleniyor…' : t('Dosya ekle')}</button>
        <input ref={dosyaRef} type="file" multiple hidden onChange={async (e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; setYukleniyor(true); const l = await ekleriYukle(f, `rapor/${ben!.id}`, s.tost); setYukleniyor(false); setEkler((x) => [...x, ...l]) }} />
        <span className="etk">Fotoğraflar küçültülerek saklanır</span>
        <button className="sag btn" onClick={gonder}><I n="send" s={14} /> {t('Gönder')}</button>
      </div>
    </div>
  )
}

function PitDuvari() {
  const s = useS()
  const { veri, ana, katmanAc } = s
  const [yarisAcik, setYarisAcik] = useState(false)
  const [yarisTarih, setYarisTarih] = useState('')
  const kalan = (t: string) => Math.ceil((new Date(t + 'T00:00').getTime() - new Date(bugunStr() + 'T00:00').getTime()) / 864e5)
  const sezon = aktifSezon(veri)
  const teslimler = [...sezonTeslimleri(sezon)].sort((x, y) => x.tarih.localeCompare(y.tarih))
  const yarisT = teslimler.find((x) => x.yaris) ?? teslimler[teslimler.length - 1]
  const yaris = yarisT ? Math.max(0, kalan(yarisT.tarih)) : 0
  const sonraki = teslimler.filter((x) => kalan(x.tarih) >= 0).slice(0, 4)
  const ay = yarisT ? new Date(yarisT.tarih + 'T00:00').toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' }) : ''
  const ac = () => { setYarisTarih(yarisT?.tarih ?? bugunStr()); setYarisAcik(true) }
  const kaydet = () => {
    if (!yarisTarih) return
    const liste = sezonTeslimleri(sezon).map((x) => ({ ...x }))
    const mevcut = liste.find((x) => x.yaris)
    const yeniListe = (mevcut
      ? liste.map((x) => (x.yaris ? { ...x, tarih: yarisTarih } : x))
      : [...liste, { id: 'yaris', ad: 'Yarış haftası', tarih: yarisTarih, renk: '#2E9E5B', yaris: true }]
    ).sort((a, b) => a.tarih.localeCompare(b.tarih))
    s.guncelle((v) => ({ ...v, sezonlar: aktifSezonGuncelle(v.sezonlar, (x) => ({ ...x, teslimler: yeniListe })) }))
    s.kaydet('sezon', `Yarış haftası tarihini güncelledi: ${yarisTarih}`)
    s.tost('Yarış haftası tarihi güncellendi')
    setYarisAcik(false)
  }
  return (
    <div className="pit">
      <div className="blok pit-yaris">
        <div className="pit-etiket">
          <I n="flag" s={15} /> Yarış haftasına
          {ana && <button className="ikon-btn" style={{ marginLeft: 'auto', width: 24, height: 24 }} title="Yarış tarihini düzenle" aria-label="Yarış tarihini düzenle" onClick={ac}><I n="pencil" s={13} /></button>}
        </div>
        <div><span className="pit-sayi">{yaris}</span> <span style={{ fontWeight: 650 }}>gün</span></div>
        <div className="etk" style={{ fontSize: 12 }}>{sezon?.yarisma ?? VARSAYILAN_YARISMA}{ay && ` · ${ay}`}{sezon?.arac && ` · ${sezon.arac}`}</div>
      </div>
      <div className="blok pit-teslim">
        <div className="pit-etiket"><I n="calendar" s={15} /> Teslim tarihleri{ana && <button className="ikon-btn" style={{ marginLeft: 'auto', width: 24, height: 24 }} title="Teslim tarihlerini düzenle" onClick={() => katmanAc('sezon-ayar:arac')}><I n="pencil" s={13} /></button>}</div>
        <div>{sonraki.map((x) => <div key={x.id} className="teslim"><i style={{ background: x.renk }} />{x.ad}<b>{kalan(x.tarih)} gün</b></div>)}</div>
        <div className="etk" style={{ fontSize: 11.5 }}>{sezon?.takvimNot ?? VARSAYILAN_TAKVIM_NOT}</div>
      </div>
      {yarisAcik && (
        <Pencere kapat={() => setYarisAcik(false)} genislik={380}>
          <h2>Yarış haftası tarihi</h2>
          <div className="etk" style={{ margin: '4px 0 14px' }}>Seçtiğin tarihe göre kalan gün sayısı otomatik hesaplanır.</div>
          <div className="form-satir">
            <label>Tarih</label>
            <TarihSecici deger={yarisTarih} degis={setYarisTarih} genislik="100%" />
          </div>
          {yarisTarih && <div className="etk" style={{ fontSize: 13, marginBottom: 14 }}>Kalan süre: <b>{Math.max(0, kalan(yarisTarih))} gün</b></div>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button className="btn ince" onClick={() => setYarisAcik(false)}>Vazgeç</button>
            <button className="btn" onClick={kaydet}><I n="check" s={14} /> Kaydet</button>
          </div>
        </Pencere>
      )}
    </div>
  )
}
