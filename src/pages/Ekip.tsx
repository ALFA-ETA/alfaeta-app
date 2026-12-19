import { useEffect, useState } from 'react'
import { aktifSezon, ALT_SISTEMLER, birim, DEMO, ESKI_UYELER, KADRO_ROL, type BirimId, type Rol, type Uye } from '../data/demo'
import { sonGorulmeYazi, useS } from '../store'
import { Av, BirimRozet, birimSecenek, DepoImg, DURUM, I, Pencere, Rozet, Secici, Sekme, Ust } from '../ui'
import { rolAdi } from '../Shell'
import { Banner, bannerTuru } from '../bannerlar'
import { RozetBolum } from '../rozet'

export default function Ekip() {
  const s = useS()
  const { veri, t } = s
  const [ara, setAra] = useState('')
  const [sekme, setSekme] = useState<'agac' | 'eski'>('agac')
  const [sec, setSec] = useState<Uye | null>(null)
  // Demoda örnek liste; online sürümde geçmiş sezon kadrolarındaki hesapsız isim kayıtları
  const eskiUyeler = DEMO ? ESKI_UYELER : veri.sezonlar.filter((z) => !z.aktif).flatMap((z) => (z.kadro ?? []).filter((k) => !k.uye).map((k) => ({ ad: k.ad, birim: birim(k.birim).kisa, rol: KADRO_ROL[k.rol], sezon: z.id })))
  const uygun = (u: Uye) => !ara || (u.ad + u.etiketler.join(' ')).toLocaleLowerCase('tr').includes(ara.toLocaleLowerCase('tr'))
  const ana = veri.uyeler.find((u) => u.rol === 'ana')!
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
      <Ust baslik={t('Ekip')} alt={`${veri.uyeler.length} üye · ${aktifSezon(veri).ad}`}>
        <div className="sag" style={{ display: 'flex', gap: 10 }}>
          <Sekme secenek={[['agac', t('Ekip ağacı')], ['eski', t('Eski üyeler')]]} deger={sekme} degis={setSekme} />
          <div className="yazma" style={{ padding: '3px 10px', width: 200 }}><I n="search" s={14} c="var(--soluk)" /><input placeholder="İsim ya da alan ara" value={ara} onChange={(e) => setAra(e.target.value)} /></div>
        </div>
      </Ust>
      <div className="icerik">
        {sekme === 'agac' ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 6 }}>
              <div style={{ width: 280 }}>
                <button className="agac-kart" style={{ ['--c' as string]: '#E0313B', borderColor: 'color-mix(in srgb, #E0313B 40%, var(--cizgi))', padding: '10px 12px' }} onClick={() => setSec(ana)}>
                  <Av u={ana} s={38} durum /><div><b style={{ fontSize: 14 }}>{ana.ad}</b><div className="etk">Takım Kaptanı</div></div><I n="crown" s={15} c="#E0313B" style={{ marginLeft: 'auto' }} />
                </button>
              </div>
            </div>
            <div style={{ height: 18, width: 2, background: 'var(--cizgi)', margin: '0 auto' }} />
            <div style={{ borderTop: '2px solid var(--cizgi)', margin: '0 12.5%' }} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
              {birimler.map((b) => {
                const l = veri.uyeler.filter((u) => u.birim === b && uygun(u)).sort((x, y) => (x.rol === 'uye' ? 1 : 0) - (y.rol === 'uye' ? 1 : 0))
                return (
                  <div key={b}>
                    <div style={{ height: 14, width: 2, background: 'var(--cizgi)', margin: '0 auto' }} />
                    <div style={{ textAlign: 'center', marginBottom: 8 }}><Rozet c={birim(b).renk} style={{ fontSize: 12.5, padding: '4px 11px' }}><I n={birim(b).ikon} s={12} /> {birim(b).kisa} · {veri.uyeler.filter((u) => u.birim === b).length}</Rozet></div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, borderRadius: 12, padding: 8, background: `color-mix(in srgb, ${birim(b).renk} 6%, var(--panel2))` }}>
                      {l.map(kart)}
                      {l.length === 0 && <div className="etk" style={{ textAlign: 'center', padding: 10 }}>Sonuç yok</div>}
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        ) : (
          <div className="blok">
            <h3>Eski üyeler ve mezunlar <span className="a">hesapsız arşiv kaydı</span></h3>
            {!eskiUyeler.length && <div className="etk">Henüz kayıt yok. Geçmiş sezon kadroları Sezonlar ve Galeri'den eklenir.</div>}
            {eskiUyeler.length > 0 && <table className="tablo"><thead><tr><th>Ad</th><th>Birim</th><th>Görev</th><th>Sezon</th></tr></thead>
              <tbody>{eskiUyeler.filter((u) => !ara || u.ad.toLocaleLowerCase('tr').includes(ara.toLocaleLowerCase('tr'))).map((u, i) => <tr key={i}><td><b>{u.ad}</b></td><td>{u.birim}</td><td>{u.rol}</td><td>{u.sezon.replace('-', '–')}</td></tr>)}</tbody></table>}
          </div>
        )}
      </div>
      {sec && <UyeKarti u={sec} kapat={() => setSec(null)} />}
    </>
  )
}

