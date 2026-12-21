// Üye Kartları: birim birim sade kartlar (fotoğraf, isim, görev). Karta basınca bölüm, tanıtım, takım geçmişi ve
// bağlantıların olduğu ayrıntı kartı açılır. Takım web sitesi (alfaeta-web) aynı kayıttan aynı düzenle gösterir;
// kart sitede yalnızca üye kendisi açarsa (siteProfil.gorunsun === true) görünür.
import { useState } from 'react'
import { birim, mezunMu, type BirimId, type Uye } from '../data/demo'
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

function KartFoto({ u }: { u: Uye }) {
  const foto = u.siteProfil?.foto || u.foto
  return (
    <span className="uye-kart-foto">
      <span translate="no" aria-hidden>{basHarf(u.ad)}</span>
      {foto && <DepoImg src={foto} alt="" />}
    </span>
  )
}

function UyeKart({ u, ac }: { u: Uye; ac: () => void }) {
  return (
    <button type="button" className="uye-kart" onClick={ac}>
      <KartFoto u={u} />
      <b translate="no">{u.ad}</b>
      <span>{gorevi(u)}</span>
    </button>
  )
}

export default function UyeKartlari() {
  const s = useS()
  const [ara, setAra] = useState('')
  const [suz, setSuz] = useState<'hepsi' | BirimId>('hepsi')
  const [acik, setAcik] = useState<string | null>(null)
  const [duzenle, setDuzenle] = useState(false)
  const k = ara.trim().toLocaleLowerCase('tr')
  const sira = { ana: 0, kaptan: 1, uye: 2 } as Record<string, number>
  const aktif = s.veri.uyeler.filter((u) => !u.ayrildi && !u.donduruldu && !mezunMu(u))
  const liste = aktif
    .filter((u) => (suz === 'hepsi' || grubu(u) === suz) && (!k || `${u.ad} ${u.okul?.bolum ?? ''}`.toLocaleLowerCase('tr').includes(k)))
    .sort((a, b) => (sira[a.rol] ?? 2) - (sira[b.rol] ?? 2) || a.ad.localeCompare(b.ad, 'tr'))
  const secili = acik ? s.veri.uyeler.find((u) => u.id === acik) : undefined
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
              <div className="uye-kartlar">{uyeler.map((u) => <UyeKart key={u.id} u={u} ac={() => setAcik(u.id)} />)}</div>
            </section>
          )
        })}
        {!liste.length && <div className="bos">Sonuç yok</div>}
      </div>
      {secili && !duzenle && <KartAyrinti u={secili} kapat={() => setAcik(null)} duzenle={secili.id === s.ben?.id ? () => setDuzenle(true) : undefined} />}
      {duzenle && <KartDuzenle kapat={() => setDuzenle(false)} />}
    </>
  )
}

