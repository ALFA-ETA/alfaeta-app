import { useState } from 'react'
import { aktifSezon, birim, BIRIMLER, ESKI_UYELER, KADRO_ROL, type BirimId, type GaleriFoto, type KadroKisi, type Sezon, type Uye } from '../data/demo'
import { yeniId } from '../hesap'
import { useS } from '../store'
import { Av, DepoImg, I, kisiSecenek, Pencere, Rozet, Secici, Sekme, Ust } from '../ui'
import { resimYukle } from '../depo'

function kucult(f: File): Promise<string> {
  return new Promise((ok) => {
    const r = new FileReader()
    r.onload = () => {
      const img = new Image()
      img.onload = () => {
        const o = Math.min(1, 900 / Math.max(img.width, img.height))
        const c = document.createElement('canvas'); c.width = img.width * o; c.height = img.height * o
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.8))
      }
      img.src = r.result as string
    }
    r.readAsDataURL(f)
  })
}

// Geçmiş sezon ekleme / düzenleme (sadece takım kaptanı). Kapak ve fotoğraflar o sezonun galerisine eklenir.
export function SezonFormu({ z, kapat }: { z?: Sezon; kapat: () => void }) {
  const s = useS()
  const simdi = Number(aktifSezon(s.veri).id.slice(0, 4))
  const [yil, setYil] = useState(() => z ? Number(z.id.slice(0, 4)) : Array.from({ length: 12 }, (_, i) => simdi - 1 - i).find((y) => !s.veri.sezonlar.some((x) => x.id === `${y}-${String(y + 1).slice(2)}`)) ?? simdi - 1)
  const [f, setF] = useState({ kaptan: z?.kaptan === '—' ? '' : z?.kaptan ?? '', arac: z?.arac === '—' ? '' : z?.arac ?? '', sonuc: z?.sonuc ?? '', aciklama: z?.aciklama ?? '', uyeSayisi: z?.uyeSayisi ?? 0 })
  const [fotolar, setFotolar] = useState<File[]>([])
  const id = `${yil}-${String(yil + 1).slice(2)}`
  const ad = `${yil}–${String(yil + 1).slice(2)}`
  const var_ = !z && s.veri.sezonlar.some((x) => x.id === id)
  const kaydet = async () => {
    if (var_) return
    const yeni: Sezon = { ...(z ?? { id, ad, aktif: false, kadro: [] }), kaptan: f.kaptan.trim() || '—', arac: f.arac.trim() || '—', sonuc: f.sonuc.trim() || 'Bilgi eklenmedi', aciklama: f.aciklama.trim() || undefined, uyeSayisi: Number(f.uyeSayisi) || 0 }
    const g: GaleriFoto[] = await Promise.all(fotolar.map(async (x) => ({ id: yeniId('g'), sezon: yeni.id, aciklama: x.name.replace(/\.[^.]+$/, ''), renk: '#444', resim: await resimYukle(await kucult(x), x.name.replace(/\.[^.]+$/, ''), 'galeri') })))
    s.guncelle((v) => ({ ...v, sezonlar: z ? v.sezonlar.map((x) => (x.id === z.id ? yeni : x)) : [...v.sezonlar, yeni].sort((a, b) => Number(b.aktif) - Number(a.aktif) || b.id.localeCompare(a.id)), galeri: [...g, ...v.galeri] }))
    s.kaydet('sezon', z ? `${yeni.ad} sezonunun bilgilerini düzenledi` : `Geçmiş sezon ekledi: ${yeni.ad}`, [yeni.arac, yeni.sonuc].filter(Boolean).join(' · '))
    s.tost(z ? 'Sezon bilgileri güncellendi' : `${yeni.ad} sezonu eklendi, Dosya Arşivi'nde klasörü de açıldı`)
    kapat()
  }
  const alan = (k: 'kaptan' | 'arac' | 'sonuc', a: string, yer: string) => <div className="form-satir"><label>{a}</label><input className="alan" placeholder={yer} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>
  return (
    <Pencere kapat={kapat} genislik={520}>
      <h2>{z ? `${z.ad} sezonunu düzenle` : 'Geçmiş sezon ekle'}</h2>
      <div className="etk" style={{ margin: '4px 0 14px' }}>Geçmiş sezonlar arşivde salt okunur görünür. Kadroyu ekledikten sonra sezon sayfasından kişi ekleyebilirsin.</div>
      {!z && <div className="form-satir"><label>Sezon</label>
        <Secici<number> genislik="100%" deger={yil} degis={setYil} secenekler={Array.from({ length: 12 }, (_, i) => simdi - 1 - i).map((y) => ({ id: y, ad: `${y}–${String(y + 1).slice(2)}${s.veri.sezonlar.some((x) => x.id === `${y}-${String(y + 1).slice(2)}`) ? ' (zaten var)' : ''}` }))} />
        {var_ && <div className="etk" style={{ color: '#D93838', marginTop: 4 }}>Bu sezon zaten arşivde.</div>}</div>}
      {alan('kaptan', 'Takım kaptanı', 'Ad Soyad')}
      {alan('arac', 'Araç', 'Ör. ETAFLY')}
      {alan('sonuc', 'Sonuç ve başarılar', 'Ör. TEKNOFEST finalisti')}
      <div className="form-satir"><label>Açıklama</label><textarea className="alan" rows={3} placeholder="O sezon neler yapıldı, öne çıkanlar" value={f.aciklama} onChange={(e) => setF({ ...f, aciklama: e.target.value })} /></div>
      <div className="form-satir"><label>Üye sayısı</label><input className="alan" type="number" min={0} style={{ width: 120 }} value={f.uyeSayisi || ''} onChange={(e) => setF({ ...f, uyeSayisi: Number(e.target.value) })} /></div>
      <div className="form-satir"><label>Fotoğraflar (kapak ve galeri)</label>
        <label className="btn ince kucuk" style={{ alignSelf: 'flex-start' }}><I n="upload" s={13} /> Fotoğraf seç{fotolar.length ? ` · ${fotolar.length} seçildi` : ''}<input type="file" accept="image/*" multiple hidden onChange={(e) => { setFotolar([...(e.target.files ?? [])]); e.target.value = '' }} /></label></div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn" disabled={var_} onClick={() => void kaydet()}><I n="check" s={14} /> {z ? 'Kaydet' : 'Sezonu ekle'}</button></div>
    </Pencere>
  )
}

