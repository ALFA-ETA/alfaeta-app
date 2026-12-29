// Üye Kartları: birim birim sade kartlar (fotoğraf, isim, görev). Karta basınca ya da fareyle üstüne gelince yanında
// bölüm, tanıtım, takım geçmişi ve bağlantıların olduğu ayrıntı kartı açılır (telefonda alttan gelir). Takım web sitesi (alfaeta-web) aynı kayıttan aynı düzenle gösterir;
// kart sitede yalnızca üye kendisi açarsa (siteProfil.gorunsun === true) görünür.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { aktifSezon, birim, mezunMu, type BirimId, type Uye } from '../data/demo'
import { GTU_FAKULTELER } from '../data/gtu'
import { useS } from '../store'
import { Anahtar, basHarf, DepoImg, disAc, I, Pencere, Secici, Sekme, Ust } from '../ui'
import { resimYukle } from '../depo'
import { baglantiListesi, GitHubIkon, githubTemizle, LinkedInIkon, linkedinTemizle, webTemizle } from '../baglanti'
import GorselKirp from '../GorselKirp'
import { takimGecmisi } from './Ekip'

const BIRIM_SIRA: BirimId[] = ['genel', 'elektronik', 'mekanik', 'kompozit', 'sosyal']
const grubu = (u: Uye): BirimId => (u.rol === 'ana' ? 'genel' : u.birim)
const grupAdi = (b: BirimId) => (b === 'genel' ? 'Yönetim' : birim(b).kisa)
const gorevi = (u: Uye) => (u.rol === 'ana' ? 'Takım Kaptanı' : u.birim === 'genel' ? 'Yönetim' : u.rol === 'kaptan' ? `${birim(u.birim).kisa} Kaptanı` : birim(u.birim).kisa)

// Fare fotoğrafların üstünden geçip giderken kartlar yanıp sönmesin
const ACMA_GECIKMESI = 120, KAPATMA_GECIKMESI = 180, KENAR = 12
const DAR_EKRAN = '(max-width: 760px)'
/** sabit: tıklanarak açıldı, fare uzaklaşınca kapanmaz */
type AcikKart = { id: string; dugme: HTMLButtonElement; sabit: boolean }

function KartFoto({ u }: { u: Uye }) {
  const foto = u.siteProfil?.foto || u.foto
  return (
    <span className="uye-kart-foto" style={{ ['--c' as string]: birim(grubu(u)).renk }}>
      <span translate="no" aria-hidden>{basHarf(u.ad)}</span>
      {foto && <DepoImg src={foto} alt="" />}
    </span>
  )
}

function UyeKart({ u, acik, bas, geldi, gitti, fotoYukle }: { u: Uye; acik: boolean; fotoYukle?: (f?: File) => void; bas: (d: HTMLButtonElement) => void; geldi: (d: HTMLButtonElement) => void; gitti: () => void }) {
  return (
    <div className="uye-kart-kutu">
      <button type="button" className={`uye-kart ${acik ? 'acik' : ''}`} aria-haspopup="dialog" aria-expanded={acik} onClick={(e) => bas(e.currentTarget)}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') geldi(e.currentTarget) }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') gitti() }}>
        <span className="uye-kart-gorsel"><KartFoto u={u} /><i aria-hidden><I n="id-card" s={18} /></i></span>
        <b translate="no">{u.ad}</b>
        <span>{gorevi(u)}</span>
      </button>
      {fotoYukle && (
        <label className="uye-kart-yukle" title="Kart fotoğrafı yükle"><I n="camera" s={15} />
          <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Kart fotoğrafı yükle" onChange={(e) => { fotoYukle(e.target.files?.[0]); e.target.value = '' }} />
        </label>
      )}
    </div>
  )
}

function gorselOku(f: File | undefined, ac: (dataUrl: string) => void, hata: (m: string) => void) {
  if (!f) return
  const r = new FileReader()
  r.onload = () => ac(String(r.result))
  r.onerror = () => hata('Görsel açılamadı, JPG veya PNG dene')
  r.readAsDataURL(f)
}

