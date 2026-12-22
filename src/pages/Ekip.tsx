import { useEffect, useState } from 'react'
import { aktifSezon, birim, KADRO_DURUM, KADRO_ROL, mezunMu, type BirimId, type DemoVeri, type Uye } from '../data/demo'
import { useS } from '../store'
import { Av, DepoImg, disAc, I, Pencere, Rozet, Ust } from '../ui'
import { baglantiListesi, GitHubIkon, LinkedInIkon } from '../baglanti'
import { rolAdi } from '../Shell'
import { Banner, bannerTuru } from '../bannerlar'
import { RozetBolum } from '../rozet'
import { etkinlikFiltre, RolCubugu } from '../profil'

export default function Ekip() {
  const s = useS()
  const { veri, t } = s
  const [ara, setAra] = useState('')
  const [sec, setSec] = useState<Uye | null>(null)
  const aktifUyeler = veri.uyeler.filter((u) => !u.ayrildi && !mezunMu(u))
  const uygun = (u: Uye) => !ara || (u.ad + u.etiketler.join(' ')).toLocaleLowerCase('tr').includes(ara.toLocaleLowerCase('tr'))
  const ana = aktifUyeler.find((u) => u.rol === 'ana') ?? veri.uyeler.find((u) => u.rol === 'ana')!
  const birimler: BirimId[] = ['elektronik', 'mekanik', 'kompozit', 'sosyal']
  const kart = (u: Uye) => (
    <button key={u.id} className="agac-kart" style={{ ['--c' as string]: birim(u.birim).renk }} onClick={() => setSec(u)}>
      <Av u={u} s={30} durum />
      <div style={{ minWidth: 0 }}><b>{u.ad}</b><div className="etk" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{u.rol === 'kaptan' ? 'Birim kaptanı' : u.etiketler.join(', ')}</div></div>
      {u.rol !== 'uye' && <I n="crown" s={13} c={birim(u.birim).renk} style={{ marginLeft: 'auto', flexShrink: 0 }} />}
    </button>
  )
  return (
    <>
      <Ust baslik={t('Ekip')} alt={`${aktifUyeler.length} üye · ${aktifSezon(veri).ad}`}>
        <div className="sag" style={{ display: 'flex', gap: 10 }}>
          <div className="yazma" style={{ padding: '3px 10px', width: 200 }}><I n="search" s={14} c="var(--soluk)" /><input placeholder="İsim ya da alan ara" value={ara} onChange={(e) => setAra(e.target.value)} /></div>
        </div>
      </Ust>
      <div className="icerik">
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 6 }}>
          <div style={{ width: 280 }}>
            <button className="agac-kart" style={{ ['--c' as string]: '#E0313B', borderColor: 'color-mix(in srgb, #E0313B 40%, var(--cizgi))', padding: '10px 12px' }} onClick={() => setSec(ana)}>
              <Av u={ana} s={38} durum /><div><b style={{ fontSize: 14 }}>{ana.ad}</b><div className="etk">Takım Kaptanı</div></div><I n="crown" s={15} c="#E0313B" style={{ marginLeft: 'auto' }} />
            </button>
          </div>
        </div>
        <div style={{ height: 18, width: 2, background: 'var(--cizgi)', margin: '0 auto' }} />
        <div style={{ borderTop: '2px solid var(--cizgi)', margin: '0 12.5%' }} />
        <div className="ekip-sutunlar">
          {birimler.map((b) => {
            const l = aktifUyeler.filter((u) => u.birim === b && uygun(u)).sort((x, y) => (x.rol === 'uye' ? 1 : 0) - (y.rol === 'uye' ? 1 : 0) || x.ad.localeCompare(y.ad, 'tr'))
            return (
              <div key={b}>
                <div style={{ height: 14, width: 2, background: 'var(--cizgi)', margin: '0 auto' }} />
                <div style={{ textAlign: 'center', marginBottom: 8 }}><Rozet c={birim(b).renk} style={{ fontSize: 12.5, padding: '4px 11px' }}><I n={birim(b).ikon} s={12} /> {birim(b).kisa} · {aktifUyeler.filter((u) => u.birim === b).length}</Rozet></div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, borderRadius: 12, padding: 8, background: `color-mix(in srgb, ${birim(b).renk} 6%, var(--panel2))` }}>
                  {l.map(kart)}
                  {l.length === 0 && <div className="etk" style={{ textAlign: 'center', padding: 10 }}>Sonuç yok</div>}
                </div>
              </div>
            )
          })}
        </div>
      </div>
      {sec && <UyeKarti u={sec} kapat={() => setSec(null)} />}
    </>
  )
}

