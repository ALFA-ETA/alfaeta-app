// Araç ayarları (02.12.2026): Araç Modu'na özel tam ekran ayar sayfası.
// Genel (araç adı, 3D model, bağlantı ve kurulum) takım kaptanında; her birimin parçalarını o birimin kaptanı girer.
// DEMO: araca bağlanma ve tarama benzetilir, yüklenen 3D dosya işlenmez (YANKI örnek modeli gösterilir).
import { useEffect, useRef, useState } from 'react'
import { aktifSezon, aktifSezonGuncelle, aracParcalari, birim, IZLEME, PARCA_DURUM, VARSAYILAN_ARAC, type AracKurulum, type AracParca, type BirimId, type Izleme, type ParcaDurum } from '../data/demo'
import { yeniId } from '../hesap'
import { ONLINE } from '../online'
import { useS } from '../store'
import { I, Pencere } from '../ui'

type Bolum = 'genel' | 'elektronik' | 'mekanik' | 'kompozit' | 'izleme'
const BIRIM_BOLUM: BirimId[] = ['elektronik', 'mekanik', 'kompozit']
const BAGLANTI: { id: AracKurulum['baglanti']; ad: string; alt: string }[] = [
  { id: 'lora', ad: 'LoRa alıcısı', alt: 'Yarış ve test sürüşü, çadırdaki bilgisayar' },
  { id: 'usb', ad: 'USB kablo (CAN adaptörü)', alt: 'Garajda, araç yanındayken' },
  { id: 'wifi', ad: 'Wi-Fi test kutusu', alt: 'Testlerde sökülebilir kutu' },
]
const bugunTarih = () => new Date().toLocaleDateString('tr-TR')

/** Kaydedilmiş kurulum (yoksa varsayılan) */
export function useArac() {
  const s = useS()
  const z = aktifSezon(s.veri)
  const k: AracKurulum = { ...VARSAYILAN_ARAC, ad: z.arac && !/tasar/i.test(z.arac) ? z.arac : '', ...z.aracModu }
  const yaz = (f: (k: AracKurulum) => AracKurulum) => s.guncelle((v) => ({ ...v, sezonlar: aktifSezonGuncelle(v.sezonlar, (x) => ({ ...x, aracModu: f({ ...VARSAYILAN_ARAC, ad: k.ad, ...x.aracModu }) })) }))
  return { k, yaz, parcalar: aracParcalari(z.aracModu) }
}

export default function AracAyar() {
  const s = useS()
  const ilk = (s.katman?.split(':')[1] as Bolum) || (s.ana ? 'genel' : BIRIM_BOLUM.includes(s.ben?.birim as BirimId) ? (s.ben!.birim as Bolum) : 'izleme')
  const [bolum, setBolum] = useState<Bolum>(ilk)
  const { k, parcalar } = useArac()
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.ortu, .secici-liste')) s.katmanAc(null) }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [s])
  if (!s.kaptan) return null
  const benimBirim = (b: BirimId) => !s.ana && s.ben?.birim === b
  const hazir = k.durum === 'hazir'
  return (
    <div className="tam-ayar">
      <div className="ta-sol">
        <div className="ta-sol-ic">
          <div className="ta-takim"><span className={`aa-logo ${hazir ? 'hazir' : ''}`}><I n={hazir ? 'gauge' : 'wrench'} s={18} /></span><div><b>Araç ayarları</b><div className="etk">{k.ad || 'Adı girilmedi'} · {hazir ? 'canlı' : 'atölyede'}</div></div></div>
          <div className="ta-grup">Araç</div>
          <button className={`oge ${bolum === 'genel' ? 'secili' : ''}`} onClick={() => setBolum('genel')}><I n="car" s={16} />Genel ve bağlantı{!s.ana && <I n="lock" s={12} style={{ marginLeft: 'auto', opacity: .5 }} />}</button>
          <div className="ta-grup">Birimlerin parçaları</div>
          {BIRIM_BOLUM.map((b) => {
            const l = parcalar.filter((p) => p.birim === b)
            return (
              <button key={b} className={`oge ${bolum === b ? 'secili' : ''}`} onClick={() => setBolum(b as Bolum)}>
                <i className="aa-nokta" style={{ background: birim(b).renk }} />{birim(b).ad}
                <span className="aa-sayi">{benimBirim(b) ? 'senin' : `${l.filter((p) => p.durum === 'takildi' || p.durum === 'test').length}/${l.length}`}</span>
              </button>
            )
          })}
          <div className="ta-grup">Planlama</div>
          <button className={`oge ${bolum === 'izleme' ? 'secili' : ''}`} onClick={() => setBolum('izleme')}><I n="eye" s={16} />İzleme planı</button>
          <div className="etk" style={{ padding: '18px 10px 0', fontSize: 11.5, lineHeight: 1.5 }}>Her birim kaptanı kendi biriminin parçalarını düzenler, diğerlerini görür. Araç adı, 3D model ve bağlantıyı takım kaptanı yönetir.</div>
        </div>
      </div>
      <div className="ta-sag">
        <div className="ta-icerik">
          {bolum === 'genel' && <Genel />}
          {BIRIM_BOLUM.includes(bolum as BirimId) && <BirimParcalari key={bolum} b={bolum as BirimId} />}
          {bolum === 'izleme' && <IzlemePlani />}
        </div>
        <div className="ta-kapat">
          <button onClick={() => s.katmanAc(null)} aria-label="Kapat"><I n="x" s={18} /></button>
          <span>ESC</span>
        </div>
      </div>
    </div>
  )
}