function KartAyrinti({ u, kapat, duzenle }: { u: Uye; kapat: () => void; duzenle?: () => void }) {
  const { veri } = useS()
  const benim = !!duzenle
  const bio = u.siteProfil?.bio || u.bio
  const bagAcik = benim || u.baglantilar?.uygulamadaGoster !== false
  const baglar = bagAcik ? baglantiListesi(u.baglantilar) : []
  const eposta = bagAcik ? u.siteProfil?.eposta : undefined
  const gecmis = takimGecmisi(veri, u)
  return (
    <Pencere kapat={kapat} genislik={460}>
      <div className="uk-ayrinti-ust">
        <KartFoto u={u} />
        <div>
          <h2 translate="no">{u.ad}</h2>
          <div className="uk-gorev">{gorevi(u)}</div>
          {u.okul?.bolum && <div className="etk">{u.okul.bolum}</div>}
          <div className="etk">{`Takıma katılış: ${u.katilis}`}</div>
        </div>
      </div>
      {bio && <p className="uk-bio" translate="no">{bio}</p>}
      {gecmis.length > 0 && (
        <div className="uk-bolum">
          <b>Takımdaki geçmişi</b>
          {gecmis.map((g, i) => <div key={i} className="uk-gecmis"><span className="etk">{g.sezon}</span><span>{g.birim}</span><span className="etk">{g.rol}</span></div>)}
        </div>
      )}
      {(baglar.length > 0 || eposta) && (
        <div className="uk-bolum">
          <b>Bağlantılar</b>
          <div className="baglanti-liste">
            {baglar.map((x) => (
              <button key={x.tur} type="button" className="baglanti-oge" title={x.url} onClick={() => void disAc(x.url)}>
                {x.tur === 'linkedin' ? <LinkedInIkon s={16} /> : x.tur === 'github' ? <GitHubIkon s={16} /> : <I n="globe" s={15} c="var(--ton)" />}
                <span>{x.ad}</span>
              </button>
            ))}
            {eposta && <button type="button" className="baglanti-oge" onClick={() => void disAc(`mailto:${eposta}`)}><I n="mail" s={15} c="var(--ton)" /><span translate="no">{eposta}</span></button>}
          </div>
        </div>
      )}
      {duzenle && <button type="button" className="btn ince" style={{ width: '100%', marginTop: 18 }} onClick={duzenle}><I n="pencil" s={13} /> Kartımı düzenle</button>}
    </Pencere>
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
  const fotoSec = (f?: File) => {
    if (!f) return
    const r = new FileReader()
    r.onload = () => setKirp(String(r.result))
    r.onerror = () => s.tost('Görsel açılamadı, JPG veya PNG dene')
    r.readAsDataURL(f)
  }
  const fotoUygula = async (dataUrl: string) => {
    try {
      siteGuncelle({ foto: await resimYukle(dataUrl, 'uye-karti', `profil/${u.id}`) })
      s.tost('Kart fotoğrafın güncellendi')
    } catch (er) { s.tost(er instanceof Error ? er.message : String(er)) }
  }
  const fakulte = GTU_FAKULTELER.find((x) => x.ad === u.okul?.fakulte)
  const yaz = (f: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => { f(e.target.value); setHata('') }

  // Kırpma açıkken bu pencere çizilmez: Esc yalnız kırpmayı kapatır, yazılanlar kaybolmaz
  if (kirp) return <GorselKirp kaynak={kirp} tur="kart" kapat={() => setKirp(null)} uygula={fotoUygula} />
  return (
    <Pencere kapat={kapat} genislik={620}>
      <h2>Kartımı düzenle</h2>
      <div className="uk-form">
        <div className="uk-form-foto">
          <div style={{ width: 128 }}><KartFoto u={u} /></div>
          <div>
            <div className="etk">Açık ve düz bir arka planın önünde, omuzdan yukarısı görünen bir fotoğraf en iyi durur. Arka planı silinmiş PNG de olur.</div>
            <div className="uk-dugmeler">
              <label className="btn ince kucuk tiklanabilir"><I n="camera" s={13} /> Fotoğraf seç
                <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { fotoSec(e.target.files?.[0]); e.target.value = '' }} />
              </label>
              {sp.foto && <button type="button" className="btn ince kucuk" onClick={() => siteGuncelle({ foto: undefined })}>Profil fotoğrafımı kullan</button>}
            </div>
          </div>
        </div>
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
          <div className="form-satir"><label htmlFor="uk-ep"><I n="mail" s={15} /> İletişim maili (isteğe bağlı)</label><input id="uk-ep" type="email" className="alan" value={eposta} onChange={yaz(setEposta)} placeholder="ad@ornek.com" /></div>
        </div>
        <div className="satir">
          <div style={{ flex: 1 }}>
            <b style={{ fontWeight: 550 }}>Takım web sitesinde yayınla</b>
            <div className="etk">Açarsan fotoğrafın, adın, birimin, alanların, bölümün, tanıtım yazın, yazdıysan iletişim mailin, takım geçmişin ve bağlantıların herkese açık olur. Kapatınca siteden kalkar.</div>
          </div>
          <Anahtar acik={sp.gorunsun === true} degis={(v) => { siteGuncelle({ gorunsun: v }); s.tost(v ? 'Kartın sitede yayınlanacak' : 'Kartın siteden kaldırılacak') }} />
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
    </Pencere>
  )
}