/** Üyenin sezon sezon görevleri (aktif sezon başta). Geçmiş kaydı yoksa boş döner. */
export function takimGecmisi(veri: DemoVeri, u: Uye): { sezon: string; birim: string; rol: string }[] {
  const arsivGecmis = veri.sezonlar
    .filter((z) => !z.aktif || !!u.ayrildi)
    .flatMap((z) => (z.kadro ?? []).filter((k) => k.uye === u.id).map((k) => ({
      sezon: z.ad,
      birim: birim(k.birim).kisa,
      rol: [
        k.gorev ? `${KADRO_ROL[k.rol]} · ${k.gorev}` : KADRO_ROL[k.rol],
        k.durum && k.durum !== 'tam' ? KADRO_DURUM[k.durum] : '',
      ].filter(Boolean).join(' · '),
    })))
  const ekGecmis = (u.gecmis ?? []).filter((g) => !arsivGecmis.some((a) => a.sezon === g.sezon))
  const tumGecmis = [...arsivGecmis, ...ekGecmis]
  if (!tumGecmis.length || u.ayrildi) return tumGecmis
  return [{ sezon: aktifSezon(veri).ad, birim: u.birim === 'genel' ? 'Genel' : birim(u.birim).kisa, rol: rolAdi(u) }, ...tumGecmis]
}