// ---------- Genel ve bağlantı (takım kaptanı) ----------
function Genel() {
  const s = useS()
  const { k: kayitli, yaz, parcalar } = useArac()
  const [k, setK] = useState<AracKurulum>(kayitli)
  const [kurulum, setKurulum] = useState(false)
  const [surukle, setSurukle] = useState(false)
  const dosyaRef = useRef<HTMLInputElement>(null)
  const izin = s.ana
  const deg = (p: Partial<AracKurulum>) => setK((x) => ({ ...x, ...p }))
  const kaydet = (y = k, mesaj = 'Araç bilgileri kaydedildi') => { const t = { ...y, ad: y.ad.trim() }; setK(t); yaz((x) => ({ ...x, ad: t.ad, baglanti: t.baglanti, model: t.model })); if (mesaj) s.tost(mesaj) }
  const dosyaSec = (f?: File) => {
    if (!f) return
    if (!/\.(step|stp|stl|glb|gltf|obj)$/i.test(f.name)) { s.tost('Desteklenen dosyalar: STEP, STL, GLB, OBJ'); return }
    kaydet({ ...k, model: { dosya: f.name, boyut: f.size, tarih: bugunTarih() } }, '3D model yüklendi')
    s.kaydet('arac', 'Araç Modu için 3D model yükledi', f.name)
  }
  const ornek = () => kaydet({ ...k, ad: k.ad || 'YANKI', model: { dosya: 'Genel Montaj (Rapor-Step).step', boyut: 96_400_000, tarih: bugunTarih(), ornek: true } }, 'YANKI örnek modeli eklendi')
  const sifirla = () => { yaz((x) => ({ ...x, durum: 'atolye', kuran: undefined, kurulumTarih: undefined, bulunan: undefined })); s.tost('Araç atölyeye alındı'); s.kaydet('arac', 'Araç Modu kurulumunu sıfırladı') }
  const kur = (bulunan: string[]) => { yaz((x) => ({ ...x, ad: k.ad.trim(), durum: 'hazir', kuran: s.ben?.ad ?? '', kurulumTarih: bugunTarih(), bulunan })); s.kaydet('arac', 'Araç Modu kurulumunu tamamladı', k.ad) }
  const hazir = kayitli.durum === 'hazir'
  const eksik = !k.ad.trim() ? 'Önce araç adını gir' : !k.model ? 'Önce 3D modeli yükle' : ''
  const mb = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`)
  const birimOzet = BIRIM_BOLUM.map((b) => { const l = parcalar.filter((p) => p.birim === b); return { b, l, hazir: l.filter((p) => p.durum === 'takildi' || p.durum === 'test').length } })
  return (
    <div>
      <h1 className="ta-baslik">Genel ve bağlantı</h1>
      <div className={`amk-durum ${hazir ? 'hazir' : ''}`}>
        <span className="amk-ik">{hazir ? <I n="gauge" s={20} /> : <I n="wrench" s={20} />}</span>
        <div><b>{hazir ? ONLINE ? `${kayitli.ad} için canlı görünüm açık` : `${kayitli.ad} bağlı, Araç Modu canlı` : 'Araç atölyede'}</b><span>{hazir ? `${kayitli.kurulumTarih} tarihinde ${kayitli.kuran} kurdu. Herkes Araç Modu'nu izleyebilir.` : 'Üyeler Araç Modu\'na girince atölyeyi görür. Birimler parçalarını girip araç bağlanınca canlı izleme başlar.'}</span></div>
        {hazir && izin && <button className="btn ince kucuk" onClick={sifirla}><I n="rotate" s={13} /> Atölyeye al</button>}
      </div>
      {!izin && <div className="aa-salt"><I n="lock" s={13} /> Bu bölümü takım kaptanı düzenler. Sen kendi biriminin parçalarını soldan düzenleyebilirsin.</div>}

      <div className="blok" style={{ marginTop: 14 }}>
        <h3><span className="amk-no">1</span> Araç <span className="a">Birimlerin girdiği parçalar</span></h3>
        <fieldset disabled={!izin} className="aa-fs">
          <div className="form-satir"><label>Araç adı</label><input className="alan" placeholder="Ör. YANKI" value={k.ad} onChange={(e) => deg({ ad: e.target.value })} /></div>
        </fieldset>
        <div className="aa-birim-ozet">
          {birimOzet.map(({ b, l, hazir: h }) => (
            <div key={b}><i style={{ background: birim(b).renk }} /><b>{birim(b).ad}</b><span>{h}/{l.length} parça araçta</span><div className="aa-mini"><i style={{ width: `${l.length ? (h / l.length) * 100 : 0}%`, background: birim(b).renk }} /></div></div>
          ))}
        </div>
        {izin && <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}><button className="btn" onClick={() => kaydet()}><I n="check" s={14} /> Kaydet</button></div>}
      </div>

      <div className="blok" style={{ marginTop: 14 }}>
        <h3><span className="amk-no">2</span> 3D model <span className="a">STEP montaj dosyası önerilir</span></h3>
        <input ref={dosyaRef} type="file" accept=".step,.stp,.stl,.glb,.gltf,.obj" hidden onChange={(e) => { dosyaSec(e.target.files?.[0]); e.target.value = '' }} />
        {k.model ? (
          <div className="amk-dosya">
            <span className="amk-ik"><I n="box" s={18} /></span>
            <div><b>{k.model.dosya}</b><span>{mb(k.model.boyut)} · {k.model.tarih}{k.model.ornek ? ' · örnek' : ''}</span></div>
            {izin && <button className="btn ince kucuk" onClick={() => dosyaRef.current?.click()}>Değiştir</button>}
          </div>
        ) : izin ? (
          <div className={`amk-birak ${surukle ? 'ust' : ''}`} onClick={() => dosyaRef.current?.click()} onDragOver={(e) => { e.preventDefault(); setSurukle(true) }} onDragLeave={() => setSurukle(false)} onDrop={(e) => { e.preventDefault(); setSurukle(false); dosyaSec(e.dataTransfer.files[0]) }}>
            <I n="upload" s={22} /><b>Dosyayı buraya bırak ya da tıkla</b><span>STEP, STL, GLB veya OBJ</span>
          </div>
        ) : <div className="etk">Henüz yüklenmedi.</div>}
        <div className="etk" style={{ fontSize: 12, marginTop: 8 }}>Parça adları (Batarya, BMS, Votol, Motor, Sigorta, AKS) kurulumda birimlerin girdiği parçalarla eşleşir. Arızalı parça 3D görünümde renklenir.</div>
        {!k.model && izin && <button className="btn ince kucuk" style={{ marginTop: 8 }} onClick={ornek}><I n="car" s={13} /> Örnek olarak YANKI modelini kullan</button>}
      </div>

      <div className="blok" style={{ marginTop: 14 }}>
        <h3><span className="amk-no">3</span> Araca bağlan ve kur</h3>
        <fieldset disabled={!izin} className="aa-fs">
          <div className="amk-baglanti" style={{ marginBottom: 12 }}>{BAGLANTI.map((b) => <button key={b.id} className={k.baglanti === b.id ? 'secili' : ''} onClick={() => deg({ baglanti: b.id })}><b>{b.ad}</b><span>{b.alt}</span></button>)}</div>
        </fieldset>
        {!ONLINE && <div className="etk" style={{ fontSize: 12.5, marginBottom: 10 }}>Uygulamanın açık olduğu bilgisayarı araca bağla. Uygulama aracı tarar, birimlerin girdiği parçaları ve sensörleri bulur, 3D görünümü oluşturur ve arızaları izlemeye başlar. Bağlantı yalnız dinler: uygulamadan araca hiçbir şey gönderilmez.</div>}
        {izin && <><button className="btn kirmizi" disabled={!!eksik} onClick={() => { kaydet(k, ''); if (ONLINE) kur([]); else setKurulum(true) }}><I n="zap" s={14} /> {ONLINE ? (hazir ? 'Bilgileri güncelle' : 'Canlı görünümü aç') : hazir ? 'Yeniden tara ve kur' : 'Araca bağlan ve kur'}</button>
          {eksik && <span className="etk" style={{ marginLeft: 10, fontSize: 12 }}>{eksik}</span>}</>}
        <div className="ttr-uyari"><I n="info" s={13} /> {ONLINE ? 'Canlı değerler, Pist Günü sayfasında bağlanan LoRa alıcısından gelir.' : 'Demo sürümünde bağlantı ve tarama benzetilir.'} Yüklenen 3D dosya henüz işlenmez, Araç Modu'nda YANKI modeli gösterilir.</div>
      </div>
      {kurulum && <KurulumPencere k={k} parcalar={parcalar} kapat={() => setKurulum(false)} bitti={kur} />}
    </div>
  )
}