export default function UyeKartlari() {
  const s = useS()
  const [ara, setAra] = useState('')
  const [suz, setSuz] = useState<'hepsi' | BirimId>('hepsi')
  const [acik, setAcik] = useState<AcikKart | null>(null)
  const bekleyen = useRef<number | undefined>(undefined)
  useEffect(() => () => clearTimeout(bekleyen.current), [])
  const kapat = () => { clearTimeout(bekleyen.current); setAcik(null) }
  const bas = (id: string, dugme: HTMLButtonElement) => {
    clearTimeout(bekleyen.current)
    setAcik((a) => (a?.id === id && a.sabit ? null : { id, dugme, sabit: true }))
  }
  const geldi = (id: string, dugme: HTMLButtonElement) => {
    if (matchMedia(DAR_EKRAN).matches) return // alttan açılan kart yalnız basınca gelir
    clearTimeout(bekleyen.current)
    bekleyen.current = window.setTimeout(() => setAcik((a) => (a?.sabit ? a : { id, dugme, sabit: false })), ACMA_GECIKMESI)
  }
  const gitti = () => {
    clearTimeout(bekleyen.current)
    bekleyen.current = window.setTimeout(() => setAcik((a) => (a?.sabit ? a : null)), KAPATMA_GECIKMESI)
  }
  const [duzenle, setDuzenle] = useState(false)
  const [yukle, setYukle] = useState<{ uye: Uye; kaynak: string } | null>(null)
  // Kaptan, üyenin yalnız kart fotoğrafını değiştirebilir (veritabanında da böyle: 0014_uye_karti.sql)
  const fotoKaydet = async (dataUrl: string) => {
    const uye = yukle!.uye
    try {
      const foto = await resimYukle(dataUrl, 'uye-karti', `profil/${uye.id}`)
      s.guncelle((v) => ({ ...v, uyeler: v.uyeler.map((x) => (x.id === uye.id ? { ...x, siteProfil: { ...x.siteProfil, foto } } : x)) }))
      s.kaydet('uye', 'Üyenin kart fotoğrafını yükledi', uye.ad)
      s.tost('Kart fotoğrafı güncellendi')
    } catch (er) { s.tost(er instanceof Error ? er.message : String(er)) }
  }
  const k = ara.trim().toLocaleLowerCase('tr')
  const sira = { ana: 0, kaptan: 1, uye: 2 } as Record<string, number>
  const aktif = s.veri.uyeler.filter((u) => !u.ayrildi && !u.donduruldu && !mezunMu(u))
  const liste = aktif
    .filter((u) => (suz === 'hepsi' || grubu(u) === suz) && (!k || `${u.ad} ${u.okul?.bolum ?? ''}`.toLocaleLowerCase('tr').includes(k)))
    .sort((a, b) => (sira[a.rol] ?? 2) - (sira[b.rol] ?? 2) || a.ad.localeCompare(b.ad, 'tr'))
  const secili = acik ? aktif.find((u) => u.id === acik.id) : undefined
  return (
    <>
      <Ust baslik="Üye Kartları" alt={`${aktif.length} üye · ${aktif.filter((u) => u.siteProfil?.gorunsun === true).length} kart sitede yayında`}>
        <button type="button" className="btn uye-kart-duzenle sag" onClick={() => setDuzenle(true)}><I n="pencil" s={14} /> Kartımı düzenle</button>
      </Ust>
      <div className="icerik">
        <div className="uye-kart-bas">
          <Sekme<'hepsi' | BirimId> deger={suz} degis={setSuz} secenek={[['hepsi', 'Tümü'], ...BIRIM_SIRA.map((b): [BirimId, string] => [b, grupAdi(b)])]} />
          <div className="yazma uye-kart-ara"><I n="search" s={14} c="var(--soluk)" /><input placeholder="İsim ya da bölüm ara" value={ara} onChange={(e) => setAra(e.target.value)} /></div>
        </div>
        {BIRIM_SIRA.map((b) => {
          const uyeler = liste.filter((u) => grubu(u) === b)
          return uyeler.length > 0 && (
            <section key={b} className="uye-kart-grup">
              <h2>{grupAdi(b)}</h2>
              <div className="uye-kartlar">{uyeler.map((u) => <UyeKart key={u.id} u={u} acik={acik?.id === u.id} bas={(d) => bas(u.id, d)} geldi={(d) => geldi(u.id, d)} gitti={gitti}
                fotoYukle={s.kaptan && u.id !== s.ben?.id ? (f) => { kapat(); gorselOku(f, (kaynak) => setYukle({ uye: u, kaynak }), s.tost) } : undefined} />)}</div>
            </section>
          )
        })}
        {!liste.length && <div className="bos">Sonuç yok</div>}
      </div>
      {acik && secili && !duzenle && <KartAyrinti key={secili.id} u={secili} acik={acik} kapat={kapat} geldi={() => clearTimeout(bekleyen.current)} gitti={gitti} duzenle={secili.id === s.ben?.id ? () => { kapat(); setDuzenle(true) } : undefined} />}
      {yukle && <GorselKirp kaynak={yukle.kaynak} tur="kart" kapat={() => setYukle(null)} uygula={fotoKaydet} />}
      {duzenle && <KartDuzenle kapat={() => setDuzenle(false)} />}
    </>
  )
}