export function UyeKarti({ u: ilk, kapat }: { u: Uye; kapat: () => void }) {
  const s = useS()
  const { veri, ben } = s
  const u = etkinlikFiltre(veri.uyeler.find((x) => x.id === ilk.id) ?? ilk, ben?.id, s.ayar)
  const gecmis = takimGecmisi(veri, u)
  const [fotoBuyuk, setFotoBuyuk] = useState(false)
  const [fotoYakin, setFotoYakin] = useState(1)
  const [fotoOdak, setFotoOdak] = useState({ x: 50, y: 50 })
  const [fotoUstunde, setFotoUstunde] = useState(false)
  const fotoNokta = (e: React.MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    if (!r.width || !r.height) return
    setFotoOdak({
      x: Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100)),
    })
  }
  const fotoKapat = () => { setFotoBuyuk(false); setFotoYakin(1); setFotoUstunde(false) }
  useEffect(() => {
    if (!fotoBuyuk) return
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); fotoKapat() } }
    addEventListener('keydown', f, true)
    return () => removeEventListener('keydown', f, true)
  }, [fotoBuyuk])
  return (
    <>
      <Pencere kapat={kapat} genislik={460} style={{ padding: 0, overflow: 'hidden' }}>
        <Banner tur={bannerTuru(u)} yukseklik={150} ozel={u.banner} konum={u.bannerKonum} />
        <div style={{ padding: '0 22px 20px', marginTop: -30 }}>
          {u.foto
            ? <button type="button" title="Fotoğrafı büyüt" aria-label="Fotoğrafı büyüt" onClick={() => setFotoBuyuk(true)} style={{ border: '4px solid var(--panel)', borderRadius: '50%', display: 'inline-flex', padding: 0, background: 'none', cursor: 'zoom-in' }}><Av u={u} s={68} durum kenar="var(--panel)" /></button>
            : <div style={{ border: '4px solid var(--panel)', borderRadius: '50%', display: 'inline-flex' }}><Av u={u} s={68} durum kenar="var(--panel)" /></div>}
        <h2 style={{ margin: '6px 0 2px', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {u.ad}
          {u.ayrildi && <Rozet c="#E07B39">{u.ayrilisDurum && u.ayrilisDurum !== 'tam' ? KADRO_DURUM[u.ayrilisDurum] : 'Takımdan ayrıldı'}</Rozet>}
        </h2>
        {u.ayrilisNot && <div className="etk" style={{ fontSize: 13 }}>{u.ayrilisNot}</div>}
        {u.okul && <div className="okul-satir"><I n="graduation-cap" s={14} />{u.okul.bolum}<span className="etk">· {u.okul.fakulte}</span></div>}
        <RolCubugu u={u} stil={{ margin: '10px 0 12px' }} />
        {u.bio && <div style={{ marginBottom: 10 }}>{u.bio}</div>}
        <RozetBolum v={veri} u={u} />
        {u.baglantilar?.uygulamadaGoster !== false && baglantiListesi(u.baglantilar).length > 0 && (
          <div style={{ margin: '10px 0 12px' }}>
            <div className="etk" style={{ fontWeight: 600, marginBottom: 6 }}>BAĞLANTILAR</div>
            <div className="baglanti-liste">
              {baglantiListesi(u.baglantilar).map((x) => (
                <button key={x.tur} type="button" className="baglanti-oge" onClick={() => void disAc(x.url)} title={`${x.ad}: ${x.url}`}>
                  {x.tur === 'linkedin' ? <LinkedInIkon s={16} /> : x.tur === 'github' ? <GitHubIkon s={16} /> : <I n="globe" s={15} c="var(--ton)" />}
                  <span>{x.etiket}</span>
                  <I n="arrow-up-right" s={13} c="var(--soluk)" />
                </button>
              ))}
            </div>
          </div>
        )}
        {gecmis.length > 0 && (
          <>
            <div className="etk" style={{ fontWeight: 600, marginBottom: 2 }}>TAKIMDAKİ GEÇMİŞİ</div>
            {gecmis.map((g, i) => (
              <div key={i} className="satir" style={{ padding: '6px 0' }}><span className="etk" style={{ width: 62 }}>{g.sezon}</span><span>{g.birim}</span><span className="sag etk">{g.rol}</span></div>
            ))}
          </>
        )}
        {u.id === s.ben?.id && <button className="btn ince" style={{ width: '100%', marginTop: 14 }} onClick={() => { kapat(); s.katmanAc('ayarlar') }}><I n="pencil" s={13} /> Profili düzenle</button>}
        </div>
      </Pencere>
      {fotoBuyuk && u.foto && (
        <div
          onClick={fotoKapat}
          style={{ position: 'fixed', inset: 0, zIndex: 400, background: 'rgba(0,0,0,.82)', display: 'grid', placeItems: 'center', padding: 24, cursor: 'zoom-out' }}
        >
          <div
            onMouseEnter={() => setFotoUstunde(true)}
            onMouseLeave={() => setFotoUstunde(false)}
            onMouseMove={(e) => { if (fotoYakin > 1) fotoNokta(e) }}
            onWheel={(e) => {
              e.preventDefault()
              fotoNokta(e)
              setFotoYakin((z) => {
                const yeni = Math.max(1, Math.min(4, +(z + (e.deltaY < 0 ? 0.35 : -0.35)).toFixed(2)))
                return yeni < 1.08 ? 1 : yeni
              })
            }}
            onClick={(e) => {
              e.stopPropagation()
              fotoNokta(e)
              setFotoYakin((z) => (z > 1 ? 1 : 2.5))
            }}
            style={{
              width: 'min(480px, 86vw)',
              height: 'min(480px, 86vw)',
              maxHeight: '84vh',
              borderRadius: 14,
              overflow: 'hidden',
              position: 'relative',
              background: '#111',
              boxShadow: '0 24px 80px rgba(0,0,0,.6)',
              cursor: fotoYakin > 1 ? 'zoom-out' : 'zoom-in',
            }}
          >
            <DepoImg
              src={u.foto}
              alt={u.ad}
              draggable={false}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                display: 'block',
                transform: fotoYakin > 1 ? `scale(${fotoYakin})` : undefined,
                transformOrigin: `${fotoOdak.x}% ${fotoOdak.y}%`,
                transition: fotoYakin > 1 ? 'transform .08s ease-out' : 'transform .18s ease',
                userSelect: 'none',
              }}
            />
            {(fotoUstunde || fotoYakin > 1) && (
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  right: 12,
                  bottom: 12,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 10px',
                  borderRadius: 99,
                  background: 'rgba(18, 18, 22, 0.78)',
                  color: '#fff',
                  fontSize: 12,
                  fontWeight: 550,
                  backdropFilter: 'blur(8px)',
                  border: '1px solid rgba(255,255,255,.14)',
                  boxShadow: '0 6px 20px rgba(0,0,0,.35)',
                }}
              >
                <I n="search" s={13} c="#fff" />
                {fotoYakin > 1 ? (
                  <>
                    <span>{Math.round(fotoYakin * 100)}%</span>
                    <button type="button" onClick={() => setFotoYakin((z) => Math.max(1, +(z - 0.5).toFixed(2)))} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', padding: '0 4px', fontSize: 14, lineHeight: 1 }} title="Uzaklaştır">−</button>
                    <button type="button" onClick={() => setFotoYakin((z) => Math.min(4, +(z + 0.5).toFixed(2)))} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', padding: '0 4px', fontSize: 14, lineHeight: 1 }} title="Yakınlaştır">+</button>
                    <button type="button" onClick={() => setFotoYakin(1)} style={{ background: 'rgba(255,255,255,.14)', border: 'none', color: '#fff', cursor: 'pointer', padding: '2px 7px', borderRadius: 99, fontSize: 11 }} title="Sıfırla">Sıfırla</button>
                  </>
                ) : (
                  <span>Yakınlaştır</span>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
