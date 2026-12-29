import { ONLINE } from '../online'
// Malzeme Listesi (Enes 03.12.2026): atölyedeki malzemeler, her birimin kendi listesi.
// Herkes tüm birimlerin listesini görür. Bir birimin listesini SADECE o birimin üyeleri değiştirir (Enes 11.12.2026; takım kaptanı da yalnız okur).
// Excel'den içe aktarma (MalzemeIceAktar) ve AlfaEta bot (kod/takma ad tanıma, "Bota sor") 11.12.2026.
// Eşiğin altına düşen ya da "alınmalı" denen malzemeler Alınacaklar'a düşer; birim kaptanı "sipariş verildi" der. Silme yok, listeden kaldırılır.
import { useEffect, useMemo, useState } from 'react'
import MalzemeIceAktar from './MalzemeIceAktar'
import { birim, bugunStr, MALZEME_KATEGORI, malzemeDurum, type BirimId, type Malzeme, type MalzemeBirim } from '../data/demo'
import { yeniId } from '../hesap'
import { useS } from '../store'
import { Av, DepoImg, EkKart, ekleriYukle, I, KucukGorsel, MenuOge, Pencere, Rozet, SagMenu, Secici, Sekme, useTarih, Ust } from '../ui'
import Siparisler, { MalzemeIste, miktarYaz, OLCU, siparisAsama, SiparisEylem, type Talep } from './MalzemeSiparis'
import { zetaFotoTani, zetaSor } from '../zeta'
import { fotoKucult, ZetaSorDugme } from '../ZetaMetin'

const BIRIMLER_M: BirimId[] = ['elektronik', 'mekanik', 'kompozit', 'sosyal']
const DURUM: Record<'bitti' | 'az' | 'yeterli' | 'siparis' | 'talep', [string, string]> = {
  bitti: ['Bitti', '#D93838'], az: ['Az kaldı', '#E5A11B'], yeterli: ['Yeterli', '#2E9E5B'], siparis: ['Sipariş verildi', '#3E7BE0'], talep: ['Alınmalı', '#E0782E'],
}
/** Uygulamanın web adresi (QR etiketleri telefonda burayı açar) */
const WEB_ADRES = 'https://alfaeta-app.gtualfaeta.workers.dev'
const simdi = () => { const n = new Date(); return `${bugunStr()}T${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}` }
const say = miktarYaz
const alinacak = (m: Malzeme) => !m.arsiv && (malzemeDurum(m) !== 'yeterli' || !!m.talep)
/** Satırda gösterilen durum: sipariş ve talep, eşik durumunun önüne geçer */
const gorunenDurum = (m: Malzeme): keyof typeof DURUM => (m.siparis ? 'siparis' : malzemeDurum(m) !== 'yeterli' ? malzemeDurum(m) : m.talep ? 'talep' : 'yeterli')

