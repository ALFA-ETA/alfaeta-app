// Sezon ayarları: Discord sunucu ayarları gibi tam ekran, kaptanlar açar. ESC ile kapanır.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { aktifSezon, aktifSezonGuncelle, ALT_SISTEMLER, birim, BIRIMLER, gun, sezonTeslimleri, VARSAYILAN_TAKVIM_NOT, VARSAYILAN_TESLIMLER, VARSAYILAN_YARISMA, type BirimId, type Teslim, type Kanal, type KayitTur, type RolTanim, type Uye } from '../data/demo'
import { kanalAltYazi, kanalListesi, yeniId } from '../hesap'
import { useS } from '../store'
import { Anahtar, Av, DepoImg, I, kisiSecenek, Pencere, Secici, TarihSecici, useTarih } from '../ui'
import { resimYukle } from '../depo'
import { IZINLER, roller, rolUyesi, rolUyeSayisi } from '../roller'
import { KurallarDuzenle, SezonSekme, TakimDuzenle, Uyeler } from './Kaptan'
import KanalAyar from './KanalAyar'

type Bolum = 'takim' | 'kurallar' | 'arac' | 'sezonlar' | 'emoji' | 'uyeler' | 'roller' | 'kanallar' | 'kayit'
const MENU: [string, [Bolum, string, string][]][] = [
  ['Takım', [['takim', 'Takım bilgileri', 'info'], ['kurallar', 'Takım kuralları', 'scroll-text'], ['arac', 'Araç ve yarışma', 'car'], ['sezonlar', 'Sezonlar', 'flag'], ['emoji', 'Emojiler', 'smile']]],
  ['Kişiler', [['uyeler', 'Üyeler ve davetler', 'users'], ['roller', 'Roller', 'shield']]],
  ['Kanallar', [['kanallar', 'Kanallar', 'message-square']]],
  ['Denetim', [['kayit', 'Etkinlik kaydı', 'list']]],
]
const BASLIK: Record<Bolum, string> = { takim: 'Takım bilgileri', kurallar: 'Takım kuralları', arac: 'Araç ve yarışma', sezonlar: 'Sezonlar', emoji: 'Emojiler', uyeler: 'Üyeler ve davetler', roller: 'Roller', kanallar: 'Kanallar', kayit: 'Etkinlik kaydı' }

export default function SezonAyar() {
  const s = useS()
  const ilk = (s.katman?.split(':')[1] as Bolum) || 'takim'
  const [bolum, setBolum] = useState<Bolum>(ilk)
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.ortu, .secici-liste')) s.katmanAc(null) }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [s])
  if (!s.ana) return null
  const sezon = aktifSezon(s.veri)
  return (
    <div className="tam-ayar">
      <div className="ta-sol">
        <div className="ta-sol-ic">
          <div className="ta-takim"><img src="/logo-k.png" alt="" /><div><b>Alfa Eta</b><div className="etk">{sezon.ad} Sezonu</div></div></div>
          {MENU.map(([g, l]) => (
            <div key={g}>
              <div className="ta-grup">{g}</div>
              {l.map(([k, a, ik]) => <button key={k} className={`oge ${bolum === k ? 'secili' : ''}`} onClick={() => setBolum(k)}><I n={ik} s={16} />{a}</button>)}
            </div>
          ))}
          <div className="etk" style={{ padding: '18px 10px 0', fontSize: 11.5, lineHeight: 1.5 }}>Bu sayfayı sadece kaptanlar görür. Yoklama, görev, rapor ve duyuru gibi günlük işler Kaptan Paneli'nde kalır.</div>
        </div>
      </div>
      <div className="ta-sag">
        <div className="ta-icerik">
          <h1 className="ta-baslik">{BASLIK[bolum]}</h1>
          {bolum === 'takim' && <TakimDuzenle />}
          {bolum === 'kurallar' && <KurallarDuzenle />}
          {bolum === 'arac' && <AracYarisma />}
          {bolum === 'sezonlar' && <SezonSekme />}
          {bolum === 'emoji' && <Emojiler />}
          {bolum === 'uyeler' && <Uyeler birimde={() => true} />}
          {bolum === 'roller' && <Roller />}
          {bolum === 'kanallar' && <Kanallar />}
          {bolum === 'kayit' && <EtkinlikKaydi />}
        </div>
        <div className="ta-kapat">
          <button onClick={() => s.katmanAc(null)} aria-label="Kapat"><I n="x" s={18} /></button>
          <span>ESC</span>
        </div>
      </div>
    </div>
  )
}