// Geçmiş sezon kadrosuna kişi ekleme: hesabı olan üye seçilir ya da sadece isim kaydı açılır.
function KadroEkle({ z, kapat }: { z: Sezon; kapat: () => void }) {
  const s = useS()
  const [tip, setTip] = useState<'hesap' | 'isim'>('hesap')
  const [uye, setUye] = useState<string>()
  const [ad, setAd] = useState('')
  const [bi, setBi] = useState<BirimId>('elektronik')
  const [rol, setRol] = useState<KadroKisi['rol']>('uye')
  const u = uye ? s.uye(uye) : undefined
  const kaydet = () => {
    // İsimle eklenen kişinin hesabı varsa sahipsiz kayıt açılmaz, doğrudan hesaba bağlanır
    const esAd = (x: string) => x.trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr')
    const hesapli = tip === 'isim' ? s.veri.uyeler.find((x) => esAd(x.ad) === esAd(ad)) : u
    if (tip === 'isim' && !ad.trim()) return
    if ((z.kadro ?? []).some((x) => (hesapli && x.uye === hesapli.id) || esAd(x.ad) === esAd(hesapli?.ad ?? ad))) return s.tost(`${hesapli?.ad ?? ad.trim()} zaten ${z.ad} kadrosunda`)
    const k: KadroKisi = hesapli ? { id: yeniId('kd'), ad: hesapli.ad, birim: bi, rol, uye: hesapli.id } : { id: yeniId('kd'), ad: ad.trim(), birim: bi, rol }
    s.guncelle((v) => ({ ...v, sezonlar: v.sezonlar.map((x) => (x.id === z.id ? { ...x, kadro: [...(x.kadro ?? []), k] } : x)) }))
    s.kaydet('sezon', `${z.ad} kadrosuna ${k.ad} kişisini ekledi`, `${birim(k.birim).kisa} · ${KADRO_ROL[k.rol]}${k.uye ? ' · hesaba bağlı' : ''}`)
    s.tost(`${k.ad} ${z.ad} kadrosuna eklendi`); kapat()
  }
  return (
    <Pencere kapat={kapat} genislik={460}>
      <h2>{z.ad} kadrosuna kişi ekle</h2>
      <div style={{ margin: '10px 0 14px' }}><Sekme secenek={[['hesap', 'Hesabı olan üye'], ['isim', 'Hesabı yok']]} deger={tip} degis={setTip} /></div>
      {tip === 'hesap'
        ? <div className="form-satir"><label>Üye</label><Secici ara genislik="100%" yer="Üye seç" deger={uye} degis={(x: string) => { setUye(x); const y = s.uye(x); if (y) setBi(y.birim) }} secenekler={kisiSecenek(s.veri.uyeler.filter((x) => !(z.kadro ?? []).some((k) => k.uye === x.id)))} /></div>
        : <div className="form-satir"><label>Ad Soyad</label><input className="alan" value={ad} placeholder="Ayrılmış ya da mezun üye" onChange={(e) => setAd(e.target.value)} /><div className="etk" style={{ fontSize: 12, marginTop: 4 }}>Kişi sonradan hesap açarsa sezon sayfasından hesabına bağlayabilirsin.</div></div>}
      <div className="form-satir"><label>O sezondaki birimi</label><Secici<BirimId> genislik="100%" deger={bi} degis={setBi} secenekler={BIRIMLER.map((b) => ({ id: b.id, ad: b.ad }))} /></div>
      <div className="form-satir"><label>Rolü</label><Secici<KadroKisi['rol']> genislik="100%" deger={rol} degis={setRol} secenekler={(Object.keys(KADRO_ROL) as KadroKisi['rol'][]).map((r) => ({ id: r, ad: KADRO_ROL[r] }))} /></div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn" disabled={tip === 'hesap' ? !u : !ad.trim()} onClick={kaydet}><I n="plus" s={14} /> Ekle</button></div>
    </Pencere>
  )
}