export default function MalzemeSayfasi() {
  const s = useS()
  const { ben, veri, t } = s
  const tr = useTarih()
  const [b, setB] = useState<BirimId>(BIRIMLER_M.includes(ben!.birim) ? ben!.birim : 'elektronik')
  const [gorunum, setGorunum] = useState<'hepsi' | 'eksik' | 'alinacak' | 'siparis'>('hepsi')
  const [sekme, setSekme] = useState<'stok' | 'siparis'>(s.konum.sayfa === 'malzeme' && s.konum.sekme === 'siparis' ? 'siparis' : 'stok')
  const [sipBirim, setSipBirim] = useState<BirimId | 'hepsi'>('hepsi')
  const [iste, setIste] = useState<Malzeme | true | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const [kat, setKat] = useState('hepsi')
  const [ara, setAra] = useState('')
  const [sec, setSec] = useState<string | null>(null)
  const [yeni, setYeni] = useState(false)
  const [ice, setIce] = useState(false)
  const [soru, setSoru] = useState('')
  const [cevap, setCevap] = useState<string | null>(null)
  const [soruyor, setSoruyor] = useState(false)
  const zetaMalzemeSor = async () => {
    const metin = soru.trim()
    if (!metin || soruyor) return
    setSoruyor(true)
    try {
      const r = await zetaSor(metin, 'malzeme', veri, b, [], ben!.id)
      setCevap(r.cevap)
    } finally {
      setSoruyor(false)
    }
  }
  const [secimModu, setSecimModu] = useState(false)
  const [secilenler, setSecilenler] = useState<Set<string>>(() => new Set())
  const [topluSilOnay, setTopluSilOnay] = useState(false)
  const tum = (veri.malzemeler ?? []).filter((m) => !m.arsiv)
  useEffect(() => {
    // QR etiketinden gelen adres (#malzeme=kimlik); açılınca adresten silinir ki sayfa yenilenince tekrar açılmasın
    const ac = () => {
      const esles = window.location.hash.match(/^#malzeme=([A-Za-z0-9_-]+)/)
      if (!esles) return
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
      const hedef = (veri.malzemeler ?? []).find((m) => m.id === esles[1] && !m.arsiv)
      if (hedef) { setB(hedef.birim); setSec(hedef.id) } else s.tost('Bu etiketteki malzeme listede bulunamadı')
    }
    ac()
    window.addEventListener('hashchange', ac)
    return () => window.removeEventListener('hashchange', ac)
  }, [veri.malzemeler]) // eslint-disable-line react-hooks/exhaustive-deps
  const birimin = tum.filter((m) => m.birim === b)
  const q = ara.trim().toLocaleLowerCase('tr')
  const liste = birimin.filter((m) => (kat === 'hepsi' || m.kategori === kat) && (gorunum === 'hepsi' || (gorunum === 'eksik' ? malzemeDurum(m) !== 'yeterli' : gorunum === 'siparis' ? !!m.siparis : alinacak(m)))
    && (!q || [m.ad, m.kod, m.takmaAd, m.kategori, m.yer, m.not, m.tedarikci].some((x) => x?.toLocaleLowerCase('tr').includes(q))))
    .sort((x, y) => (alinacak(y) ? 1 : 0) - (alinacak(x) ? 1 : 0) || x.kategori.localeCompare(y.kategori, 'tr') || x.ad.localeCompare(y.ad, 'tr'))
  const kategoriler = [...new Set([...(MALZEME_KATEGORI[b] ?? []), ...birimin.map((m) => m.kategori)])]
  const duzenler = (bi: BirimId) => ben!.birim === bi
  const kaptanMi = (bi: BirimId) => ben!.birim === bi && ben!.rol === 'kaptan'
  const say_ = (f: (m: Malzeme) => boolean) => birimin.filter(f).length
  const secili = tum.find((m) => m.id === sec)
  const seciliIdler = useMemo(() => [...secilenler].filter((id) => birimin.some((m) => m.id === id)), [secilenler, birimin])
  const tumGorunenSecili = liste.length > 0 && liste.every((m) => secilenler.has(m.id))
  const secimiKapat = () => { setSecimModu(false); setSecilenler(new Set()); setTopluSilOnay(false) }
  const satirSecToggle = (id: string) => setSecilenler((once) => { const y = new Set(once); if (y.has(id)) y.delete(id); else y.add(id); return y })
  const tumunuSecToggle = () => setSecilenler((once) => {
    const y = new Set(once)
    if (tumGorunenSecili) liste.forEach((m) => y.delete(m.id))
    else liste.forEach((m) => y.add(m.id))
    return y
  })
  const topluSil = () => {
    if (!duzenler(b) || seciliIdler.length === 0) return
    const silSet = new Set(seciliIdler)
    const silinenAdlar = birimin.filter((m) => silSet.has(m.id)).map((m) => m.ad)
    // Silme yok: seçilenler tek tek "Listeden kaldır" gibi arşive düşer, geçmişleri kayıtlarda kalır
    s.guncelle((v) => ({ ...v, malzemeler: (v.malzemeler ?? []).map((m) => silSet.has(m.id) ? { ...m, arsiv: true, gecmis: [...m.gecmis, { zaman: simdi(), kisi: ben!.id, metin: 'listeden kaldırdı (toplu)' }] } : m) }))
    const ozet = silinenAdlar.slice(0, 5).join(', ') + (silinenAdlar.length > 5 ? ` (+${silinenAdlar.length - 5})` : '')
    s.kaydet('malzeme', `${birim(b).kisa} listesinden ${silSet.size} malzeme sildi`, ozet)
    s.tost(`${silSet.size} malzeme listeden kaldırıldı`)
    secimiKapat()
  }
  const [topluKat, setTopluKat] = useState(false)
  const topluKategori = (k: string) => {
    const set = new Set(seciliIdler)
    if (!duzenler(b) || !set.size || !k.trim()) return
    s.guncelle((v) => ({ ...v, malzemeler: (v.malzemeler ?? []).map((m) => set.has(m.id) && m.kategori !== k ? { ...m, kategori: k, gecmis: [...m.gecmis, { zaman: simdi(), kisi: ben!.id, metin: `kategorisini "${k}" yaptı` }] } : m) }))
    s.kaydet('malzeme', `${birim(b).kisa} listesinde ${set.size} malzemenin kategorisini değiştirdi`, k)
    s.tost(`${set.size} malzeme "${k}" kategorisine taşındı`)
    setTopluKat(false)
  }
  // Shift ile tıklayınca son tıklanan satırla arası seçilir (Excel'deki gibi)
  const [sonTik, setSonTik] = useState<string | null>(null)
  const satirTik = (id: string, shift: boolean) => {
    const a = sonTik ? liste.findIndex((m) => m.id === sonTik) : -1, z = liste.findIndex((m) => m.id === id)
    if (shift && a >= 0 && z >= 0) {
      const ac = !secilenler.has(id)
      setSecilenler((once) => { const y = new Set(once); liste.slice(Math.min(a, z), Math.max(a, z) + 1).forEach((m) => { if (ac) y.add(m.id); else y.delete(m.id) }); return y })
    } else satirSecToggle(id)
    setSonTik(id)
  }

  const guncelle = (id: string, p: Partial<Malzeme>, metin: string, degisim?: number) => s.guncelle((v) => ({ ...v, malzemeler: (v.malzemeler ?? []).map((m) => {
    if (m.id !== id) return m
    const son = m.gecmis[m.gecmis.length - 1]
    // Aynı kişinin art arda +/− tıklamaları tek satırda toplanır
    if (degisim !== undefined && son?.degisim !== undefined && son.kisi === ben!.id && son.zaman === simdi()) return { ...m, ...p, gecmis: [...m.gecmis.slice(0, -1), { ...son, degisim: +(son.degisim + degisim).toFixed(3) }] }
    return { ...m, ...p, gecmis: [...m.gecmis, { zaman: simdi(), kisi: ben!.id, metin, degisim }] }
  }) }))
  const miktarDegis = (m: Malzeme, yeniMiktar: number) => {
    const n = Math.max(0, +yeniMiktar.toFixed(3)), fark = +(n - m.miktar).toFixed(3)
    if (!fark) return
    // Malzeme gelince sipariş ve talep işaretleri kalkar
    const geldi = fark > 0 && n > m.min
    guncelle(m.id, { miktar: n, ...(geldi ? { siparis: undefined, talep: undefined } : {}) }, fark > 0 ? 'ekledi' : 'kullandı', fark)
  }
  const talepGonder = (t: Talep, m?: Malzeme) => {
    const kisi = ben!.id, tarih = bugunStr()
    const talep: Malzeme['talep'] = { kisi, tarih, adet: t.adet, fiyat: t.fiyat, link: t.link, not: t.not, gerek: t.gerek, ...(ben!.rol === 'kaptan' ? { onay: { kisi, tarih } } : {}) }
    const metin = `satın alma talebi açtı (${say(t.adet!)} ${m?.olcu ?? t.olcu})${t.not ? `: ${t.not}` : ''}`
    if (m) guncelle(m.id, { talep }, metin)
    else {
      const yeniM: Malzeme = { id: yeniId('ml'), birim: ben!.birim, ad: t.ad, kategori: 'Sarf', miktar: 0, olcu: t.olcu, min: 0, talep, gecmis: [{ zaman: simdi(), kisi, metin }] }
      s.guncelle((v) => ({ ...v, malzemeler: [...(v.malzemeler ?? []), yeniM] }))
    }
    s.kaydet('malzeme', 'Satın alma talebi açtı', `${m?.ad ?? t.ad} (${say(t.adet!)} ${m?.olcu ?? t.olcu})`)
    s.tost(ben!.rol === 'kaptan' ? 'İstek siparişlere eklendi' : 'İstek birim kaptanının onayına gönderildi')
    setIste(null)
  }
  const excel = async () => {
    const { xlsxOlustur, dosyaIndir } = await import('../xlsx')
    // İlk üç sütun takımın envanter dosyasıyla aynı: çıktı olduğu gibi geri içe aktarılabilir
    const bas = ['Parça adı', 'Parça kodu', 'Hangi kutuda', 'Takma ad', 'Kategori', 'Miktar', 'Ölçü', 'Eşik', 'Durum', 'Tedarikçi', 'Not'].map((v) => ({ v, stil: 'baslik' as const }))
    const stil = { bitti: 'kirmizi', az: 'sari', yeterli: 'yesil', siparis: 'sari', talep: 'sari' } as const
    const satir = (m: Malzeme) => [m.ad, m.kod ?? '', m.yer ?? '', m.takmaAd ?? '', m.kategori, m.miktar, m.olcu, m.min, { v: DURUM[gorunenDurum(m)][0], stil: stil[gorunenDurum(m)] }, m.tedarikci ?? '', m.not ?? '']
    const gen = [38, 18, 14, 14, 20, 9, 8, 7, 16, 18, 40]
    const sayfalar = [
      { ad: 'Alınacaklar', satirlar: [[...bas.slice(0, 3), { v: 'Birim', stil: 'baslik' as const }, ...bas.slice(3)], ...tum.filter(alinacak).map((m) => { const r = satir(m); return [...r.slice(0, 3), birim(m.birim).kisa, ...r.slice(3)] })], genislik: [...gen.slice(0, 3), 12, ...gen.slice(3)] },
      ...BIRIMLER_M.map((bi) => ({ ad: birim(bi).kisa, satirlar: [bas, ...tum.filter((m) => m.birim === bi).sort((x, y) => x.kategori.localeCompare(y.kategori, 'tr')).map(satir)], genislik: gen })),
    ]
    const ad = `Malzeme listesi ${tr.kisa(bugunStr())}.xlsx`
    try { const yol = await dosyaIndir(ad, xlsxOlustur(sayfalar)); s.kaydet('malzeme', 'Malzeme listesini Excel\'e aktardı'); s.tost(yol ? `Kaydedildi: İndirilenler/${yol.split(/[\\/]/).pop()}` : `${ad} indirildi`) } catch (e) { s.tost(`Kaydedilemedi: ${String(e)}`) }
  }

  const qrYazdir = async () => {
    const kaynak = seciliIdler.length ? birimin.filter((m) => secilenler.has(m.id)) : liste
    if (!kaynak.length) { s.tost('Etiket oluşturmak için listede malzeme olmalı'); return }
    const masaustu = '__TAURI_INTERNALS__' in window
    const taban = masaustu ? WEB_ADRES : window.location.origin   // etiket telefonla okutulur: masaüstünün iç adresi işe yaramaz
    // Karekod cihazda üretilir: malzeme bilgisi dışarıdaki bir servise gitmez, internetsiz de çalışır
    const qrcode = (await import('qrcode-generator')).default
    const qrSvg = (metin: string) => { const q = qrcode(0, 'M'); q.addData(metin); q.make(); return q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }) }
    const kacis = (t: string) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c))
    const kartlar = kaynak.map((m) => {
      return `<div class="etiket">${qrSvg(`${taban}/#malzeme=${m.id}`)}<div class="bilgi"><div class="birim">${kacis(birim(m.birim).kisa)}${m.kod ? ` · ${kacis(m.kod)}` : ''}</div><div class="ad">${kacis(m.ad)}</div><div class="yer">${kacis(m.yer || m.kategori)}</div></div></div>`
    }).join('')
    const sayfa = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Alfa Eta — Malzeme QR Etiketleri</title><style>body{font-family:Inter,system-ui,sans-serif;margin:18px;color:#111}h2{margin:0 0 12px;font-size:16px;display:flex;justify-content:space-between;align-items:center}button{padding:6px 14px;border-radius:8px;border:1px solid #ccc;background:#111;color:#fff;font-weight:600;cursor:pointer}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.etiket{display:flex;align-items:center;gap:10px;border:1px dashed #999;border-radius:8px;padding:8px;break-inside:avoid}.etiket svg{width:68px;height:68px;flex-shrink:0}.bilgi{min-width:0}.birim{font-size:10px;font-weight:700;text-transform:uppercase;color:#666}.ad{font-size:12.5px;font-weight:700;margin:2px 0;line-height:1.25}.yer{font-size:11px;color:#444}@media print{h2 button{display:none}body{margin:8mm}}</style></head><body><h2><span>Alfa Eta · ${kacis(birim(b).ad)} QR Etiketleri (${kaynak.length})</span><button onclick="window.print()">Yazdır / PDF</button></h2><div class="grid">${kartlar}</div></body></html>`
    const html = new Blob([sayfa], { type: 'text/html;charset=utf-8' })
    try {
      if (masaustu) {   // masaüstünde yeni pencere açılamaz: dosya kaydedilir, tarayıcıda açılıp yazdırılır
        const { dosyaIndir } = await import('../xlsx')
        const yol = await dosyaIndir(`Malzeme QR etiketleri ${birim(b).kisa}.html`, html)
        s.tost(`Kaydedildi: İndirilenler/${yol?.split(/[\\/]/).pop()}. Tarayıcıda açıp yazdırabilirsin.`)
        return
      }
      const adres = URL.createObjectURL(html)
      if (!window.open(adres, '_blank')) s.tost('Yazdırma penceresi açılamadı, tarayıcının açılır pencere iznini kontrol et')
      setTimeout(() => URL.revokeObjectURL(adres), 60_000)
    } catch (e) { s.tost(`Etiketler hazırlanamadı: ${e instanceof Error ? e.message : String(e)}`) }
  }

  return (
    <>
      <Ust baslik={t('Malzeme Listesi')} alt={sekme === 'siparis' ? (sipBirim === 'hepsi' ? 'Tüm birimler' : birim(sipBirim).ad) : `${birimin.length} kalem · ${say_(alinacak) ? `${say_(alinacak)} alınacak` : 'eksik yok'}`}>
        <div className="sag" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button type="button" className="btn ince" aria-label="Diğer işlemler" title="Diğer işlemler" aria-haspopup="menu" onClick={(e) => { const k = e.currentTarget.getBoundingClientRect(); setMenu({ x: k.right - 250, y: k.bottom + 6 }) }}><I n="more" s={17} /></button>
          <ZetaSorDugme soru="Malzeme listesinde eksik ve az kalan kalemler neler?" />
          {sekme === 'stok' && duzenler(b) && <button className="btn ince" onClick={() => setYeni(true)}>Malzeme ekle</button>}
          {BIRIMLER_M.includes(ben!.birim) && <button className="btn" onClick={() => setIste(true)}><I n="plus" s={15} /> Malzeme iste</button>}
        </div>
      </Ust>
      {menu && (
        <SagMenu x={menu.x} y={menu.y} genislik={250} kapat={() => setMenu(null)}>
          <MenuOge ikon="download" ad="Excel'e aktar" onClick={() => { setMenu(null); void excel() }} />
          {sekme === 'stok' && duzenler(b) && <MenuOge ikon="upload" ad="Excel'den içe aktar" onClick={() => { setMenu(null); setIce(true) }} />}
          {sekme === 'stok' && liste.length > 0 && <MenuOge ikon="tag" ad="QR etiketi yazdır" alt={seciliIdler.length ? 'Seçilen malzemeler' : 'Listedeki malzemeler'} onClick={() => { setMenu(null); qrYazdir() }} />}
          {sekme === 'stok' && duzenler(b) && birimin.length > 0 && <MenuOge ikon="list-checks" ad={secimModu ? 'Seçimi kapat' : 'Birden çok seç'} alt="Toplu silmek ya da QR etiketi için" onClick={() => { setMenu(null); if (secimModu) secimiKapat(); else setSecimModu(true) }} />}
        </SagMenu>
      )}
      <div className="icerik">
        <div className="ml-sekmeler">
          <Sekme secenek={[['stok', 'Stok'], ['siparis', `Siparişler ${tum.filter((m) => { const x = siparisAsama(m); return x && x !== 'geldi' }).length}`]]} deger={sekme} degis={(x) => { setSekme(x); secimiKapat() }} />
          <div className="ml-birimler">
            {sekme === 'siparis' && <button className={sipBirim === 'hepsi' ? 'secili' : ''} onClick={() => setSipBirim('hepsi')}>Tüm birimler</button>}
            {BIRIMLER_M.map((bi) => { const n = sekme === 'stok' ? tum.filter((m) => m.birim === bi && alinacak(m)).length : 0; return <button key={bi} className={(sekme === 'stok' ? b : sipBirim) === bi ? 'secili' : ''} style={{ ['--c' as string]: birim(bi).renk }} onClick={() => { if (sekme === 'siparis') { setSipBirim(bi); return } setB(bi); setKat('hepsi'); secimiKapat() }}><i />{birim(bi).kisa}{n ? <em>{n}</em> : null}</button> })}
          </div>
        </div>
        {sekme === 'siparis' ? <Siparisler tum={tum} b={sipBirim} guncelle={guncelle} sec={setSec} /> : <>
        <div className="ml-ozet">
          {([['Kalem', birimin.length, 'package', 'var(--soluk)', 'hepsi'], ['Az kaldı', say_((m) => malzemeDurum(m) === 'az'), 'alert', '#E5A11B', 'eksik'], ['Bitti', say_((m) => malzemeDurum(m) === 'bitti'), 'x', '#D93838', 'eksik'], ['Alınacak', say_(alinacak), 'shopping-cart', '#E0782E', 'alinacak'], ['Sipariş verildi', say_((m) => !!m.siparis), 'truck', '#3E7BE0', 'siparis']] as const).map(([ad, n, ik, c, g]) => (
            <button key={ad} className={`ml-kutu ${gorunum === g && g !== 'hepsi' ? 'secili' : ''}`} style={{ ['--c' as string]: c }} onClick={() => setGorunum(gorunum === g ? 'hepsi' : g)}><I n={ik} s={16} /><b>{n}</b><span>{ad}</span></button>
          ))}
        </div>
        <form className="ml-bot" onSubmit={(e) => { e.preventDefault(); void zetaMalzemeSor() }}>
          <span className="am-bot-av"><img src="/zeta-logo.webp" alt="ZETA" /></span>
          <input placeholder='ZETA&#39;ya sor: "krokodil nerede", "mekanikte ne eksik"' value={soru} disabled={soruyor} onChange={(e) => { setSoru(e.target.value); if (!e.target.value) setCevap(null) }} />
          <button className="btn ince" type="submit" disabled={soruyor || !soru.trim()}><I n="send" s={13} /> {soruyor ? 'Düşünüyor…' : 'Sor'}</button>
          {cevap !== null && <div className="ml-bot-cevap">{cevap}<button type="button" onClick={() => { setCevap(null); setSoru('') }} aria-label="Kapat"><I n="x" s={14} /></button></div>}
        </form>
        <div className="tg-filtre">
          <div className="yazma" style={{ padding: '3px 10px', width: 240 }}><I n="search" s={14} c="var(--soluk)" /><input placeholder="Malzeme, kod, takma ad, yer ara" value={ara} onChange={(e) => setAra(e.target.value)} /></div>
          <Secici<string> kucuk genislik={190} deger={kat} degis={setKat} secenekler={[{ id: 'hepsi', ad: 'Tüm kategoriler' }, ...kategoriler.map((k) => ({ id: k, ad: k }))]} />
          <span className="etk" style={{ marginLeft: 'auto' }}>{duzenler(b) ? (secimModu ? 'Satırlara tıklayıp seç · Shift ile aralık seçilir' : 'Miktarı − / + ile ya da sayıya tıklayıp güncelle') : `Sadece okuma · ${birim(b).kisa} birimi düzenler`}</span>
          {duzenler(b) && birimin.length > 0 && <button type="button" className={`btn ince kucuk${secimModu ? ' ml-sec-aktif' : ''}`} onClick={() => { if (secimModu) secimiKapat(); else setSecimModu(true) }}><I n="list-checks" s={14} /> {secimModu ? 'Seçimi kapat' : 'Seç'}</button>}
        </div>
        {secimModu && duzenler(b) && (
          <div className="ml-secim-cubuk">
            <button type="button" className="btn ince kucuk" onClick={tumunuSecToggle} disabled={liste.length === 0}>
              <I n="check-check" s={14} /> {tumGorunenSecili ? 'Seçimi temizle' : 'Tümünü seç'}
            </button>
            <span className="ml-secim-say">
              {seciliIdler.length > 0 ? <><b>{seciliIdler.length}</b> malzeme seçildi</> : 'Malzemeleri seç: silebilir, kategorisini değiştirebilir ya da QR etiketi yazdırabilirsin'}
            </span>
            <div style={{ marginLeft: 'auto', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="btn ince kucuk" onClick={secimiKapat}>Vazgeç</button>
              <button type="button" className="btn ince kucuk" disabled={seciliIdler.length === 0} onClick={() => qrYazdir()}><I n="tag" s={14} /> QR etiketi</button>
              <button type="button" className="btn ince kucuk" disabled={seciliIdler.length === 0} onClick={() => setTopluKat(true)}><I n="folder" s={14} /> Kategori değiştir</button>
              <button type="button" className="btn kirmizi kucuk" disabled={seciliIdler.length === 0} onClick={() => setTopluSilOnay(true)}>
                <I n="trash" s={14} /> Seçilenleri sil{seciliIdler.length > 0 ? ` (${seciliIdler.length})` : ''}
              </button>
            </div>
          </div>
        )}
        <div className="blok" style={{ padding: '6px 14px' }}>
          {liste.length === 0 ? <div className="bos">{birimin.length ? 'Bu filtrede malzeme yok.' : `${birim(b).kisa} biriminin listesi boş.${duzenler(b) ? ' "Malzeme ekle" ile başla.' : ''}`}</div> : (
            <table className="tablo ml-tablo">
              <thead>
                <tr>
                  {secimModu && duzenler(b) && (
                    <th className="ml-tik-h">
                      <button type="button" className={`ml-tik${tumGorunenSecili ? ' secili' : ''}`} onClick={tumunuSecToggle} aria-label={tumGorunenSecili ? 'Tüm seçimi kaldır' : 'Tümünü seç'}>
                        {tumGorunenSecili && <I n="check" s={12} />}
                      </button>
                    </th>
                  )}
                  <th>Malzeme</th><th>Kategori</th><th style={{ textAlign: 'center' }}>Miktar</th><th>Eşik</th><th>Durum</th><th>Son değişiklik</th>
                </tr>
              </thead>
              <tbody>{liste.map((m) => { const d = gorunenDurum(m), son = m.gecmis[m.gecmis.length - 1], isSecili = secimModu && secilenler.has(m.id); return (
                <tr key={m.id} onClick={(e) => secimModu ? satirTik(m.id, e.shiftKey) : setSec(m.id)} className={[malzemeDurum(m) === 'bitti' ? 'bitti' : '', isSecili ? 'secili' : ''].filter(Boolean).join(' ')}>
                  {secimModu && duzenler(b) && (
                    <td className="ml-tik-h">
                      <span className={`ml-tik${isSecili ? ' secili' : ''}`}>{isSecili && <I n="check" s={12} />}</span>
                    </td>
                  )}
                  <td className="ml-ad-h">{m.foto && <span className="ml-mini"><KucukGorsel e={m.foto} /></span>}<b>{m.ad}</b>{m.kod && <span className="ml-kod">{m.kod}</span>}<div className="etk">{[m.takmaAd && `"${m.takmaAd}"`, m.yer, m.not].filter(Boolean).join(' · ')}</div></td>
                  <td className="etk ml-gizle">{m.kategori}</td>
                  <td className="ml-sayi" onClick={(e) => { if (!secimModu) e.stopPropagation() }}><Miktar m={m} duzen={!secimModu && duzenler(m.birim)} degis={(n) => miktarDegis(m, n)} /></td>
                  <td className="etk ml-gizle">{say(m.min)} {m.olcu}</td>
                  <td className="ml-durum"><Rozet c={DURUM[d][1]}>{DURUM[d][0]}</Rozet></td>
                  <td className="ml-gizle">{son && <span className="ml-son"><Av u={s.uye(son.kisi)} s={20} /><span className="etk">{tr.kisa(son.zaman.slice(0, 10))}</span></span>}</td>
                </tr>) })}</tbody>
            </table>
          )}
        </div>
        </>}
      </div>
      {topluSilOnay && (
        <Pencere kapat={() => setTopluSilOnay(false)} genislik={440}>
          <h2 style={{ margin: '0 0 8px' }}>Seçilen malzemeleri sil</h2>
          <p className="etk" style={{ margin: '0 0 12px', lineHeight: 1.5 }}>
            <b>{seciliIdler.length}</b> malzeme {birim(b).kisa} listesinden kaldırılacak. Geçmişleri kayıtlarda kalır. Devam etmek istiyor musun?
          </p>
          <div className="ml-sil-liste">
            {birimin.filter((m) => secilenler.has(m.id)).slice(0, 6).map((m) => <div key={m.id}>{m.ad}</div>)}
            {seciliIdler.length > 6 && <div className="etk">+{seciliIdler.length - 6} malzeme daha</div>}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
            <button type="button" className="btn ince" onClick={() => setTopluSilOnay(false)}>Vazgeç</button>
            <button type="button" className="btn kirmizi" onClick={topluSil}><I n="trash" s={14} /> Sil ({seciliIdler.length})</button>
          </div>
        </Pencere>
      )}
      {topluKat && <TopluKategori n={seciliIdler.length} kategoriler={kategoriler} kapat={() => setTopluKat(false)} sec={topluKategori} />}
      {secili && <Detay m={secili} duzen={duzenler(secili.birim)} kaptan={kaptanMi(secili.birim)} kapat={() => setSec(null)} guncelle={guncelle} miktarDegis={(n) => miktarDegis(secili, n)} iste={() => { setSec(null); setIste(secili) }} />}
      {iste && <MalzemeIste b={ben!.birim} ilk={iste === true ? undefined : iste} liste={tum} kapat={() => setIste(null)} gonder={talepGonder} />}
      {ice && <MalzemeIceAktar b={b} kapat={() => setIce(false)} />}
      {yeni && <Form b={b} kategoriler={kategoriler} kapat={() => setYeni(false)} kaydet={(m) => {
        const yeniM: Malzeme = { ...m, id: yeniId('ml'), gecmis: [{ zaman: simdi(), kisi: ben!.id, metin: 'listeye ekledi', degisim: m.miktar }] }
        s.guncelle((v) => ({ ...v, malzemeler: [...(v.malzemeler ?? []), yeniM] }))
        s.kaydet('malzeme', `${birim(m.birim).kisa} listesine malzeme ekledi`, m.ad); s.tost(`${m.ad} eklendi`); setYeni(false)
      }} />}
    </>
  )
}

function Miktar({ m, duzen, degis }: { m: Malzeme; duzen: boolean; degis: (n: number) => void }) {
  const [yaz, setYaz] = useState<string | null>(null)
  const adim = m.olcu === 'adet' || m.olcu === 'paket' || m.olcu === 'makara' || m.olcu === 'rulo' ? 1 : m.olcu === 'kg' || m.olcu === 'L' ? 0.5 : 1
  if (!duzen) return <div className="ml-miktar salt"><b>{say(m.miktar)}</b> <span>{m.olcu}</span></div>
  const bitir = () => { if (yaz !== null) { const n = Number(yaz.replace(',', '.')); if (!Number.isNaN(n)) degis(n) } setYaz(null) }
  return (
    <div className="ml-miktar">
      <button aria-label="Azalt" disabled={m.miktar <= 0} onClick={() => degis(m.miktar - adim)}><I n="minus" s={13} /></button>
      {yaz !== null ? <input autoFocus value={yaz} onChange={(e) => setYaz(e.target.value)} onBlur={bitir} onKeyDown={(e) => { if (e.key === 'Enter') bitir(); if (e.key === 'Escape') setYaz(null) }} />
        : <b onClick={() => setYaz(String(m.miktar))} title="Sayımı yaz">{say(m.miktar)}</b>}
      <button aria-label="Artır" onClick={() => degis(m.miktar + adim)}><I n="plus" s={13} /></button>
      <span>{m.olcu}</span>
    </div>
  )
}

function Detay({ m, duzen, kaptan, kapat, guncelle, miktarDegis, iste }: { m: Malzeme; duzen: boolean; kaptan: boolean; kapat: () => void; guncelle: (id: string, p: Partial<Malzeme>, metin: string, degisim?: number) => void; miktarDegis: (n: number) => void; iste: () => void }) {
  const s = useS()
  const tr = useTarih()
  const [duzenle, setDuzenle] = useState(false)
  const d = gorunenDurum(m)
  const kim = (id: string) => s.uye(id)?.ad.split(' ')[0] ?? 'Biri'
  if (duzenle) return <Form b={m.birim} ilk={m} kategoriler={[...new Set([...(MALZEME_KATEGORI[m.birim] ?? []), m.kategori])]} kapat={() => setDuzenle(false)} kaydet={(y) => { guncelle(m.id, y, 'bilgilerini düzenledi'); s.tost('Kaydedildi'); setDuzenle(false) }} />
  return (
    <Pencere kapat={kapat} genislik={560}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}><Rozet c={birim(m.birim).renk}>{birim(m.birim).kisa}</Rozet><span className="etk">{m.kategori}</span></div>
      <h2 style={{ margin: '0 0 12px', paddingRight: 30 }}>{m.ad}</h2>
      {m.foto && <div className="ml-foto"><div><KucukGorsel e={m.foto} /></div><EkKart e={m.foto} /></div>}
      <div className="ml-detay-ust">
        <div><span className="etk">Miktar</span><Miktar m={m} duzen={duzen} degis={miktarDegis} /></div>
        <div><span className="etk">Eşik</span><b>{say(m.min)} {m.olcu}</b></div>
        <div><span className="etk">Durum</span><Rozet c={DURUM[d][1]}>{DURUM[d][0]}</Rozet></div>
      </div>
      <div className="ml-bilgi">
        {(m.kod || m.takmaAd) && <div><I n="tag" s={14} /><span>{[m.kod && `Kod ${m.kod}`, m.takmaAd && `Takımda "${m.takmaAd}" denir`].filter(Boolean).join(' · ')}</span></div>}
        {m.yer && <div><I n="map-pin" s={14} /><span>{m.yer}</span></div>}
        {m.tedarikci && <div><I n="truck" s={14} /><span>{m.tedarikci}</span></div>}
        {m.not && <div><I n="file-text" s={14} /><span>{m.not}</span></div>}
        {m.talep && (
          <div>
            <I n="shopping-cart" s={14} />
            <span>
              {kim(m.talep.kisi)} {tr.kisa(m.talep.tarih)} tarihinde talep açtı
              {m.talep.adet ? ` · ${say(m.talep.adet)} ${m.olcu}` : ''}
              {m.talep.fiyat ? ` · ~${m.talep.fiyat}` : ''}{m.talep.gerek ? ` · ${tr.kisa(m.talep.gerek)} için` : ''}
              {m.talep.not ? `: ${m.talep.not}` : '.'}
              {m.talep.link && /^https?:\/\//i.test(m.talep.link) && (
                <> · <a href={m.talep.link} target="_blank" rel="noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>Ürün linki</a></>
              )}
            </span>
          </div>
        )}
        {m.siparis && <div><I n="truck" s={14} /><span>{kim(m.siparis.kisi)} {tr.kisa(m.siparis.tarih)} tarihinde sipariş verdi. Gelince "Geldi"ye basıp miktarı yaz, stoğa eklenir.</span></div>}
      </div>
      {duzen && (
        <div className="ml-eylem">
          {!m.talep && !m.siparis && <button className="btn ince" onClick={iste}><I n="shopping-cart" s={14} /> Malzeme iste</button>}
          {m.talep && !m.siparis && <button className="btn ince" onClick={() => guncelle(m.id, { talep: undefined }, 'satın alma talebini iptal etti')}>Talebi kaldır</button>}
          <SiparisEylem m={m} guncelle={guncelle} />
          {kaptan && m.siparis && <button className="btn ince" onClick={() => guncelle(m.id, { siparis: undefined }, 'sipariş işaretini kaldırdı')}>Siparişi iptal et</button>}
          <span style={{ flex: 1 }} />
          <button className="btn ince" onClick={() => setDuzenle(true)}><I n="pencil" s={14} /> Düzenle</button>
          {kaptan && <button className="btn ince" onClick={() => { guncelle(m.id, { arsiv: true }, 'listeden kaldırdı'); s.kaydet('malzeme', 'Malzemeyi listeden kaldırdı', m.ad); s.tost(`${m.ad} listeden kaldırıldı`); kapat() }} title="Silinmez, kayıtlarda kalır"><I n="archive" s={14} /> Listeden kaldır</button>}
        </div>
      )}
      <div className="tg-form-bas" style={{ marginTop: 16 }}>Geçmiş</div>
      <div className="ml-gecmis">{[...m.gecmis].reverse().map((h, i) => (
        <div key={i}><Av u={s.uye(h.kisi)} s={22} /><span><b>{kim(h.kisi)}</b> {h.metin}{h.degisim !== undefined && h.metin !== 'listeye ekledi' ? <em className={h.degisim > 0 ? 'arti' : 'eksi'}> {h.degisim > 0 ? '+' : '−'}{say(Math.abs(h.degisim))} {m.olcu}</em> : null}</span><span className="etk">{tr.kisa(h.zaman.slice(0, 10))} {h.zaman.slice(11, 16)}</span></div>
      ))}</div>
    </Pencere>
  )
}