function KurulumPencere({ k, parcalar, kapat, bitti }: { k: AracKurulum; parcalar: AracParca[]; kapat: () => void; bitti: (bulunan: string[]) => void }) {
  const s = useS()
  const baglanti = BAGLANTI.find((b) => b.id === k.baglanti)!.ad
  const can = parcalar.filter((p) => p.izleme === 'can')
  const sensor = parcalar.filter((p) => p.izleme === 'sensor')
  const kontrol = parcalar.filter((p) => p.izleme === 'kontrol')
  const adimlar: [string, string][] = [
    [`${baglanti} aranıyor`, k.baglanti === 'lora' ? 'Alıcı bulundu · 868 MHz · -71 dBm' : k.baglanti === 'usb' ? 'CAN adaptörü bulundu · 500 kbit/s' : 'Test kutusu bulundu · 192.168.4.1'],
    ['CAN hattı dinleniyor', 'Yalnız dinleme · araca hiçbir şey gönderilmiyor'],
    ['Elektronik kartlar tanınıyor', `${can.length} parça: ${can.map((p) => p.ad).join(', ')}`],
    ['Sensörler tanınıyor', sensor.length ? `${sensor.length} sensör: ${sensor.map((p) => `${p.ad} (${p.olcum})`).join(', ')}` : 'Ek sensör girilmemiş'],
    ['Batarya taranıyor', `${k.modul} modül · ${k.seri}S${k.paralel}P · ${k.seri * k.paralel} hücre`],
    ['3D model işleniyor', `${k.model?.dosya ?? 'Model'} · parçalar bölgelerle eşleşti`],
    ['Kontrol listesi hazırlanıyor', `${kontrol.length} parça yarış öncesi elle kontrol edilecek`],
    ['Arıza izleme başlatılıyor', 'ZETA aracı izlemeye aldı'],
  ]
  const [adim, setAdim] = useState(0)
  useEffect(() => {
    if (adim >= adimlar.length) { bitti([...can, ...sensor].map((p) => p.ad)); return }
    const z = setTimeout(() => setAdim((a) => a + 1), adim === 0 ? 1100 : 700)
    return () => clearTimeout(z)
  }, [adim]) // eslint-disable-line react-hooks/exhaustive-deps
  const bitmis = adim >= adimlar.length
  return (
    <Pencere kapat={kapat} genislik={540}>
      <div className="amk-kur">
        <div className="amk-kur-ust">
          <span className={`amk-radar ${bitmis ? 'bitti' : ''}`}>{bitmis ? <I n="check" s={26} /> : <I n="car" s={24} />}</span>
          <div><h2>{bitmis ? `${k.ad} hazır` : `${k.ad} kuruluyor`}</h2><div className="etk">{bitmis ? 'Araç Modu canlı. Arızalar izleniyor.' : `${Math.min(adim + 1, adimlar.length)}/${adimlar.length} · aracı kapatma, bağlantıyı çıkarma`}</div></div>
        </div>
        <div className="amk-cubuk"><i style={{ width: `${(adim / adimlar.length) * 100}%` }} /></div>
        <div className="amk-adimlar">
          {adimlar.map(([b, a], i) => (
            <div key={b} className={`amk-adim ${i < adim ? 'ok' : i === adim ? 'simdi' : ''}`}>
              <span>{i < adim ? <I n="check" s={13} /> : i === adim ? <i className="amk-don" /> : null}</span>
              <div><b>{b}</b>{i < adim && <small>{a}</small>}</div>
            </div>
          ))}
        </div>
        <div className="sk-alt">
          {bitmis ? <><button className="btn ince" onClick={kapat}>Kapat</button><button className="btn kirmizi" onClick={() => s.katmanAc('arac')}><I n="gauge" s={14} /> Araç Modu'nu aç</button></>
            : <button className="btn ince" onClick={kapat}>İptal</button>}
        </div>
      </div>
    </Pencere>
  )
}