function Galeri({ liste }: { liste: GaleriFoto[] }) {
  const [buyuk, setBuyuk] = useState<GaleriFoto | null>(null)
  const src = (g: GaleriFoto) => (/^(data:|sb:|idb:|https?:|\/)/.test(g.resim ?? '') ? g.resim : `/${g.resim}`)
  return (
    <>
      <div className="galeri">
        {liste.map((g) => (
          <button key={g.id} className="galeri-kare" style={{ background: `linear-gradient(140deg, ${g.renk}, color-mix(in srgb, ${g.renk} 45%, #111))` }} onClick={() => setBuyuk(g)}>
            {g.resim ? <DepoImg src={src(g)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <I n="image" s={30} c="rgba(255,255,255,.7)" w={1.5} />}
            <span>{g.aciklama}</span>
          </button>
        ))}
      </div>
      {liste.length === 0 && <div className="bos">Bu sezonda fotoğraf yok.</div>}
      {buyuk && (
        <Pencere kapat={() => setBuyuk(null)} genislik={760}>
          <div style={{ borderRadius: 12, overflow: 'hidden', background: buyuk.renk, aspectRatio: '16/10', display: 'grid', placeItems: 'center' }}>
            {buyuk.resim ? <DepoImg src={src(buyuk)} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#111' }} /> : <I n="image" s={60} c="rgba(255,255,255,.6)" />}
          </div>
          <div style={{ marginTop: 10 }}><b>{buyuk.aciklama}</b> <span className="etk">· {buyuk.sezon.replace('-', '–')} sezonu</span></div>
        </Pencere>
      )}
    </>
  )
}

function sezonUyeSayisi(uyeler: Uye[], z: Sezon): number {
  if (z.aktif) return uyeler.filter((u) => !u.ayrildi).length
  const kadro = z.kadro ?? []
  const bagli = new Set(kadro.map((k) => k.uye).filter(Boolean))
  const gecmis = uyeler.filter((u) => !bagli.has(u.id) && (u.gecmis ?? []).some((g) => g.sezon === z.ad)).length
  const eski = ESKI_UYELER.filter((u) => u.sezon === z.id).length
  return Math.max(z.uyeSayisi ?? 0, kadro.length + gecmis + eski)
}

export default function Sezonlar() {
  const s = useS()
  const { veri, t, sezonSec, ben, ana } = s
  const [filtre, setFiltre] = useState('hepsi')
  const [form, setForm] = useState(false)
  const liste = veri.galeri.filter((g) => filtre === 'hepsi' || g.sezon === filtre)
  const ekle = async (fl: FileList | null) => {
    const f = [...(fl ?? [])].filter((x) => x.type.startsWith('image/'))
    if (!f.length) return
    const yeni: GaleriFoto[] = await Promise.all(f.map(async (x) => ({ id: yeniId('g'), sezon: s.aktifSezonId, aciklama: x.name.replace(/\.[^.]+$/, ''), renk: '#444', resim: await resimYukle(await kucult(x), x.name.replace(/\.[^.]+$/, ''), 'galeri') })))
    s.guncelle((v) => ({ ...v, galeri: [...yeni, ...v.galeri] }))
    s.tost(`${yeni.length} fotoğraf galeriye eklendi`)
  }
  return (
    <>
      <Ust baslik={t('Sezonlar ve Galeri')} alt={`${veri.sezonlar.length} sezon`}>
        {ana && <button className="btn sag" onClick={() => setForm(true)}><I n="plus" s={15} /> Geçmiş sezon ekle</button>}
      </Ust>
      {form && <SezonFormu kapat={() => setForm(false)} />}
      <div className="icerik">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 10, marginBottom: 22 }}>
          {veri.sezonlar.map((z) => {
            const uyeSayisi = sezonUyeSayisi(veri.uyeler, z)
            return (
              <button key={z.id} className="blok" style={{ textAlign: 'left', borderColor: z.aktif ? 'var(--ton)' : undefined, background: z.aktif ? 'color-mix(in srgb, var(--ton) 6%, var(--panel))' : undefined }} onClick={() => sezonSec(z.id)}>
                <div style={{ display: 'flex', alignItems: 'center' }}><b style={{ fontSize: 16 }}>{z.ad}</b>{z.aktif && <Rozet style={{ marginLeft: 'auto' }}>Aktif</Rozet>}</div>
                <div className="etk" style={{ margin: '4px 0 8px' }}>Kaptan: {z.kaptan}</div>
                {z.arac && <div style={{ fontSize: 13 }}><I n="car" s={13} /> {z.arac}</div>}
                {z.sonuc && <div className="etk" style={{ fontSize: 12.5, marginTop: 4 }}>{z.sonuc}</div>}
                {!!uyeSayisi && <div className="etk" style={{ marginTop: 4 }}><I n="users" s={11} /> {uyeSayisi} üye</div>}
              </button>
            )
          })}
          {ana && veri.sezonlar.length < 3 && (
            <button className="blok sezon-ekle-kart" onClick={() => setForm(true)}><I n="plus" s={20} /><b>Geçmiş sezonları ekle</b><span className="etk">Her yıl gelenler takımın geçmişini görsün: araç, sonuç, kadro ve fotoğraflar.</span></button>
          )}
        </div>
        <div className="blok">
          <h3>Galeri
            <span style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
              <Secici<string> kucuk sagaYasla genislik={150} deger={filtre} degis={setFiltre} secenekler={[{ id: 'hepsi', ad: 'Tüm sezonlar' }, ...veri.sezonlar.map((z) => ({ id: z.id, ad: z.ad }))]} />
              {(ben!.birim === 'sosyal' || ben!.rol !== 'uye') && <label className="btn kucuk"><I n="upload" s={13} /> Fotoğraf ekle<input type="file" accept="image/*" multiple hidden onChange={(e) => { void ekle(e.target.files); e.target.value = '' }} /></label>}
            </span>
          </h3>
          <Galeri liste={liste} />
        </div>
      </div>
    </>
  )
}