// ---------- Araç ve yarışma ----------
function AracYarisma() {
  const s = useS()
  const z = aktifSezon(s.veri)
  const [arac, setArac] = useState(z.arac ?? '')
  const [yarisma, setYarisma] = useState(z.yarisma ?? VARSAYILAN_YARISMA)
  const [not, setNot] = useState(z.takvimNot ?? VARSAYILAN_TAKVIM_NOT)
  const [l, setL] = useState<Teslim[]>(sezonTeslimleri(z).map((x) => ({ ...x })))
  const deg = (id: string, p: Partial<Teslim>) => setL((a) => a.map((x) => (x.id === id ? { ...x, ...p } : p.yaris ? { ...x, yaris: false } : x)))
  const kaydet = () => {
    const temiz = l.filter((x) => x.ad.trim() && x.tarih).map((x) => ({ ...x, ad: x.ad.trim() })).sort((a, b) => a.tarih.localeCompare(b.tarih))
    s.guncelle((v) => ({ ...v, sezonlar: aktifSezonGuncelle(v.sezonlar, (x) => ({ ...x, arac: arac.trim() || undefined, yarisma: yarisma.trim() || VARSAYILAN_YARISMA, takvimNot: not.trim(), teslimler: temiz })) }))
    setL(temiz); s.kaydet('sezon', 'Araç ve yarışma bilgilerini güncelledi', [arac.trim() && `Araç: ${arac.trim()}`, `Yarışma: ${yarisma.trim() || VARSAYILAN_YARISMA}`, ...temiz.map((x) => `${x.ad}: ${x.tarih}${x.yaris ? ' (yarış)' : ''}`)].filter(Boolean).join('\n')); s.tost('Araç ve yarışma bilgileri güncellendi')
  }
  return (
    <div>
      <div className="blok">
        <h3>Bu sezonun aracı <span className="a">{z.ad} sezonu</span></h3>
        <div className="form-satir"><label>Araç adı</label><input className="alan" placeholder="Henüz adı yoksa boş bırak" value={arac} onChange={(e) => setArac(e.target.value)} /></div>
        <div className="form-satir"><label>Yarışma ve kategori</label><input className="alan" value={yarisma} onChange={(e) => setYarisma(e.target.value)} /></div>
        <div className="etk" style={{ fontSize: 12 }}>Araç adı Bugün sayfasında, Test Günlüğü'ndeki araç durumu kartında ve Sezonlar ve Galeri'de görünür.</div>
        <button className="ay-arac-link" onClick={() => s.katmanAc('arac-ayar')}><I n="gauge" s={18} /><div><b>Araç ayarları</b><span>Parçalar, 3D model ve araca bağlanma ayrı sayfada. Her birim kaptanı kendi parçalarını oradan girer.</span></div><I n="chevron-right" s={16} /></button>
      </div>
      <div className="blok" style={{ marginTop: 14 }}>
        <h3>Yarışma takvimi <span className="a">Bugün sayfasındaki sayaçlar buradan hesaplanır</span></h3>
        <div className="ay-teslimler">
          {l.map((x) => (
            <div key={x.id} className="ay-teslim">
              <label className="ay-renk" style={{ background: x.renk }} title="Renk"><input type="color" aria-label="Renk" value={x.renk} onChange={(e) => deg(x.id, { renk: e.target.value })} /></label>
              <input className="alan" value={x.ad} placeholder="Teslim adı" onChange={(e) => deg(x.id, { ad: e.target.value })} />
              <TarihSecici deger={x.tarih} degis={(t) => deg(x.id, { tarih: t })} genislik={190} />
              <button className={`ay-yaris ${x.yaris ? 'secili' : ''}`} title="Yarış haftası sayacı bu tarihi sayar" onClick={() => deg(x.id, { yaris: true })}><I n="flag" s={13} /> Yarış</button>
              <button className="ikon-btn" title="Sil" onClick={() => setL((a) => a.filter((y) => y.id !== x.id))}><I n="trash" s={15} /></button>
            </div>
          ))}
        </div>
        <button className="btn ince" style={{ marginTop: 10 }} onClick={() => setL((a) => [...a, { id: yeniId('t'), ad: '', tarih: a[a.length - 1]?.tarih ?? '', renk: RENKLER[a.length % RENKLER.length] }])}><I n="plus" s={14} /> Tarih ekle</button>
        <div className="form-satir" style={{ marginTop: 14 }}><label>Takvim notu</label><input className="alan" value={not} placeholder="Ör. Resmi takvim 10.01.2027'de açıklandı" onChange={(e) => setNot(e.target.value)} /></div>
      </div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 14 }}>
        <button className="btn ince" onClick={() => { setL(VARSAYILAN_TESLIMLER.map((x) => ({ ...x }))); setNot(VARSAYILAN_TAKVIM_NOT); setYarisma(VARSAYILAN_YARISMA) }}><I n="rotate" s={13} /> Tahmini takvime dön</button>
        <button className="btn" onClick={kaydet}><I n="check" s={14} /> Kaydet</button>
      </div>
    </div>
  )
}

