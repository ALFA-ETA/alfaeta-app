// Üye Kartları: her üyenin fotoğraf, isim, birim, bölüm ve bağlantılarından oluşan kartı.
// Takım web sitesi aynı kayıttan okur; kart sitede yalnızca üye kendisi açarsa (siteProfil.gorunsun === true) görünür.
import { useState, type ReactNode } from 'react'
import { aktifSezon, birim, KADRO_ROL, mezunMu, type BirimId, type DemoVeri, type Uye } from '../data/demo'
import { GTU_FAKULTELER } from '../data/gtu'
import { useS } from '../store'
import { Anahtar, basHarf, DepoImg, disAc, I, Secici, Sekme, Ust } from '../ui'
import { resimYukle } from '../depo'
import { baglantiListesi, GitHubIkon, githubTemizle, LinkedInIkon, linkedinTemizle, webTemizle } from '../baglanti'
import GorselKirp from '../GorselKirp'

const unvan = (u: Uye) => (u.rol === 'ana' ? 'Takım Kaptanı' : u.birim === 'genel' ? 'Genel' : u.rol === 'kaptan' ? `${birim(u.birim).ad} · Kaptan` : birim(u.birim).ad)

/** Takımdaki yolu, yeniden eskiye: bu sezonki görevi, geçmiş sezon kadroları ve kayıtlı geçmişi. Sitedeki kartla aynı kaynaklar */
export function takimYolu(v: DemoVeri, u: Uye): { sezon: string; birim: string; rol: string }[] {
  const simdi = { sezon: aktifSezon(v).ad, birim: birim(u.birim).kisa, rol: u.rol === 'ana' ? 'Takım Kaptanı' : u.rol === 'kaptan' ? 'Birim Kaptanı' : 'Üye' }
  const kadro = v.sezonlar.filter((z) => !z.aktif).flatMap((z) => (z.kadro ?? []).filter((k) => k.uye === u.id).map((k) => ({ sezon: z.ad, birim: birim(k.birim).kisa, rol: k.gorev || KADRO_ROL[k.rol] })))
  const kayitli = (u.gecmis ?? []).filter((g) => g.sezon !== simdi.sezon && !kadro.some((k) => k.sezon === g.sezon))
  return [simdi, ...[...kadro, ...kayitli].sort((a, b) => b.sezon.localeCompare(a.sezon))]
}

const epostaGecerli = (m: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)

export function UyeKart({ u, baglanti = true, yol, fotoDugme }: { u: Uye; baglanti?: boolean; yol?: ReturnType<typeof takimYolu>; fotoDugme?: ReactNode }) {
  const foto = u.siteProfil?.foto || u.foto
  const bio = u.siteProfil?.bio || u.bio
  const liste = baglanti ? baglantiListesi(u.baglantilar) : []
  return (
    <article className="uye-kart" style={{ ['--c' as string]: u.rol === 'ana' ? '#E0313B' : birim(u.birim).renk }}>
      <div className="uye-kart-foto">
        <span translate="no">{basHarf(u.ad)}</span>
        {foto && <DepoImg src={foto} alt={u.ad} />}
        {fotoDugme}
      </div>
      <div className="uye-kart-ic">
        <b className="uye-kart-ad" translate="no">{u.ad}</b>
        <div className="uye-kart-birim">{unvan(u)}</div>
        {u.okul?.bolum && <div className="etk">{u.okul.bolum}</div>}
        {bio && <p className="uye-kart-bio" translate="no">{bio}</p>}
        {yol && (
          <>
            <div className="etk" style={{ marginTop: 6 }}>Takıma katılış: {u.katilis}</div>
            <ul className="uye-kart-yol">{yol.map((y, i) => <li key={i}><span>{y.sezon}</span>{y.rol}{y.birim !== 'Genel' && ` · ${y.birim}`}</li>)}</ul>
          </>
        )}
        {(liste.length > 0 || (baglanti && u.siteProfil?.eposta)) && (
          <div className="uye-kart-bag">
            {u.siteProfil?.eposta && <button type="button" title={`E-posta: ${u.siteProfil.eposta}`} aria-label={`${u.ad}, E-posta`} onClick={() => void disAc(`mailto:${u.siteProfil!.eposta}`)}><I n="mail" s={21} /></button>}
            {liste.map((x) => (
              <button key={x.tur} type="button" title={`${x.ad}: ${x.etiket}`} aria-label={`${u.ad}, ${x.ad}`} onClick={() => void disAc(x.url)}>
                {x.tur === 'linkedin' ? <LinkedInIkon s={22} /> : x.tur === 'github' ? <GitHubIkon s={22} /> : <I n="globe" s={20} />}
              </button>
            ))}
          </div>
        )}
      </div>
    </article>
  )
}