/** Kartın yazılı kısmı; ayrıntı kartı ile düzenlemedeki önizleme aynı içeriği gösterir. hepsi: gizlenen bağlantılar da görünür */
function KartIcerik({ u, hepsi }: { u: Uye; hepsi: boolean }) {
  const { veri } = useS()
  const bio = u.siteProfil?.bio || u.bio
  const bagAcik = hepsi || u.baglantilar?.uygulamadaGoster !== false
  const baglar = bagAcik ? baglantiListesi(u.baglantilar) : []
  const eposta = bagAcik ? u.siteProfil?.eposta : undefined
  const kayitli = takimGecmisi(veri, u).sort((a, b) => a.sezon.localeCompare(b.sezon))
  const gecmis = kayitli.length ? kayitli : [{ sezon: aktifSezon(veri).ad, birim: u.birim === 'genel' ? 'Genel' : birim(u.birim).kisa, rol: u.rol === 'uye' ? 'Üye' : gorevi(u) }]
  return (
    <>
      <h2 translate="no">{u.ad}</h2>
      <div className="uk-gorev">{gorevi(u)}</div>
      {u.okul?.bolum && <div className="uk-soluk">{u.okul.bolum}</div>}
      {bio && <p className="uk-bio" translate="no">{bio}</p>}
      <div className="uk-katilis">{`Takıma katılış: ${u.katilis}`}</div>
      <div className="uk-bolum">
        <b>Takımdaki ilerleyişi</b>
        {gecmis.map((g, i) => (
          <div key={i} className="uk-gecmis">
            <span className="uk-soluk">{g.sezon}</span>
            <span><span>{g.rol}</span>{g.birim !== 'Genel' && !g.rol.includes(g.birim) && <>, <span>{g.birim}</span></>}</span>
          </div>
        ))}
      </div>
      {(baglar.length > 0 || eposta) && (
        <div className="uk-bolum uk-baglar">
          {eposta && <button type="button" onClick={() => void disAc(`mailto:${eposta}`)}><I n="mail" s={17} /><span translate="no">{eposta}</span></button>}
          {baglar.map((x) => (
            <button key={x.tur} type="button" title={x.url} onClick={() => void disAc(x.url)}>
              {x.tur === 'linkedin' ? <LinkedInIkon s={17} /> : x.tur === 'github' ? <GitHubIkon s={17} /> : <I n="globe" s={16} />}<span>{x.ad}</span>
            </button>
          ))}
        </div>
      )}
    </>
  )
}