// ---------- Roller ----------
const RENKLER = ['#E0313B', '#E0782E', '#C9A227', '#2E9E5B', '#1E9AA8', '#3E7BE0', '#7C5CE0', '#B54AC4', '#D6478A', '#6B7280', '#8E6B4A', '#0F766E']
const EMOJI_ONERI = ['🏁', '⚡', '🔧', '🔩', '🧪', '🔋', '🎥', '📣', '🛠️', '🏆', '⭐', '🚗', '🎨', '📐', '💡', '👑']

function Roller() {
  const s = useS()
  const l = roller()
  const [secId, setSecId] = useState<string | null>(null)
  const [surukle, setSurukle] = useState<string | null>(null)
  const [uzerinde, setUzerinde] = useState<string | null>(null)
  const kaydet = (yeni: RolTanim[]) => s.guncelle((v) => ({ ...v, roller: yeni }))
  const sec = l.find((r) => r.id === secId)
  const yeniRol = () => {
    const r: RolTanim = { id: yeniId('rol'), ad: 'yeni rol', renk: '#6B7280', ayri: false, izinler: [], uyeler: [] }
    kaydet([...l, r]); setSecId(r.id); s.kaydet('rol', 'Yeni rol oluşturdu')
  }
  const birak = (hedef: string) => {
    if (!surukle || surukle === hedef) return
    const k = l.filter((r) => r.id !== surukle)
    const i = k.findIndex((r) => r.id === hedef)
    k.splice(Math.max(1, i), 0, l.find((r) => r.id === surukle)!)
    kaydet(k); s.kaydet('rol', 'Rollerin sırasını değiştirdi', k.map((x) => x.ad).join(' › '))
  }
  if (sec) return <RolDuzen r={sec} geri={() => setSecId(null)} />
  return (
    <div>
      <div className="etk" style={{ marginBottom: 14, lineHeight: 1.55 }}>Roller kişileri gruplar ve yetki verir. Sıra, kanallardaki üye listesinin sırasıdır; bir kişinin ismi en üstteki rolünün renginde görünür. Sırayı değiştirmek için rolü tutup sürükle. Birim ve kaptanlık rolleri kişinin birimine göre otomatik verilir.</div>
      <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
        <button className="btn" onClick={yeniRol}><I n="plus" s={14} /> Rol oluştur</button>
      </div>
      <div className="rol-tablo">
        <div className="rol-satir bas"><span /><span>Roller — {l.length}</span><span>Üye</span><span /></div>
        {l.map((r) => (
          <div key={r.id} className={`rol-satir ${uzerinde === r.id && surukle !== r.id ? 'hedef' : ''} ${surukle === r.id ? 'tasiniyor' : ''}`}
            draggable={!r.kilitli} onDragStart={() => setSurukle(r.id)} onDragEnd={() => { setSurukle(null); setUzerinde(null) }}
            onDragOver={(e) => { e.preventDefault(); setUzerinde(r.id) }} onDrop={() => { birak(r.id); setSurukle(null); setUzerinde(null) }}
            onClick={() => setSecId(r.id)}>
            <span className="rol-tut">{r.kilitli ? <I n="lock" s={13} /> : <I n="grip" s={15} />}</span>
            <span className="rol-ad">{r.emoji ? <span style={{ fontSize: 15 }}>{r.emoji}</span> : <I n="shield" s={16} c={r.renk} />}<b style={{ color: r.renk }}>{r.ad}</b>{r.oto && <span className="rol-oto">otomatik</span>}{r.alan && <span className="rol-oto">{birim(r.alan).kisa} çalışma alanı</span>}</span>
            <span className="etk" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>{rolUyeSayisi(r, s.veri.uyeler)} <I n="users" s={13} /></span>
            <span className="rol-ok"><I n="chevron-right" s={16} /></span>
          </div>
        ))}
      </div>
    </div>
  )
}

