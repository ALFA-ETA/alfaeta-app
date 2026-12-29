// Kaptanların taahhütname ekranları: metnin taslağı ve üyelere açılması (Kurallar), kimin neyi kabul ettiği (Onaylar).
import { useEffect, useRef, useState } from 'react'
import { aktifSezon, aktifSezonGuncelle, bugunStr, mezunMu, type Uye } from './data/demo'
import { dosyaYukle } from './depo'
import { sezonSenesiStr } from './taahhutnamePdf'
import { aydinlatmaGerek, AydinlatmaMetni } from './gizlilik'
import { useS } from './store'
import { guncelRiza, RIZALAR, TaahhutnameMetniGoster } from './TaahhutnameAdimlar'
import { metinleriOku, metniAc, taahhutnameListele, taslakKaydet, type TaahhutnameKayit, type TaahhutnameMetin } from './taahhutnameDepo'
import { BirimRozet, I, Pencere, Rozet } from './ui'

const hataYaz = (e: unknown) => (e instanceof Error ? e.message : String(e))

/** Sezonun taahhütname belgesi (PDF). Üyelere açık bir uygulama metni varken imzada kullanılmaz. */
export function TaahhutnameSablonKarti() {
  const s = useS()
  const sezon = aktifSezon(s.veri)
  const sablon = sezon.taahhutnameSablon
  const girdi = useRef<HTMLInputElement>(null)
  const [yukleniyor, setYukleniyor] = useState(false)
  const aktif = s.veri.uyeler.filter((u) => !mezunMu(u) && !u.ayrildi)

  const yukle = async (f?: File) => {
    if (!f) return
    if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') return s.tost('Lütfen PDF dosyası seç')
    setYukleniyor(true)
    try {
      const ref = await dosyaYukle(f, f.name, `taahhutname-sablon/${sezon.id}`)
      s.guncelle((v) => ({
        ...v,
        sezonlar: aktifSezonGuncelle(v.sezonlar, (z) => ({ ...z, taahhutnameSablon: { ad: f.name, ref, yukleyen: s.ben?.ad, tarih: bugunStr() } })),
      }))
      s.kaydet('kural', `${sezonSenesiStr(sezon.id)} taahhütname PDF şablonunu yükledi`, f.name)
      s.tost('Sezon taahhütname PDF şablonu yüklendi')
    } catch (e) {
      s.tost(`Şablon yüklenemedi: ${hataYaz(e)}`)
    } finally {
      setYukleniyor(false)
    }
  }

  return (
    <div className="blok" style={{ marginBottom: 18 }}>
      <h3>Taahhütname belgesi <span className="a">{sezonSenesiStr(sezon.id)}</span></h3>
      <p style={{ margin: '0 0 12px', fontSize: 13.5, lineHeight: 1.5 }}>
        {sablon ? <span>{`Yüklü: ${sablon.ad}${sablon.tarih ? ` · ${sablon.tarih}` : ''}`}</span> : <span>Henüz belge yüklenmedi. Kaptan ve kulüp başkanı imzalı boş PDF'i buraya yükleyebilirsin.</span>}
      </p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <input ref={girdi} type="file" accept=".pdf,application/pdf" hidden onChange={(e) => { void yukle(e.target.files?.[0]); e.target.value = '' }} />
        <button type="button" className="btn kucuk" disabled={yukleniyor} onClick={() => girdi.current?.click()}>
          <I n="upload" s={13} /> {yukleniyor ? 'Yükleniyor…' : sablon ? 'PDF\'i değiştir' : 'PDF yükle'}
        </button>
        <button type="button" className="btn ince kucuk" onClick={() => { s.katmanAc(null); s.git({ sayfa: 'arsiv', sekme: 'taahhutname' }) }}>
          İmzalananlar ({aktif.filter((u) => s.veri.kurallarOkuyan.includes(u.id)).length}/{aktif.length})
        </button>
      </div>
    </div>
  )
}

export function TaahhutnameMetinKarti() {
  const s = useS()
  const [liste, setListe] = useState<TaahhutnameMetin[] | null>(null)
  const [hata, setHata] = useState('')
  const [duzen, setDuzen] = useState<string | null>(null)
  const [incele, setIncele] = useState<TaahhutnameMetin | null>(null)
  const [mesgul, setMesgul] = useState(false)
  const oku = () => metinleriOku().then((l) => { setListe(l); setHata('') }).catch((e) => setHata(hataYaz(e)))
  useEffect(() => { void oku() }, [])
  const taslak = liste?.find((x) => x.durum === 'taslak')
  const acik = liste?.find((x) => x.durum === 'yayinda')
  const takimKaptani = s.ben?.rol === 'ana'

  const calistir = async (is: () => Promise<void>, tamam: string) => {
    setMesgul(true)
    try { await is(); await oku(); s.tost(tamam); return true } catch (e) { s.tost(hataYaz(e)); return false } finally { setMesgul(false) }
  }
  const kaydet = async () => { if (await calistir(() => taslakKaydet(liste ?? [], duzen!.trim()), 'Taslak kaydedildi, üyeler henüz görmüyor')) setDuzen(null) }
  const ac = async () => {
    const m = incele!
    if (await calistir(() => metniAc(m, s.ben!.ad), 'Taahhütname üyelere açıldı')) {
      s.kaydet('kural', `Taahhütname metninin ${m.surum}. sürümünü onayladı ve üyelere açtı`)
      setIncele(null)
    }
  }

  return (
    <div className="blok" style={{ marginBottom: 18 }}>
      <h3>Taahhütname metni</h3>
      {hata ? <div className="etk">{hata} <button className="giris-link" onClick={() => void oku()}>Tekrar dene</button></div> : !liste ? <div className="etk">Yükleniyor…</div> : (
        <>
          <p style={{ margin: '0 0 12px', fontSize: 13.5, lineHeight: 1.5 }}>
            {acik ? <span>{`Üyeler ${acik.surum}. sürümü imzalıyor.`}</span> : <span>Üyelere açık bir metin yok.</span>}{' '}
            {taslak ? <span>{`${taslak.surum}. sürüm taslak, yalnız kaptanlar görüyor. Takım kaptanı onaylayınca üyelere açılır ve bir daha değişmez.`}</span> : <span>Metni değiştirmek için yeni sürüm hazırla. Eski sürümle imzalayanların belgesi aynı kalır.</span>}
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {acik && <button className="btn ince kucuk" onClick={() => setIncele(acik)}>Açık metni oku</button>}
            <button className="btn ince kucuk" onClick={() => setDuzen(taslak?.metin ?? acik?.metin ?? '')}>{taslak ? 'Taslağı düzenle' : 'Yeni sürüm hazırla'}</button>
            {taslak && <button className="btn kucuk" onClick={() => setIncele(taslak)}>{takimKaptani ? 'İncele ve onayla' : 'Taslağı incele'}</button>}
          </div>
        </>
      )}
      {duzen !== null && (
        <Pencere kapat={() => setDuzen(null)} genislik={760}>
          <h2>Taahhütname taslağı</h2>
          <div className="etk" style={{ margin: '4px 0 12px' }}>Her madde ayrı satırda olsun. “5. GİZLİLİK” başlık, “5.1. …” madde olur. Aydınlatma metni ve izinler ayrı adımlardır, buraya yazma.</div>
          <textarea className="alan" aria-label="Taahhütname metni" style={{ height: 'min(460px, 55vh)', lineHeight: 1.5 }} value={duzen} onChange={(e) => setDuzen(e.target.value)} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}><button className="btn ince" onClick={() => setDuzen(null)}>Vazgeç</button><button className="btn" disabled={mesgul || !duzen.trim()} onClick={() => void kaydet()}>Taslağı kaydet</button></div>
        </Pencere>
      )}
      {incele && (
        <Pencere kapat={() => setIncele(null)} genislik={760}>
          <h2>Taahhütname, <span>{`${incele.surum}. sürüm`}</span></h2>
          <div style={{ maxHeight: 'min(520px, 60vh)', overflowY: 'auto', padding: '12px 8px 0 0' }} tabIndex={0}>
            <TaahhutnameMetniGoster metin={incele.metin} />
            <h3 style={{ margin: '20px 0 8px' }}>Ek 1: Aydınlatma metni</h3><AydinlatmaMetni />
            <h3 style={{ margin: '20px 0 8px' }}>Ek 2: Açık rıza</h3>
            <p style={{ margin: '0 0 6px' }}>Üye her birini ayrı işaretler, boş bırakabilir:</p>
            <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.6 }}>{RIZALAR.map((r) => <li key={r.k}>{r.metin}</li>)}</ul>
          </div>
          {incele.durum === 'taslak' && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
              <span className="etk" style={{ flex: 1, minWidth: 200 }}>{takimKaptani ? 'Onaylayınca bütün üyeler bu metni imzalar. Bu sürüm bir daha değiştirilemez, onaylayan olarak adın belgeye yazılır.' : 'Bu metni üyelere yalnız takım kaptanı açabilir.'}</span>
              {takimKaptani && <button className="btn" disabled={mesgul} onClick={() => void ac()}>Onayla ve üyelere aç</button>}
            </div>
          )}
        </Pencere>
      )}
    </div>
  )
}