function KartAyrinti({ u, acik, kapat, geldi, gitti, duzenle }: { u: Uye; acik: AcikKart; kapat: () => void; geldi: () => void; gitti: () => void; duzenle?: () => void }) {
  const kart = useRef<HTMLDivElement>(null)
  const { dugme, sabit } = acik
  const kapatRef = useRef(kapat)
  useEffect(() => { kapatRef.current = kapat })

  // Fotoğrafın sağına, sığmazsa soluna; dar ekranda yeri CSS belirler (alttan açılır)
  const yerlestir = useCallback(() => {
    const k = kart.current
    if (!k || matchMedia(DAR_EKRAN).matches) return
    const f = (dugme.querySelector('.uye-kart-gorsel') ?? dugme).getBoundingClientRect()
    if (f.bottom < 0 || f.top > innerHeight) { kapatRef.current(); return }
    const sagda = f.right + k.offsetWidth + KENAR <= innerWidth
    k.style.setProperty('--sol', `${sagda ? f.right : Math.max(KENAR, f.left - k.offsetWidth)}px`)
    k.style.setProperty('--ust', `${Math.max(KENAR, Math.min(f.top, innerHeight - k.offsetHeight - KENAR))}px`)
  }, [dugme])
  useLayoutEffect(yerlestir, [yerlestir])
  useEffect(() => { if (sabit) kart.current?.focus({ preventScroll: true }) }, [sabit])
  useEffect(() => {
    const icinde = (e: Event) => e.target instanceof Node && !!kart.current?.contains(e.target)
    const tus = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (icinde(e)) dugme.focus({ preventScroll: true })
      kapatRef.current()
    }
    const disari = (e: PointerEvent) => { if (!icinde(e) && !(e.target instanceof Node && dugme.contains(e.target))) kapatRef.current() }
    const kay = (e: Event) => { if (!icinde(e)) yerlestir() }
    addEventListener('keydown', tus); addEventListener('pointerdown', disari); addEventListener('scroll', kay, true); addEventListener('resize', yerlestir)
    return () => { removeEventListener('keydown', tus); removeEventListener('pointerdown', disari); removeEventListener('scroll', kay, true); removeEventListener('resize', yerlestir) }
  }, [dugme, yerlestir])

  return (
    <>
      <div className="uk-perde" onClick={kapat} />
      <div ref={kart} className="uk-kart" role="dialog" aria-label={u.ad} tabIndex={-1}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') geldi() }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') gitti() }}>
        <button type="button" className="ikon-btn uk-kapat" onClick={kapat} aria-label="Kapat"><I n="x" s={17} /></button>
        <KartIcerik u={u} hepsi={!!duzenle} />
        {duzenle && <button type="button" className="btn ince" style={{ width: '100%', marginTop: 16 }} onClick={duzenle}><I n="pencil" s={13} /> Kartımı düzenle</button>}
      </div>
    </>
  )
}

