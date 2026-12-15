// Sıfırdan kurulum sihirbazı: uygulama ilk kez açıldığında takım kaptanı takımı adım adım kurar.
import { useState } from 'react'
import { BIRIMLER, okulMaili, sezonKimlik, sezonYili, type BirimId } from '../data/demo'
import { davetKodu } from '../hesap'
import { useS } from '../store'
import { birimSecenek, I, Secici } from '../ui'

const ADIMLAR = ['Hoş geldin', 'Takım ve sezon', 'Birimler', 'Kaptanlar', 'Hazır']
type Davet = { ad: string; mail: string; birim: BirimId; kod?: string }

export default function Kurulum() {
  const s = useS()
  const v = s.veri
  const [adim, setAdim] = useState(0)
  const [ad, setAd] = useState(s.ben!.ad)
  const [takim, setTakim] = useState({ ad: v.takim?.ad ?? '', alt: v.takim?.alt ?? '', arac: '' })
  const [yil, setYil] = useState(sezonYili())
  const sz = sezonKimlik(yil)
  const [alanlar, setAlanlar] = useState<Record<string, string[]>>(v.alanlar ?? {})
  const [yeniAlan, setYeniAlan] = useState<Record<string, string>>({})
  const [alanEkleAcik, setAlanEkleAcik] = useState<BirimId | null>(null)
  const alanEkle = (id: BirimId, y: string) => setAlanlar((a) => ((a[id] ?? []).includes(y) ? a : { ...a, [id]: [...(a[id] ?? []), y] }))
  const [davetler, setDavetler] = useState<Davet[]>([
    { ad: '', mail: '', birim: 'elektronik' }, { ad: '', mail: '', birim: 'mekanik' }, { ad: '', mail: '', birim: 'kompozit' }, { ad: '', mail: '', birim: 'sosyal' },
  ])
  const birimler = BIRIMLER.filter((b) => b.id !== 'genel')
  const dolu = davetler.filter((d) => d.ad.trim())

  const bitir = () => {
    const kodlu = dolu.map((d) => ({ ...d, kod: davetKodu(), mail: d.mail.trim() || okulMaili(d.ad) }))
    const z = new Date().toISOString().slice(0, 16)
    s.guncelle((x) => ({
      ...x, kurulum: false, alanlar,
      uyeler: x.uyeler.map((u) => (u.id === s.ben?.id ? { ...u, ad: ad.trim() || u.ad, mail: okulMaili(ad.trim() || u.ad) } : u)),
      takim: { ...x.takim!, ad: takim.ad.trim() || x.takim!.ad, alt: takim.alt.trim(), araclar: takim.arac.trim() },
      sezonlar: x.sezonlar.map((z2) => (z2.aktif ? { ...z2, id: sz.id, ad: sz.ad, kaptan: ad.trim() || z2.kaptan, arac: takim.arac.trim() || undefined } : z2)),
      davetler: kodlu.map((d) => ({ kod: d.kod!, mail: d.mail, ad: d.ad.trim(), rol: 'kaptan' as const, birim: d.birim, yil: new Date().getFullYear(), etiketler: [`${BIRIMLER.find((b) => b.id === d.birim)!.kisa} Kaptanı`], zaman: z })),
    }))
    s.kaydet('davet', 'Uygulamayı sıfırdan kurdu', `${kodlu.length} birim kaptanına davet kodu oluşturuldu`)
    s.tost('Takım kuruldu. Geçmiş sezonları Sezonlar ve Galeri\'den ekleyebilirsin')
  }

  return (
    <div className="kurulum">
      <div className="kurulum-kart">
        <div className="kurulum-adimlar">
          {ADIMLAR.map((a, i) => <div key={a} className={i === adim ? 'secili' : i < adim ? 'bitti' : ''}><span>{i < adim ? <I n="check" s={12} /> : i + 1}</span>{a}</div>)}
        </div>

        <div className="kurulum-govde">
          {adim === 0 && (
            <>
              <img src="/logo-k.png" alt="" className="kurulum-logo" />
              <h1>Alfa Eta'yı birlikte kuralım</h1>
              <p className="etk">Uygulama şu an boş: üye, kanal mesajı, görev ya da geçmiş sezon yok. Birkaç adımda takımı, birimleri ve birim kaptanlarını ayarlayacaksın. Her şey sonradan da değiştirilebilir.</p>
              <div className="form-satir"><label>Adın soyadın</label><input className="alan" value={ad} onChange={(e) => setAd(e.target.value)} /></div>
              <div className="etk" style={{ fontSize: 12.5 }}><I n="crown" s={13} /> Takım Kaptanı olarak giriş yaptın. Kurulumu bitirince bütün yetkiler sende.</div>
            </>
          )}
          {adim === 1 && (
            <>
              <h2>Takım ve sezon</h2>
              <div className="form-satir"><label>Takım adı</label><input className="alan" value={takim.ad} onChange={(e) => setTakim({ ...takim, ad: e.target.value })} /></div>
              <div className="form-satir"><label>Alt yazı</label><input className="alan" value={takim.alt} onChange={(e) => setTakim({ ...takim, alt: e.target.value })} /></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-satir"><label>Mevcut sezon</label><Secici<number> genislik="100%" deger={yil} degis={setYil} secenekler={Array.from({ length: 8 }, (_, i) => sezonYili() + 1 - i).map((y) => ({ id: y, ad: sezonKimlik(y).ad }))} /></div>
                <div className="form-satir"><label>Bu sezonun aracı (isteğe bağlı)</label><input className="alan" placeholder="Henüz adı yoksa boş bırak" value={takim.arac} onChange={(e) => setTakim({ ...takim, arac: e.target.value })} /></div>
              </div>
              <div className="kurulum-not"><I n="info" s={14} /> Şu an içinde bulunduğun sezonu seç. Geçmiş sezonları şimdi girmen gerekmiyor, sonra Sezon ayarları &gt; Sezonlar'dan eklersin. Yanlış seçersen oradan düzeltebilirsin.</div>
            </>
          )}
          {adim === 2 && (
            <>
              <h2>Birimler ve çalışma alanları</h2>
              <p className="etk" style={{ marginTop: -4 }}>Üyeler kanal listesinde ve dosya arşivinde bu alanlara göre gruplanır.</p>
              <div className="kurulum-birimler">
                {birimler.map((b) => (
                  <div key={b.id} className="kurulum-birim" style={{ ['--c' as string]: b.renk }}>
                    <b><i />{b.ad}</b>
                    <div className="kurulum-alanlar">
                      {(alanlar[b.id] ?? []).map((a) => <span key={a}>{a}<button onClick={() => setAlanlar({ ...alanlar, [b.id]: alanlar[b.id].filter((x) => x !== a) })}><I n="x" s={11} /></button></span>)}
                      {alanEkleAcik === b.id ? <div className="kurulum-alan-ekle"><input autoFocus placeholder="Alan adı" value={yeniAlan[b.id] ?? ''} onChange={(e) => setYeniAlan({ ...yeniAlan, [b.id]: e.target.value })}
                        onKeyDown={(e) => { const y = (yeniAlan[b.id] ?? '').trim(); if (e.key === 'Enter' && y) { e.preventDefault(); alanEkle(b.id, y); setYeniAlan({ ...yeniAlan, [b.id]: '' }); setAlanEkleAcik(null) } else if (e.key === 'Escape') setAlanEkleAcik(null) }} />
                        <button className="btn ince" onClick={() => { const y = (yeniAlan[b.id] ?? '').trim(); if (y) alanEkle(b.id, y); setYeniAlan({ ...yeniAlan, [b.id]: '' }); setAlanEkleAcik(null) }}>Ekle</button></div>
                        : <button className="kurulum-alan-ekle-btn" onClick={() => setAlanEkleAcik(b.id)}><I n="plus" s={12} /> Alan ekle</button>}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          {adim === 3 && (
            <>
              <h2>Birim kaptanlarını davet et</h2>
              <p className="etk" style={{ marginTop: -4 }}>Her kaptana kendi okul mailine bağlı tek kullanımlık bir davet kodu oluşturulur. Üyeleri sonra kaptanlar davet eder. Bu adımı atlayabilirsin.</p>
              {davetler.map((d, i) => {
                const deg = (p: Partial<Davet>) => setDavetler(davetler.map((x, j) => (j === i ? { ...x, ...p } : x)))
                return (
                  <div key={i} className={`kurulum-davet ${i >= 4 ? 'sonradan-eklenen' : ''}`}>
                    {i >= 4 ? <button className="kurulum-davet-sil" title="Kaptan satırını sil" aria-label="Kaptan satırını sil" onClick={() => setDavetler(davetler.filter((_, j) => j !== i))}><I n="x" s={14} /></button> : <span className="kurulum-davet-bosluk" />}
                    <Secici<BirimId> kucuk genislik="100%" deger={d.birim} degis={(birim) => deg({ birim })} secenekler={birimSecenek(birimler.map((x) => x.id))} />
                    <input className="alan" placeholder="Ad soyad" value={d.ad} onChange={(e) => deg({ ad: e.target.value })} />
                    <input className="alan" placeholder={d.ad.trim() ? okulMaili(d.ad) : 'ad.soyad@gtu.edu.tr'} value={d.mail} onChange={(e) => deg({ mail: e.target.value })} />
                  </div>
                )
              })}
              <button className="etk giris-link" style={{ marginTop: 4 }} onClick={() => setDavetler([...davetler, { ad: '', mail: '', birim: 'elektronik' }])}><I n="plus" s={13} /> Yeni kaptan ekle</button>
            </>
          )}
          {adim === 4 && (
            <>
              <div className="kurulum-tamam"><I n="circle-check" s={30} /></div>
              <h2 style={{ textAlign: 'center' }}>Takım hazır</h2>
              <div className="blok kurulum-ozet">
                <div className="satir"><span className="etk">Takım</span><b>{takim.ad}</b></div>
                <div className="satir"><span className="etk">Sezon</span><b>{sz.ad}{takim.arac && ` · ${takim.arac}`}</b></div>
                <div className="satir"><span className="etk">Kanallar</span><b>takım-kuralları, duyurular, genel</b></div>
                <div className="satir"><span className="etk">Birimler</span><b>{birimler.length} birim, {Object.values(alanlar).flat().length} çalışma alanı</b></div>
                <div className="satir"><span className="etk">Davet</span><b>{dolu.length ? `${dolu.length} birim kaptanı` : 'Daha sonra'}</b></div>
              </div>
              <div className="etk" style={{ fontSize: 13 }}>Sırada: takım kurallarını yaz, ilk duyuruyu at, geçmiş sezonları ekle.</div>
            </>
          )}
        </div>

        <div className="kurulum-alt">
          {adim > 0 ? <button className="btn ince" onClick={() => setAdim(adim - 1)}>Geri</button> : s.online ? <span /> : <button className="etk giris-link" onClick={() => s.sifirla()}>Örnek veriye dön</button>}
          {adim === 3 && <button className="etk giris-link" style={{ marginLeft: 'auto', marginRight: 12 }} onClick={() => { setDavetler(davetler.map((d) => ({ ...d, ad: '' }))); setAdim(4) }}>Şimdilik atla</button>}
          <button className="btn" style={adim === 3 ? undefined : { marginLeft: 'auto' }} onClick={() => (adim < 4 ? setAdim(adim + 1) : bitir())}>{adim < 4 ? 'Devam' : 'Uygulamayı aç'} <I n="arrow-right" s={14} /></button>
        </div>
      </div>
    </div>
  )
}