export function UyeKarti({ u: ilk, kapat }: { u: Uye; kapat: () => void }) {
  const s = useS()
  const { veri } = s
  const u = veri.uyeler.find((x) => x.id === ilk.id) ?? ilk
  const [duzen, setDuzen] = useState(false)
  const [fotoBuyuk, setFotoBuyuk] = useState(false)
  const durum = DURUM[u.durum]
  useEffect(() => {
    if (!fotoBuyuk) return
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setFotoBuyuk(false) } }
    addEventListener('keydown', f, true)
    return () => removeEventListener('keydown', f, true)
  }, [fotoBuyuk])
  return (
    <>
      <Pencere kapat={kapat} genislik={460} style={{ padding: 0, overflow: 'hidden' }}>
        <Banner tur={bannerTuru(u)} yukseklik={150} ozel={u.banner} />
        <div style={{ padding: '0 22px 20px', marginTop: -30 }}>
          {u.foto
            ? <button type="button" title="Fotoğrafı büyüt" aria-label="Fotoğrafı büyüt" onClick={() => setFotoBuyuk(true)} style={{ border: '4px solid var(--panel)', borderRadius: '50%', display: 'inline-flex', padding: 0, background: 'none', cursor: 'pointer' }}><Av u={u} s={68} /></button>
            : <div style={{ border: '4px solid var(--panel)', borderRadius: '50%', display: 'inline-flex' }}><Av u={u} s={68} /></div>}
        <h2 style={{ margin: '6px 0 2px' }}>{u.ad}</h2>
        <div className="etk" style={{ fontSize: 13 }}>{rolAdi(u)}</div>
        {u.okul && <div className="okul-satir"><I n="graduation-cap" s={14} />{u.okul.bolum}<span className="etk">· {u.okul.fakulte}</span></div>}
        <div className="etiket-satir" style={{ margin: '10px 0' }}>
          {u.birim !== 'genel' && <BirimRozet b={u.birim} />}{u.etiketler.map((e) => <Rozet key={e} c="#6B7280">{e}</Rozet>)}
        </div>
        {u.bio && <div style={{ marginBottom: 10 }}>{u.bio}</div>}
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, marginBottom: 12 }}>
          <i style={{ width: 9, height: 9, borderRadius: 9, background: durum[1] }} />{durum[0]}{u.durum !== 'on' && <span className="etk">· {sonGorulmeYazi(u.sonGorulme)}</span>}
          {u.uygulama && u.durum === 'on' && <span className="etk">· {u.uygulama} kullanıyor</span>}
        </div>
        <RozetBolum v={veri} u={u} />
        {u.gecmis && u.gecmis.length > 0 && (
          <>
            <div className="etk" style={{ fontWeight: 600, marginBottom: 2 }}>TAKIMDAKİ GEÇMİŞİ</div>
            {[{ sezon: aktifSezon(veri).ad, birim: u.birim === 'genel' ? 'Genel' : birim(u.birim).kisa, rol: rolAdi(u) }, ...u.gecmis].map((g, i) => (
              <div key={i} className="satir" style={{ padding: '6px 0' }}><span className="etk" style={{ width: 62 }}>{g.sezon}</span><span>{g.birim}</span><span className="sag etk">{g.rol}</span></div>
            ))}
          </>
        )}
        {u.id === s.ben?.id && <button className="btn ince" style={{ width: '100%', marginTop: 14 }} onClick={() => { kapat(); s.katmanAc('ayarlar') }}><I n="pencil" s={13} /> Profili düzenle</button>}
        {s.ana && u.rol !== 'ana' && !duzen && <button className="btn ince" style={{ width: '100%', marginTop: 14 }} onClick={() => setDuzen(true)}><I n="pencil" s={13} /> Rolü düzenle</button>}
        {duzen && <RolDuzenle u={u} bitti={() => setDuzen(false)} />}
        </div>
      </Pencere>
      {fotoBuyuk && u.foto && (
        <div
          onClick={() => setFotoBuyuk(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 400, background: 'rgba(0,0,0,.82)', display: 'grid', placeItems: 'center', padding: 24, cursor: 'zoom-out' }}
        >
          <DepoImg
            src={u.foto}
            alt={u.ad}
            onClick={(e) => e.stopPropagation()}
            style={{ width: 'min(480px, 86vw)', height: 'min(480px, 86vw)', maxHeight: '84vh', objectFit: 'contain', borderRadius: 14, boxShadow: '0 24px 80px rgba(0,0,0,.6)', cursor: 'default' }}
          />
        </div>
      )}
    </>
  )
}