export function SezonSayfasi() {
  const s = useS()
  const { veri, sezon, sezonSec } = s
  const z = veri.sezonlar.find((x) => x.id === sezon) ?? veri.sezonlar[0]
  const [form, setForm] = useState(false)
  const [ekle, setEkle] = useState(false)
  const [bagla, setBagla] = useState<string | null>(null)
  const ana = s.ana
  const kadro = ESKI_UYELER.filter((u) => u.sezon === z.id)
  const yeniKadro = z.kadro ?? []
  const kadroGuncelle = (f: (l: KadroKisi[]) => KadroKisi[]) => s.guncelle((v) => ({ ...v, sezonlar: v.sezonlar.map((x) => (x.id === z.id ? { ...x, kadro: f(x.kadro ?? []) } : x)) }))
  const fotoEkle = async (fl: FileList | null) => {
    const f = [...(fl ?? [])].filter((x) => x.type.startsWith('image/')); if (!f.length) return
    const g: GaleriFoto[] = await Promise.all(f.map(async (x) => ({ id: yeniId('g'), sezon: z.id, aciklama: x.name.replace(/\.[^.]+$/, ''), renk: '#444', resim: await resimYukle(await kucult(x), x.name.replace(/\.[^.]+$/, ''), 'galeri') })))
    s.guncelle((v) => ({ ...v, galeri: [...g, ...v.galeri] })); s.kaydet('sezon', `${z.ad} galerisine ${g.length} fotoğraf ekledi`); s.tost(`${g.length} fotoğraf eklendi`)
  }
  const uyeSayisi = sezonUyeSayisi(veri.uyeler, z)
  const gecmis = veri.uyeler.flatMap((u) => (u.gecmis ?? []).filter((g) => g.sezon === z.ad).map((g) => ({ ad: u.ad, ...g })))
  return (
    <>
      <Ust baslik={`${z.ad} ${s.t('Sezonu')}`} alt={<><I n="lock" s={12} /> {s.t('salt okunur arşiv')}</>}>
        <span className="sag" style={{ display: 'flex', gap: 8 }}>
          {ana && !z.aktif && <button className="btn ince" onClick={() => setForm(true)}><I n="pencil" s={14} /> Düzenle</button>}
          {!z.aktif && <button className="btn ince" onClick={() => sezonSec(s.aktifSezonId)}><I n="rotate" s={14} /> {s.t('Aktif sezona dön')}</button>}
        </span>
      </Ust>
      {form && <SezonFormu z={z} kapat={() => setForm(false)} />}
      {ekle && <KadroEkle z={z} kapat={() => setEkle(false)} />}
      <div className="icerik">
        {/yanki/i.test(z.arac ?? '') && <div className="sezon-arac"><div><div className="etk">{z.ad} sezon aracı</div><h2>{z.arac}</h2></div><img src="/acilis/yanki-yan.webp" alt="YANKI sezon aracı" /></div>}
        <div className="izgara" style={{ gridTemplateColumns: '1fr 1.3fr' }}>
          <div className="izgara" style={{ gap: 12 }}>
            <div className="blok">
              <h3>Sezon özeti</h3>
              <div className="satir"><span className="etk" style={{ width: 90 }}>Kaptan</span><b>{z.kaptan}</b></div>
              <div className="satir"><span className="etk" style={{ width: 90 }}>Araç</span><b>{z.arac}</b></div>
              <div className="satir"><span className="etk" style={{ width: 90 }}>Sonuç</span>{z.sonuc}</div>
              {!!uyeSayisi && <div className="satir"><span className="etk" style={{ width: 90 }}>Üye sayısı</span>{uyeSayisi}</div>}
              {z.ozet?.map((o) => <div key={o.ad} className="satir"><span className="etk" style={{ width: 90 }}>{o.ad}</span>{o.deger}</div>)}
              {z.aciklama && <p style={{ margin: '8px 0 0', fontSize: 13.5, lineHeight: 1.5 }}>{z.aciklama}</p>}
            </div>
            <div className="blok">
              <h3>Kadro {ana && !z.aktif && <button className="btn ince kucuk" style={{ marginLeft: 'auto' }} onClick={() => setEkle(true)}><I n="user-plus" s={13} /> Kişi ekle</button>}</h3>
              {kadro.length + gecmis.length + yeniKadro.length === 0 && <div className="bos">Bu sezonun kadrosu eklenmedi.</div>}
              {yeniKadro.map((k) => (
                <div key={k.id} className="satir kadro-satir">
                  {k.uye ? <Av u={s.uye(k.uye)} s={24} /> : <span className="kadro-bos"><I n="user" s={13} /></span>}
                  <b>{k.ad}</b><span className="etk">{birim(k.birim).kisa}</span>
                  <span className="sag etk" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>{KADRO_ROL[k.rol]}
                    {!k.uye && ana && (bagla === k.id
                      ? <Secici kucuk ara genislik={200} yer="Hesap seç" deger={undefined} degis={(id: string) => { kadroGuncelle((l) => l.map((x) => (x.id === k.id ? { ...x, uye: id } : x))); s.kaydet('sezon', `${z.ad} kadrosunda ${k.ad} kaydını hesaba bağladı`); setBagla(null) }} secenekler={kisiSecenek(s.veri.uyeler)} />
                      : <button className="etk giris-link" onClick={() => setBagla(k.id)}>Hesaba bağla</button>)}
                    {ana && <button className="ikon-btn" style={{ width: 24, height: 24 }} aria-label="Kadrodan çıkar" onClick={() => { kadroGuncelle((l) => l.filter((x) => x.id !== k.id)); s.kaydet('sezon', `${z.ad} kadrosundan ${k.ad} kaydını çıkardı`) }}><I n="x" s={13} /></button>}
                  </span>
                </div>
              ))}
              {kadro.map((u, i) => <div key={i} className="satir"><b>{u.ad}</b><span className="etk">{u.birim}</span><span className="sag etk">{u.rol}</span></div>)}
              {gecmis.map((u, i) => <div key={'g' + i} className="satir"><b>{u.ad}</b><span className="etk">{u.birim}</span><span className="sag etk">{u.rol}</span></div>)}
            </div>
            <div className="blok etk" style={{ fontSize: 12.5 }}><I n="info" s={13} /> Geçmiş sezonlar salt okunurdur. Raporlar, görevler ve yoklamalar sezon kapanınca burada arşivlenir.</div>
          </div>
          <div className="blok"><h3>Galeri {ana && <label className="btn ince kucuk" style={{ marginLeft: 'auto' }}><I n="upload" s={13} /> Fotoğraf ekle<input type="file" accept="image/*" multiple hidden onChange={(e) => { void fotoEkle(e.target.files); e.target.value = '' }} /></label>}</h3><Galeri liste={veri.galeri.filter((g) => g.sezon === z.id)} /></div>
        </div>
      </div>
    </>
  )
}