function Form({ b, ilk, kategoriler, kapat, kaydet }: { b: BirimId; ilk?: Malzeme; kategoriler: string[]; kapat: () => void; kaydet: (m: Omit<Malzeme, 'id' | 'gecmis'>) => void }) {
  const s = useS()
  const [f, setF] = useState<Omit<Malzeme, 'id' | 'gecmis'>>(() => ilk ? { ...ilk } : { birim: b, ad: '', kategori: kategoriler[0] ?? 'Sarf', miktar: 0, olcu: 'adet', min: 1 })
  const set = (p: Partial<Malzeme>) => setF((x) => ({ ...x, ...p }))
  const [yeniKat, setYeniKat] = useState('')
  const [yukluyor, setYukluyor] = useState(false)
  const fotoSec = async (dosya?: File) => {
    if (!dosya) return
    setYukluyor(true)
    const [e] = await ekleriYukle([dosya], 'malzeme', s.tost, s.ben!.id)
    if (e) set({ foto: e })
    setYukluyor(false)
  }
  const katlar = useMemo(() => [...new Set([...kategoriler, f.kategori])], [kategoriler, f.kategori])
  /** Fotoğraftan taslak: yalnız boş alanları doldurur, kayıt "Ekle" denince açılır */
  const [taniyor, setTaniyor] = useState(false)
  const fototanDoldur = async (dosya?: File) => {
    if (!dosya) return
    setTaniyor(true)
    try {
      const resim = await fotoKucult(dosya)
      if (!resim) { s.tost('Fotoğraf açılamadı. JPG ya da PNG dene.'); return }
      const yukleme = fotoSec(dosya)
      const r = await zetaFotoTani(resim, kategoriler, s.veri, b, s.ben!.id)
      await yukleme
      if (!r.ok) { s.tost(r.hata); return }
      const t = r.taslak
      setF((x) => ({ ...x, ad: x.ad || t.ad, kategori: x.kategori === (kategoriler[0] ?? 'Sarf') && kategoriler.includes(t.kategori) ? t.kategori : x.kategori, kod: x.kod || t.kod, takmaAd: x.takmaAd || t.takmaAd, not: x.not || t.not }))
    } catch { s.tost('ZETA fotoğrafa bakamadı. Bilgileri elle yazabilirsin.') }
    finally { setTaniyor(false) }
  }
  const tamam = () => {
    if (!f.ad.trim()) { s.tost('Malzeme adı yaz'); return }
    kaydet({ ...f, ad: f.ad.trim(), kategori: yeniKat.trim() || f.kategori, yer: f.yer?.trim() || undefined, not: f.not?.trim() || undefined, tedarikci: f.tedarikci?.trim() || undefined, kod: f.kod?.trim() || undefined, takmaAd: f.takmaAd?.trim() || undefined })
  }
  const sayi = (k: 'miktar' | 'min', v: string) => { const n = Number(v.replace(',', '.')); if (!Number.isNaN(n)) set({ [k]: Math.max(0, n) }) }
  return (
    <Pencere kapat={kapat} genislik={520}>
      <h2 style={{ margin: '0 0 4px' }}>{ilk ? 'Malzemeyi düzenle' : 'Malzeme ekle'}</h2>
      <div className="etk" style={{ marginBottom: 14 }}>{birim(b).ad} listesi</div>
      {!ilk && ONLINE && (
        <div className="form-satir">
          <label className="btn ince" style={{ cursor: 'pointer', alignSelf: 'flex-start' }}><I n="camera" s={14} /> {taniyor ? 'ZETA bakıyor…' : 'Fotoğraftan doldur (ZETA)'}<input type="file" accept="image/*,.heic,.heif" hidden disabled={taniyor || yukluyor} onChange={(e) => { void fototanDoldur(e.target.files?.[0]); e.target.value = '' }} /></label>
          <div className="etk" style={{ fontSize: 11.5 }}>Fotoğraf yapay zekâ sağlayıcısına gönderilir; yüz ya da kişisel bilgi girmesin. Bilgileri kontrol edip Ekle'ye basmadan kayıt açılmaz.</div>
        </div>
      )}
      <div className="form-satir"><label>Malzeme adı *</label><input className="alan" autoFocus value={f.ad} onChange={(e) => set({ ad: e.target.value })} placeholder="Ör. XT90 konnektör, M6 × 20 cıvata, epoksi reçine" /></div>
      <div className="yan-yana">
        <div className="form-satir"><label>Kod</label><input className="alan" value={f.kod ?? ''} onChange={(e) => set({ kod: e.target.value })} placeholder="İsteğe bağlı, ör. E-ALT-01" /></div>
        <div className="form-satir"><label>Takma ad</label><input className="alan" value={f.takmaAd ?? ''} onChange={(e) => set({ takmaAd: e.target.value })} placeholder="Takımda ne deniyor, ör. krokodil" /></div>
      </div>
      <div className="yan-yana">
        <div className="form-satir"><label>Kategori</label><Secici<string> deger={f.kategori} degis={(x) => { set({ kategori: x }); setYeniKat('') }} secenekler={katlar.map((k) => ({ id: k, ad: k }))} /></div>
        <div className="form-satir"><label>ya da yeni kategori</label><input className="alan" value={yeniKat} onChange={(e) => setYeniKat(e.target.value)} placeholder="İsteğe bağlı" /></div>
      </div>
      <div className="yan-yana ml-uclu">
        <div className="form-satir"><label>Miktar</label><input className="alan" inputMode="decimal" value={String(f.miktar)} onChange={(e) => sayi('miktar', e.target.value)} /></div>
        <div className="form-satir"><label>Ölçü</label><Secici<MalzemeBirim> deger={f.olcu} degis={(x) => set({ olcu: x })} secenekler={OLCU.map((o) => ({ id: o, ad: o }))} /></div>
        <div className="form-satir"><label>Eşik</label><input className="alan" inputMode="decimal" value={String(f.min)} onChange={(e) => sayi('min', e.target.value)} /></div>
      </div>
      <div className="etk" style={{ fontSize: 11.5, margin: '-4px 0 10px' }}>Miktar eşiğe ya da altına düşünce malzeme "Az kaldı" olur ve Alınacaklar'a düşer.</div>
      <div className="yan-yana">
        <div className="form-satir"><label>Yer</label><input className="alan" value={f.yer ?? ''} onChange={(e) => set({ yer: e.target.value })} placeholder="Ör. Dolap E1, Çekmece M1" /></div>
        <div className="form-satir"><label>Tedarikçi</label><input className="alan" value={f.tedarikci ?? ''} onChange={(e) => set({ tedarikci: e.target.value })} placeholder="İsteğe bağlı" /></div>
      </div>
      <div className="form-satir"><label>Not</label><input className="alan" value={f.not ?? ''} onChange={(e) => set({ not: e.target.value })} placeholder="Ör. sadece yarış aracı için, açık paket kullanılmasın" /></div>
      <div className="form-satir"><label>Fotoğraf</label>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {f.foto && <span className="ml-mini"><DepoImg src={f.foto.kucuk ?? f.foto.ref} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></span>}
          <label className="btn ince" style={{ cursor: 'pointer' }}><I n="image" s={14} /> {yukluyor ? 'Yükleniyor…' : f.foto ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle'}<input type="file" accept="image/*,.heic,.heif" hidden disabled={yukluyor} onChange={(e) => { const d = e.target.files?.[0]; e.target.value = ''; void fotoSec(d) }} /></label>
          {f.foto && <button type="button" className="btn ince" onClick={() => set({ foto: undefined })}>Fotoğrafı kaldır</button>}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn" disabled={yukluyor || taniyor} onClick={tamam}>{ilk ? 'Kaydet' : 'Ekle'}</button></div>
    </Pencere>
  )
}

function TopluKategori({ n, kategoriler, kapat, sec }: { n: number; kategoriler: string[]; kapat: () => void; sec: (k: string) => void }) {
  const [k, setK] = useState(kategoriler[0] ?? '')
  const [yeni, setYeni] = useState('')
  const hedef = yeni.trim() || k
  return (
    <Pencere kapat={kapat} genislik={420}>
      <h2 style={{ margin: '0 0 8px' }}>Kategori değiştir</h2>
      <p className="etk" style={{ margin: '0 0 12px' }}><b>{n}</b> malzeme seçilen kategoriye taşınır.</p>
      <div className="form-satir"><label>Kategori</label><Secici<string> genislik="100%" deger={k} degis={(x) => { setK(x); setYeni('') }} secenekler={kategoriler.map((x) => ({ id: x, ad: x }))} /></div>
      <div className="form-satir"><label>ya da yeni kategori</label><input className="alan" value={yeni} placeholder="Yeni kategori adı" onChange={(e) => setYeni(e.target.value)} /></div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <button type="button" className="btn ince" onClick={kapat}>Vazgeç</button>
        <button type="button" className="btn" disabled={!hedef} onClick={() => sec(hedef)}>Taşı</button>
      </div>
    </Pencere>
  )
}