function RolDuzenle({ u, bitti }: { u: Uye; bitti: () => void }) {
  const s = useS()
  const [b, setB] = useState<BirimId>(u.birim === 'genel' ? 'elektronik' : u.birim)
  const [rol, setRol] = useState<Rol>(u.rol)
  const [et, setEt] = useState<string[]>(u.etiketler)
  const [yil, setYil] = useState(u.katilis)
  const kaydet = () => {
    s.guncelle((v) => ({ ...v, uyeler: v.uyeler.map((x) => (x.id === u.id ? { ...x, birim: b, rol, etiketler: et, katilis: yil } : x)) }))
    s.kaydet('rol', `${u.ad} kişisinin rolünü düzenledi`, `${birim(b).kisa} · ${rol === 'kaptan' ? 'Birim kaptanı' : 'Üye'}`)
    s.tost(`${u.ad.split(' ')[0]} için rol güncellendi`); bitti()
  }
  return (
    <div className="blok" style={{ marginTop: 14, background: 'var(--panel2)' }}>
      <h3><I n="shield" s={15} c="var(--ton-yazi)" /> Rolü düzenle <span className="a">sadece kaptanlar</span></h3>
      <div className="yan-yana">
        <div className="form-satir"><label>Birim</label><Secici<BirimId> deger={b} degis={(x) => { setB(x); setEt(et.filter((y) => ALT_SISTEMLER[x]?.includes(y))) }} secenekler={birimSecenek(['kompozit', 'mekanik', 'elektronik', 'sosyal'])} /></div>
        <div className="form-satir"><label>Yetki</label><Secici<Rol> deger={rol} degis={setRol} secenekler={[{ id: 'uye', ad: 'Üye' }, { id: 'kaptan', ad: 'Birim kaptanı', ikon: <I n="crown" s={14} c="#E5A11B" /> }]} /></div>
        <div className="form-satir"><label>Katılış yılı</label><Secici<number> deger={yil} degis={setYil} secenekler={[2026, 2025, 2024, 2023, 2022].map((y) => ({ id: y, ad: String(y) }))} /></div>
      </div>
      <div className="form-satir"><label>Alanları</label>
        <div className="etiket-satir">{(ALT_SISTEMLER[b] ?? []).map((x) => { const v = et.includes(x); return <button key={x} onClick={() => setEt(v ? et.filter((y) => y !== x) : [...et, x])}><Rozet c={v ? birim(b).renk : '#9AA0A6'} style={{ padding: '4px 10px' }}>{v && <I n="check" s={11} />}{x}</Rozet></button> })}</div>
      </div>
      {rol === 'kaptan' && u.rol !== 'kaptan' && <div className="etk" style={{ marginBottom: 10 }}>Birim kaptanı olunca Kaptan Paneli açılır, kendi biriminin yoklamasını, görevlerini ve kanallarını yönetir.</div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button className="btn ince" onClick={bitti}>Vazgeç</button><button className="btn" onClick={kaydet}><I n="check" s={14} /> Kaydet</button></div>
    </div>
  )
}