export default function UyeKartlari() {
  const s = useS()
  const [ara, setAra] = useState('')
  const [yukle, setYukle] = useState<{ uye: Uye; kaynak: string } | null>(null)
  const [suz, setSuz] = useState<'hepsi' | BirimId>('hepsi')
  const k = ara.trim().toLocaleLowerCase('tr')
  const sira = { ana: 0, kaptan: 1, uye: 2 } as Record<string, number>
  const aktif = s.veri.uyeler.filter((u) => !u.ayrildi && !u.donduruldu && !mezunMu(u))
  const liste = aktif
    .filter((u) => (suz === 'hepsi' || u.birim === suz) && (!k || `${u.ad} ${u.okul?.bolum ?? ''}`.toLocaleLowerCase('tr').includes(k)))
    .sort((a, b) => (sira[a.rol] ?? 2) - (sira[b.rol] ?? 2) || a.ad.localeCompare(b.ad, 'tr'))
  const fotoAc = (uye: Uye, f?: File) => gorselOku(f, (kaynak) => setYukle({ uye, kaynak }), s.tost)
  const fotoKaydet = async (dataUrl: string) => {
    const uye = yukle!.uye
    try {
      const foto = await resimYukle(dataUrl, 'uye-karti', `profil/${uye.id}`)
      s.guncelle((v) => ({ ...v, uyeler: v.uyeler.map((x) => (x.id === uye.id ? { ...x, siteProfil: { ...x.siteProfil, foto } } : x)) }))
      s.kaydet('uye', 'Üyenin kart fotoğrafını yükledi', uye.ad)
      s.tost(`${uye.ad} için kart fotoğrafı güncellendi`)
    } catch (er) { s.tost(er instanceof Error ? er.message : String(er)) }
  }
  return (
    <>
      <Ust baslik="Üye Kartları" alt="Kartını düzenle, istersen sitede yayınla" />
      <div className="icerik">
        <KartDuzenle key={s.ben!.id} />
        <div className="uye-kart-bas">
          <h3>Takım</h3>
          <Sekme<'hepsi' | BirimId> deger={suz} degis={setSuz} secenek={[['hepsi', 'Tümü'], ...(['elektronik', 'mekanik', 'kompozit', 'sosyal'] as BirimId[]).map((b): [BirimId, string] => [b, birim(b).kisa])]} />
          <div className="yazma uye-kart-ara"><I n="search" s={14} c="var(--soluk)" /><input placeholder="İsim ya da bölüm ara" value={ara} onChange={(e) => setAra(e.target.value)} /></div>
        </div>
        <div className="uye-kartlar">{liste.map((u) => <UyeKart key={u.id} u={u} baglanti={u.baglantilar?.uygulamadaGoster !== false}
          fotoDugme={s.kaptan && u.id !== s.ben!.id && (
            <label className="uye-kart-yukle" title="Kart fotoğrafı yükle"><I n="camera" s={15} />
              <input type="file" accept="image/jpeg,image/png,image/webp" aria-label={`${u.ad} için kart fotoğrafı yükle`} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} onChange={(e) => { fotoAc(u, e.target.files?.[0]); e.target.value = '' }} />
            </label>
          )} />)}</div>
        {yukle && <GorselKirp kaynak={yukle.kaynak} tur="foto" kapat={() => setYukle(null)} uygula={fotoKaydet} />}
        {!liste.length && <div className="bos">Sonuç yok</div>}
      </div>
    </>
  )
}

function gorselOku(f: File | undefined, ac: (dataUrl: string) => void, hata: (m: string) => void) {
  if (!f) return
  const r = new FileReader()
  r.onload = () => ac(String(r.result))
  r.onerror = () => hata('Görsel açılamadı, JPG veya PNG dene')
  r.readAsDataURL(f)
}