function RolDuzen({ r: ilk, geri }: { r: RolTanim; geri: () => void }) {
  const s = useS()
  const [r, setR] = useState(ilk)
  const [sk, setSk] = useState<'gorunum' | 'izin' | 'uye'>('gorunum')
  const [silOnay, setSilOnay] = useState(false)
  const [ekleKisi, setEkleKisi] = useState<string | undefined>()
  // Çalışma alanı rollerinde üyelik kişinin alan etiketinde tutulur; kaydedince etiketler ve birimin alan listesi güncellenir
  const ilkAlanUye = ilk.alan ? s.veri.uyeler.filter((u) => rolUyesi(ilk, u)).map((u) => u.id) : []
  const [au, setAu] = useState<string[]>(ilkAlanUye)
  const kaptanRolu = r.kilitli || (r.oto && r.oto.rol !== 'uye')   // kaptanların izni rolden değil kaptanlıktan gelir
  const degisti = JSON.stringify(r) !== JSON.stringify(ilk) || JSON.stringify(au) !== JSON.stringify(ilkAlanUye)
  const renkRef = useRef<HTMLInputElement>(null)
  const alanGuncelle = (v: typeof s.veri, eski: RolTanim, yeniAd?: string, yeniAlan?: BirimId, uyeIds: string[] = []) => {
    const al: Record<string, string[]> = JSON.parse(JSON.stringify(v.alanlar ?? ALT_SISTEMLER))
    if (eski.alan) al[eski.alan] = (al[eski.alan] ?? []).filter((x) => x !== eski.ad)
    if (yeniAlan && yeniAd) { const l = al[yeniAlan] ?? []; const i = eski.alan === yeniAlan ? (v.alanlar ?? ALT_SISTEMLER)[yeniAlan]?.indexOf(eski.ad) ?? -1 : -1; if (!l.includes(yeniAd)) l.splice(i >= 0 ? i : l.length, 0, yeniAd); al[yeniAlan] = l }
    const uyeler = v.uyeler.map((u) => {
      const et = u.etiketler.filter((e) => !(eski.alan && e === eski.ad))
      if (yeniAlan && yeniAd && uyeIds.includes(u.id) && !et.includes(yeniAd)) { const i = u.etiketler.indexOf(eski.ad); et.splice(i >= 0 ? i : et.length, 0, yeniAd) }
      return et.length === u.etiketler.length && et.every((e, i) => e === u.etiketler[i]) ? u : { ...u, etiketler: et }
    })
    return { alanlar: al, uyeler }
  }
  const kaydet = () => {
    const ad = r.ad.trim()
    if (!ad) return s.tost('Rol adı boş olamaz')
    const yeni: RolTanim = { ...r, ad, uyeler: r.alan ? undefined : r.uyeler }
    s.guncelle((v) => ({ ...v, ...(r.alan || ilk.alan ? alanGuncelle(v, ilk, ad, r.alan, au) : {}), roller: roller().map((x) => (x.id === r.id ? yeni : x)) }))
    s.kaydet('rol', `${ad} rolünü düzenledi`, [ilk.ad !== ad && `Ad: ${ilk.ad} → ${ad}`, ilk.renk !== r.renk && `Renk: ${ilk.renk} → ${r.renk}`, izinFark(ilk.izinler, r.izinler), uyeFark((id) => s.uye(id)?.ad ?? 'Silinmiş hesap', ilk.uyeler, yeni.uyeler)].filter(Boolean).join('\n') || undefined); s.tost('Rol kaydedildi')
  }
  const sil = () => { s.guncelle((v) => ({ ...v, ...(ilk.alan ? alanGuncelle(v, ilk) : {}), roller: roller().filter((x) => x.id !== r.id) })); s.kaydet('rol', `${r.ad} rolünü sildi`, r.izinler.length ? `İzinleri: ${r.izinler.map(izinAd).join(', ')}` : undefined); s.tost('Rol silindi'); geri() }
  const uyeler = r.alan ? s.veri.uyeler.filter((u) => au.includes(u.id)) : s.veri.uyeler.filter((u) => rolUyesi(r, u))
  return (
    <div>
      <button className="etk" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginBottom: 12 }} onClick={geri}><I n="chevron-left" s={15} /> Roller</button>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <span className="rol-onizleme" style={{ ['--c' as string]: r.renk }}>{r.emoji ? r.emoji : <i />}{r.ad || 'rol adı'}</span>
        {r.kilitli && <span className="etk"><I n="lock" s={12} /> Kilitli rol, silinemez</span>}
      </div>
      <div className="sekme" style={{ marginBottom: 16 }}>
        <button className={sk === 'gorunum' ? 'secili' : ''} onClick={() => setSk('gorunum')}>Görünüm</button>
        <button className={sk === 'izin' ? 'secili' : ''} onClick={() => setSk('izin')}>İzinler</button>
        <button className={sk === 'uye' ? 'secili' : ''} onClick={() => setSk('uye')}>Üyeler ({uyeler.length})</button>
      </div>
      {sk === 'gorunum' && (
        <div style={{ maxWidth: 560 }}>
          <div className="form-satir"><label>Rol adı</label><input className="alan" value={r.ad} onChange={(e) => setR({ ...r, ad: e.target.value })} /></div>
          <div className="form-satir"><label>Emoji <span className="etk" style={{ fontWeight: 400 }}>(isteğe bağlı, üye listesinde başlığın başında görünür)</span></label>
            <div className="emoji-sec">
              <button className={!r.emoji ? 'secili' : ''} title="Emoji yok" onClick={() => setR({ ...r, emoji: undefined })}><i style={{ width: 10, height: 10, borderRadius: 10, background: r.renk }} /></button>
              {EMOJI_ONERI.map((e) => <button key={e} className={r.emoji === e ? 'secili' : ''} onClick={() => setR({ ...r, emoji: e })}>{e}</button>)}
            </div>
          </div>
          <div className="form-satir"><label>Rol rengi</label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button className="renk-ozel" style={{ background: RENKLER.includes(r.renk) ? 'var(--dolgu)' : r.renk }} title="Özel renk" onClick={() => renkRef.current?.click()}><I n="pencil" s={14} c={RENKLER.includes(r.renk) ? undefined : '#fff'} /><input ref={renkRef} type="color" value={r.renk} onChange={(e) => setR({ ...r, renk: e.target.value })} /></button>
              {RENKLER.map((c) => <button key={c} className={`renk-kare ${r.renk === c ? 'secili' : ''}`} style={{ background: c }} onClick={() => setR({ ...r, renk: c })}>{r.renk === c && <I n="check" s={14} c="#fff" w={3} />}</button>)}
            </div>
          </div>
          {!r.oto && !r.kilitli && <div className="form-satir"><label>Çalışma alanı rolü mü?</label>
            <div className="etiket-satir">
              {([undefined, ...BIRIMLER.filter((b) => b.id !== 'genel').map((b) => b.id as BirimId)] as (BirimId | undefined)[]).map((b) => (
                <button key={b ?? 'yok'} onClick={() => { setR({ ...r, alan: b, renk: b ? birim(b).renk : r.renk }); if (b) setAu((r.uyeler ?? []).filter((id) => s.veri.uyeler.find((u) => u.id === id)?.birim === b)) }}>
                  <span className="rozet" style={{ ['--c' as string]: r.alan === b ? (b ? birim(b).renk : '#E0313B') : '#9AA0A6', padding: '5px 11px', fontSize: 12.5 }}>{r.alan === b && <I n="check" s={11} />}{b ? `${birim(b).kisa} alanı` : 'Hayır, normal rol'}</span>
                </button>))}
            </div>
            <span className="etk">Çalışma alanı rolleri (BMS, Fren Sistemi…) kişinin profilinde rolünün yanında görünür ve birim kanalında üyeleri bu alanlara göre gruplar.</span>
          </div>}
          <div className="ayar-satir"><div><b>Üye listesinde ayrı göster</b><div className="etk">Bu roldeki çevrimiçi kişiler kanallarda kendi başlığı altında listelenir.</div></div><Anahtar acik={r.ayri} degis={(v) => setR({ ...r, ayri: v })} /></div>
        </div>
      )}
      {sk === 'izin' && (
        <div style={{ maxWidth: 620 }}>
          {kaptanRolu && <div className="bilgi-kutu" style={{ marginBottom: 12 }}><I n="lock" s={14} /> Kaptanlar her şeyi yapabilir, izinleri değiştirilemez.</div>}
          {IZINLER.map(([k, ad, alt]) => (
            <div key={k} className="ayar-satir"><div><b>{ad}</b><div className="etk">{alt}</div></div><Anahtar acik={kaptanRolu || r.izinler.includes(k)} degis={(v) => !kaptanRolu && setR({ ...r, izinler: v ? [...r.izinler, k] : r.izinler.filter((x) => x !== k) })} /></div>
          ))}
        </div>
      )}
      {sk === 'uye' && (
        <div style={{ maxWidth: 620 }}>
          {r.oto ? <div className="bilgi-kutu" style={{ marginBottom: 12 }}><I n="info" s={14} /> Bu rol otomatiktir: kişinin birimi ve kaptanlığına göre verilir. Değiştirmek için kişinin profil kartında "Rolü düzenle"yi kullan.</div>
            : <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                <Secici deger={ekleKisi} degis={setEkleKisi} ara genislik={320} yer="Kişi seç" secenekler={kisiSecenek(r.alan ? s.veri.uyeler.filter((u) => u.birim === r.alan && !au.includes(u.id)) : s.veri.uyeler.filter((u) => !r.uyeler?.includes(u.id)))} />
                <button className="btn" disabled={!ekleKisi} onClick={() => { if (r.alan) setAu([...au, ekleKisi!]); else setR({ ...r, uyeler: [...(r.uyeler ?? []), ekleKisi!] }); setEkleKisi(undefined) }}><I n="user-plus" s={14} /> Ekle</button>
              </div>}
          {r.alan && <div className="etk" style={{ marginBottom: 10 }}>Sadece {birim(r.alan).ad} birimindeki kişiler bu alana eklenebilir.</div>}
          {(r.oto || r.alan ? uyeler : s.veri.uyeler.filter((u) => r.uyeler?.includes(u.id))).map((u) => (
            <div key={u.id} className="satir"><Av u={u} s={28} /><b style={{ fontWeight: 550 }}>{u.ad}</b><span className="etk">{u.etiketler.join(', ')}</span>
              {!r.oto && <button className="ikon-btn sag" title="Rolden çıkar" onClick={() => (r.alan ? setAu(au.filter((x) => x !== u.id)) : setR({ ...r, uyeler: (r.uyeler ?? []).filter((x) => x !== u.id) }))}><I n="x" s={14} /></button>}</div>
          ))}
          {!r.oto && !uyeler.length && <div className="etk">Bu rolde henüz kimse yok.</div>}
        </div>
      )}
      <div className="kaydet-cubuk">
        {!r.kilitli && !r.oto && <button className="btn ince kirmizi-yazi" onClick={() => setSilOnay(true)}><I n="x" s={14} /> Rolü sil</button>}
        <span style={{ flex: 1 }} />
        {degisti && <span className="etk">Kaydedilmemiş değişiklikler var</span>}
        <button className="btn ince" disabled={!degisti} onClick={() => { setR(ilk); setAu(ilkAlanUye) }}>Geri al</button>
        <button className="btn" disabled={!degisti} onClick={kaydet}><I n="check" s={14} /> Kaydet</button>
      </div>
      {silOnay && (
        <Pencere kapat={() => setSilOnay(false)} genislik={420}>
          <h2>{r.ad} rolünü sil?</h2>
          <div style={{ margin: '8px 0 16px' }}>Bu roldeki kişilerden rol kalkar. Bu işlem geri alınamaz.</div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button className="btn ince" onClick={() => setSilOnay(false)}>Vazgeç</button><button className="btn kirmizi" onClick={sil}>Sil</button></div>
        </Pencere>
      )}
    </div>
  )
}