// ---------- Birim parçaları (o birimin kaptanı düzenler) ----------
function BirimParcalari({ b }: { b: BirimId }) {
  const s = useS()
  const { k, yaz, parcalar } = useArac()
  const izin = s.ana || (s.kaptan && s.ben?.birim === b)
  const [l, setL] = useState<AracParca[]>(() => parcalar.filter((p) => p.birim === b).map((p) => ({ ...p })))
  const [bat, setBat] = useState({ seri: k.seri, paralel: k.paralel, modul: k.modul, kimya: k.kimya, akimSinir: k.akimSinir, hizSinir: k.hizSinir })
  const kaptanlar = s.veri.uyeler.filter((u) => u.birim === b && u.rol === 'kaptan').map((u) => u.ad.split(' ')[0])
  const deg = (id: string, p: Partial<AracParca>) => setL((a) => a.map((x) => (x.id === id ? { ...x, ...p } : x)))
  const kaydet = () => {
    const once = new Map(parcalar.map((p) => [p.id, JSON.stringify({ ...p, guncelleyen: 0, tarih: 0 })]))
    const temiz = l.filter((p) => p.ad.trim()).map((p) => (once.get(p.id) === JSON.stringify({ ...p, guncelleyen: 0, tarih: 0 }) ? p : { ...p, ad: p.ad.trim(), guncelleyen: s.ben?.ad.split(' ')[0], tarih: bugunTarih() }))
    setL(temiz)
    yaz((x) => ({ ...x, ...(b === 'elektronik' ? bat : {}), parcalar: [...aracParcalari(x).filter((p) => p.birim !== b), ...temiz] }))
    s.kaydet('arac', `Araç ayarlarında ${birim(b).ad} parçalarını güncelledi`); s.tost(`${birim(b).ad} parçaları kaydedildi`)
  }
  const sayi = (v: string) => Math.max(1, Number(v) || 1)
  return (
    <div>
      <h1 className="ta-baslik" style={{ display: 'flex', alignItems: 'center', gap: 10 }}><i className="aa-nokta buyuk" style={{ background: birim(b).renk }} />{birim(b).ad}</h1>
      <div className="aa-bilgi">
        {izin ? <><I n="pencil" s={13} /> {s.ana ? 'Kaptan olarak düzenleyebilirsin.' : 'Kendi biriminin parçalarını düzenliyorsun.'}</> : <><I n="lock" s={13} /> Sadece görüntüleme. Bu bölümü {birim(b).ad} kaptanları düzenler.</>}
        {kaptanlar.length > 0 && <span className="aa-kim">Kaptan: {kaptanlar.join(', ')}</span>}
      </div>
      {b === 'elektronik' && (
        <div className="blok" style={{ marginBottom: 14 }}>
          <h3>Batarya ve sınırlar <span className="a">Kokpitteki batarya kartı ve arıza eşikleri</span></h3>
          <fieldset disabled={!izin} className="aa-fs amk-izgara">
            <div className="form-satir"><label>Dizilim (seri × paralel)</label><div className="amk-ikili"><input className="alan" type="number" min={1} value={bat.seri} onChange={(e) => setBat({ ...bat, seri: sayi(e.target.value) })} /><span>S</span><input className="alan" type="number" min={1} value={bat.paralel} onChange={(e) => setBat({ ...bat, paralel: sayi(e.target.value) })} /><span>P</span></div></div>
            <div className="form-satir"><label>Modül sayısı ve hücre</label><div className="amk-ikili"><input className="alan" type="number" min={1} value={bat.modul} style={{ maxWidth: 80 }} onChange={(e) => setBat({ ...bat, modul: sayi(e.target.value) })} /><input className="alan" value={bat.kimya} onChange={(e) => setBat({ ...bat, kimya: e.target.value })} /></div></div>
            <div className="form-satir"><label>Sürücü akım sınırı</label><div className="amk-ikili"><input className="alan" type="number" min={1} value={bat.akimSinir} onChange={(e) => setBat({ ...bat, akimSinir: sayi(e.target.value) })} /><span>A</span></div></div>
            <div className="form-satir"><label>Hız sınırı</label><div className="amk-ikili"><input className="alan" type="number" min={1} value={bat.hizSinir} onChange={(e) => setBat({ ...bat, hizSinir: sayi(e.target.value) })} /><span>km/s</span></div></div>
          </fieldset>
        </div>
      )}
      <div className="blok">
        <h3>Parçalar <span className="a">{l.length} parça</span></h3>
        <div className="aa-parcalar">
          {l.map((p) => (
            <fieldset key={p.id} disabled={!izin} className="aa-parca">
              <div className="aa-r1">
                <input className="alan aa-ad" value={p.ad} placeholder="Parça adı" onChange={(e) => deg(p.id, { ad: e.target.value })} />
                <div className="aa-seg"><button className={p.yerli ? 'secili' : ''} onClick={() => deg(p.id, { yerli: true })}>Yerli</button><button className={!p.yerli ? 'secili' : ''} onClick={() => deg(p.id, { yerli: false })}>Hazır</button></div>
                <input className="alan" value={p.model} placeholder={p.yerli ? 'Ör. kendi PCB, STM32' : 'Marka ve model'} onChange={(e) => deg(p.id, { model: e.target.value })} />
                {izin ? <button className="ikon-btn" title="Sil" onClick={() => setL((a) => a.filter((x) => x.id !== p.id))}><I n="trash" s={15} /></button> : <span />}
              </div>
              <div className="aa-r2">
                <select className="alan aa-durum" style={{ color: PARCA_DURUM[p.durum][1] }} value={p.durum} onChange={(e) => deg(p.id, { durum: e.target.value as ParcaDurum })}>{(Object.keys(PARCA_DURUM) as ParcaDurum[]).map((d) => <option key={d} value={d}>{PARCA_DURUM[d][0]}</option>)}</select>
                <select className="alan" value={p.izleme} onChange={(e) => deg(p.id, { izleme: e.target.value as Izleme })}>{(Object.keys(IZLEME) as Izleme[]).map((d) => <option key={d} value={d}>{IZLEME[d][0]}</option>)}</select>
                <input className="alan" value={p.olcum} placeholder="Ne ölçülür ya da kontrol edilir" onChange={(e) => deg(p.id, { olcum: e.target.value })} />
              </div>
              {p.guncelleyen && <small className="aa-son">Son değişiklik: {p.guncelleyen} · {p.tarih}</small>}
            </fieldset>
          ))}
        </div>
        {izin && <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12 }}>
          <button className="btn ince" onClick={() => setL((a) => [...a, { id: yeniId('p'), birim: b, ad: '', yerli: true, model: '', durum: 'tasarim', izleme: b === 'elektronik' ? 'can' : 'kontrol', olcum: '' }])}><I n="plus" s={14} /> Parça ekle</button>
          <button className="btn" onClick={kaydet}><I n="check" s={14} /> Kaydet</button>
        </div>}
      </div>
      {b !== 'elektronik' && <div className="etk" style={{ fontSize: 12.5, marginTop: 12, lineHeight: 1.55 }}>Mekanik ve kompozit parçalar kendiliğinden veri göndermez. Canlı izlemek istediğin parçaya "Ek sensörle canlı" seç: elektronik birimi küçük bir sensör kartıyla ölçüp CAN hattına yazar. Ölçülemeyenler "Kontrol listesi" olarak yarış öncesi elle işaretlenir. Ayrıntı İzleme planı'nda.</div>}
    </div>
  )
}