function KartDuzenle() {
  const s = useS()
  const u = s.ben!
  const b = u.baglantilar ?? {}
  const sp = u.siteProfil ?? {}
  const [linkedin, setLinkedin] = useState(b.linkedin ?? '')
  const [github, setGithub] = useState(b.github ?? '')
  const [web, setWeb] = useState(b.web ?? '')
  const [bio, setBio] = useState(sp.bio ?? '')
  const [eposta, setEposta] = useState(sp.eposta ?? '')
  const [hata, setHata] = useState('')
  const [kirp, setKirp] = useState<string | null>(null)

  // Yükleme gibi beklemeli işlerden sonra eski kopyanın üstüne yazmamak için her değişiklik güncel kayıttan türetilir
  const guncelle = (f: (x: Uye) => Partial<Uye>) => s.guncelle((v) => ({ ...v, uyeler: v.uyeler.map((x) => (x.id === u.id ? { ...x, ...f(x) } : x)) }))
  const siteGuncelle = (p: NonNullable<Uye['siteProfil']>) => guncelle((x) => ({ siteProfil: { ...x.siteProfil, ...p } }))
  const bagGuncelle = (p: NonNullable<Uye['baglantilar']>) => guncelle((x) => ({ baglantilar: { ...x.baglantilar, ...p } }))

  const kaydet = () => {
    const li = linkedinTemizle(linkedin), gh = githubTemizle(github), wb = webTemizle(web)
    if (li === null) { setHata('Geçerli bir LinkedIn profil linki veya kullanıcı adı gir (ör. linkedin.com/in/ad-soyad).'); return }
    if (gh === null) { setHata('Geçerli bir GitHub profil linki veya kullanıcı adı gir (ör. github.com/kullanici).'); return }
    if (wb === null) { setHata('Geçerli bir web sitesi adresi gir (ör. https://ornek.com).'); return }
    const ep = eposta.trim().toLowerCase()
    if (ep && !epostaGecerli(ep)) { setHata('Geçerli bir e-posta adresi gir'); return }
    setHata(''); setEposta(ep); setLinkedin(li); setGithub(gh); setWeb(wb)
    guncelle((x) => ({ siteProfil: { ...x.siteProfil, eposta: ep || undefined }, baglantilar: { ...x.baglantilar, linkedin: li || undefined, github: gh || undefined, web: wb || undefined } }))
    s.tost('İletişim bilgilerin güncellendi')
  }
  const fotoSec = (f?: File) => gorselOku(f, setKirp, s.tost)
  const fotoUygula = async (dataUrl: string) => {
    try {
      siteGuncelle({ foto: await resimYukle(dataUrl, 'uye-karti', `profil/${u.id}`) })
      s.tost('Kart fotoğrafın güncellendi')
    } catch (er) { s.tost(er instanceof Error ? er.message : String(er)) }
  }
  const fakulte = GTU_FAKULTELER.find((x) => x.ad === u.okul?.fakulte)
  const degisti = linkedin !== (b.linkedin ?? '') || github !== (b.github ?? '') || web !== (b.web ?? '') || eposta !== (sp.eposta ?? '')

  return (
    <section className="uye-kart-duzen">
      <div className="uye-kart-on">
        <UyeKart u={u} yol={takimYolu(s.veri, u)} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          <label className="btn ince kucuk tiklanabilir"><I n="camera" s={13} /> Fotoğraf seç
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { fotoSec(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          {sp.foto && <button type="button" className="btn ince kucuk" onClick={() => siteGuncelle({ foto: undefined })}>Profil fotoğrafımı kullan</button>}
        </div>
      </div>
      <div className="uye-kart-form">
        <h3>Senin kartın</h3>
        <div className="satir">
          <div style={{ flex: 1 }}>
            <b style={{ fontWeight: 550 }}>Takım web sitesinde yayınla</b>
            <div className="etk">Açarsan fotoğrafın, adın, birimin, alanların, bölümün, tanıtım yazın, aşağıya yazdığın e-posta ve bağlantıların, takıma katıldığın yıl ve sezon sezon görevlerin herkese açık olur. Kart fotoğrafını kaptanın da yükleyebilir. Kapatınca siteden kalkar.</div>
          </div>
          <Anahtar acik={sp.gorunsun === true} degis={(v) => { siteGuncelle({ gorunsun: v }); s.tost(v ? 'Kartın sitede yayınlanacak' : 'Kartın siteden kaldırılacak') }} />
        </div>
        <div className="form-satir"><label>Okuduğun bölüm</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Secici<string> genislik={220} yer="Fakülte seç" deger={u.okul?.fakulte} degis={(f) => guncelle((x) => ({ okul: { fakulte: f, bolum: x.okul?.fakulte === f ? x.okul.bolum : '' } }))} secenekler={GTU_FAKULTELER.map((x) => ({ id: x.ad, ad: x.ad }))} />
            <Secici<string> genislik={240} disabled={!fakulte} yer={fakulte ? 'Bölüm seç' : 'Önce fakülteyi seç'} deger={u.okul?.bolum || undefined} degis={(d) => guncelle(() => ({ okul: { fakulte: fakulte!.ad, bolum: d } }))} secenekler={(fakulte?.bolumler ?? []).map((d) => ({ id: d, ad: d }))} />
          </div>
        </div>
        <div className="form-satir"><label htmlFor="uk-bio">Kısa tanıtım</label>
          <textarea id="uk-bio" className="alan" style={{ minHeight: 54 }} maxLength={240} value={bio} onChange={(e) => setBio(e.target.value)} onBlur={() => { if (bio.trim() !== (sp.bio ?? '')) siteGuncelle({ bio: bio.trim() || undefined }) }} placeholder="Boş bırakırsan Profilim'deki Hakkımda yazısı kullanılır…" />
        </div>
        <div className="uye-kart-alanlar">
          <div className="form-satir"><label htmlFor="uk-ep"><I n="mail" s={15} /> E-posta</label><input id="uk-ep" type="email" className="alan" value={eposta} onChange={(e) => { setEposta(e.target.value); setHata('') }} placeholder="Boşsa sitede görünmez" />{!eposta && u.mail && <button type="button" className="etk" style={{ marginTop: 4, textDecoration: 'underline' }} onClick={() => setEposta(u.mail!)}>Okul mailimi yaz</button>}</div>
          <div className="form-satir"><label htmlFor="uk-li"><LinkedInIkon s={16} /> LinkedIn</label><input id="uk-li" className="alan" value={linkedin} onChange={(e) => { setLinkedin(e.target.value); setHata('') }} placeholder="linkedin.com/in/kullanici-adi" /></div>
          <div className="form-satir"><label htmlFor="uk-gh"><GitHubIkon s={16} /> GitHub</label><input id="uk-gh" className="alan" value={github} onChange={(e) => { setGithub(e.target.value); setHata('') }} placeholder="github.com/kullanici-adi" /></div>
          <div className="form-satir"><label htmlFor="uk-web"><I n="globe" s={15} /> Kişisel site</label><input id="uk-web" className="alan" value={web} onChange={(e) => { setWeb(e.target.value); setHata('') }} placeholder="https://ornek.com" /></div>
        </div>
        {hata && <div role="alert" style={{ color: '#D93838', fontSize: 12.5, marginBottom: 8 }}>{hata}</div>}
        <button type="button" className="btn kucuk" disabled={!degisti} onClick={kaydet}>İletişim bilgilerini kaydet</button>
        <div className="satir" style={{ marginTop: 8 }}><div style={{ flex: 1 }}>Bağlantılarımı takım içinde göster</div><Anahtar acik={b.uygulamadaGoster !== false} degis={(v) => bagGuncelle({ uygulamadaGoster: v })} /></div>
        <div className="satir"><div style={{ flex: 1 }}>Bağlantılarımı web sitesinde göster</div><Anahtar acik={b.sitedeGoster !== false} degis={(v) => bagGuncelle({ sitedeGoster: v })} /></div>
        <div className="etk" style={{ marginTop: 8 }}>Adını Ayarlar &gt; Hesabım'dan değiştirirsin. Birimini, alanlarını ve geçmiş sezon kadrolarını kaptanın düzenler.</div>
      </div>
      {kirp && <GorselKirp kaynak={kirp} tur="foto" kapat={() => setKirp(null)} uygula={fotoUygula} />}
    </section>
  )
}