// ---------- Emojiler ----------
function kucult(f: File): Promise<string> {
  return new Promise((ok, hata) => {
    const r = new FileReader()
    r.onload = () => {
      const img = new Image()
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = 128; c.height = 128
        const x = c.getContext('2d')!; const o = Math.min(img.width, img.height)
        x.drawImage(img, (img.width - o) / 2, (img.height - o) / 2, o, o, 0, 0, 128, 128)
        ok(c.toDataURL('image/webp', 0.9))
      }
      img.onerror = hata; img.src = r.result as string
    }
    r.readAsDataURL(f)
  })
}
export function Emojiler() {
  const s = useS()
  const { veri } = s
  const [ad, setAd] = useState('')
  const [resim, setResim] = useState<string | null>(null)
  const temiz = ad.trim().toLocaleLowerCase('tr').replace(/[^a-zçğıöşü0-9_]+/g, '_').replace(/^_+|_+$/g, '')
  const ekle = async () => {
    if (!resim) return s.tost('Önce resim seç')
    if (temiz.length < 2) return s.tost('Emoji adı en az 2 harf olmalı')
    if (veri.emojiler.some((e) => e.ad === temiz)) return s.tost('Bu adda emoji var')
    let ref: string
    try { ref = await resimYukle(resim, temiz, 'emoji') } catch (er) { return s.tost(er instanceof Error ? er.message : String(er)) }
    s.guncelle((v) => ({ ...v, emojiler: [...v.emojiler, { id: yeniId('em'), ad: temiz, resim: ref, ekleyen: s.ben!.id }] }))
    s.kaydet('emoji', `:${temiz}: emojisini ekledi`); s.tost(`:${temiz}: eklendi`); setAd(''); setResim(null)
  }
  return (
    <div style={{ maxWidth: 720 }}>
      <div className="etk" style={{ marginBottom: 14, lineHeight: 1.55 }}>Takıma özel emojiler herkesin emoji seçicisinde "Alfa Eta" sekmesinde en üstte çıkar, mesajlarda ve tepkilerde kullanılır. Resim kare kırpılıp 128 piksele küçültülür. Emoji ekleme yetkisi Roller &gt; İzinler &gt; "Emoji yönetebilir" ile verilir (varsayılan: kaptanlar).</div>
      <div className="blok" style={{ display: 'flex', gap: 12, alignItems: 'flex-end', marginBottom: 16 }}>
        <label className="emoji-yukle">{resim ? <img src={resim} alt="" /> : <><I n="upload" s={18} /><span>Resim</span></>}<input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setResim(await kucult(f)); e.target.value = '' }} /></label>
        <div className="form-satir" style={{ flex: 1, margin: 0 }}><label>Emoji adı</label><input className="alan" value={ad} onChange={(e) => setAd(e.target.value)} placeholder="ör. kaynak_patladi" onKeyDown={(e) => e.key === 'Enter' && ekle()} />{temiz && <div className="etk" style={{ marginTop: 4 }}>Mesajda :{temiz}: yazınca çıkar</div>}</div>
        <button className="btn" onClick={ekle}><I n="plus" s={14} /> Ekle</button>
      </div>
      <div className="etk" style={{ fontWeight: 650, marginBottom: 6 }}>Emojiler — {veri.emojiler.length} / 50</div>
      <div className="blok" style={{ padding: 0 }}>
        {veri.emojiler.map((e) => (
          <div key={e.id} className="emoji-satir">
            <DepoImg src={e.resim} alt={e.ad} />
            <b>:{e.ad}:</b>
            <span className="etk" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Av u={s.uye(e.ekleyen)} s={20} />{s.uye(e.ekleyen)?.ad}</span>
            <button className="ikon-btn sag" title="Sil" onClick={() => { s.guncelle((v) => ({ ...v, emojiler: v.emojiler.filter((x) => x.id !== e.id) })); s.kaydet('emoji', `:${e.ad}: emojisini sildi`); s.tost('Emoji silindi') }}><I n="x" s={14} /></button>
          </div>
        ))}
        {!veri.emojiler.length && <div className="bos">Henüz takım emojisi yok.</div>}
      </div>
    </div>
  )
}