function KartDuzenle({ kapat }: { kapat: () => void }) {
  const s = useS()
  const u = s.ben!
  const b = u.baglantilar ?? {}
  const sp = u.siteProfil ?? {}
  const [linkedin, setLinkedin] = useState(b.linkedin ?? '')
  const [github, setGithub] = useState(b.github ?? '')
  const [web, setWeb] = useState(b.web ?? '')
  const [eposta, setEposta] = useState(sp.eposta ?? '')
  const [bio, setBio] = useState(sp.bio ?? '')
  const [hata, setHata] = useState('')
  const [kirp, setKirp] = useState<string | null>(null)

  // Yükleme gibi beklemeli işlerden sonra eski kopyanın üstüne yazmamak için her değişiklik güncel kayıttan türetilir
  const guncelle = (f: (x: Uye) => Partial<Uye>) => s.guncelle((v) => ({ ...v, uyeler: v.uyeler.map((x) => (x.id === u.id ? { ...x, ...f(x) } : x)) }))
  const siteGuncelle = (p: NonNullable<Uye['siteProfil']>) => guncelle((x) => ({ siteProfil: { ...x.siteProfil, ...p } }))
  const bagGuncelle = (p: NonNullable<Uye['baglantilar']>) => guncelle((x) => ({ baglantilar: { ...x.baglantilar, ...p } }))

  const kaydet = () => {
    const li = linkedinTemizle(linkedin), gh = githubTemizle(github), wb = webTemizle(web), ep = eposta.trim()
    if (li === null) { setHata('Geçerli bir LinkedIn profil linki veya kullanıcı adı gir (ör. linkedin.com/in/ad-soyad).'); return }
    if (gh === null) { setHata('Geçerli bir GitHub profil linki veya kullanıcı adı gir (ör. github.com/kullanici).'); return }
    if (wb === null) { setHata('Geçerli bir web sitesi adresi gir (ör. https://ornek.com).'); return }
    if (ep && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ep)) { setHata('Geçerli bir e-posta adresi gir.'); return }
    guncelle((x) => ({
      baglantilar: { ...x.baglantilar, linkedin: li || undefined, github: gh || undefined, web: wb || undefined },
      siteProfil: { ...x.siteProfil, bio: bio.trim() || undefined, eposta: ep || undefined },
    }))
    s.tost('Üye kartın güncellendi')
    kapat()
  }
  const fotoSec = (f?: File) => gorselOku(f, setKirp, s.tost)
  const fotoUygula = async (dataUrl: string) => {
    try {
      siteGuncelle({ foto: await resimYukle(dataUrl, 'uye-karti', `profil/${u.id}`) })
      s.tost('Kart fotoğrafın güncellendi')
    } catch (er) { s.tost(er instanceof Error ? er.message : String(er)) }
  }
  const fakulte = GTU_FAKULTELER.find((x) => x.ad === u.okul?.fakulte)
  const yaz = (f: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => { f(e.target.value); setHata('') }

  // Önizleme yazılanları kaydetmeden gösterir; geçersiz bağlantı önizlemede görünmez
  const onizleme: Uye = {
    ...u,
    siteProfil: { ...sp, bio: bio.trim() || undefined, eposta: eposta.trim() || undefined },
    baglantilar: { ...b, linkedin: linkedinTemizle(linkedin) || undefined, github: githubTemizle(github) || undefined, web: webTemizle(web) || undefined },
  }

  // Kırpma açıkken bu pencere çizilmez: Esc yalnız kırpmayı kapatır, yazılanlar kaybolmaz
  if (kirp) return <GorselKirp kaynak={kirp} tur="kart" kapat={() => setKirp(null)} uygula={fotoUygula} />
  return (
    <Pencere kapat={kapat} genislik={900}>
      <h2>Kartımı düzenle</h2>
      <div className="uk-duzen">
        <div className="uk-onizleme">
          <KartFoto u={u} />
          <div className="uk-dugmeler">
            <label className="btn ince kucuk tiklanabilir"><I n="camera" s={13} /> Fotoğraf seç
              <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { fotoSec(e.target.files?.[0]); e.target.value = '' }} />
            </label>
            {sp.foto && <button type="button" className="btn ince kucuk" onClick={() => siteGuncelle({ foto: undefined })}>Profil fotoğrafımı kullan</button>}
          </div>
          <div className="etk" style={{ marginTop: 8 }}>Açık ve düz bir arka planın önünde, omuzdan yukarısı görünen bir fotoğraf en iyi durur. Arka planı silinmiş PNG de olur.</div>
          <div className="uk-onizleme-ic"><KartIcerik u={onizleme} hepsi /></div>
        </div>
        <div className="uk-form">
          <div className="form-satir"><label>Okuduğun bölüm</label>
            <div className="uk-dugmeler" style={{ marginTop: 0 }}>
              <Secici<string> genislik={240} yer="Fakülte seç" deger={u.okul?.fakulte} degis={(f) => guncelle((x) => ({ okul: { fakulte: f, bolum: x.okul?.fakulte === f ? x.okul.bolum : '' } }))} secenekler={GTU_FAKULTELER.map((x) => ({ id: x.ad, ad: x.ad }))} />
              <Secici<string> genislik={260} disabled={!fakulte} yer={fakulte ? 'Bölüm seç' : 'Önce fakülteyi seç'} deger={u.okul?.bolum || undefined} degis={(d) => guncelle(() => ({ okul: { fakulte: fakulte!.ad, bolum: d } }))} secenekler={(fakulte?.bolumler ?? []).map((d) => ({ id: d, ad: d }))} />
            </div>
          </div>
          <div className="form-satir"><label htmlFor="uk-bio">Kısa tanıtım</label>
            <textarea id="uk-bio" className="alan" style={{ minHeight: 54 }} maxLength={240} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Boş bırakırsan Profilim'deki Hakkımda yazısı kullanılır…" />
          </div>
          <div className="uk-alanlar">
            <div className="form-satir"><label htmlFor="uk-li"><LinkedInIkon s={16} /> LinkedIn</label><input id="uk-li" className="alan" value={linkedin} onChange={yaz(setLinkedin)} placeholder="linkedin.com/in/kullanici-adi" /></div>
            <div className="form-satir"><label htmlFor="uk-gh"><GitHubIkon s={16} /> GitHub</label><input id="uk-gh" className="alan" value={github} onChange={yaz(setGithub)} placeholder="github.com/kullanici-adi" /></div>
            <div className="form-satir"><label htmlFor="uk-web"><I n="globe" s={15} /> Kişisel site</label><input id="uk-web" className="alan" value={web} onChange={yaz(setWeb)} placeholder="https://ornek.com" /></div>
            <div className="form-satir"><label htmlFor="uk-ep"><I n="mail" s={15} /> İletişim maili (isteğe bağlı)</label><input id="uk-ep" type="email" className="alan" value={eposta} onChange={yaz(setEposta)} placeholder="Boşsa kimse görmez" />
              {!eposta && u.mail && <button type="button" className="uk-mail" onClick={() => setEposta(u.mail!)}>Okul mailimi yaz</button>}</div>
          </div>
          <div className="satir">
            <div style={{ flex: 1 }}>
              <b style={{ fontWeight: 550 }}>Takım web sitesinde yayınla</b>
              <div className="etk">Açarsan adın, birimin, alanların, bölümün, tanıtım yazın, yazdıysan iletişim mailin, takıma katıldığın yıl, sezon sezon görevlerin ve bağlantıların herkese açık olur. Fotoğrafın için alttaki izin ayrıca gerekir. Kapatınca siteden kalkar.</div>
            </div>
            <Anahtar acik={sp.gorunsun === true} degis={(v) => { siteGuncelle({ gorunsun: v }); s.tost(v ? 'Kartın sitede yayınlanacak' : 'Kartın siteden kaldırılacak') }} />
          </div>
          <div className="satir">
            <div style={{ flex: 1 }}>
              <b style={{ fontWeight: 550 }}>Fotoğrafım sitede görünsün</b>
              <div className="etk">Kapalıyken sitede fotoğrafının yerinde adının baş harfleri görünür. Kart fotoğrafını kaptanın da yükleyebilir.</div>
            </div>
            <Anahtar acik={sp.fotoIzin === true} degis={(v) => siteGuncelle({ fotoIzin: v })} />
          </div>
          <div className="satir">
            <div style={{ flex: 1 }}>
              <b style={{ fontWeight: 550 }}>Fotoğraf ve videolarım sosyal medyada paylaşılabilir</b>
              <div className="etk">Takımın ve kulübün hesapları için. Kapatırsan yeni paylaşım yapılmaz, eskilerin kaldırılmasını kaptanından isteyebilirsin.</div>
            </div>
            <Anahtar acik={sp.sosyalIzin === true} degis={(v) => siteGuncelle({ sosyalIzin: v })} />
          </div>
          <div className="satir"><div style={{ flex: 1 }}>Bağlantılarımı web sitesinde göster</div><Anahtar acik={b.sitedeGoster !== false} degis={(v) => bagGuncelle({ sitedeGoster: v })} /></div>
          <div className="satir"><div style={{ flex: 1 }}>Bağlantılarımı takım içinde göster</div><Anahtar acik={b.uygulamadaGoster !== false} degis={(v) => bagGuncelle({ uygulamadaGoster: v })} /></div>
          <div className="etk" style={{ marginTop: 8 }}>Adını Ayarlar &gt; Hesabım'dan değiştirirsin. Birimini ve alanlarını kaptanın düzenler.</div>
          {hata && <div role="alert" className="uk-hata">{hata}</div>}
          <div className="uk-dugmeler" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn ince" onClick={kapat}>İptal</button>
            <button type="button" className="btn" onClick={kaydet}>Kaydet</button>
          </div>
        </div>
      </div>
    </Pencere>
  )
}
