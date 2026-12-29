import { useState } from 'react'
import { aktifSezon, ALT_SISTEMLER, birim, BIRIMLER, ESKI_UYELER, KADRO_DURUM, KADRO_ROL, mezunMu, type BirimId, type GaleriFoto, type KadroDurum, type KadroKisi, type Sezon, type Uye } from '../data/demo'
import { yeniId } from '../hesap'
import { izinVar } from '../roller'
import { useS } from '../store'
import { Anahtar, Av, DepoImg, I, kisiSecenek, Pencere, Rozet, Secici, Sekme, Ust } from '../ui'
import GorselGoruntuleyici from '../GorselGoruntuleyici'
import { resimYukle } from '../depo'
import { UyeKarti } from './Ekip'

import { heicCevir } from '../medya'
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

/** Fotoğrafları küçültüp depoya yükler. Yüklenemeyenler kullanıcıya söylenir, yüklenenler yine de döner. */
async function fotolariYukle(dosyalar: File[], sezon: string, s: ReturnType<typeof useS>): Promise<GaleriFoto[]> {
  const tarih = new Date().toISOString()
  const sonuc = await Promise.allSettled(dosyalar.map(async (x): Promise<GaleriFoto> => {
    const ad = x.name.replace(/\.[^.]+$/, '')
    return { id: yeniId('g'), sezon, aciklama: ad, renk: '#444', resim: await resimYukle(await kucult(await heicCevir(x)), ad, 'galeri'), tarih, yukleyen: s.ben?.id }
  }))
  const hatali = dosyalar.filter((_, i) => sonuc[i].status === 'rejected')
  if (hatali.length) s.tost(`Yüklenemedi: ${hatali.slice(0, 3).map((x) => x.name).join(', ')}${hatali.length > 3 ? ` (+${hatali.length - 3})` : ''}`)
  return sonuc.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
}

// Geçmiş sezon ekleme / düzenleme (sadece takım kaptanı). Kapak ve fotoğraflar o sezonun galerisine eklenir.
export function SezonFormu({ z, kapat }: { z?: Sezon; kapat: () => void }) {
  const s = useS()
  const simdi = Number(aktifSezon(s.veri).id.slice(0, 4))
  const [yil, setYil] = useState(() => z ? Number(z.id.slice(0, 4)) : Array.from({ length: 12 }, (_, i) => simdi - 1 - i).find((y) => !s.veri.sezonlar.some((x) => x.id === `${y}-${String(y + 1).slice(2)}`)) ?? simdi - 1)
  const [f, setF] = useState({ kaptan: z?.kaptan === '—' ? '' : z?.kaptan ?? '', arac: z?.arac === '—' ? '' : z?.arac ?? '', yarisma: z?.yarisma ?? '', sonuc: z?.sonuc ?? '', aciklama: z?.aciklama ?? '', uyeSayisi: z?.uyeSayisi ?? 0 })
  const [ozet, setOzet] = useState<{ ad: string; deger: string }[]>(() => (z?.ozet ?? []).map((o) => ({ ...o })))
  const [fotolar, setFotolar] = useState<File[]>([])
  const id = `${yil}-${String(yil + 1).slice(2)}`
  const ad = `${yil}–${String(yil + 1).slice(2)}`
  const var_ = !z && s.veri.sezonlar.some((x) => x.id === id)
  const [kaydediyor, setKaydediyor] = useState(false)
  const kaydet = async () => {
    if (var_ || kaydediyor) return
    setKaydediyor(true)   // fotoğraf yüklenirken ikinci kez basılıp sezon iki kez eklenmesin
    const temizOzet = ozet.map((o) => ({ ad: o.ad.trim(), deger: o.deger.trim() })).filter((o) => o.ad && o.deger)
    const yeni: Sezon = { ...(z ?? { id, ad, aktif: false, kadro: [] }), kaptan: f.kaptan.trim() || '—', arac: f.arac.trim() || '—', yarisma: f.yarisma.trim() || undefined, sonuc: f.sonuc.trim() || 'Bilgi eklenmedi', aciklama: f.aciklama.trim() || undefined, uyeSayisi: Number(f.uyeSayisi) || 0, ozet: temizOzet.length ? temizOzet : undefined }
    const g: GaleriFoto[] = await fotolariYukle(fotolar, yeni.id, s)
    s.guncelle((v) => ({ ...v, sezonlar: z ? v.sezonlar.map((x) => (x.id === z.id ? yeni : x)) : [...v.sezonlar, yeni].sort((a, b) => Number(b.aktif) - Number(a.aktif) || b.id.localeCompare(a.id)), galeri: [...g, ...v.galeri] }))
    s.kaydet('sezon', z ? `${yeni.ad} sezonunun bilgilerini düzenledi` : `Geçmiş sezon ekledi: ${yeni.ad}`, [yeni.arac, yeni.sonuc].filter(Boolean).join(' · '))
    s.tost(z ? 'Sezon bilgileri güncellendi' : `${yeni.ad} sezonu eklendi, Dosya Arşivi'nde klasörü de açıldı`)
    kapat()
  }
  const alan = (k: 'kaptan' | 'arac' | 'yarisma' | 'sonuc', a: string, yer: string) => <div className="form-satir"><label>{a}</label><input className="alan" placeholder={yer} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>
  return (
    <Pencere kapat={kapat} genislik={560}>
      <h2>{z ? `${z.ad} sezonunu düzenle` : 'Geçmiş sezon ekle'}</h2>
      <div className="etk" style={{ margin: '4px 0 14px' }}>Geçmiş sezonlar arşivde salt okunur görünür. Kadroyu ekledikten sonra sezon sayfasındaki ekip ağacından kişi ekleyebilirsin.</div>
      {!z && <div className="form-satir"><label>Sezon</label>
        <Secici<number> genislik="100%" deger={yil} degis={setYil} secenekler={Array.from({ length: 12 }, (_, i) => simdi - 1 - i).map((y) => ({ id: y, ad: `${y}–${String(y + 1).slice(2)}${s.veri.sezonlar.some((x) => x.id === `${y}-${String(y + 1).slice(2)}`) ? ' (zaten var)' : ''}` }))} />
        {var_ && <div className="etk" style={{ color: '#D93838', marginTop: 4 }}>Bu sezon zaten arşivde.</div>}</div>}
      <div className="yan-yana">
        {alan('kaptan', 'Takım kaptanı', 'Ad Soyad')}
        {alan('arac', 'Araç', 'Ör. YANKI')}
      </div>
      <div className="yan-yana">
        {alan('yarisma', 'Yarışma ve kategori', 'Ör. TEKNOFEST Elektromobil')}
        {alan('sonuc', 'Sonuç ve başarılar', 'Ör. Finalist, yerli ürün teşvik')}
      </div>
      <div className="form-satir"><label>Açıklama</label><textarea className="alan" rows={3} placeholder="O sezon neler yapıldı, öne çıkanlar" value={f.aciklama} onChange={(e) => setF({ ...f, aciklama: e.target.value })} /></div>
      <div className="form-satir">
        <label>Üye sayısı</label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <input className="alan" type="number" min={0} style={{ width: 120 }} value={f.uyeSayisi || ''} onChange={(e) => setF({ ...f, uyeSayisi: Number(e.target.value) })} />
          <span className="etk" style={{ fontSize: 12 }}>Boş bırakırsan kadrodan otomatik hesaplanır.</span>
        </div>
      </div>
      <div className="form-satir">
        <label style={{ display: 'flex', alignItems: 'center' }}>Öne çıkan bilgiler <button type="button" className="btn ince kucuk" style={{ marginLeft: 'auto' }} onClick={() => setOzet([...ozet, { ad: '', deger: '' }])}><I n="plus" s={12} /> Satır ekle</button></label>
        {ozet.length === 0 && <div className="etk" style={{ fontSize: 12 }}>İsteğe bağlı: araç ağırlığı, batarya, menzil, bütçe gibi kısa özet satırları ekleyebilirsin.</div>}
        {ozet.map((o, i) => (
          <div key={i} style={{ display: 'flex', gap: 6, marginTop: 6 }}>
            <input className="alan" style={{ flex: 1 }} placeholder="Başlık (ör. Ağırlık)" value={o.ad} onChange={(e) => setOzet(ozet.map((x, j) => (j === i ? { ...x, ad: e.target.value } : x)))} />
            <input className="alan" style={{ flex: 1.3 }} placeholder="Değer (ör. 165 kg)" value={o.deger} onChange={(e) => setOzet(ozet.map((x, j) => (j === i ? { ...x, deger: e.target.value } : x)))} />
            <button type="button" className="ikon-btn" aria-label="Satırı sil" onClick={() => setOzet(ozet.filter((_, j) => j !== i))}><I n="x" s={14} /></button>
          </div>
        ))}
      </div>
      <div className="form-satir"><label>Fotoğraflar (kapak ve galeri)</label>
        <label className="btn ince kucuk" style={{ alignSelf: 'flex-start' }}><I n="upload" s={13} /> Fotoğraf seç{fotolar.length ? ` · ${fotolar.length} seçildi` : ''}<input type="file" accept="image/*" multiple hidden onChange={(e) => { setFotolar([...(e.target.files ?? [])]); e.target.value = '' }} /></label></div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn" disabled={var_} onClick={() => void kaydet()}><I n="check" s={14} /> {z ? 'Kaydet' : 'Sezonu ekle'}</button></div>
    </Pencere>
  )
}