// ---------- Kanallar ----------
function Kanallar() {
  const s = useS()
  const l = kanalListesi(s.veri)
  const [duzen, setDuzen] = useState<Kanal | 'yeni' | null>(null)
  const tasi = (i: number, y: number) => {
    const k = [...l]; [k[i], k[i + y]] = [k[i + y], k[i]]
    s.guncelle((v) => ({ ...v, kanallar: k })); s.kaydet('kanal', 'Kanalların sırasını değiştirdi')
  }
  return (
    <div style={{ maxWidth: 720 }}>
      <div className="etk" style={{ marginBottom: 14 }}>Kanalların sırası, adı, simgesi, rengi ve kimlerin görebileceği. #takım-kuralları ve #duyurular silinemez.</div>
      <button className="btn" style={{ marginBottom: 12 }} onClick={() => setDuzen('yeni')}><I n="plus" s={14} /> Kanal oluştur</button>
      <div className="blok" style={{ padding: 6 }}>
        {l.map((k, i) => (
          <div key={k.id} className="kanal-ayar-satir">
            <span className="ik" style={{ ['--c' as string]: k.renk }}><I n={k.ikon} s={14} /></span>
            <div style={{ minWidth: 0, flex: 1 }}><b>#{k.ad}</b><div className="etk">{kanalAltYazi(k)}</div></div>
            <button className="ikon-btn" title="Yukarı taşı" disabled={i === 0} onClick={() => tasi(i, -1)}><I n="chevron-up" s={15} /></button>
            <button className="ikon-btn" title="Aşağı taşı" disabled={i === l.length - 1} onClick={() => tasi(i, 1)}><I n="chevron-down" s={15} /></button>
            <button className="btn ince kucuk" onClick={() => setDuzen(k)}><I n="pencil" s={12} /> Düzenle</button>
          </div>
        ))}
      </div>
      {duzen && <KanalAyar kanal={duzen === 'yeni' ? undefined : duzen} kapat={() => setDuzen(null)} />}
    </div>
  )
}