const DURUM: Record<TaahhutnameKayit['durum'], [string, string]> = { onayli: ['Onaylandı', '#2E9E5B'], bekliyor: ['Kaptan onayı bekliyor', '#E0782E'], reddedildi: ['Yeniden imzalayacak', '#E0782E'] }

/** Kim neyi kabul etti? İzin vermemek geçerli bir cevaptır: uyarı rengiyle ya da eksik gibi gösterilmez. */
export function OnayDurumu({ birimde }: { birimde: (u: Uye) => boolean }) {
  const s = useS()
  const sezon = aktifSezon(s.veri)
  const [kayitlar, setKayitlar] = useState<TaahhutnameKayit[] | null>(null)
  const [hata, setHata] = useState('')
  const [eksik, setEksik] = useState(false)
  const oku = () => taahhutnameListele(sezon.id).then((l) => { setKayitlar(l); setHata('') }).catch((e) => setHata(hataYaz(e)))
  useEffect(() => { void oku() }, [sezon.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (hata) return <div className="blok etk">{hata} <button className="giris-link" onClick={() => void oku()}>Tekrar dene</button></div>
  if (!kayitlar) return <div className="etk">Yükleniyor…</div>

  const uyeler = s.veri.uyeler.filter((u) => !mezunMu(u) && !u.ayrildi && birimde(u)).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'))
  const kayit = (u: Uye) => kayitlar.find((k) => k.uye_id === u.id)
  const tamam = (u: Uye) => kayit(u)?.durum === 'onayli' && !aydinlatmaGerek(u)
  const liste = eksik ? uyeler.filter((u) => !tamam(u)) : uyeler
  const imzali = uyeler.filter((u) => kayit(u)?.durum === 'onayli').length
  const bekleyen = uyeler.filter((u) => kayit(u)?.durum === 'bekliyor').length
  return (
    <div style={{ maxWidth: 980 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
        <span style={{ flex: 1, minWidth: 220 }}><b>{imzali} / {uyeler.length}</b> <span>taahhütname onaylı</span>{bekleyen > 0 && <span className="etk">{` · ${bekleyen} onay bekliyor`}</span>}</span>
        <label style={{ display: 'flex', gap: 7, alignItems: 'center', fontSize: 13 }}><input type="checkbox" checked={eksik} onChange={(e) => setEksik(e.target.checked)} /><span>Yalnız tamamlamayanlar</span></label>
        <button className="btn ince kucuk" onClick={() => s.git({ sayfa: 'arsiv', sekme: 'taahhutname' })}><I n="file-check" s={13} /> Belgeler</button>
      </div>
      <div className="onay-liste">
        {liste.map((u) => {
          const k = kayit(u), r = guncelRiza(u)
          const [ad, renk] = k ? DURUM[k.durum] : ['İmzalamadı', '#6B7280']
          return (
            <div key={u.id} className="onay-satir">
              <div className="onay-kisi"><b>{u.ad}</b><BirimRozet b={u.birim} /></div>
              <div><span className="etk">Taahhütname</span><Rozet c={renk}>{ad}</Rozet></div>
              <div><span className="etk">Aydınlatma metni</span><span>{aydinlatmaGerek(u) ? 'Henüz okumadı' : 'Okudu'}</span></div>
              {RIZALAR.map((x) => <div key={x.k}><span className="etk">{x.kisa}</span><span>{r[x.k] ? 'İzin verdi' : k?.veri?.izinler || u.siteProfil?.[x.alan] === false ? 'İzin vermedi' : 'Henüz sorulmadı'}</span></div>)}
            </div>
          )
        })}
      </div>
      {!liste.length && <div className="bos">Herkes tamamladı.</div>}
      <p className="etk" style={{ marginTop: 12, lineHeight: 1.5 }}>İzinler isteğe bağlıdır ve şu anki hâlini gösterir. “İzin vermedi” geçerli bir cevaptır, üyeyi izin vermeye zorlama. İzni olmayanın adını ve fotoğrafını sitede ya da sosyal medyada paylaşma.</p>
    </div>
  )
}