// Geçmiş sezon kadrosuna kişi ekleme / düzenleme: isim yazıldıkça hesabı olan üyeler önerilir;
// hesabı yoksa düz isim kaydı olarak eklenir.
function KadroEkle({ z, duzenle, ilkBirim, ilkRol, kapat }: { z: Sezon; duzenle?: KadroKisi; ilkBirim?: BirimId; ilkRol?: KadroKisi['rol']; kapat: () => void }) {
  const s = useS()
  const [ad, setAd] = useState(duzenle?.ad ?? '')
  const [seciliUyeId, setSeciliUyeId] = useState<string | undefined>(duzenle?.uye)
  const [bi, setBi] = useState<BirimId>(duzenle?.birim ?? ilkBirim ?? 'elektronik')
  const [rol, setRol] = useState<KadroKisi['rol']>(duzenle?.rol ?? ilkRol ?? 'uye')
  const [gorev, setGorev] = useState(duzenle?.gorev ?? '')
  const [durum, setDurum] = useState<KadroDurum>(duzenle?.durum ?? 'tam')
  const [not, setNot] = useState(duzenle?.not ?? '')
  const [siteOnay, setSiteOnay] = useState(!!duzenle?.siteOnay)
  const seciliUye = seciliUyeId ? s.uye(seciliUyeId) : undefined
  const oneriler = (s.veri.alanlar ?? ALT_SISTEMLER)[bi] ?? []
  const gorevParcalari = gorev.split(',').map((x) => x.trim()).filter(Boolean)
  const gorevToggle = (o: string) => {
    const varMi = gorevParcalari.includes(o)
    const yeni = varMi ? gorevParcalari.filter((x) => x !== o) : [...gorevParcalari, o]
    setGorev(yeni.join(', '))
  }
  const kaldir = () => {
    if (!duzenle) return
    s.guncelle((v) => ({
      ...v,
      sezonlar: v.sezonlar.map((x) => {
        if (x.id !== z.id) return x
        const kadro = (x.kadro ?? []).filter((k) => k.id !== duzenle.id)
        const kaptanSilindi = duzenle.rol === 'kaptan' && x.kaptan === duzenle.ad
        return { ...x, kadro, ...(kaptanSilindi ? { kaptan: '—' } : {}) }
      }),
    }))
    s.kaydet('sezon', `${z.ad} kadrosundan ${duzenle.ad} kaydını çıkardı`)
    s.tost(`${duzenle.ad} kadrodan çıkarıldı`)
    kapat()
  }
  const esAd = (x: string) => x.trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr')
  const q = esAd(ad)
  const mevcutUyeIdler = new Set((z.kadro ?? []).filter((k) => k.id !== duzenle?.id && k.uye).map((k) => k.uye!))
  const hesapOnerileri = !seciliUye && q.length >= 1
    ? s.veri.uyeler.filter((x) => !mevcutUyeIdler.has(x.id) && esAd(x.ad).includes(q)).slice(0, 6)
    : []
  const hesapSec = (u: Uye) => {
    setSeciliUyeId(u.id)
    setAd(u.ad)
    if (rol !== 'kaptan' && u.birim !== 'genel') setBi(u.birim)
    if (!gorev && u.etiketler.length) setGorev(u.etiketler.join(', '))
  }
  const kaydet = () => {
    const temizAd = (seciliUye?.ad ?? ad).trim()
    if (!temizAd) return
    const temizGorev = gorev.trim() || undefined
    const temizNot = not.trim() || undefined
    const kayitDurum = durum === 'tam' ? undefined : durum
    // Yazılan ad tam olarak bir üyenin adıyla eşleşiyorsa otomatik hesabına bağla
    // (düzenlerken hesap bağı elle kaldırıldıysa yeniden bağlanmaz)
    const bagKaldirildi = !!duzenle?.uye && !seciliUyeId
    const tamEs = bagKaldirildi ? undefined : seciliUye ?? s.veri.uyeler.find((x) => !mevcutUyeIdler.has(x.id) && esAd(x.ad) === esAd(temizAd))
    if (duzenle) {
      const guncel: KadroKisi = { ...duzenle, ad: tamEs?.ad ?? temizAd, birim: bi, rol, uye: tamEs?.id, gorev: temizGorev, durum: kayitDurum, not: temizNot, siteOnay: (!tamEs && siteOnay) || undefined }
      s.guncelle((v) => ({
        ...v,
        sezonlar: v.sezonlar.map((x) => {
          if (x.id !== z.id) return x
          const kadro = (x.kadro ?? []).map((k) => (k.id === duzenle.id ? guncel : k))
          const kaptanlikBitti = duzenle.rol === 'kaptan' && rol !== 'kaptan' && x.kaptan === duzenle.ad
          return { ...x, kadro, ...(rol === 'kaptan' ? { kaptan: guncel.ad } : kaptanlikBitti ? { kaptan: '—' } : {}) }
        }),
      }))
      s.kaydet('sezon', `${z.ad} kadrosunda ${guncel.ad} bilgisini güncelledi`, `${birim(guncel.birim).kisa} · ${KADRO_ROL[guncel.rol]}${temizGorev ? ` · ${temizGorev}` : ''}${kayitDurum ? ` · ${KADRO_DURUM[kayitDurum]}` : ''}`)
      s.tost(`${guncel.ad} güncellendi`); kapat()
      return
    }
    if ((z.kadro ?? []).some((x) => (tamEs && x.uye === tamEs.id) || esAd(x.ad) === esAd(tamEs?.ad ?? temizAd))) {
      return s.tost(`${tamEs?.ad ?? temizAd} zaten ${z.ad} kadrosunda`)
    }
    const k: KadroKisi = tamEs
      ? { id: yeniId('kd'), ad: tamEs.ad, birim: bi, rol, uye: tamEs.id, gorev: temizGorev, durum: kayitDurum, not: temizNot }
      : { id: yeniId('kd'), ad: temizAd, birim: bi, rol, gorev: temizGorev, durum: kayitDurum, not: temizNot, siteOnay: siteOnay || undefined }
    s.guncelle((v) => ({
      ...v,
      sezonlar: v.sezonlar.map((x) => {
        if (x.id !== z.id) return x
        return { ...x, kadro: [...(x.kadro ?? []), k], ...(rol === 'kaptan' ? { kaptan: k.ad } : {}) }
      }),
    }))
    s.kaydet('sezon', `${z.ad} kadrosuna ${k.ad} kişisini ekledi`, `${birim(k.birim).kisa} · ${KADRO_ROL[k.rol]}${k.uye ? ' · hesaba bağlı' : ''}`)
    s.tost(`${k.ad} ${z.ad} kadrosuna eklendi`); kapat()
  }
  return (
    <Pencere kapat={kapat} genislik={480}>
      <h2>{duzenle ? `${duzenle.ad} · kadro kaydını düzenle` : rol === 'kaptan' ? `${z.ad} takım kaptanı ekle` : `${z.ad} kadrosuna kişi ekle`}</h2>
      <div className="form-satir" style={{ marginTop: 10 }}>
        <label>Ad Soyad</label>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <input
            className="alan"
            autoFocus
            value={ad}
            placeholder="İsim yaz — hesabı varsa aşağıda önerilir"
            onChange={(e) => { setAd(e.target.value); if (seciliUyeId) setSeciliUyeId(undefined) }}
          />
          {seciliUye && (
            <button type="button" className="btn ince kucuk" title="Hesap bağlantısını kaldır" onClick={() => setSeciliUyeId(undefined)}>
              <I n="x" s={12} />
            </button>
          )}
        </div>
        {seciliUye ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, fontSize: 12 }}>
            <Av u={seciliUye} s={20} />
            <Rozet c="#2E9E5B"><I n="check" s={11} /> Hesaba bağlı</Rozet>
            <span className="etk">Profiline {z.ad} geçmişi ve sezon rozeti yansır.</span>
          </div>
        ) : (
          <div className="etk" style={{ fontSize: 12, marginTop: 4 }}>Takımdan ayrılmış veya hesabı olmayan biri için sadece adını yazıp ekleyebilirsin.</div>
        )}
        {hesapOnerileri.length > 0 && (
          <div className="blok" style={{ marginTop: 6, padding: 4, display: 'grid', gap: 2 }}>
            {hesapOnerileri.map((u) => (
              <button key={u.id} type="button" className="oge" style={{ padding: '6px 8px' }} onClick={() => hesapSec(u)}>
                <Av u={u} s={22} />
                <b>{u.ad}</b>
                <span className="etk" style={{ marginLeft: 'auto', fontSize: 11.5 }}>{u.birim === 'genel' ? 'Genel' : birim(u.birim).kisa} · Hesabı bağla</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="yan-yana">
        <div className="form-satir"><label>O sezondaki birimi</label><Secici<BirimId> genislik="100%" deger={bi} degis={setBi} secenekler={BIRIMLER.map((b) => ({ id: b.id, ad: b.ad }))} /></div>
        <div className="form-satir"><label>Rolü</label><Secici<KadroKisi['rol']> genislik="100%" deger={rol} degis={setRol} secenekler={(Object.keys(KADRO_ROL) as KadroKisi['rol'][]).map((r) => ({ id: r, ad: KADRO_ROL[r] }))} /></div>
      </div>
      <div className="form-satir">
        <label>Alt sistem / görev <span className="etk">(isteğe bağlı)</span></label>
        <input className="alan" value={gorev} placeholder="Ör. BMS, Şasi, Sosyal Medya" onChange={(e) => setGorev(e.target.value)} />
        {oneriler.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 6 }}>
            {oneriler.map((o) => {
              const aktif = gorevParcalari.includes(o)
              return (
                <button
                  key={o}
                  type="button"
                  className={`btn ince kucuk${aktif ? ' kadro-alan-aktif' : ''}`}
                  style={{ fontSize: 11.5, padding: '2px 8px' }}
                  onClick={() => gorevToggle(o)}
                >
                  {aktif && <I n="check" s={11} />} {o}
                </button>
              )
            })}
          </div>
        )}
      </div>
      <div className="yan-yana">
        <div className="form-satir">
          <label>Sezon katılımı</label>
          <Secici<KadroDurum> genislik="100%" deger={durum} degis={setDurum} secenekler={(Object.keys(KADRO_DURUM) as KadroDurum[]).map((d) => ({ id: d, ad: KADRO_DURUM[d] }))} />
        </div>
        <div className="form-satir">
          <label>Kısa not <span className="etk">(isteğe bağlı)</span></label>
          <input className="alan" value={not} placeholder="Ör. Bahar döneminde ayrıldı" onChange={(e) => setNot(e.target.value)} />
        </div>
      </div>
      {!seciliUye && (
        <div className="satir" style={{ margin: '0 0 12px' }}>
          <div style={{ flex: 1 }}>
            <b style={{ fontWeight: 550 }}>Adı web sitesinde görünsün</b>
            <div className="etk">Yalnız kişi onay verdiyse aç ve onay mesajını sakla. Kapalıyken adı siteye hiç gönderilmez.</div>
          </div>
          <Anahtar acik={siteOnay} degis={setSiteOnay} />
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
        {duzenle && (
          <button type="button" className="btn kirmizi-cizgi" style={{ marginRight: 'auto' }} onClick={kaldir}>
            <I n="trash" s={13} /> Kadrodan çıkar
          </button>
        )}
        <button className="btn ince" onClick={kapat}>Vazgeç</button>
        <button className="btn" disabled={!ad.trim()} onClick={kaydet}><I n={duzenle ? 'check' : 'plus'} s={14} /> {duzenle ? 'Kaydet' : 'Ekle'}</button>
      </div>
    </Pencere>
  )
}

function fotoTarih(t?: string, kisa?: boolean): string {
  if (!t) return ''
  const d = new Date(t)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('tr-TR', kisa
    ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }
    : { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function isoToYerel(t?: string): string {
  if (!t) return ''
  const d = new Date(t)
  if (Number.isNaN(d.getTime())) return ''
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

function Galeri({ liste }: { liste: GaleriFoto[] }) {
  const s = useS()
  const [buyukId, setBuyukId] = useState<string | null>(null)
  const [duzenle, setDuzenle] = useState(false)
  const [silOnay, setSilOnay] = useState(false)
  const [aciklama, setAciklama] = useState('')
  const [tarihVal, setTarihVal] = useState('')
  const [sezonVal, setSezonVal] = useState('')
  const buyuk = buyukId ? s.veri.galeri.find((x) => x.id === buyukId) ?? liste.find((x) => x.id === buyukId) ?? null : null
  const src = (g: GaleriFoto) => (/^(data:|sb:|idb:|https?:|\/)/.test(g.resim ?? '') ? g.resim : `/${g.resim}`)
  const buyukYukleyen = buyuk?.yukleyen ? s.uye(buyuk.yukleyen) : undefined
  const buyukTarih = fotoTarih(buyuk?.tarih)
  const duzenleyebilir = !!buyuk && !!s.ben && (buyuk.yukleyen === s.ben.id || izinVar(s.ben, 'galeri'))

  const ac = (g: GaleriFoto) => {
    setBuyukId(g.id)
    setDuzenle(false)
  }
  const duzenleAc = () => {
    if (!buyuk) return
    setAciklama(buyuk.aciklama)
    setTarihVal(isoToYerel(buyuk.tarih))
    setSezonVal(buyuk.sezon)
    setDuzenle(true)
  }
  const kaydet = () => {
    if (!buyuk) return
    const temizAciklama = aciklama.trim() || buyuk.aciklama
    let yeniTarih: string | undefined = buyuk.tarih
    if (!tarihVal.trim()) {
      yeniTarih = undefined
    } else {
      const d = new Date(tarihVal)
      if (!Number.isNaN(d.getTime())) yeniTarih = d.toISOString()
    }
    const yeniSezon = sezonVal || buyuk.sezon
    s.guncelle((v) => ({
      ...v,
      galeri: v.galeri.map((x) => (x.id === buyuk.id ? { ...x, aciklama: temizAciklama, tarih: yeniTarih, sezon: yeniSezon } : x)),
    }))
    s.tost('Fotoğraf bilgileri güncellendi')
    setDuzenle(false)
  }

  const sil = () => {
    if (!buyuk) return
    s.guncelle((v) => ({ ...v, galeri: v.galeri.filter((x) => x.id !== buyuk.id) }))
    s.tost('Fotoğraf silindi')
    setSilOnay(false); setBuyukId(null)
  }

  return (
    <>
      <div className="galeri">
        {liste.map((g) => {
          const t = fotoTarih(g.tarih, true)
          const yukleyen = g.yukleyen ? s.uye(g.yukleyen) : undefined
          return (
            <button key={g.id} className="galeri-kare" style={{ background: `linear-gradient(140deg, ${g.renk}, color-mix(in srgb, ${g.renk} 45%, #111))` }} onClick={() => ac(g)}>
              {g.resim ? <DepoImg src={src(g)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <I n="image" s={30} c="rgba(255,255,255,.7)" w={1.5} />}
              {yukleyen && (
                <span className="galeri-yukleyen" title={`Yükleyen: ${yukleyen.ad}`}>
                  <Av u={yukleyen} s={15} />
                  <span className="galeri-yukleyen-ad">{yukleyen.ad.split(' ')[0]}</span>
                </span>
              )}
              {t && <span className="galeri-tarih">{t}</span>}
              <span>{g.aciklama}</span>
            </button>
          )
        })}
      </div>
      {liste.length === 0 && <div className="bos">Bu sezonda fotoğraf yok.</div>}
      {buyuk && (
        <Pencere kapat={() => { setBuyukId(null); setDuzenle(false) }} genislik={760} sinif="galeri-pencere">
          <div className="galeri-buyuk" style={{ background: buyuk.renk }}>
            {buyuk.resim ? <GorselGoruntuleyici key={buyuk.id} fare={false}>{(stil) => <DepoImg src={src(buyuk)} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#111', ...stil }} />}</GorselGoruntuleyici> : <I n="image" s={60} c="rgba(255,255,255,.6)" />}
          </div>
          {!duzenle ? (
            <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 10px' }}>
              <b>{buyuk.aciklama}</b>
              <span className="etk">· {buyuk.sezon.replace('-', '–')} sezonu</span>
              {buyukTarih && <span className="etk">· {buyukTarih}</span>}
              {buyukYukleyen && (
                <span className="etk" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  · <Av u={buyukYukleyen} s={18} /> {buyukYukleyen.ad}
                </span>
              )}
              {duzenleyebilir && (
                <span style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
                  <button type="button" className="btn ince kucuk" onClick={duzenleAc}><I n="pencil" s={12} /> Düzenle</button>
                  <button type="button" className="btn kirmizi-cizgi kucuk" onClick={() => setSilOnay(true)}><I n="trash" s={12} /> Sil</button>
                </span>
              )}
            </div>
          ) : (
            <div className="galeri-duzenle">
              <div className="form-satir" style={{ marginBottom: 8 }}>
                <label>Açıklama</label>
                <input className="alan" value={aciklama} onChange={(e) => setAciklama(e.target.value)} placeholder="Fotoğraf açıklaması" />
              </div>
              <div className="yan-yana" style={{ marginBottom: 10 }}>
                <div className="form-satir" style={{ marginBottom: 0 }}>
                  <label>Tarih ve saat</label>
                  <input className="alan" type="datetime-local" value={tarihVal} onChange={(e) => setTarihVal(e.target.value)} />
                </div>
                <div className="form-satir" style={{ marginBottom: 0 }}>
                  <label>Sezon</label>
                  <Secici<string> genislik="100%" deger={sezonVal} degis={setSezonVal} secenekler={s.veri.sezonlar.map((z) => ({ id: z.id, ad: z.ad }))} />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn ince kucuk" onClick={() => setDuzenle(false)}>Vazgeç</button>
                <button type="button" className="btn kucuk" onClick={kaydet}><I n="check" s={13} /> Kaydet</button>
              </div>
            </div>
          )}
        </Pencere>
      )}
      {buyuk && silOnay && (
        <Pencere kapat={() => setSilOnay(false)} genislik={420}>
          <h2>Fotoğrafı sil</h2>
          <p style={{ margin: '8px 0 16px', fontSize: 13.5, lineHeight: 1.5 }}>Fotoğraf galeriden herkes için kalıcı olarak silinir.</p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn ince" onClick={() => setSilOnay(false)}>Vazgeç</button>
            <button type="button" className="btn kirmizi" onClick={sil}><I n="trash" s={14} /> Sil</button>
          </div>
        </Pencere>
      )}
    </>
  )
}

function sezonUyeSayisi(uyeler: Uye[], z: Sezon): number {
  if (z.aktif) return uyeler.filter((u) => !u.ayrildi && !mezunMu(u)).length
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
    const yeni: GaleriFoto[] = await fotolariYukle(f, s.aktifSezonId, s)
    if (!yeni.length) return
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
            <span className="galeri-arac">
              <Secici<string> kucuk sagaYasla genislik={150} deger={filtre} degis={setFiltre} secenekler={[{ id: 'hepsi', ad: 'Tüm sezonlar' }, ...veri.sezonlar.map((z) => ({ id: z.id, ad: z.ad }))]} />
              {!mezunMu(ben) && <label className="btn kucuk"><I n="upload" s={13} /> Fotoğraf ekle<input type="file" accept="image/*" multiple hidden onChange={(e) => { void ekle(e.target.files); e.target.value = '' }} /></label>}
            </span>
          </h3>
          <div className="etk" style={{ margin: '-4px 0 10px' }}>Fotoğraf eklemeden önce içindekilerin haberi olsun. Kaldırılmasını istediğin bir fotoğrafın varsa kaptanına yaz.</div>
          <Galeri liste={liste} />
        </div>
      </div>
    </>
  )
}

const BIRIM_SIRA: BirimId[] = ['elektronik', 'mekanik', 'kompozit', 'sosyal']
const ROL_SIRA: Record<KadroKisi['rol'], number> = { kaptan: 0, birimKaptani: 1, pilot: 2, uye: 3 }

export function SezonSayfasi() {
  const s = useS()
  const { veri, sezon, sezonSec } = s
  const z = veri.sezonlar.find((x) => x.id === sezon) ?? veri.sezonlar[0]
  const [form, setForm] = useState(false)
  const [silOnay, setSilOnay] = useState(false)
  const [ekle, setEkle] = useState<{ acik: boolean; birim?: BirimId; rol?: KadroKisi['rol']; duzenle?: KadroKisi }>({ acik: false })
  const [gorunum, setGorunum] = useState<'agac' | 'liste'>('agac')
  const [bagla, setBagla] = useState<string | null>(null)
  const [secUye, setSecUye] = useState<Uye | null>(null)
  const ana = s.ana
  const kadro = ESKI_UYELER.filter((u) => u.sezon === z.id)
  const yeniKadro = z.kadro ?? []
  const kadroGuncelle = (f: (l: KadroKisi[]) => KadroKisi[]) => s.guncelle((v) => ({ ...v, sezonlar: v.sezonlar.map((x) => (x.id === z.id ? { ...x, kadro: f(x.kadro ?? []) } : x)) }))
  const fotoEkle = async (fl: FileList | null) => {
    const f = [...(fl ?? [])].filter((x) => x.type.startsWith('image/')); if (!f.length) return
    const g: GaleriFoto[] = await fotolariYukle(f, z.id, s)
    if (!g.length) return
    s.guncelle((v) => ({ ...v, galeri: [...g, ...v.galeri] })); s.kaydet('sezon', `${z.ad} galerisine ${g.length} fotoğraf ekledi`); s.tost(`${g.length} fotoğraf eklendi`)
  }
  const uyeSayisi = sezonUyeSayisi(veri.uyeler, z)
  const sezonSil = () => {
    if (z.aktif) return
    s.guncelle((v) => ({ ...v, sezonlar: v.sezonlar.filter((x) => x.id !== z.id), galeri: v.galeri.filter((g) => g.sezon !== z.id) }))
    s.kaydet('sezon', `${z.ad} geçmiş sezonunu sildi`)
    s.tost(`${z.ad} sezonu silindi`)
    setSilOnay(false)
    sezonSec(s.aktifSezonId)
    s.git({ sayfa: 'sezonlar' })
  }
  const bagliUye = new Set(yeniKadro.map((k) => k.uye).filter(Boolean))
  const gecmis = veri.uyeler.filter((u) => !bagliUye.has(u.id)).flatMap((u) => (u.gecmis ?? []).filter((g) => g.sezon === z.ad).map((g) => ({ ad: u.ad, uye: u.id, ...g })))
  const kaptanKayit = yeniKadro.find((k) => k.rol === 'kaptan')
  const kaptanHesap = kaptanKayit?.uye ? s.uye(kaptanKayit.uye) : veri.uyeler.find((u) => u.ad.toLocaleLowerCase('tr') === (z.kaptan ?? '').toLocaleLowerCase('tr'))
  const kaptanAd = kaptanKayit?.ad ?? (z.kaptan && z.kaptan !== '—' ? z.kaptan : undefined)
  const birimUyeleri = (b: BirimId) => yeniKadro.filter((k) => k.birim === b && k.rol !== 'kaptan').sort((a, b2) => ROL_SIRA[a.rol] - ROL_SIRA[b2.rol] || a.ad.localeCompare(b2.ad, 'tr'))
  return (
    <>
      <Ust baslik={`${z.ad} ${s.t('Sezonu')}`} alt={<><I n="lock" s={12} /> {s.t('salt okunur arşiv')}</>}>
        <span className="sag" style={{ display: 'flex', gap: 8 }}>
          {ana && !z.aktif && <button className="btn ince" onClick={() => setForm(true)}><I n="pencil" s={14} /> Düzenle</button>}
          {ana && !z.aktif && <button className="btn kirmizi-cizgi" onClick={() => setSilOnay(true)}><I n="trash" s={14} /> Sil</button>}
          {!z.aktif && <button className="btn ince" onClick={() => sezonSec(s.aktifSezonId)}><I n="rotate" s={14} /> {s.t('Aktif sezona dön')}</button>}
        </span>
      </Ust>
      {form && <SezonFormu z={z} kapat={() => setForm(false)} />}
      {silOnay && (
        <Pencere kapat={() => setSilOnay(false)} genislik={420}>
          <h2>Geçmiş sezonu sil</h2>
          <p style={{ margin: '8px 0 16px', fontSize: 13.5, lineHeight: 1.5 }}><b>{z.ad}</b> sezonunu, kadro kayıtlarını ve galerisini silmek istediğine emin misin? Bu işlem geri alınamaz.</p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button className="btn ince" onClick={() => setSilOnay(false)}>Vazgeç</button>
            <button className="btn kirmizi" onClick={sezonSil}><I n="trash" s={14} /> Sezonu sil</button>
          </div>
        </Pencere>
      )}
      {ekle.acik && <KadroEkle z={z} duzenle={ekle.duzenle} ilkBirim={ekle.birim} ilkRol={ekle.rol} kapat={() => setEkle({ acik: false })} />}
      {secUye && <UyeKarti u={secUye} kapat={() => setSecUye(null)} />}
      <div className="icerik">
        <div className="izgara" style={{ gridTemplateColumns: '1fr 1.3fr', marginBottom: 14 }}>
          <div className="izgara" style={{ gap: 12 }}>
            <div className="blok">
              <h3>Sezon özeti</h3>
              <div className="satir"><span className="etk" style={{ width: 96 }}>Kaptan</span><b>{z.kaptan}</b></div>
              {z.arac && z.arac !== '—' && <div className="satir"><span className="etk" style={{ width: 96 }}>Araç</span><b>{z.arac}</b></div>}
              {z.yarisma && <div className="satir"><span className="etk" style={{ width: 96 }}>Yarışma</span>{z.yarisma}</div>}
              <div className="satir"><span className="etk" style={{ width: 96 }}>Sonuç</span>{z.sonuc}</div>
              {!!uyeSayisi && <div className="satir"><span className="etk" style={{ width: 96 }}>Üye sayısı</span>{uyeSayisi}</div>}
              {z.ozet?.map((o) => <div key={o.ad} className="satir"><span className="etk" style={{ width: 96 }}>{o.ad}</span>{o.deger}</div>)}
              {z.aciklama && <p style={{ margin: '8px 0 0', fontSize: 13.5, lineHeight: 1.5 }}>{z.aciklama}</p>}
            </div>
            <div className="blok etk" style={{ fontSize: 12.5 }}><I n="info" s={13} /> Geçmiş sezonlar salt okunurdur. Raporlar, görevler ve yoklamalar sezon kapanınca burada arşivlenir.</div>
          </div>
          <div className="blok"><h3>Galeri {!mezunMu(s.ben) && <label className="btn ince kucuk" style={{ marginLeft: 'auto' }}><I n="upload" s={13} /> Fotoğraf ekle<input type="file" accept="image/*" multiple hidden onChange={(e) => { void fotoEkle(e.target.files); e.target.value = '' }} /></label>}</h3><Galeri liste={veri.galeri.filter((g) => g.sezon === z.id)} /></div>
        </div>

        <div className="blok">
          <h3>
            Kadro
            <span className="galeri-arac">
              <Sekme secenek={[['agac', 'Ekip ağacı'], ['liste', 'Liste']]} deger={gorunum} degis={setGorunum} />
              {ana && !z.aktif && <button className="btn ince kucuk" onClick={() => setEkle({ acik: true })}><I n="user-plus" s={13} /> Kişi ekle</button>}
            </span>
          </h3>

          {gorunum === 'agac' ? (
            <div style={{ marginTop: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 6 }}>
                <div style={{ width: 280 }}>
                  {kaptanAd ? (
                    <div style={{ position: 'relative' }}>
                      <button
                        className="agac-kart"
                        style={{ ['--c' as string]: '#E0313B', borderColor: 'color-mix(in srgb, #E0313B 40%, var(--cizgi))', padding: '10px 12px', cursor: kaptanHesap || (ana && !z.aktif) ? 'pointer' : 'default' }}
                        onClick={() => {
                          if (kaptanHesap) setSecUye(kaptanHesap)
                          else if (ana && !z.aktif) setEkle({ acik: true, rol: 'kaptan', duzenle: kaptanKayit })
                        }}
                      >
                        {kaptanHesap ? <Av u={kaptanHesap} s={38} /> : <span className="kadro-bos" style={{ width: 38, height: 38 }}><I n="user" s={16} /></span>}
                        <div style={{ minWidth: 0 }}>
                          <b style={{ fontSize: 14 }}>{kaptanAd}</b>
                          <div className="etk">Takım Kaptanı{kaptanKayit?.gorev ? ` · ${kaptanKayit.gorev}` : ''}</div>
                        </div>
                        <I n="crown" s={15} c="#E0313B" style={{ marginLeft: 'auto', flexShrink: 0 }} />
                      </button>
                      {ana && !z.aktif && (
                        <button
                          type="button"
                          className="ikon-btn"
                          title="Kaptanı düzenle"
                          aria-label="Kaptanı düzenle"
                          style={{ position: 'absolute', right: -34, top: '50%', transform: 'translateY(-50%)', width: 28, height: 28 }}
                          onClick={() => setEkle({ acik: true, rol: 'kaptan', duzenle: kaptanKayit })}
                        >
                          <I n="pencil" s={13} />
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      className="agac-kart"
                      disabled={!ana || z.aktif}
                      style={{ ['--c' as string]: '#E0313B', borderStyle: 'dashed', padding: '10px 12px', justifyContent: 'center', color: 'var(--soluk)' }}
                      onClick={() => setEkle({ acik: true, rol: 'kaptan' })}
                    >
                      <I n="user-plus" s={15} /> {ana && !z.aktif ? 'Takım kaptanı ekle' : 'Takım kaptanı belirtilmedi'}
                    </button>
                  )}
                </div>
              </div>
              <div style={{ height: 18, width: 2, background: 'var(--cizgi)', margin: '0 auto' }} />
              <div style={{ borderTop: '2px solid var(--cizgi)', margin: '0 12.5%' }} />
              <div className="ekip-sutunlar">
                {BIRIM_SIRA.map((b) => {
                  const l = birimUyeleri(b)
                  const bBilgi = birim(b)
                  return (
                    <div key={b}>
                      <div style={{ height: 14, width: 2, background: 'var(--cizgi)', margin: '0 auto' }} />
                      <div style={{ textAlign: 'center', marginBottom: 8 }}>
                        <Rozet c={bBilgi.renk} style={{ fontSize: 12.5, padding: '4px 11px' }}><I n={bBilgi.ikon} s={12} /> {b === 'elektronik' ? bBilgi.ad : bBilgi.kisa} · {l.length}</Rozet>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, borderRadius: 12, padding: 8, background: `color-mix(in srgb, ${bBilgi.renk} 6%, var(--panel2))` }}>
                        {l.map((k) => {
                          const hu = k.uye ? s.uye(k.uye) : undefined
                          const alt = k.rol === 'birimKaptani' ? `Birim kaptanı${k.gorev ? ` · ${k.gorev}` : ''}` : k.rol === 'pilot' ? `Pilot${k.gorev ? ` · ${k.gorev}` : ''}` : (k.gorev || 'Üye')
                          const duzenlenebilir = ana && !z.aktif
                          return (
                            <div
                              key={k.id}
                              className="agac-kart kadro-kart"
                              style={{ ['--c' as string]: bBilgi.renk, cursor: hu || duzenlenebilir ? 'pointer' : 'default' }}
                              onClick={() => {
                                if (hu) setSecUye(hu)
                                else if (duzenlenebilir) setEkle({ acik: true, duzenle: k })
                              }}
                            >
                              {hu ? <Av u={hu} s={30} /> : <span className="kadro-bos" style={{ width: 30, height: 30 }}><I n="user" s={14} /></span>}
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <b>{k.ad}</b>
                                <div className="etk" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{alt}</div>
                                {k.durum && k.durum !== 'tam' && (
                                  <div style={{ marginTop: 3 }} title={k.not || KADRO_DURUM[k.durum]}>
                                    <Rozet c="#E07B39" style={{ fontSize: 10.5, padding: '1px 6px' }}>{KADRO_DURUM[k.durum]}</Rozet>
                                  </div>
                                )}
                              </div>
                              {k.rol === 'birimKaptani' && <I n="crown" s={13} c={bBilgi.renk} style={{ flexShrink: 0 }} />}
                              {duzenlenebilir && (
                                <button
                                  type="button"
                                  className="ikon-btn kadro-duzen-btn"
                                  title="Kişiyi ve alanını düzenle"
                                  aria-label={`${k.ad} kaydını düzenle`}
                                  onClick={(e) => { e.stopPropagation(); setEkle({ acik: true, duzenle: k }) }}
                                >
                                  <I n="pencil" s={12} />
                                </button>
                              )}
                            </div>
                          )
                        })}
                        {l.length === 0 && <div className="etk" style={{ textAlign: 'center', padding: 10, fontSize: 12 }}>Henüz üye yok</div>}
                        {ana && !z.aktif && (
                          <button className="btn ince kucuk" style={{ justifyContent: 'center', marginTop: 2 }} onClick={() => setEkle({ acik: true, birim: b })}><I n="plus" s={12} /> Üye ekle</button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
            <div>
              {kadro.length + gecmis.length + yeniKadro.length === 0 && <div className="bos">Bu sezonun kadrosu eklenmedi.</div>}
              {yeniKadro.map((k) => {
                const hu = k.uye ? s.uye(k.uye) : undefined
                return (
                  <div key={k.id} className="satir kadro-satir">
                    {hu ? <Av u={hu} s={24} /> : <span className="kadro-bos"><I n="user" s={13} /></span>}
                    <b style={{ cursor: hu ? 'pointer' : undefined }} onClick={() => hu && setSecUye(hu)}>{k.ad}</b>
                    <span className="etk">{birim(k.birim).kisa}{k.gorev ? ` · ${k.gorev}` : ''}</span>
                    {k.durum && k.durum !== 'tam' && <Rozet c="#E07B39" style={{ fontSize: 11 }}>{KADRO_DURUM[k.durum]}</Rozet>}
                    {k.not && <span className="etk" style={{ fontSize: 11.5 }}>· {k.not}</span>}
                    <span className="sag etk" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>{KADRO_ROL[k.rol]}
                      {!k.uye && ana && (bagla === k.id
                        ? <Secici kucuk ara genislik={200} yer="Hesap seç" deger={undefined} degis={(id: string) => { kadroGuncelle((l) => l.map((x) => (x.id === k.id ? { ...x, uye: id } : x))); s.kaydet('sezon', `${z.ad} kadrosunda ${k.ad} kaydını hesaba bağladı`); setBagla(null) }} secenekler={kisiSecenek(s.veri.uyeler)} />
                        : <button className="etk giris-link" onClick={() => setBagla(k.id)}>Hesaba bağla</button>)}
                      {ana && !z.aktif && <button className="ikon-btn" style={{ width: 24, height: 24 }} aria-label="Düzenle" onClick={() => setEkle({ acik: true, duzenle: k })}><I n="pencil" s={12} /></button>}
                      {ana && <button className="ikon-btn" style={{ width: 24, height: 24 }} aria-label="Kadrodan çıkar" onClick={() => { kadroGuncelle((l) => l.filter((x) => x.id !== k.id)); s.kaydet('sezon', `${z.ad} kadrosundan ${k.ad} kaydını çıkardı`) }}><I n="x" s={13} /></button>}
                    </span>
                  </div>
                )
              })}
              {kadro.map((u, i) => <div key={i} className="satir"><b>{u.ad}</b><span className="etk">{u.birim}</span><span className="sag etk">{u.rol}</span></div>)}
              {gecmis.map((u, i) => <div key={'g' + i} className="satir"><b>{u.ad}</b><span className="etk">{u.birim}</span><span className="sag etk">{u.rol}</span></div>)}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
