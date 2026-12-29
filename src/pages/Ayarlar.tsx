import { useEffect, useRef, useState } from 'react'
import { aktifSezon, birim, type BannerKonum, type Uye } from '../data/demo'
import { hexHsl, hslHex, sonGorulmeYazi, TAKIM_TON, useS, type Ayarlar } from '../store'
import { buCihazId, cihazBilgisiAl, cihazKaldir, cihazKaydet, tarayiciCihaz, type CihazKayit } from '../cihaz'
import { Anahtar, Av, BirimRozet, I, Pencere, Rozet, Secici, Sekme } from '../ui'
import { dosyaYukle, resimYukle } from '../depo'
import { geciciIstemci, ikiAdimDurum, ONLINE, sb } from '../online'
import { demoIkiAdim, IkiAdimPenceresi } from '../ikiAdim'
import { rolAdi } from '../Shell'
import { UYGULAMALAR, UygulamaIkon } from '../profil'
import { Banner, bannerTuru } from '../bannerlar'
import { GTU_FAKULTELER } from '../data/gtu'
import { hesaplar, SifreAlan, sifreKaydet, SifreKurallari, sifreUygun } from './Giris'
import { TakimLogo } from '../ozelGun'
import { BildirimCihaz } from '../bildirim'
import GorselKirp from '../GorselKirp'
import { KISAYOLLAR, kisayolAl, kisayolTuslar, kisayolYazi, KMD, olaydanKisayol, VARSAYILAN_KISAYOLLAR, type KisayolId } from '../kisayol'
import { baglantiListesi, GitHubIkon, githubTemizle, LinkedInIkon, linkedinTemizle, webTemizle } from '../baglanti'
import { disAc } from '../ui'
import { GizlilikBolumu } from '../gizlilik'

type Bolum = 'hesap' | 'gizlilik' | 'profil' | 'site' | 'etkinlik' | 'gorunum' | 'bildirim' | 'kisayollar' | 'hakkinda'
const TONLAR = [TAKIM_TON, '#E0782E', '#C9A227', '#2E9E5B', '#1E9AA8', '#3E7BE0', '#7C5CE0', '#B54AC4', '#6B7280']

export default function AyarlarPenceresi() {
  const s = useS()
  const { katman, katmanAc, t } = s
  const ilk = (katman?.split(':')[1] as Bolum) || 'profil'
  const [bolum, setBolum] = useState<Bolum>(ilk)
  const menu: [Bolum, string, string][] = [['hesap', t('Hesabım'), 'shield'], ['profil', t('Profilim'), 'smile'], ['site', 'Web & Bağlantılar', 'globe'], ['etkinlik', 'Etkinlik durumu', 'activity'], ['gorunum', t('Görünüm'), 'palette'], ['bildirim', t('Bildirimler'), 'bell'], ['kisayollar', 'Kısayollar', 'keyboard'], ['gizlilik', 'Gizlilik ve verilerim', 'lock'], ['hakkinda', t('Hakkında'), 'info']]
  return (
    <Pencere kapat={() => katmanAc(null)} genislik={820} style={{ padding: 0, display: 'flex', height: 600, overflow: 'hidden' }}>
      <div className="ayar-sol" style={{ width: 210, background: 'var(--panel2)', borderRight: '1px solid var(--cizgi)', padding: '20px 10px' }}>
        <div className="etk" style={{ fontWeight: 600, padding: '0 10px 8px' }}>{t('AYARLAR')}</div>
        {menu.map(([k, a, ik]) => <button key={k} className={`oge ${bolum === k ? 'secili' : ''}`} onClick={() => setBolum(k)}><I n={ik} s={16} />{a}</button>)}
      </div>
      <div className="ayar-sag" style={{ flex: 1, padding: '22px 28px', overflowY: 'auto' }}>
        {bolum === 'profil' && <Profil />}
        {bolum === 'site' && <WebBaglantilar />}
        {bolum === 'gorunum' && <Gorunum />}
        {bolum === 'bildirim' && <Bildirim />}
        {bolum === 'kisayollar' && <Kisayollar />}
        {bolum === 'hesap' && <Hesap />}
        {bolum === 'etkinlik' && <Etkinlik />}
        {bolum === 'gizlilik' && <GizlilikBolumu hesabaGit={() => setBolum('hesap')} />}
        {bolum === 'hakkinda' && <Hakkinda />}
      </div>
    </Pencere>
  )
}