// ---------- İzleme planı ----------
const SENSOR_ONERI: [string, string, string][] = [
  ['Fren hattı basınç sensörü', 'Fren basıncı, fren kaçağı', '≈ 400–800 TL'],
  ['Tekerlek hız sensörü (Hall)', 'Tekerlek kilitlenmesi, patinaj, gerçek hız', '≈ 100 TL / tekerlek'],
  ['Direksiyon açı sensörü', 'Direksiyon açısı, boşluk', '≈ 150–400 TL'],
  ['IMU (ivme + jiroskop)', 'Şasi titreşimi, darbe, savrulma', '≈ 150–300 TL'],
  ['Gerinim ölçer + HX711', 'Şasi ve süspansiyon yükü (kritik noktalarda)', '≈ 200 TL / nokta'],
  ['Kızılötesi sıcaklık (MLX90614)', 'Lastik ve fren diski sıcaklığı', '≈ 300 TL / adet'],
  ['Mikro anahtar', 'Kapı kapalı mı, kemer takılı mı', '≈ 20 TL'],
]
function IzlemePlani() {
  const { parcalar } = useArac()
  return (
    <div>
      <h1 className="ta-baslik">İzleme planı</h1>
      <div className="etk" style={{ fontSize: 13, marginBottom: 14, lineHeight: 1.55 }}>Birimlerin girdiği parçalar nasıl izlendiğine göre gruplanır. Elektronik parçalar CAN hattında zaten konuşur. Mekanik ve kompozit parçalar ek sensörle canlı izlenebilir ya da yarış öncesi kontrol listesine girer.</div>
      <div className="aa-izleme">
        {(Object.keys(IZLEME) as Izleme[]).map((iz) => {
          const l = parcalar.filter((p) => p.izleme === iz)
          return (
            <div key={iz} className={`blok aa-iz aa-iz-${iz}`}>
              <h3>{IZLEME[iz][0]} <span className="a">{l.length}</span></h3>
              <div className="etk" style={{ fontSize: 12, marginBottom: 8 }}>{IZLEME[iz][1]}</div>
              {l.map((p) => <div key={p.id} className="aa-iz-satir"><i style={{ background: birim(p.birim).renk }} /><div><b>{p.ad}</b><span>{p.olcum || '—'}</span></div></div>)}
              {!l.length && <div className="etk">Yok</div>}
            </div>
          )
        })}
      </div>
      <div className="blok" style={{ marginTop: 14 }}>
        <h3>Mekanik ve kompozit için sensör önerileri <span className="a">Araç üstünde sadece mikrodenetleyici kart (kurallara uygun)</span></h3>
        <table className="aa-tablo"><thead><tr><th>Sensör</th><th>Neyi izler</th><th>Yaklaşık fiyat</th></tr></thead>
          <tbody>{SENSOR_ONERI.map(([a, b, c]) => <tr key={a}><td>{a}</td><td>{b}</td><td>{c}</td></tr>)}</tbody></table>
        <div className="etk" style={{ fontSize: 12, marginTop: 8 }}>Sensörler küçük bir kart (ESP32 veya STM32) üstünden okunur ve CAN hattına yazılır. Böylece telemetri ve Araç Modu onları da görür. Fiyatlar tahmindir.</div>
      </div>
    </div>
  )
}