// ---------- Etkinlik kaydı ----------
const izinAd = (id: string) => IZINLER.find((x) => x[0] === id)?.[1] ?? id
function izinFark(a: string[], b: string[]) {
  const ek = b.filter((x) => !a.includes(x)), cik = a.filter((x) => !b.includes(x))
  return [ek.length && `Verilen izin: ${ek.map(izinAd).join(', ')}`, cik.length && `Alınan izin: ${cik.map(izinAd).join(', ')}`].filter(Boolean).join('\n')
}
function uyeFark(uyeAdi: (id: string) => string, a: string[] = [], b: string[] = []) {
  const ek = b.filter((x) => !a.includes(x)), cik = a.filter((x) => !b.includes(x))
  return [ek.length && `Eklenen: ${ek.map(uyeAdi).join(', ')}`, cik.length && `Çıkarılan: ${cik.map(uyeAdi).join(', ')}`].filter(Boolean).join('\n')
}
const TUR_AD: Record<KayitTur, [string, string]> = {
  rapor: ['Rapor', 'file-text'], sezon: ['Sezon', 'flag'], arac: ['Araç', 'car'], ttr: ['TTR', 'file-check'], test: ['Test ve arıza', 'activity'], dosya: ['Dosya', 'folder'], gorev: ['Görev', 'list-checks'], yoklama: ['Yoklama', 'check'], duyuru: ['Duyuru', 'megaphone'], rol: ['Rol', 'shield'],
  kanal: ['Kanal', 'message-square'], davet: ['Davet', 'key'], uye: ['Üye', 'users'], emoji: ['Emoji', 'smile'], kural: ['Kurallar', 'scroll-text'], takvim: ['Takvim', 'calendar'], hesap: ['Hesap', 'user-plus'], malzeme: ['Malzeme', 'package'],
}
function EtkinlikKaydi() {
  const s = useS()
  const tr = useTarih()
  const [kisi, setKisi] = useState<string>('hepsi')
  const [tur, setTur] = useState<string>('hepsi')
  const [acik, setAcik] = useState<string | null>(null)
  const [donem, setDonem] = useState<string>('hepsi')
  const [ara, setAra] = useState('')
  const tum = s.veri.kayitlar ?? []
  const sinir = donem === 'hepsi' ? '' : gun(-Number(donem))
  const q = ara.trim().toLocaleLowerCase('tr')
  const l = tum.filter((k) => (kisi === 'hepsi' || k.kisi === kisi) && (tur === 'hepsi' || k.tur === tur) && (!sinir || k.zaman.slice(0, 10) >= sinir) && (!q || `${s.uye(k.kisi)?.ad ?? ''} ${k.metin} ${k.detay ?? ''}`.toLocaleLowerCase('tr').includes(q))).sort((a, b) => b.zaman.localeCompare(a.zaman))
  const turler = (Object.keys(TUR_AD) as KayitTur[]).filter((k) => tum.some((x) => x.tur === k))
  const kisiler = s.veri.uyeler.filter((u) => tum.some((x) => x.kisi === u.id))
  const zamanYaz = (z: string) => { const g = tr.goreli(z.slice(0, 10)); return `${g === 'bugün' || g === 'dün' ? g : tr.kisa(z)} ${z.slice(11, 16)}` }
  return (
    <div style={{ maxWidth: 820 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 14, flexWrap: 'wrap' }}>
        <Secici deger={kisi} degis={setKisi} ara genislik={210} kucuk secenekler={[{ id: 'hepsi', ad: 'Herkes', ikon: <I n="users" s={16} /> }, ...kisiSecenek(kisiler)]} />
        <Secici deger={tur} degis={setTur} genislik={170} kucuk secenekler={[{ id: 'hepsi', ad: 'Tüm eylemler', ikon: <I n="list" s={15} /> }, ...turler.map((k) => ({ id: k, ad: TUR_AD[k][0], alt: `${tum.filter((x) => x.tur === k).length}`, ikon: <I n={TUR_AD[k][1]} s={15} /> }))]} />
        <Secici deger={donem} degis={setDonem} genislik={150} kucuk secenekler={[{ id: 'hepsi', ad: 'Her zaman' }, { id: '0', ad: 'Bugün' }, { id: '7', ad: 'Son 7 gün' }, { id: '30', ad: 'Son 30 gün' }]} />
        <input className="alan" style={{ flex: 1, minWidth: 160, height: 32 }} value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Kayıtlarda ara" />
        {(kisi !== 'hepsi' || tur !== 'hepsi' || donem !== 'hepsi' || q) && <button className="btn ince kucuk" onClick={() => { setKisi('hepsi'); setTur('hepsi'); setDonem('hepsi'); setAra('') }}>Temizle</button>}
      </div>
      <div className="etk" style={{ fontSize: 12, marginBottom: 8 }}>{l.length} kayıt</div>
      <div className="blok" style={{ padding: 0, overflow: 'hidden' }}>
        {l.map((k) => {
          const u = s.uye(k.kisi)
          return (
            <div key={k.id} className={`kayit-satir ${acik === k.id ? 'acik' : ''}`}>
              <button className="kayit-ust" onClick={() => k.detay && setAcik(acik === k.id ? null : k.id)} style={{ cursor: k.detay ? 'pointer' : 'default' }}>
                <span className="kayit-tur"><I n={TUR_AD[k.tur][1]} s={14} /></span>
                <Av u={u} s={30} />
                <div style={{ flex: 1, minWidth: 0 }}><span><b style={{ color: 'var(--yazi)' }}>{u?.ad ?? 'Silinmiş hesap'}</b> · {k.metin}</span><div className="etk" style={{ fontSize: 12 }}>{zamanYaz(k.zaman)}</div></div>
                {k.detay && <I n="chevron-right" s={16} style={{ transform: acik === k.id ? 'rotate(90deg)' : undefined, transition: 'transform .15s', color: 'var(--soluk)' }} />}
              </button>
              {acik === k.id && k.detay && <div className="kayit-detay" style={{ whiteSpace: 'pre-line' }}>{k.detay}</div>}
            </div>
          )
        })}
        {!l.length && <div className="bos">Bu filtreye uyan kayıt yok.</div>}
      </div>
    </div>
  )
}

export function AyarSatir({ baslik, alt, children }: { baslik: string; alt?: string; children: ReactNode }) {
  return <div className="ayar-satir"><div><b>{baslik}</b>{alt && <div className="etk">{alt}</div>}</div>{children}</div>
}
export type { Uye }