function Profil() {
  const s = useS()
  const { ben, t } = s
  const [bio, setBio] = useState(ben!.bio ?? '')
  const [kirp, setKirp] = useState<{ kaynak: string; tur: 'foto' | 'banner'; dosya?: File } | null>(null)
  const guncelle = (p: Partial<Uye>) => s.guncelle((v) => ({ ...v, uyeler: v.uyeler.map((u) => (u.id === ben!.id ? { ...u, ...p } : u)) }))
  const dosyaAc = (tur: 'foto' | 'banner', f?: File) => {
    if (!f) return
    const gifMi = f.type === 'image/gif' || /\.gif$/i.test(f.name)
    if (gifMi) {
      if (tur !== 'banner') {
        s.tost('Hareketli GIF şimdilik yalnızca profil bannerında destekleniyor (fotoğraf için JPG veya PNG seç)')
        return
      }
      if (f.size > 10 * 1024 * 1024) {
        s.tost('GIF dosyası en fazla 10 MB olabilir')
        return
      }
    }
    const r = new FileReader()
    r.onload = () => setKirp({ kaynak: String(r.result), tur, dosya: gifMi ? f : undefined })
    r.onerror = () => s.tost('Bu görsel açılamadı, JPG, PNG ya da GIF dene')
    r.readAsDataURL(f)
  }
  const kirpUygula = async (dataUrl: string, konum?: BannerKonum) => {
    if (!kirp) return
    try {
      if (kirp.tur === 'foto') {
        const ref = await resimYukle(dataUrl, 'profil', `profil/${ben!.id}`)
        guncelle({ foto: ref })
        s.tost('Profil fotoğrafı güncellendi')
      } else if (kirp.dosya) {
        const ref = await dosyaYukle(kirp.dosya, 'profil-banner.gif', `profil/${ben!.id}`)
        guncelle({ banner: ref, bannerKonum: konum })
        s.tost('Hareketli profil bannerı güncellendi')
      } else {
        const ref = await resimYukle(dataUrl, 'profil-banner', `profil/${ben!.id}`)
        guncelle({ banner: ref, bannerKonum: undefined })
        s.tost('Profil bannerı güncellendi')
      }
    } catch (er) {
      s.tost(er instanceof Error ? er.message : String(er))
    }
  }
  return (
    <>
      <h2>{t('Profilim')}</h2>
      <div className="etk" style={{ marginBottom: 18 }}>Ekip arkadaşların seni böyle görür.</div>
      <div style={{ display: 'flex', gap: 18, alignItems: 'center', marginBottom: 18 }}>
        <label style={{ position: 'relative', cursor: 'pointer' }} title="Fotoğraf değiştir">
          <Av u={ben!} s={84} />
          <span style={{ position: 'absolute', right: 0, bottom: 0, width: 28, height: 28, borderRadius: 99, background: 'var(--ton)', color: '#fff', display: 'grid', placeItems: 'center', border: '3px solid var(--panel)' }}><I n="camera" s={13} /></span>
          <input type="file" accept="image/*" hidden onChange={(e) => { dosyaAc('foto', e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <div>
          <div style={{ fontSize: 18, fontWeight: 700 }}>{ben!.ad}</div>
          <div className="etk" style={{ marginBottom: 6 }}>{rolAdi(ben!)}</div>
          {ben!.birim !== 'genel' && <div className="etiket-satir"><BirimRozet b={ben!.birim} /></div>}
          {ben!.foto && <button className="etk" style={{ marginTop: 6 }} onClick={() => guncelle({ foto: undefined })}>Fotoğrafı kaldır</button>}
        </div>
      </div>
      <div className="gorunum-banner">
        <div><b>Profil bannerı</b><div className="etk">Profil kartının arka planını değiştir. JPG, PNG ve hareketli GIF görsellerde konum, yakınlaştırma ve açıyı ayarlayabilirsin.</div></div>
        <div className="gorunum-banner-onizleme"><Banner tur={bannerTuru(ben!)} yukseklik={88} ozel={ben?.banner} konum={ben?.bannerKonum} /></div>
        <div style={{ display: 'flex', gap: 8 }}><label className="btn ince kucuk tiklanabilir"><I n="image" s={13} /> Banner seç<input type="file" accept="image/*" hidden onChange={(e) => { dosyaAc('banner', e.target.files?.[0]); e.target.value = '' }} /></label>{ben?.banner && <button className="btn ince kucuk" onClick={() => s.guncelle((v) => ({ ...v, uyeler: v.uyeler.map((u) => u.id === ben.id ? { ...u, banner: undefined, bannerKonum: undefined } : u) }))}>Varsayılana dön</button>}</div>
      </div>
      <div className="form-satir"><label>Hakkımda</label><textarea className="alan" style={{ minHeight: 64 }} value={bio} onChange={(e) => setBio(e.target.value)} onBlur={() => guncelle({ bio: bio.trim() || undefined })} placeholder="Kendinden kısaca bahset…" /></div>
      <div className="form-satir"><label>Okuduğun bölüm</label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Secici<string> genislik={230} yer="Fakülte seç" deger={ben!.okul?.fakulte} degis={(f) => { const d = GTU_FAKULTELER.find((x) => x.ad === f)!; guncelle({ okul: { fakulte: f, bolum: d.bolumler.includes(ben!.okul?.bolum ?? '') ? ben!.okul!.bolum : '' } }) }} secenekler={GTU_FAKULTELER.map((x) => ({ id: x.ad, ad: x.ad }))} />
          <Secici<string> genislik={260} disabled={!ben!.okul?.fakulte} yer={ben!.okul?.fakulte ? 'Bölüm seç' : 'Önce fakülteyi seç'} deger={ben!.okul?.bolum || undefined} degis={(b) => { guncelle({ okul: { fakulte: ben!.okul!.fakulte, bolum: b } }); s.tost('Bölümün profiline eklendi') }} secenekler={(GTU_FAKULTELER.find((x) => x.ad === ben!.okul?.fakulte)?.bolumler ?? []).map((b) => ({ id: b, ad: b }))} />
          {ben!.okul && <button className="etk" onClick={() => guncelle({ okul: undefined })}>Kaldır</button>}
        </div>
        <div className="etk" style={{ marginTop: 6, fontSize: 12 }}>Gebze Teknik Üniversitesi lisans bölümleri. Profil kartında görünür.</div>
      </div>
      <div className="form-satir"><label>Alanlarım</label><div className="etiket-satir">{ben!.etiketler.map((e) => <Rozet key={e} c={birim(ben!.birim).renk}>{e}</Rozet>)}<span className="etk">Alanlarını kaptanın düzenler.</span></div></div>
      {kirp && <GorselKirp kaynak={kirp.kaynak} tur={kirp.tur} animasyonlu={!!kirp.dosya} kapat={() => setKirp(null)} uygula={kirpUygula} />}
    </>
  )
}

function WebBaglantilar() {
  const s = useS()
  const u = s.ben!
  const b = u.baglantilar ?? {}
  const sp = u.siteProfil ?? {}
  const [linkedin, setLinkedin] = useState(b.linkedin ?? '')
  const [github, setGithub] = useState(b.github ?? '')
  const [web, setWeb] = useState(b.web ?? '')
  const [siteBio, setSiteBio] = useState(sp.bio ?? '')
  const [hata, setHata] = useState('')
  const [kirp, setKirp] = useState<string | null>(null)

  const guncelle = (p: Partial<Uye>) => s.guncelle((v) => ({ ...v, uyeler: v.uyeler.map((x) => (x.id === u.id ? { ...x, ...p } : x)) }))
  const baglantiGuncelle = (p: Partial<NonNullable<Uye['baglantilar']>>) => guncelle({ baglantilar: { ...b, ...p } })
  const siteGuncelle = (p: Partial<NonNullable<Uye['siteProfil']>>) => guncelle({ siteProfil: { ...sp, ...p } })

  const baglantilariKaydet = () => {
    const li = linkedinTemizle(linkedin)
    if (li === null) { setHata('Geçerli bir LinkedIn profil linki veya kullanıcı adı gir (ör. linkedin.com/in/ad-soyad).'); return }
    const gh = githubTemizle(github)
    if (gh === null) { setHata('Geçerli bir GitHub profil linki veya kullanıcı adı gir (ör. github.com/kullanici).'); return }
    const wb = webTemizle(web)
    if (wb === null) { setHata('Geçerli bir web sitesi adresi gir (ör. https://ornek.com).'); return }
    setHata('')
    setLinkedin(li)
    setGithub(gh)
    setWeb(wb)
    baglantiGuncelle({ linkedin: li || undefined, github: gh || undefined, web: wb || undefined })
    s.tost('Bağlantıların güncellendi')
  }

  const siteFotoSec = (f?: File) => {
    if (!f) return
    const r = new FileReader()
    r.onload = () => setKirp(String(r.result))
    r.onerror = () => s.tost('Görsel açılamadı, JPG veya PNG dene')
    r.readAsDataURL(f)
  }

  const siteFotoUygula = async (dataUrl: string) => {
    try {
      const ref = await resimYukle(dataUrl, 'site-profil', `profil/${u.id}`)
      siteGuncelle({ foto: ref })
      s.tost('Web sitesi fotoğrafın güncellendi')
    } catch (er) {
      s.tost(er instanceof Error ? er.message : String(er))
    }
  }

  const siteGorunur = sp.gorunsun === true   // site de yalnız açıkça verilen izni sayar
  const sitedeBaglanti = b.sitedeGoster !== false
  const onizlemeUye: Uye = { ...u, foto: sp.foto ?? u.foto }
  const aktifBaglantilar = baglantiListesi(b)

  return (
    <>
      <h2>Web Sitesi &amp; Bağlantılar</h2>
      <div className="etk" style={{ marginBottom: 16 }}>
        LinkedIn ve diğer hesaplarını bağla; takımın resmi web sitesinde nasıl görüneceğini buradan yönet.
      </div>

      <div className="form-baslik" style={{ marginBottom: 8 }}>Bağlantılar</div>
      <div className="blok" style={{ padding: '14px 16px', marginBottom: 14 }}>
        <div className="form-satir" style={{ marginBottom: 10 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 7 }}><LinkedInIkon s={16} /> LinkedIn</label>
          <input
            className="alan"
            value={linkedin}
            onChange={(e) => { setLinkedin(e.target.value); setHata('') }}
            placeholder="linkedin.com/in/kullanici-adi veya sadece kullanıcı adı"
          />
        </div>
        <div className="form-satir" style={{ marginBottom: 10 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 7 }}><GitHubIkon s={16} /> GitHub <span className="etk" style={{ fontWeight: 400 }}>(isteğe bağlı)</span></label>
          <input
            className="alan"
            value={github}
            onChange={(e) => { setGithub(e.target.value); setHata('') }}
            placeholder="github.com/kullanici-adi"
          />
        </div>
        <div className="form-satir" style={{ marginBottom: 10 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 7 }}><I n="globe" s={15} c="var(--ton)" /> Kişisel site / Portföy <span className="etk" style={{ fontWeight: 400 }}>(isteğe bağlı)</span></label>
          <input
            className="alan"
            value={web}
            onChange={(e) => { setWeb(e.target.value); setHata('') }}
            placeholder="https://ornek.com"
          />
        </div>
        {hata && <div style={{ color: '#D93838', fontSize: 12.5, marginBottom: 8 }}>{hata}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="btn kucuk" onClick={baglantilariKaydet}>Bağlantıları kaydet</button>
        </div>
      </div>

      <div className="satir">
        <div style={{ flex: 1 }}>
          <b style={{ fontWeight: 550 }}>Uygulamada profil kartımda göster</b>
          <div className="etk">Üye profiline tam açıldığında (Bağlantılar bölümünde) görünür.</div>
        </div>
        <Anahtar acik={b.uygulamadaGoster !== false} degis={(v) => baglantiGuncelle({ uygulamadaGoster: v })} />
      </div>
      <div className="satir">
        <div style={{ flex: 1 }}>
          <b style={{ fontWeight: 550 }}>Takım web sitesinde göster</b>
          <div className="etk">İş, staj veya iletişim için site ziyaretçileri LinkedIn/GitHub profiline ulaşabilir.</div>
        </div>
        <Anahtar acik={sitedeBaglanti} degis={(v) => baglantiGuncelle({ sitedeGoster: v })} />
      </div>

      <div className="form-baslik" style={{ margin: '22px 0 8px' }}>Takım Web Sitesi Profilim</div>
      <div className="satir">
        <div style={{ flex: 1 }}>
          <b style={{ fontWeight: 550 }}>Web sitesinde ekip listesinde görün</b>
          <div className="etk">Sitede yalnızca adın, bölümün, birimin, alanların, sezon geçmişin ve izin verdiğin bağlantılar görünür. Uygulama rozetlerin ve okul mailin asla sitede paylaşılmaz.</div>
        </div>
        <Anahtar acik={siteGorunur} degis={(v) => siteGuncelle({ gorunsun: v })} />
      </div>

      <div style={{ opacity: siteGorunur ? 1 : 0.45, pointerEvents: siteGorunur ? undefined : 'none', marginTop: 12 }}>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 14 }}>
          <label style={{ position: 'relative', cursor: 'pointer' }} title="Web sitesi için ayrı fotoğraf seç">
            <Av u={onizlemeUye} s={72} />
            <span style={{ position: 'absolute', right: 0, bottom: 0, width: 26, height: 26, borderRadius: 99, background: 'var(--ton)', color: '#fff', display: 'grid', placeItems: 'center', border: '3px solid var(--panel)' }}><I n="camera" s={12} /></span>
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { siteFotoSec(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          <div style={{ flex: 1, minWidth: 0 }}>
            <b style={{ fontWeight: 600 }}>Siteye özel profil fotoğrafı</b>
            <div className="etk" style={{ marginTop: 2 }}>
              {sp.foto ? 'Web sitesinde bu özel fotoğrafın gösterilecek.' : 'Seçmezsen uygulamadaki profil fotoğrafın kullanılır.'}
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
              <label className="btn ince kucuk tiklanabilir">
                <I n="image" s={13} /> Fotoğraf seç
                <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { siteFotoSec(e.target.files?.[0]); e.target.value = '' }} />
              </label>
              {sp.foto && (
                <button type="button" className="btn ince kucuk" onClick={() => { siteGuncelle({ foto: undefined }); s.tost('Uygulama fotoğrafı kullanılacak') }}>
                  Uygulama fotoğrafını kullan
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="form-satir">
          <label>Web sitesi için kısa tanıtım <span className="etk" style={{ fontWeight: 400 }}>(isteğe bağlı)</span></label>
          <textarea
            className="alan"
            style={{ minHeight: 58 }}
            value={siteBio}
            onChange={(e) => setSiteBio(e.target.value)}
            onBlur={() => siteGuncelle({ bio: siteBio.trim() || undefined })}
            placeholder="Boş bırakırsan Profilim'deki Hakkımda yazısı kullanılır…"
          />
        </div>

        <div className="form-baslik" style={{ margin: '14px 0 8px' }}>Web sitesi kart önizlemesi</div>
        <div className="site-onizleme">
          <Av u={onizlemeUye} s={56} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>{u.ad}</div>
            <div className="etk" style={{ fontSize: 12.5 }}>
              {rolAdi(u)}{u.okul?.bolum ? ` · ${u.okul.bolum}` : ''}
            </div>
            <div className="etiket-satir" style={{ marginTop: 6 }}>
              {u.birim !== 'genel' && <BirimRozet b={u.birim} />}
              {u.etiketler.map((e) => <Rozet key={e} c={birim(u.birim).renk}>{e}</Rozet>)}
              <Rozet c="#6B7280">{aktifSezon(s.veri).ad}</Rozet>
            </div>
            {(sp.bio || u.bio) && <div className="etk" style={{ marginTop: 6, fontSize: 12.5 }}>{sp.bio || u.bio}</div>}
            {sitedeBaglanti && aktifBaglantilar.length > 0 && (
              <div className="baglanti-liste" style={{ marginTop: 8 }}>
                {aktifBaglantilar.map((x) => (
                  <button key={x.tur} type="button" className="baglanti-oge" onClick={() => void disAc(x.url)}>
                    {x.tur === 'linkedin' ? <LinkedInIkon s={15} /> : x.tur === 'github' ? <GitHubIkon s={15} /> : <I n="globe" s={14} c="var(--ton)" />}
                    <span>{x.etiket}</span>
                    <I n="arrow-up-right" s={12} c="var(--soluk)" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {kirp && <GorselKirp kaynak={kirp} tur="foto" kapat={() => setKirp(null)} uygula={(url) => void siteFotoUygula(url)} />}
    </>
  )
}

function Gorunum() {
  const { ayar, ayarla, t } = useS()
  const baslik = (a: string, b?: string) => <div style={{ margin: '18px 0 8px' }}><div className="form-baslik">{a}</div>{b && <div className="etk">{b}</div>}</div>
  return (
    <>
      <h2>{t('Görünüm')}</h2>
      {baslik(t('Tema ve renk'), 'Kadranda rengini seç; aşağıdaki kaydırıcı arka planın ne kadar renkli olacağını ayarlar.')}
      <RenkKadrani />
      <div className="satir" style={{ marginTop: 14 }}><div style={{ flex: 1 }}><b style={{ fontWeight: 550 }}>{t('Renkli arka plan')}</b><div className="etk">Kapalıyken arka plan gri olur.</div></div><Anahtar acik={ayar.renkliYan} degis={(v) => ayarla({ renkliYan: v })} /></div>
      <div className="satir"><div style={{ flex: 1 }}><b style={{ fontWeight: 550 }}>{t('Yazı boyutu')}</b></div><Sekme secenek={[['kucuk', t('Küçük')], ['normal', t('Normal')], ['buyuk', t('Büyük')]]} deger={ayar.yazi} degis={(v) => ayarla({ yazi: v })} /></div>
      <div className="satir"><div style={{ flex: 1 }}><b style={{ fontWeight: 550 }}>{t('Kenar çubuğu konumu')}</b><div className="etk">Menüyü sağda kullanmak isteyenler için.</div></div><Sekme secenek={[['sol', t('Sol')], ['sag', t('Sağ')]]} deger={ayar.yan} degis={(v) => ayarla({ yan: v })} /></div>
      <div className="satir"><div style={{ flex: 1 }}><b style={{ fontWeight: 550 }}><I n="languages" s={14} /> {t('Dil')}</b><div className="etk">Mesajlar ve raporlar çevrilmez.</div></div><Sekme secenek={[['tr', 'Türkçe'], ['en', 'English']]} deger={ayar.dil} degis={(v) => ayarla({ dil: v })} /></div>
    </>
  )
}

function RenkKadrani() {
  const { ayar, ayarla, t } = useS()
  const pad = useRef<HTMLDivElement>(null)
  const [h, sa, l] = hexHsl(ayar.ton)
  const [kod, setKod] = useState(ayar.ton)
  useEffect(() => setKod(ayar.ton), [ayar.ton])
  // x: renk tonu (0-360), y: açıklık (üst %72, alt %32); doygunluk sabit canlı tutulur
  const x = h / 360, y = Math.min(1, Math.max(0, (72 - l) / 40))
  const sec = (e: React.PointerEvent) => {
    const r = pad.current!.getBoundingClientRect()
    const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
    ayarla({ ton: hslHex(px * 359.9, Math.max(sa, 70), 72 - py * 40) })
  }
  const temalar: [Ayarlar['tema'], string, string][] = [['sistem', 'monitor', t('Sistem')], ['acik', 'sun', t('Açık')], ['koyu', 'moon', t('Koyu')]]
  return (
    <div className="kadran">
      <div ref={pad} className="kadran-pad" onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); sec(e) }} onPointerMove={(e) => { if (e.buttons) sec(e) }}>
        <div className="kadran-tema" onPointerDown={(e) => e.stopPropagation()}>
          {temalar.map(([k, ik, ad]) => <button key={k} className={ayar.tema === k ? 'secili' : ''} onClick={() => ayarla({ tema: k })} data-ipucu={ad} aria-label={ad}><I n={ik} s={15} /></button>)}
        </div>
        <span className="kadran-top" style={{ left: `${x * 100}%`, top: `${y * 100}%`, background: ayar.ton }} />
      </div>
      <div className="kadran-renkler">
        {TONLAR.map((c) => <button key={c} className={ayar.ton.toUpperCase() === c.toUpperCase() ? 'secili' : ''} style={{ background: c }} onClick={() => ayarla({ ton: c })} aria-label={c} />)}
      </div>
      <div className="kadran-alt">
        <label>{t('Canlılık')}</label>
        <input className="kadran-kaydir" type="range" min={0} max={100} value={ayar.canlilik ?? 0} onChange={(e) => ayarla({ canlilik: +e.target.value })} />
        <input className="kadran-kod" value={kod} maxLength={7} onChange={(e) => { const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`; setKod(v); if (/^#[0-9a-f]{6}$/i.test(v)) ayarla({ ton: v.toUpperCase() }) }} aria-label="Renk kodu" />
      </div>
    </div>
  )
}

function Bildirim() {
  const { ayar, ayarla, t } = useS()
  const b = ayar.bildirim
  const l: [Exclude<keyof typeof b, 'mesaj'>, string, string][] = [
    ['duyuru', 'Duyurular', 'Kaptanlar yeni duyuru yazınca'], ['gorev', 'Görevler', 'Yeni görev, geri gönderilen ve onay bekleyen işler, son günden bir gün önce ve haftalık rapor'],
    ['toplanti', 'Çalışmalar ve toplantılar', 'Genel ve kendi birimindekiler: eklenince ve saati değişince. Toplantıda 15 dakika önce ve başlarken de'], ['etiket', 'Etiketler', 'Kanalda senden bahsedilince. Kanala özel seçim kanalın zil düğmesinde'], ['ses', 'Bildirim sesi', 'Bildirim gelince kısa bir ses çalar'],
  ]
  return (
    <>
      <h2>{t('Bildirimler')}</h2>
      <BildirimCihaz />
      {l.map(([k, a, alt]) => <div key={k} className="satir"><div style={{ flex: 1 }}><b style={{ fontWeight: 550 }}>{a}</b><div className="etk">{alt}</div></div><Anahtar acik={b[k] ?? true} degis={(v) => ayarla({ bildirim: { ...b, [k]: v } })} /></div>)}
      <div className="etk" style={{ marginTop: 12 }}>Kritik arızalar bu seçimlerden bağımsız gelir. Durumun "Rahatsız etmeyin" iken hiç bildirim gelmez.</div>
    </>
  )
}

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
const adGecerli = (ad: string) => {
  const p = ad.trim().split(/\s+/)
  if (p.length < 2) return 'Adını ve soyadını birlikte yaz.'
  if (!p.every((x) => /^[\p{L}]{2,}$/u.test(x))) return 'Sadece harf kullan, her kelime en az 2 harf olsun.'
  return ''
}
const sifreDogru = async (mail: string, sifre: string) => {
  // Online: şifre Supabase'de doğrulanır (oturum aynı kişiyle yenilenir); demo: cihazdaki kayıt.
  // İki adım açıksa ayrı bir geçici oturumda denenir: asıl oturum şifreli olanla değişirse kod yeniden istenirdi.
  if (ONLINE && sb) {
    const iki = (await ikiAdimDurum())?.acik
    const istemci = iki ? geciciIstemci() : sb
    const { error } = await istemci.auth.signInWithPassword({ email: mail.trim().toLowerCase(), password: sifre })
    if (!error && iki) await istemci.auth.signOut({ scope: 'local' })
    return !error
  }
  const k = hesaplar()[mail.toLowerCase()]; return k ? k === sifre : sifreUygun(sifre)
}

function HesapSatir({ ad, deger, children }: { ad: string; deger: React.ReactNode; children?: React.ReactNode }) {
  return <div className="hesap-satir"><div style={{ flex: 1, minWidth: 0 }}><div className="hs-ad">{ad}</div><div className="hs-deger">{deger}</div></div>{children}</div>
}

function Hesap() {
  const s = useS()
  const { ben, t } = s
  const u = ben!
  // Online: giriş maili asıl hesaptan okunur (üye kaydındaki mail eski kalmış olabilir)
  const [girisMail, setGirisMail] = useState('')
  useEffect(() => { if (ONLINE && sb) void sb.auth.getSession().then(({ data }) => setGirisMail(data.session?.user.email ?? '')) }, [u.mail])
  const mail = girisMail || (u.mail ?? '')
  const [ikiAcik, setIkiAcik] = useState<boolean | null>(null)   // null: okunamadı ya da sunucuda henüz yok, satır gizli
  useEffect(() => { if (!ONLINE) setIkiAcik(demoIkiAdim(mail)); else void ikiAdimDurum().then((d) => setIkiAcik(d?.acik ?? null)) }, [mail])
  const [mailGor, setMailGor] = useState(false)
  const [pencere, setPencere] = useState<'ad' | 'mail' | 'sifre' | 'iki' | 'dondur' | 'sil' | null>(null)
  const buId = `${u.id}:${buCihazId()}`
  const ilkCihaz = tarayiciCihaz()
  const [cihazlar, setCihazlar] = useState([
    { id: buId, ad: ilkCihaz.ad, ik: ilkCihaz.ikon, alt: `${ilkCihaz.os} · Alfa Eta ${__SURUM__} · şu an`, bu: true },
  ])
  const [digerCikis, setDigerCikis] = useState(false)
  useEffect(() => {
    let iptal = false
    void (async () => {
      const bilgi = await cihazBilgisiAl()
      if (iptal) return
      const buSatir = { id: buId, ad: bilgi.ad, ik: bilgi.ikon, alt: `${bilgi.os} · Alfa Eta ${__SURUM__} · şu an`, bu: true }
      setCihazlar((once) => [buSatir, ...once.filter((x) => !x.bu)])
      if (!ONLINE || !sb) return
      await cihazKaydet(u.id)
      const { data, error } = await sb.from('cihazlar').select('id, ad, os, ikon, surum, son_aktif').order('son_aktif', { ascending: false }).limit(20)
      if (iptal || error || !data?.length) return
      const satirlar = (data as CihazKayit[]).map((c) => {
        const bu = c.id === buId
        return {
          id: c.id,
          ad: c.ad,
          ik: c.ikon || 'laptop',
          alt: `${c.os}${c.surum ? ` · Alfa Eta ${c.surum}` : ''} · ${bu ? 'şu an' : sonGorulmeYazi(c.son_aktif)}`,
          bu,
        }
      })
      satirlar.sort((a, b) => Number(b.bu) - Number(a.bu))
      setCihazlar(satirlar)
    })()
    return () => { iptal = true }
  }, [buId, u.id])
  const maske = mail.replace(/^([^@]{2})[^@]*/, (_, a) => `${a}${'•'.repeat(8)}`)
  const guncelle = (p: Partial<Uye>) => s.guncelle((v) => ({ ...v, uyeler: v.uyeler.map((x) => (x.id === u.id ? { ...x, ...p } : x)) }))
  const [g, a] = (u.dogum ?? '--').split('-').reverse()
  // Yıl istenmez ve saklanmaz: kutlama için gün ve ay yeter (veritabanı da yılı 2000 yapar)
  const dogumAyarla = (gun?: string, ay?: string) => {
    const [, a0, g0] = (u.dogum ?? '2000-01-01').split('-')
    guncelle({ dogum: `2000-${ay ?? a0}-${gun ?? g0}` })
    s.tost('Doğum günün kaydedildi')
  }
  const kisiler = ['enes', 'cengiz', 'mustafa', 'yusuf'].map((id) => s.veri.uyeler.find((x) => x.id === id)).filter((x): x is NonNullable<typeof x> => !!x)
  return (
    <>
      <h2>{t('Hesabım')}</h2>
      <div className="hesap-kart">
        <Banner tur={bannerTuru(u)} yukseklik={92} ozel={u.banner} konum={u.bannerKonum} />
        <div className="hk-ust"><Av u={u} s={72} durum kenar="var(--panel2)" /><div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 18, fontWeight: 750 }}>{u.ad}</div><div className="etk">{rolAdi(u)}</div></div></div>
        <div className="hk-govde">
          <HesapSatir ad="Ad Soyad" deger={u.ad}><button className="btn ince kucuk" onClick={() => setPencere('ad')}>Düzenle</button></HesapSatir>
          <HesapSatir ad="E-posta" deger={<>{mailGor ? mail : maske} <button className="giris-link" onClick={() => setMailGor(!mailGor)}>{mailGor ? 'Gizle' : 'Göster'}</button></>}><button className="btn ince kucuk" onClick={() => setPencere('mail')}>Değiştir</button></HesapSatir>
          <HesapSatir ad="Şifre" deger="••••••••••"><button className="btn ince kucuk" onClick={() => setPencere('sifre')}>Şifreyi değiştir</button></HesapSatir>
          {ikiAcik !== null && <HesapSatir ad="İki adımlı giriş" deger={ikiAcik ? 'Açık. Girişte şifrenden sonra mailine gelen kod da sorulur.' : 'Kapalı. Açarsan girişte mailine gelen kod da sorulur.'}><button className="btn ince kucuk" onClick={() => setPencere('iki')}>{ikiAcik ? 'Kapat' : 'Aç'}</button></HesapSatir>}
        </div>
      </div>

      <div className="form-baslik" style={{ margin: '22px 0 4px' }}>Kişisel bilgiler</div>
      <div className="etk" style={{ marginBottom: 10 }}>Doğum gününde ZETA #genel kanalında seni kutlar. Yıl istenmez ve saklanmaz.</div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <I n="cake" s={17} c="var(--soluk)" />
        <Secici<string> genislik={84} yer="Gün" deger={g || undefined} degis={(v) => dogumAyarla(v)} secenekler={Array.from({ length: 31 }, (_, i) => ({ id: String(i + 1).padStart(2, '0'), ad: String(i + 1) }))} />
        <Secici<string> genislik={130} yer="Ay" deger={a || undefined} degis={(v) => dogumAyarla(undefined, v)} secenekler={AYLAR.map((ad, i) => ({ id: String(i + 1).padStart(2, '0'), ad }))} />
      </div>

      <div className="form-baslik" style={{ margin: '24px 0 8px' }}>Giriş yapılan cihazlar</div>
      {cihazlar.map((c) => (
        <div key={c.id} className="cihaz">
          <span className="cihaz-ik"><I n={c.ik} s={18} /></span>
          <div style={{ flex: 1, minWidth: 0 }}><b style={{ fontWeight: 600 }}>{c.ad}</b>{c.bu && <Rozet c="#2E9E5B">Bu cihaz</Rozet>}<div className="etk">{c.alt}</div></div>
          {!c.bu && (
            <button
              className="btn ince kucuk"
              title="Bu cihazdaki oturumu kapat (uygulama o an açıksa en geç 1 saat içinde çıkış yapar)"
              onClick={async () => {
                const { kapandi, hata } = await cihazKaldir(c.id)
                if (hata) return s.tost(`Cihaz kaldırılamadı: ${hata}`)
                setCihazlar((l) => l.filter((x) => x.id !== c.id))
                s.tost(kapandi ? `${c.ad} cihazının oturumu kapatıldı` : `${c.ad} listeden kaldırıldı`)
              }}
            >
              <I n="x" s={13} /> Kaldır
            </button>
          )}
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        {ONLINE && (
          <button
            className="btn ince"
            disabled={digerCikis}
            onClick={async () => {
              setDigerCikis(true)
              const { error } = (await sb?.auth.signOut({ scope: 'others' })) ?? { error: null }
              if (!error && sb) {
                void sb.from('cihazlar').delete().neq('id', buId)
                setCihazlar((l) => l.filter((x) => x.bu))
              }
              setDigerCikis(false)
              s.tost(error ? `Diğer oturumlar kapatılamadı: ${error.message}` : 'Diğer tüm cihazlardan çıkış yapıldı')
            }}
          >
            <I n="log-out" s={14} /> Diğer cihazlardan çıkış yap
          </button>
        )}
        <button className="btn ince" onClick={() => s.cikisYap()}><I n="log-out" s={14} /> {t('Çıkış yap')}</button>
      </div>

      <div className="form-baslik" style={{ margin: '26px 0 4px' }}>Hesabı kapatma</div>
      <div className="etk" style={{ marginBottom: 10 }}>Hesabını geçici olarak dondurabilir ya da kalıcı olarak silebilirsin.</div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="btn kirmizi" onClick={() => setPencere('dondur')}>Hesabını devre dışı bırak</button>
        <button className="btn kirmizi-cizgi" onClick={() => setPencere('sil')}>Hesabı sil</button>
      </div>

      {!ONLINE && <div className="blok" style={{ marginTop: 26, background: 'color-mix(in srgb, #E5A11B 9%, var(--panel))' }}>
        <h3><I n="wrench" s={15} c="#E5A11B" /> Demo araçları</h3>
        <div className="etk" style={{ marginBottom: 10 }}>Farklı kişilerin gözünden bakmak için hızlıca geç.</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {kisiler.map((x) => (
            <button key={x.id} className="agac-kart" style={{ ['--c' as string]: 'var(--ton)', borderColor: x.id === u.id ? 'var(--ton)' : undefined }} onClick={() => { s.katmanAc(null); s.girisYap(x.id) }}>
              <Av u={x} s={26} /><div style={{ minWidth: 0 }}><b>{x.ad.split(' ')[0]}</b><div className="etk">{x.rol === 'uye' ? 'Üye' : rolAdi(x)}</div></div>
            </button>
          ))}
        </div>
        <button className="btn ince kucuk" style={{ marginTop: 10 }} onClick={() => s.sifirla()}><I n="rotate" s={13} /> Demo verisini sıfırla</button>
      </div>}

      {pencere === 'ad' && <AdPenceresi kapat={() => setPencere(null)} />}
      {pencere === 'mail' && <MailPenceresi mail={mail} degisti={setGirisMail} kapat={() => setPencere(null)} />}
      {pencere === 'sifre' && <SifrePenceresi mail={mail} kapat={() => setPencere(null)} />}
      {pencere === 'iki' && <IkiAdimPenceresi mail={mail} acik={!!ikiAcik} degisti={setIkiAcik} kapat={() => setPencere(null)} />}
      {pencere === 'dondur' && <DondurPenceresi kapat={() => setPencere(null)} />}
      {pencere === 'sil' && <SilPenceresi mail={mail} kapat={() => setPencere(null)} />}
    </>
  )
}

function AdPenceresi({ kapat }: { kapat: () => void }) {
  const s = useS()
  const u = s.ben!
  const [ad, setAd] = useState(u.ad)
  const [hata, setHata] = useState('')
  const kaydet = () => {
    const h = adGecerli(ad); if (h) return setHata(h)
    const yeni = ad.trim().replace(/\s+/g, ' ')
    if (yeni !== u.ad) {
      s.guncelle((v) => ({ ...v, uyeler: v.uyeler.map((x) => (x.id === u.id ? { ...x, ad: yeni } : x)) }))
      s.kaydet('hesap', 'adını değiştirdi', `${u.ad} → ${yeni}`)
      s.tost('Adın güncellendi')
    }
    kapat()
  }
  return (
    <Pencere kapat={kapat} genislik={440}>
      <h2>Adını değiştir</h2>
      <div className="form-satir" style={{ marginTop: 12 }}><label>Ad Soyad</label><input className="alan" autoFocus value={ad} onChange={(e) => { setAd(e.target.value); setHata('') }} onKeyDown={(e) => e.key === 'Enter' && kaydet()} /></div>
      <div className="not-kutu"><I n="info" s={14} /> Takımda herkes gerçek adını ve soyadını kullanır, takma ad yazma.</div>
      {hata && <div style={{ color: '#D93838', fontSize: 12.5, marginTop: 8 }}>{hata}</div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn" onClick={kaydet}>Kaydet</button></div>
    </Pencere>
  )
}

function SifrePenceresi({ mail, kapat }: { mail: string; kapat: () => void }) {
  const s = useS()
  const [eski, setEski] = useState('')
  const [yeni, setYeni] = useState('')
  const [yeni2, setYeni2] = useState('')
  const [hata, setHata] = useState('')
  const kaydet = async () => {
    if (!sifreUygun(yeni)) return setHata('Yeni şifre en az 8 karakter olmalı, harf ve rakam içermeli.')
    if (yeni !== yeni2) return setHata('Yeni şifreler aynı değil.')
    if (!(await sifreDogru(mail, eski))) return setHata('Mevcut şifren yanlış.')
    if (ONLINE && sb) { const { error } = await sb.auth.updateUser({ password: yeni }); if (error) return setHata(/reauthentication|recent/i.test(error.message) ? 'Güvenlik için çıkış yapıp yeniden gir, sonra şifreni değiştir.' : `Şifre değiştirilemedi: ${error.message}`) }
    else sifreKaydet(mail, yeni)
    s.tost('Şifren değişti'); kapat()
  }
  return (
    <Pencere kapat={kapat} genislik={440}>
      <h2>Şifreni değiştir</h2>
      <div className="etk" style={{ marginBottom: 14 }}>Mevcut şifreni ve yeni şifreni gir. Şifreni unuttuysan çıkış yapıp “Şifremi unuttum”a tıkla.</div>
      <div className="form-satir"><label>Mevcut şifre</label><SifreAlan deger={eski} degis={setEski} yer="Mevcut şifren" autoFocus enter={kaydet} /></div>
      <div className="form-satir"><label>Yeni şifre</label><SifreAlan deger={yeni} degis={setYeni} yer="En az 8 karakter" enter={kaydet} /></div>
      <div className="form-satir" style={{ marginBottom: 6 }}><label>Yeni şifre tekrar</label><SifreAlan deger={yeni2} degis={setYeni2} yer="Aynı şifreyi yaz" enter={kaydet} /></div>
      <SifreKurallari sifre={yeni} />
      {hata && <div style={{ color: '#D93838', fontSize: 12.5, marginTop: 8 }}>{hata}</div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn" onClick={kaydet}>Şifreyi değiştir</button></div>
    </Pencere>
  )
}

/** Yeni maile kod gider; şifre ve kod doğruysa `mail-degistir` işlevi giriş mailini değiştirir. Eski kutuya erişim gerekmez. */
function MailPenceresi({ mail, degisti, kapat }: { mail: string; degisti: (m: string) => void; kapat: () => void }) {
  const s = useS()
  const [adim, setAdim] = useState<'mail' | 'kod'>('mail')
  const [yeni, setYeni] = useState('')
  const [sifre, setSifre] = useState('')
  const [kod, setKod] = useState('')
  const [hata, setHata] = useState('')
  const [bekle, setBekle] = useState(false)
  const istemci = useRef<ReturnType<typeof geciciIstemci> | null>(null)
  const jeton = useRef('')   // kod bir kez kullanılır; işlev hata verirse aynı jetonla yeniden denenir
  const m = yeni.trim().toLowerCase()
  const authHatasi = (t: string) => /expired|invalid/i.test(t) ? 'Kod yanlış ya da süresi dolmuş. Yeni kod iste.' : /rate|seconds/i.test(t) ? 'Çok sık denedin. Biraz bekleyip tekrar dene.' : 'Bir sorun oldu, tekrar dene.'

  const kodGonder = async () => {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)) return setHata('Geçerli bir e-posta adresi gir.')
    if (m === mail.toLowerCase()) return setHata('Bu zaten hesabının maili.')
    if (s.veri.uyeler.some((x) => x.id !== s.ben!.id && x.mail?.toLowerCase() === m)) return setHata('Bu mail başka bir üyeye ait.')
    if (!sifre) return setHata('Şifreni gir.')
    if (!(await sifreDogru(mail, sifre))) return setHata('Şifren yanlış.')
    if (ONLINE) {
      istemci.current ??= geciciIstemci()
      const { error } = await istemci.current.auth.signInWithOtp({ email: m, options: { shouldCreateUser: true } })
      if (error) return setHata(authHatasi(error.message))
    }
    jeton.current = ''; setKod(''); setAdim('kod')
  }

  const onayla = async () => {
    if (!/^\d{6,8}$/.test(kod.trim())) return setHata('Maile gelen kodu gir.')
    if (ONLINE && sb) {
      if (!jeton.current) {
        const { data, error } = await istemci.current!.auth.verifyOtp({ email: m, token: kod.trim(), type: 'email' })
        if (error || !data.session) return setHata(authHatasi(error?.message ?? ''))
        jeton.current = data.session.access_token
      }
      const { error } = await sb.functions.invoke('mail-degistir', { body: { yeniJeton: jeton.current, sifre } })
      if (error) {
        const cevap = (error as { context?: unknown }).context
        const govde = cevap instanceof Response ? await cevap.json().catch(() => null) as { hata?: string } | null : null
        return setHata(govde?.hata ?? 'Mail değiştirilemedi, tekrar dene.')
      }
      await sb.auth.refreshSession()   // oturumdaki mail de yenilensin
      await s.yenile()
    } else {
      sifreKaydet(m, sifre)
      s.guncelle((v) => ({ ...v, uyeler: v.uyeler.map((x) => (x.id === s.ben!.id ? { ...x, mail: m } : x)) }))
      s.kaydet('hesap', 'e-postasını değiştirdi')
    }
    try { localStorage.setItem('alfaeta-son-mail', m) } catch { /* */ }
    degisti(m); s.tost('E-postan değişti'); kapat()
  }

  const calistir = (is: () => Promise<void>) => {
    if (bekle) return
    setHata(''); setBekle(true)
    void is().catch(() => setHata('Bağlantı kurulamadı, tekrar dene.')).finally(() => setBekle(false))
  }
  const hataSatiri = hata && <div style={{ color: '#D93838', fontSize: 12.5, marginTop: 8 }}>{hata}</div>
  return (
    <Pencere kapat={kapat} genislik={440}>
      <h2>E-postanı değiştir</h2>
      {adim === 'mail' ? (
        <>
          <div className="etk" style={{ marginBottom: 14 }}>Yeni adresine bir kod göndereceğiz. Eski mailine ulaşman gerekmez. Bundan sonra girişte ve şifre sıfırlarken yeni adresini kullanırsın.</div>
          <div className="form-satir"><label>Yeni e-posta</label><input className="alan" type="email" autoComplete="email" placeholder="ornek@gmail.com" autoFocus value={yeni} onChange={(e) => setYeni(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && calistir(kodGonder)} /></div>
          <div className="form-satir" style={{ marginBottom: 6 }}><label>Şifre</label><SifreAlan deger={sifre} degis={setSifre} yer="Şifren" enter={() => calistir(kodGonder)} /></div>
          {hataSatiri}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn" disabled={bekle} onClick={() => calistir(kodGonder)}>Kod gönder</button></div>
        </>
      ) : (
        <>
          <div className="etk" style={{ marginBottom: 14 }}><b>{m}</b> <span>adresine gelen kodu yaz. Gelmediyse istenmeyen klasörüne bak.</span>{!ONLINE && <b> Demo: herhangi 6 rakam.</b>}</div>
          <input className="alan" aria-label="Kod" placeholder="000000" inputMode="numeric" autoComplete="one-time-code" maxLength={8} autoFocus value={kod} onChange={(e) => setKod(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Enter' && calistir(onayla)} style={{ letterSpacing: '.3em', fontSize: 18 }} />
          {hataSatiri}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 16 }}><button className="giris-link" disabled={bekle} onClick={() => calistir(kodGonder)}>Yeni kod iste</button><span style={{ flex: 1 }} /><button className="btn ince" onClick={() => { setHata(''); setAdim('mail') }}>Geri</button><button className="btn" disabled={bekle} onClick={() => calistir(onayla)}>E-postayı değiştir</button></div>
        </>
      )}
    </Pencere>
  )
}

function DondurPenceresi({ kapat }: { kapat: () => void }) {
  const s = useS()
  const u = s.ben!
  const dondur = () => {
    s.guncelle((v) => ({ ...v, uyeler: v.uyeler.map((x) => (x.id === u.id ? { ...x, donduruldu: true, durum: 'off' } : x)) }))
    s.kaydet('hesap', 'hesabını devre dışı bıraktı')
    kapat(); s.katmanAc(null); s.cikisYap()
  }
  return (
    <Pencere kapat={kapat} genislik={460}>
      <h2>Hesabını devre dışı bırak?</h2>
      <ul className="madde">
        <li>Profilin ekipte soluk ve “Hesap dondurulmuş” olarak görünür.</li>
        <li>Sana bildirim gitmez, görev ve etiket bildirimleri durur.</li>
        <li>Mesajların, raporların ve yoklama kayıtların olduğu gibi kalır.</li>
        <li>Tekrar giriş yaptığında hesabın kendiliğinden açılır.</li>
      </ul>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn kirmizi" onClick={dondur}>Devre dışı bırak</button></div>
    </Pencere>
  )
}

function SilPenceresi({ mail, kapat }: { mail: string; kapat: () => void }) {
  const s = useS()
  const u = s.ben!
  const [ad, setAd] = useState('')
  const [sifre, setSifre] = useState('')
  const [hata, setHata] = useState('')
  const ana = u.rol === 'ana'
  const tarih = new Date(Date.now() + 14 * 864e5)
  const tarihYaz = `${tarih.getDate()} ${AYLAR[tarih.getMonth()]} ${tarih.getFullYear()}`
  const sil = async () => {
    if (ad.trim().toLocaleLowerCase('tr') !== u.ad.toLocaleLowerCase('tr')) return setHata('Adını ve soyadını tam olarak yaz.')
    if (!(await sifreDogru(mail, sifre))) return setHata('Şifren yanlış.')
    const z = `${tarih.getFullYear()}-${String(tarih.getMonth() + 1).padStart(2, '0')}-${String(tarih.getDate()).padStart(2, '0')}`
    s.guncelle((v) => ({ ...v, uyeler: v.uyeler.map((x) => (x.id === u.id ? { ...x, silinecek: z, durum: 'off' } : x)) }))
    s.kaydet('hesap', 'hesabını silme isteği verdi', `${tarihYaz} tarihinde kalıcı olarak silinecek. Bu tarihten önce giriş yaparsa istek iptal olur.`)
    kapat(); s.katmanAc(null); s.cikisYap()
  }
  return (
    <Pencere kapat={kapat} genislik={480}>
      <h2 style={{ color: '#D93838' }}>Hesabı sil</h2>
      {ana ? (
        <>
          <div className="not-kutu uyari"><I n="crown" s={15} /> Takım kaptanısın. Hesabını silmeden önce takım kaptanlığını başka birine devretmelisin (Sezon ayarları › Üyeler).</div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}><button className="btn ince" onClick={kapat}>Tamam</button></div>
        </>
      ) : (
        <>
          <div className="etk" style={{ margin: '4px 0 10px' }}>Hesabın 14 gün sonra, <b>{tarihYaz}</b> tarihinde kalıcı olarak silinir. Bu süre içinde giriş yaparsan silme iptal olur.</div>
          <ul className="madde">
            <li>Profilin, fotoğrafın, mailin, şifren ve ZETA sohbetlerin silinir.</li>
            <li>Mesajların, raporların, taahhütnamen ve yoklama kayıtların silinir.</li>
            <li>Dosya Arşivi'ne yüklediğin dosyalar da silinir.</li>
            <li>Sezon arşivinde adın yerine “Eski üye” yazar.</li>
            <li>Galeriye eklediğin fotoğraflar, takımın görev ve test kayıtları ile başkalarının mesajlarında geçen adın kalır. Bunlar için kaptanına yaz.</li>
            <li>Takım kaptanı etkinlik kaydında bu isteği görür.</li>
          </ul>
          <div className="form-satir" style={{ marginTop: 12 }}><label>Onaylamak için adını ve soyadını yaz: <b>{u.ad}</b></label><input className="alan" value={ad} onChange={(e) => { setAd(e.target.value); setHata('') }} placeholder={u.ad} /></div>
          <div className="form-satir"><label>Şifren</label><SifreAlan deger={sifre} degis={(v) => { setSifre(v); setHata('') }} yer="Şifren" enter={sil} /></div>
          {hata && <div style={{ color: '#D93838', fontSize: 12.5 }}>{hata}</div>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn kirmizi" disabled={!ad.trim() || !sifre} onClick={sil}>Hesabımı sil</button></div>
        </>
      )}
    </Pencere>
  )
}

function Etkinlik() {
  const { ayar, ayarla, ben } = useS()
  const u = ben!
  const ornek = u.uygulama ?? 'Fusion 360'
  return (
    <>
      <h2>Etkinlik durumu</h2>
      <div className="etk" style={{ marginBottom: 14 }}>Takım arkadaşların profilinde hangi programda çalıştığını görür (ör. “Fusion 360 kullanıyor”).</div>
      <div className="satir"><div style={{ flex: 1 }}><b style={{ fontWeight: 550 }}>Kullandığım uygulamayı göster</b><div className="etk">Sadece aşağıdaki listedeki programlar algılanır. Tarayıcın, mesajların ya da başka programların asla görünmez.</div></div><Anahtar acik={ayar.uygulamaDurumu} degis={(v) => ayarla({ uygulamaDurumu: v })} /></div>
      <div className="satir" style={{ opacity: ayar.uygulamaDurumu ? 1 : 0.45, pointerEvents: ayar.uygulamaDurumu ? undefined : 'none' }}><div style={{ flex: 1 }}><b style={{ fontWeight: 550 }}>Proje adını da göster</b><div className="etk">Pencere başlığındaki dosya adı da görünür (ör. “BMS_kart”). Mac'te Ekran Kaydı izni ister.</div></div><Anahtar acik={ayar.projeGoster} degis={(v) => ayarla({ projeGoster: v })} /></div>
      <div className="form-baslik" style={{ margin: '18px 0 8px' }}>Önizleme</div>
      <div className="kullaniyor" style={{ opacity: ayar.uygulamaDurumu ? 1 : 0.45 }}>
        {ayar.uygulamaDurumu ? <><UygulamaIkon ad={ornek} s={40} /><div><div style={{ fontWeight: 650 }}>{ornek}</div><div className="etk" style={{ fontSize: 12 }}>{ayar.projeGoster ? (u.proje ?? 'Şasi v4') : 'Proje adı gizli'} · 42:10</div></div></> : <span className="etk">Etkinliğin kimseye görünmüyor.</span>}
      </div>
      <div className="form-baslik" style={{ margin: '20px 0 8px' }}>Algılanan programlar</div>
      <div className="uyg-liste">
        {UYGULAMALAR.map(([ad]) => <div key={ad} className="uyg-oge"><UygulamaIkon ad={ad} s={26} /><span>{ad}</span></div>)}
      </div>
    </>
  )
}

/** Web/PWA: yayındaki sayfanın ana dosyası bu sekmede çalışandan farklı mı (dosya adları içerikten üretilir) */
async function webYeniSurumVar(): Promise<boolean> {
  const calisan = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]')?.getAttribute('src')
  if (!calisan) return false
  const r = await fetch('/', { cache: 'no-store' })
  if (!r.ok) throw new Error(String(r.status))
  return !(await r.text()).includes(calisan)
}

function LisansPenceresi({ kapat }: { kapat: () => void }) {
  const [metin, setMetin] = useState('')
  useEffect(() => {
    void fetch('/lisanslar.txt').then((r) => (r.ok ? r.text() : Promise.reject(new Error()))).then(setMetin).catch(() => setMetin('Lisans listesi açılamadı.'))
  }, [])
  return (
    <Pencere kapat={kapat} genislik={680}>
      <h2>Açık kaynak lisansları</h2>
      <div className="etk" style={{ margin: '4px 0 12px' }}>Uygulama bu açık kaynak projeleri kullanır. Hepsinin hakları kendi sahiplerinindir.</div>
      <div className="secilebilir" tabIndex={0} style={{ maxHeight: '58vh', overflow: 'auto', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 12, lineHeight: 1.5 }}>{metin || 'Yükleniyor…'}</div>
    </Pencere>
  )
}

function Hakkinda() {
  const s = useS()
  const [lisans, setLisans] = useState(false)
  const [durum, setDurum] = useState<'bosta' | 'denetle' | 'indir'>('bosta')
  const denetle = async () => {
    if (durum !== 'bosta') return
    setDurum('denetle')
    if (ONLINE && '__TAURI_INTERNALS__' in window) {
      try {
        const { check } = await import('@tauri-apps/plugin-updater')
        const g = await check({ timeout: 30_000 })
        if (!g) { setDurum('bosta'); s.tost('En güncel sürümü kullanıyorsun'); return }
        setDurum('indir')
        s.tost(`Sürüm ${g.version} indiriliyor…`)
        await g.downloadAndInstall()
        const { relaunch } = await import('@tauri-apps/plugin-process')
        await relaunch()
      } catch (e) {
        setDurum('bosta')
        const detay = typeof e === 'string' ? e : e instanceof Error ? e.message : ''
        s.tost(`Güncelleme denetlenemedi${detay ? `: ${detay}` : ''}`)
      }
      return
    }
    try {
      if (ONLINE && await webYeniSurumVar()) {
        setDurum('indir')
        s.tost('Yeni sürüm bulundu, sayfa yenileniyor…')
        setTimeout(() => window.location.reload(), 700)
        return
      }
      setDurum('bosta'); s.tost('En güncel sürümü kullanıyorsun')
    } catch { setDurum('bosta'); s.tost('Güncelleme denetlenemedi, bağlantını kontrol et') }
  }
  return (
    <>
      <div style={{ textAlign: 'center', paddingTop: 20 }}>
        <TakimLogo alt="" style={{ width: 84, height: 84, borderRadius: 20, boxShadow: 'var(--golge)' }} />
        <h2 style={{ marginTop: 12 }}>Alfa Eta</h2>
        <div className="etk">Elektrikli Araç Takımı · Takım uygulaması</div>
        <div className="etk" style={{ marginTop: 4 }}>Sürüm {__SURUM__}{s.online ? '' : ' (demo)'} · {aktifSezon(s.veri).ad} sezonu</div>
        <button className="btn kucuk" style={{ marginTop: 12 }} disabled={durum !== 'bosta'} onClick={() => void denetle()}><I n="rotate" s={14} /> {durum === 'indir' ? 'İndiriliyor…' : durum === 'denetle' ? 'Denetleniyor…' : 'Güncellemeleri denetle'}</button>
      </div>
      <div className="blok" style={{ marginTop: 22 }}>
        <div className="satir"><span className="etk" style={{ width: 110 }}>Geliştiren</span><span><b>Cevdet Enes Araz</b><div className="etk" style={{ fontSize: 12.5, marginTop: 2 }}>Elektronik Mühendisliği</div></span></div>
        <div className="satir"><span className="etk" style={{ width: 110 }}>Kurum</span>Gebze Teknik Üniversitesi</div>
        {!ONLINE && <div className="satir"><span className="etk" style={{ width: 110 }}>Demo verisi</span>İsimler temsilidir, sayılar örnektir.</div>}
      </div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 16 }}>
        <button className="btn ince" onClick={() => s.turYeniden()}><I n="help" s={14} /> Tanıtım turunu yeniden başlat</button>
        <button className="btn ince" onClick={() => { s.katmanAc(null); s.git({ sayfa: 'kanal', kanal: 'kurallar' }) }}><I n="scroll-text" s={14} /> Takım kuralları</button>
      </div>
      <div style={{ textAlign: 'center', marginTop: 12 }}><button className="etk giris-link" onClick={() => setLisans(true)}>Açık kaynak lisansları</button></div>
      {lisans && <LisansPenceresi kapat={() => setLisans(false)} />}
      {!ONLINE && <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 8 }}>
        <button className="btn ince kucuk" onClick={() => s.sifirdanBasla()}><I n="sparkles" s={13} /> Sıfırdan kurulumu dene</button>
        <button className="btn ince kucuk" onClick={() => s.sifirla()}><I n="rotate" s={13} /> Örnek veriye dön</button>
      </div>}
    </>
  )
}

function Kisayollar() {
  const s = useS()
  const { ayar, ayarla } = s
  const [kayit, setKayit] = useState<KisayolId | null>(null)
  const ozel = ayar.kisayollar ?? {}
  const degisti = KISAYOLLAR.some((k) => kisayolAl(ozel, k.id) !== k.varsayilan) || ayar.sayfaKisayol === false

  useEffect(() => {
    if (!kayit) {
      delete document.body.dataset.kisayolKayit
      return
    }
    document.body.dataset.kisayolKayit = '1'
    const dinle = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.key === 'Escape') { setKayit(null); return }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        ayarla({ kisayollar: { ...ozel, [kayit]: '' } })
        s.tost('Kısayol temizlendi')
        setKayit(null)
        return
      }
      const yeni = olaydanKisayol(e)
      if (!yeni) return
      const cakisan = KISAYOLLAR.find((k) => k.id !== kayit && kisayolAl(ozel, k.id) === yeni)
      if (cakisan) {
        s.tost(`Bu kısayol zaten "${cakisan.ad}" için kullanılıyor`)
        return
      }
      ayarla({ kisayollar: { ...ozel, [kayit]: yeni } })
      s.tost(`Kısayol güncellendi: ${kisayolYazi(yeni)}`)
      setKayit(null)
    }
    window.addEventListener('keydown', dinle, true)
    return () => {
      window.removeEventListener('keydown', dinle, true)
      delete document.body.dataset.kisayolKayit
    }
  }, [kayit, ozel, ayarla, s])

  const tekSifirla = (id: KisayolId) => {
    const sonraki = { ...ozel }
    delete sonraki[id]
    ayarla({ kisayollar: sonraki })
  }
  const tumunuSifirla = () => {
    ayarla({ kisayollar: undefined, sayfaKisayol: true })
    setKayit(null)
    s.tost('Tüm kısayollar varsayılana döndürüldü')
  }

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <h2 style={{ margin: 0 }}>Kısayollar</h2>
        {degisti && (
          <button type="button" className="btn ince kucuk" style={{ marginLeft: 'auto' }} onClick={tumunuSifirla}>
            <I n="rotate" s={12} /> Varsayılana sıfırla
          </button>
        )}
      </div>
      <div className="etk" style={{ margin: '4px 0 18px' }}>
        Değiştirmek istediğin kısayola tıkla ve yeni tuş kombinasyonuna bas. Silmek için <kbd className="ks-kbd">Backspace</kbd>, iptal için <kbd className="ks-kbd">Esc</kbd>.
      </div>

      <div className="form-baslik" style={{ marginBottom: 6 }}>Uygulama kısayolları</div>
      {KISAYOLLAR.map((k) => {
        const combo = kisayolAl(ozel, k.id)
        const tuslar = kisayolTuslar(combo)
        const kayitta = kayit === k.id
        const farkli = combo !== VARSAYILAN_KISAYOLLAR[k.id]
        return (
          <div key={k.id} className="satir kisayol-satir">
            <div style={{ flex: 1, minWidth: 0 }}>
              <b style={{ fontWeight: 550 }}>{k.ad}</b>
              <div className="etk">{k.aciklama}</div>
            </div>
            {farkli && !kayitta && (
              <button type="button" className="ikon-btn" title="Varsayılana döndür" onClick={() => tekSifirla(k.id)}>
                <I n="rotate" s={13} />
              </button>
            )}
            <button
              type="button"
              className={`kisayol-tus-btn ${kayitta ? 'kayit' : ''} ${!combo && !kayitta ? 'bos' : ''}`}
              onClick={() => setKayit(kayitta ? null : k.id)}
            >
              {kayitta ? (
                <span>Tuşlara bas…</span>
              ) : tuslar.length ? (
                tuslar.map((t, i) => <kbd key={i} className="ks-kbd">{t}</kbd>)
              ) : (
                <span>Atanmadı</span>
              )}
            </button>
          </div>
        )
      })}

      <div className="form-baslik" style={{ margin: '20px 0 6px' }}>Gezinme ve sohbet</div>
      <div className="satir">
        <div style={{ flex: 1 }}>
          <b style={{ fontWeight: 550 }}>Sayı tuşlarıyla sayfa değiştir ({KMD}1 – {KMD}9)</b>
          <div className="etk">Sol menüdeki ilk 9 sayfaya sayı tuşlarıyla hızlı geç.</div>
        </div>
        <Anahtar acik={ayar.sayfaKisayol !== false} degis={(v) => ayarla({ sayfaKisayol: v })} />
      </div>
      <div className="satir">
        <div style={{ flex: 1 }}><b style={{ fontWeight: 550 }}>Açık pencereyi kapat</b></div>
        <kbd className="ks-kbd">Esc</kbd>
      </div>
      <div className="satir">
        <div style={{ flex: 1 }}><b style={{ fontWeight: 550 }}>Arama sonuçlarında gezin</b></div>
        <span style={{ display: 'inline-flex', gap: 4 }}><kbd className="ks-kbd">↑</kbd><kbd className="ks-kbd">↓</kbd><kbd className="ks-kbd">Enter</kbd></span>
      </div>
      <div className="satir">
        <div style={{ flex: 1 }}><b style={{ fontWeight: 550 }}>Sohbette yeni satır</b><div className="etk">Enter gönderir, Shift+Enter alt satıra geçer.</div></div>
        <span style={{ display: 'inline-flex', gap: 4 }}><kbd className="ks-kbd">Shift</kbd><kbd className="ks-kbd">Enter</kbd></span>
      </div>
    </>
  )
}
