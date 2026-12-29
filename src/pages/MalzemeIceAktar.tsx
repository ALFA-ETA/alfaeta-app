// Malzeme listesini Excel'den (.xlsx) ya da CSV'den içe aktarma (Enes 11.12.2026).
// Sütunlar başlıklarından tahmin edilir, kullanıcı değiştirebilir. Var olan malzeme kodu ya da adıyla eşleşip güncellenir,
// olmayan eklenir. Kod ya da takma adla yazılmış satırlara AlfaEta bot tam ad ve kategori önerir.
// Yetki: kişi sadece kendi biriminin satırlarını aktarabilir; başka birime ait satırlar atlanır.
import { useMemo, useRef, useState } from 'react'
import { BIRIMLER, birim, bugunStr, MALZEME_KATEGORI, type BirimId, type Malzeme, type MalzemeBirim } from '../data/demo'
import { botTani, kisaYazim, norm, type BotOneri } from '../botEnvanter'
import { tabloOku, type Deger, type OkunanSayfa } from '../excelOku'
import { yeniId } from '../hesap'
import { useS } from '../store'
import { I, Pencere, Rozet, Secici, Sekme } from '../ui'

type Alan = 'ad' | 'kod' | 'takmaAd' | 'kategori' | 'miktar' | 'olcu' | 'min' | 'yer' | 'tedarikci' | 'not' | 'birim'
const ALANLAR: [Alan, string, string[]][] = [
  ['ad', 'Malzeme adı', ['malzeme', 'malzemeadi', 'ad', 'adi', 'isim', 'ismi', 'urun', 'urunadi', 'parca', 'parcaadi', 'alet', 'aletadi', 'tanim', 'esya', 'malzemeler']],
  ['kod', 'Kod', ['kod', 'kodu', 'stokkodu', 'malzemekodu', 'parcano', 'parcakodu', 'sku', 'demirbasno', 'demirbas']],
  ['takmaAd', 'Takma ad', ['takmaad', 'takma', 'lakap', 'kisaad', 'digerad', 'nickname', 'halkarasi']],
  ['kategori', 'Kategori', ['kategori', 'tur', 'turu', 'tip', 'grup', 'cins', 'sinif']],
  ['miktar', 'Miktar', ['miktar', 'adet', 'sayi', 'stok', 'mevcut', 'mevcutadet', 'qty', 'eldeki', 'toplam']],
  ['olcu', 'Ölçü', ['olcu', 'olcubirimi', 'birimi', 'unit']],
  ['min', 'Eşik', ['esik', 'min', 'minimum', 'kritik', 'kritikstok', 'minstok', 'enaz']],
  ['yer', 'Yer', ['yer', 'konum', 'raf', 'dolap', 'lokasyon', 'yeri', 'depo', 'nerede', 'rafno', 'rafyeri', 'dolapno', 'kutuno', 'kutu', 'kutuda', 'hangikutu', 'hangikutuda']],
  ['tedarikci', 'Tedarikçi', ['tedarikci', 'firma', 'satici', 'nereden', 'magaza', 'link']],
  ['not', 'Not', ['not', 'notlar', 'aciklama', 'aciklamalar', 'yorum']],
  ['birim', 'Birim (takım)', ['takim', 'takimbirimi', 'ekip', 'altekip', 'bolum']],
]
const OLCU_ES: [RegExp, MalzemeBirim][] = [[/^(adet|ad|tane|pcs|pc|ea)$/, 'adet'], [/^(m2|metrekare|mkare)$/, 'm²'], [/^(m|mt|metre|meter)$/, 'm'], [/^(kg|kilo|kilogram)$/, 'kg'], [/^(l|lt|litre|liter)$/, 'L'], [/^(paket|pk|pkt|kutu)$/, 'paket'], [/^(makara)$/, 'makara'], [/^(rulo|top)$/, 'rulo']]
const olcuBul = (v: Deger): MalzemeBirim | undefined => { const n = norm(v).replace('²', '2'); return OLCU_ES.find(([r]) => r.test(n))?.[1] }
const birimBul = (v: Deger): BirimId | undefined => { const n = norm(v); if (!n) return; return BIRIMLER.find((b) => [b.id, b.kisa, b.ad].some((x) => norm(x) === n || n.startsWith(norm(x).slice(0, 5))))?.id }
const sayiBul = (v: Deger): { n?: number; olcu?: MalzemeBirim } => {
  if (typeof v === 'number') return { n: v }
  const m = String(v).trim().match(/^(-?\d+(?:[.,]\d+)?)\s*(.*)$/)
  return m ? { n: Number(m[1].replace(',', '.')), olcu: olcuBul(m[2]) } : {}
}
const yazi = (v: Deger | undefined) => (v === undefined ? '' : String(v).trim())
/** Kutu kodu tek biçime: "B 5/9", "b-5/9", "D3/5" → "B-5/9", "D-3/5". Başka yazımlar olduğu gibi kalır. */
const yerDuzelt = (v: string) => v.replace(/^([a-zçğıöşü])\s*-?\s*(\d+)(?:\s*\/\s*(\d+))?$/i, (_, h: string, a: string, b?: string) => `${h.toLocaleUpperCase('tr')}-${a}${b ? `/${b}` : ''}`)

interface Satir {
  i: number; birim: BirimId; ad: string; kod?: string; takmaAd?: string; kategori: string; miktar?: number; olcu?: MalzemeBirim; min?: number; yer?: string; tedarikci?: string; not?: string
  bot: BotOneri | null; eslesen?: Malzeme; atla?: string; adsiz?: boolean
}

// Bu kelimeleri taşıyan sütunlar hiçbir alana eşlenmez (sıra no, fiyat, tutar gibi): yanlış yere düşmesinler
const YOKSAY = ['sira', 'sirano', 'fiyat', 'tutar', 'ucret', 'toplamfiyat', 'kdv', 'tarih', 'resim', 'gorsel', 'foto']
/** Başlık metninden alan tahmini: önce birebir, sonra başlığın içinde geçen anahtar kelime ("Stok Miktarı", "Malzeme Adı ve Özelliği") */
function alanBul(h: Deger, dolu: (a: Alan) => boolean): Alan | undefined {
  const n = norm(h)
  if (!n || YOKSAY.some((k) => n === k || n.startsWith(k) || (k.length >= 5 && n.includes(k)))) return
  const birebir = ALANLAR.find(([al, , k]) => !dolu(al) && k.includes(n))
  if (birebir) return birebir[0]
  // Birden çok anahtar geçiyorsa en uzunu kazanır ("Stok Kodu" kod olur, miktar değil)
  let en: [Alan, number] | undefined
  for (const [al, , k] of ALANLAR) if (!dolu(al)) for (const x of k) if (x.length >= 4 && n.includes(x) && (!en || x.length > en[1])) en = [al, x.length]
  return en?.[0]
}

/** Başlık satırı: ilk 10 satırda bilinen sütun adlarından en çoğunu taşıyan satır */
function baslikBul(s: OkunanSayfa): number {
  let en = 0, enPuan = -1
  s.satirlar.slice(0, 10).forEach((r, i) => { const p = r.filter((h) => typeof h === 'string' && alanBul(h, () => false)).length; if (p > enPuan) { en = i; enPuan = p } })
  return en
}
/** Sayfadaki en geniş satır kadar sütun (başlığı boş sütunlar da seçilebilsin) */
const sutunSay = (s: OkunanSayfa) => s.satirlar.reduce((m, r) => Math.max(m, r.length), 0)
function eslestirmeTahmin(s: OkunanSayfa, bas: number): Partial<Record<Alan, number>> {
  const e: Partial<Record<Alan, number>> = {}
  const baslik = s.satirlar[bas] ?? []
  const genis = sutunSay(s)
  const ornek = (c: number) => s.satirlar.slice(bas + 1, bas + 12).map((r) => r[c]).filter((x) => yazi(x) !== '')
  const bos = (i: number) => Object.values(e).every((x) => x !== i)
  // 1, 2, 3… diye giden sütun sıra numarasıdır, miktar sanılmasın
  const siraMi = (c: number) => { const o = ornek(c); return o.length > 2 && o.every((x, k) => typeof x === 'number' && (k === 0 || x === (o[k - 1] as number) + 1)) }
  baslik.forEach((h, c) => {
    const n = norm(h)
    if (n === 'birim' || n === 'birimi') { // Türkçe tablolarda "Birim" çoğu zaman ölçüdür (adet, kg); değerlere bakılarak karar verilir
      const o = ornek(c); const alan: Alan = o.filter((x) => olcuBul(x)).length >= o.filter((x) => birimBul(x)).length ? 'olcu' : 'birim'
      if (e[alan] === undefined) e[alan] = c; return
    }
    const a = alanBul(h, (al) => e[al] !== undefined)
    if (a) e[a] = c
  })
  const sutunlar = Array.from({ length: genis }, (_, i) => i)
  // Başlık tanınmadıysa ilk metin sütunu ad, ilk sayı sütunu miktar sayılır
  if (e.ad === undefined) { const c = sutunlar.find((i) => bos(i) && !YOKSAY.includes(norm(baslik[i])) && ornek(i).some((x) => typeof x === 'string' && x.length > 2)); if (c !== undefined) e.ad = c }
  if (e.miktar === undefined) { const c = sutunlar.find((i) => bos(i) && !YOKSAY.some((k) => norm(baslik[i]).startsWith(k)) && ornek(i).length > 0 && ornek(i).every((x) => typeof x === 'number') && !siraMi(i)); if (c !== undefined) e.miktar = c }
  return e
}

export default function MalzemeIceAktar({ b, kapat }: { b: BirimId; kapat: () => void }) {
  const s = useS()
  const ben = s.ben!
  const [dosyaAd, setDosyaAd] = useState('')
  const [sayfalar, setSayfalar] = useState<OkunanSayfa[] | null>(null)
  const [sayfa, setSayfa] = useState(0)
  const [bas, setBas] = useState(0)
  const [es, setEs] = useState<Partial<Record<Alan, number>>>({})
  const [mod, setMod] = useState<'degistir' | 'ekle'>('degistir')
  const [botRed, setBotRed] = useState<Set<number>>(new Set())
  const [adDuzen, setAdDuzen] = useState<Record<number, string>>({})
  const [hata, setHata] = useState('')
  const [surukle, setSurukle] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const mevcut = s.veri.malzemeler ?? []

  const ac = async (f: File | undefined) => {
    if (!f) return
    setHata('')
    try {
      const l = (await tabloOku(f)).filter((x) => x.satirlar.some((r) => r.some((h) => yazi(h) !== '')))
      if (!l.length) { setHata('Dosyada dolu bir sayfa bulunamadı.'); return }
      // Birden çok sayfa varsa birimin adını taşıyan sayfa önce seçilir
      const ilk = Math.max(0, l.findIndex((x) => birimBul(x.ad) === b))
      setSayfalar(l); setDosyaAd(f.name); secSayfa(l, ilk)
    } catch (e) { setHata(e instanceof Error ? e.message : String(e)) }
  }
  const secSayfa = (l: OkunanSayfa[], i: number) => { const bs = baslikBul(l[i]); setSayfa(i); setBas(bs); setEs(eslestirmeTahmin(l[i], bs)); setBotRed(new Set()); setAdDuzen({}) }

  const sy = sayfalar?.[sayfa]
  const satirlar = useMemo<Satir[]>(() => {
    if (!sy) return []
    const sayfaBirim = birimBul(sy.ad)
    return sy.satirlar.slice(bas + 1).map((r, k) => {
      const al = (a: Alan) => (es[a] === undefined ? '' : r[es[a]!] ?? '')
      const i = bas + 1 + k
      const mk = sayiBul(al('miktar')), mn = sayiBul(al('min'))
      const hb = birimBul(al('birim')) ?? sayfaBirim ?? b
      let ad = adDuzen[i] ?? yazi(al('ad')); const kod = yazi(al('kod')) || undefined
      let takmaAd = yazi(al('takmaAd')) || undefined
      const bot = !adDuzen[i] && (kisaYazim(ad) || !yazi(al('kategori'))) ? botTani([ad, kod, takmaAd], hb, mevcut) : null
      const botAd = bot && kisaYazim(ad) && !botRed.has(i)
      if (botAd) { if (ad && norm(ad) !== norm(kod) && norm(ad) !== norm(bot!.ad) && !takmaAd) takmaAd = ad; ad = bot!.ad }
      const katlar = MALZEME_KATEGORI[hb] ?? ['Sarf']
      const hk = yazi(al('kategori'))
      const kategori = hk ? (katlar.find((x) => norm(x) === norm(hk)) ?? hk) : (bot && !botRed.has(i) && bot.kategori) || (katlar.includes('Sarf') ? 'Sarf' : katlar[0])
      const olcu = olcuBul(al('olcu')) ?? mk.olcu ?? (bot && !botRed.has(i) ? bot.olcu : undefined)
      const sat: Satir = { i, birim: hb, ad, kod, takmaAd, kategori, miktar: mk.n, olcu, min: mn.n, yer: yerDuzelt(yazi(al('yer'))) || undefined, tedarikci: yazi(al('tedarikci')) || undefined, not: yazi(al('not')) || undefined, bot, adsiz: !ad && !!kod }
      if (!ad && !kod) sat.atla = r.some((h) => yazi(h) !== '') ? 'Adı ve kodu boş' : 'Boş satır'
      else if (hb !== ben.birim) sat.atla = `${birim(hb).kisa} birimine ait, sadece o birim değiştirir`
      else {
        const ayni = mevcut.filter((m) => !m.arsiv && m.birim === hb)
        // Aynı addan birkaç kutuda olabilir: aynı yerdeki kayıt öncelikli
        const uyan = ayni.filter((m) => (kod && norm(m.kod) === norm(kod)) || norm(m.ad) === norm(ad || kod) || (!!takmaAd && norm(m.takmaAd) === norm(takmaAd)))
        sat.eslesen = uyan.find((m) => !!sat.yer && norm(m.yer) === norm(sat.yer)) ?? uyan[0]
        // "XT90 konnektör" ile listedeki "XT90 konnektör (anti-spark)" gibi: ad listedeki tek bir malzemenin başıysa o sayılır (kodu farklı değilse)
        if (!sat.eslesen && norm(ad).length >= 5) { const bas = ayni.filter((m) => norm(m.ad).startsWith(norm(ad)) && (!kod || !m.kod)); if (bas.length === 1) sat.eslesen = bas[0] }
      }
      return sat
    }).filter((x) => x.atla !== 'Boş satır')
  }, [sy, bas, es, b, mevcut, botRed, adDuzen, ben.birim])

  const aktar = satirlar.filter((x) => !x.atla)
  // Dosyada miktar sütunu yoksa yeni kayıtlar "tükendi" görünmesin: 1 adet, eşik 0
  const miktarsiz = es.miktar === undefined
  const yeniSay = aktar.filter((x) => !x.eslesen).length, gunSay = aktar.length - yeniSay
  const botSay = satirlar.filter((x) => x.bot && !x.atla && !botRed.has(x.i) && !adDuzen[x.i] && x.ad === x.bot.ad).length
  const harf = (c: number) => (c >= 26 ? String.fromCharCode(64 + Math.floor(c / 26)) : '') + String.fromCharCode(65 + (c % 26))
  const kolonlar = sy ? Array.from({ length: sutunSay(sy) }, (_, c) => ({ id: c, harf: harf(c) })) : []
  // Ham önizleme: başlık satırı ve altındaki 5 satır (başlığın üstündeki satırlar da görünür ki yanlış başlık düzeltilebilsin)
  const hamSatirlar = sy ? Array.from({ length: Math.min(sy.satirlar.length, bas + 6) }, (_, i) => i).filter((i) => i >= bas - 2 && (i <= bas || (sy.satirlar[i] ?? []).some((h) => yazi(h) !== ''))) : []
  const alanKolon = (c: number) => (Object.keys(es) as Alan[]).find((a) => es[a] === c)
  /** Bir sütuna alan atar: aynı alan başka sütundaysa oradan kalkar, bu sütunun eski alanı boşalır */
  const kolonAta = (c: number, a: Alan | undefined) => setEs((x) => {
    const y: Partial<Record<Alan, number>> = {}
    for (const k of Object.keys(x) as Alan[]) if (x[k] !== c && k !== a) y[k] = x[k]
    if (a) y[a] = c
    return y
  })

  const uygula = () => {
    const z = (() => { const n = new Date(); return `${bugunStr()}T${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}` })()
    const metin = `Excel'den ${mod === 'ekle' ? 'ekledi' : 'güncelledi'}`
    s.guncelle((v) => {
      const l = [...(v.malzemeler ?? [])]
      for (const x of aktar) {
        const j = x.eslesen ? l.findIndex((m) => m.id === x.eslesen!.id) : -1
        if (j >= 0) {
          const m = l[j]
          const yeniMiktar = x.miktar === undefined ? m.miktar : Math.max(0, +(mod === 'ekle' ? m.miktar + x.miktar : x.miktar).toFixed(3))
          const fark = +(yeniMiktar - m.miktar).toFixed(3)
          const geldi = fark > 0 && yeniMiktar > (x.min ?? m.min)
          l[j] = { ...m, kod: x.kod ?? m.kod, takmaAd: x.takmaAd ?? m.takmaAd, kategori: x.kategori || m.kategori, miktar: yeniMiktar, olcu: x.olcu ?? m.olcu, min: x.min ?? m.min,
            yer: x.yer ?? m.yer, tedarikci: x.tedarikci ?? m.tedarikci, not: x.not ?? m.not, ...(geldi ? { siparis: undefined, talep: undefined } : {}),
            gecmis: [...m.gecmis, { zaman: z, kisi: ben.id, metin, ...(fark ? { degisim: fark } : {}) }] }
        } else {
          l.push({ id: yeniId('ml'), birim: x.birim, ad: x.ad || x.kod!, kod: x.kod, takmaAd: x.takmaAd, kategori: x.kategori, miktar: Math.max(0, x.miktar ?? (miktarsiz ? 1 : 0)), olcu: x.olcu ?? 'adet', min: Math.max(0, x.min ?? 0),
            yer: x.yer, tedarikci: x.tedarikci, not: x.not, gecmis: [{ zaman: z, kisi: ben.id, metin: 'Excel\'den listeye ekledi', degisim: Math.max(0, x.miktar ?? (miktarsiz ? 1 : 0)) }] })
        }
      }
      return { ...v, malzemeler: l }
    })
    s.kaydet('malzeme', `${birim(ben.birim).kisa} malzeme listesini Excel'den içe aktardı`, `${dosyaAd}: ${yeniSay} yeni, ${gunSay} güncellendi`)
    s.tost(`${yeniSay} malzeme eklendi, ${gunSay} malzeme güncellendi`)
    kapat()
  }

  if (!sayfalar) return (
    <Pencere kapat={kapat} genislik={560}>
      <h2 style={{ margin: '0 0 4px' }}>Excel'den içe aktar</h2>
      <div className="etk" style={{ marginBottom: 14 }}>{birim(ben.birim).ad} listesine aktarılır. Var olan malzemeler kodu ya da adıyla bulunup güncellenir.</div>
      <div className={`ml-yukle ${surukle ? 'ustunde' : ''}`} onClick={() => input.current?.click()} onDragOver={(e) => { e.preventDefault(); setSurukle(true) }} onDragLeave={() => setSurukle(false)} onDrop={(e) => { e.preventDefault(); setSurukle(false); ac(e.dataTransfer.files[0]) }}>
        <I n="upload" s={26} c="var(--soluk)" />
        <b>Excel ya da CSV dosyasını buraya bırak</b>
        <span className="etk">ya da tıklayıp seç (.xlsx, .csv)</span>
        <input ref={input} type="file" accept=".xlsx,.csv,.tsv,.txt,.xls" hidden onChange={(e) => ac(e.target.files?.[0])} />
      </div>
      {hata && <div className="ml-hata"><I n="alert" s={14} /> {hata}</div>}
      <div className="ml-bot-not"><span className="am-bot-av"><img src="/zeta-logo.webp" alt="ZETA" /></span><span><b>ZETA</b> kodla ya da takma adla yazdığınız malzemeleri (ör. "krokodil", "M6x20", "XT90") tanıyıp tam ad ve kategori önerir. Bir kez adlandırdığınız kodları sonraki aktarmalarda hatırlar.</span></div>
    </Pencere>
  )

  return (
    <Pencere kapat={kapat} genislik={980}>
      <h2 style={{ margin: '0 0 4px' }}>Excel'den içe aktar</h2>
      <div className="etk" style={{ marginBottom: 12 }}>{dosyaAd} · {birim(ben.birim).kisa} listesine</div>
      <div className="ml-ice-ust">
        {sayfalar.length > 1 && <div className="form-satir"><label>Sayfa</label><Secici<number> kucuk genislik={180} deger={sayfa} degis={(i) => secSayfa(sayfalar, i)} secenekler={sayfalar.map((x, i) => ({ id: i, ad: x.ad }))} /></div>}
        <div className="form-satir"><label>Var olan malzemenin miktarı</label><Sekme secenek={[['degistir', 'Excel\'dekiyle değiştir (sayım)'], ['ekle', 'Üstüne ekle (gelen malzeme)']]} deger={mod} degis={setMod} /></div>
        <button className="btn ince" style={{ marginLeft: 'auto', alignSelf: 'flex-end' }} onClick={() => setSayfalar(null)}>Başka dosya</button>
      </div>
      <div className="ml-adim-bas"><b>Sütunları eşleştir</b><span className="etk">Excel'in ilk satırları aşağıda. Her sütunun üstündeki kutudan o sütunda ne yazdığını seç; işine yaramayan sütunu "Kullanma" bırak.</span></div>
      <div className="ml-ham">
        <table>
          <thead><tr>
            <th className="ml-ham-no" />
            {kolonlar.map((k) => { const a = alanKolon(k.id); return (
              <th key={k.id} className={a ? 'esli' : ''}>
                <Secici<string> kucuk genislik={124} deger={a ?? ''} degis={(x) => kolonAta(k.id, x ? (x as Alan) : undefined)} secenekler={[{ id: '', ad: 'Kullanma' }, ...ALANLAR.map(([al, ad]) => ({ id: al, ad: ad + (al === 'ad' ? ' *' : ''), alt: es[al] !== undefined && es[al] !== k.id ? `şu an ${kolonlar[es[al]!]?.harf} sütununda` : undefined }))]} />
              </th>) })}
          </tr></thead>
          <tbody>
            {hamSatirlar.map((i) => (
              <tr key={i} className={i === bas ? 'baslik' : ''}>
                <td className="ml-ham-no">{i === bas ? <span title="Sütun adlarının olduğu satır">Başlık</span> : <button title="Sütun adları bu satırda" onClick={() => { setBas(i); setEs(eslestirmeTahmin(sy!, i)) }}>{i + 1}</button>}</td>
                {kolonlar.map((k) => <td key={k.id} className={alanKolon(k.id) ? 'esli' : ''}>{yazi(sy!.satirlar[i]?.[k.id]) || <span className="etk">·</span>}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="etk" style={{ fontSize: 12, margin: '6px 0 0' }}>Sütun adları yanlış satırdan okunduysa doğru satırın numarasına tıkla.</div>
      {es.ad === undefined && es.kod === undefined && <div className="ml-hata"><I n="alert" s={14} /> Malzeme adının (ya da kodunun) yazdığı sütunu seç, yoksa aktarılamaz.</div>}
      <div className="ml-adim-bas" style={{ marginTop: 16 }}><b>Aktarılınca böyle görünecek</b><span className="etk">Yanlış görünen bir şey varsa yukarıdaki eşleştirmeyi değiştir; tablo hemen güncellenir.</span></div>
      {botSay > 0 && <div className="ml-bot-not"><span className="am-bot-av"><img src="/zeta-logo.webp" alt="ZETA" /></span><span><b>ZETA</b> {botSay} satırdaki kodu ya da takma adı tanıdı ve tam adını yazdı. Yanlış olanın yanındaki ✕ ile öneriyi geri al ya da adın üstüne tıklayıp düzelt; kısa ad takma ad olarak saklanır.</span>
        <button className="btn ince" onClick={() => setBotRed(new Set(satirlar.filter((x) => x.bot).map((x) => x.i)))}>Hiçbirini kullanma</button></div>}
      {miktarsiz && <div className="etk" style={{ fontSize: 12, marginBottom: 6 }}>Dosyada miktar sütunu yok: yeni malzemeler 1 adet olarak eklenir, sonra listeden düzeltebilirsin.</div>}
      <div className="ml-onizleme">
        <table className="tablo">
          <thead><tr><th>#</th><th>Durum</th><th>Malzeme</th><th>Kod · takma ad</th><th>Kategori</th><th>Miktar</th><th>Eşik</th><th>Yer</th></tr></thead>
          <tbody>{satirlar.slice(0, 300).map((x) => {
            const botKullanildi = x.bot && !botRed.has(x.i) && x.ad === x.bot.ad && !adDuzen[x.i]
            return (
              <tr key={x.i} className={x.atla ? 'atla' : ''}>
                <td className="etk">{x.i + 1}</td>
                <td>{x.atla ? <span className="etk" title={x.atla}>Atlanır</span> : x.eslesen ? <Rozet c="#3E7BE0">Güncellenir</Rozet> : <Rozet c="#2E9E5B">Yeni</Rozet>}</td>
                <td>
                  <AdHucre deger={x.ad} degis={(v) => setAdDuzen((d) => ({ ...d, [x.i]: v }))} />
                  {botKullanildi && <div className="ml-bot-oneri" title={x.bot!.aciklama}><I n="sparkles" s={12} /> {x.bot!.kaynak === 'takim' ? 'Takım listesinden' : 'Bot önerisi'}<button onClick={() => setBotRed((r) => new Set(r).add(x.i))} aria-label="Öneriyi kullanma">✕</button></div>}
                  {x.atla && <div className="etk" style={{ fontSize: 11.5 }}>{x.atla}</div>}
                  {x.adsiz && !x.atla && !botKullanildi && <div className="etk" style={{ fontSize: 11.5 }}>Adı boş, kodu ad olarak yazıldı</div>}
                  {x.eslesen && x.eslesen.ad !== x.ad && <div className="etk" style={{ fontSize: 11.5 }}>Listede: {x.eslesen.ad}</div>}
                </td>
                <td className="etk">{[x.kod, x.takmaAd].filter(Boolean).join(' · ')}</td>
                <td className="etk">{x.kategori}</td>
                <td>{x.miktar === undefined ? <span className="etk">{x.eslesen ? 'değişmez' : miktarsiz ? '1' : '0'}</span> : <>{x.miktar} {x.olcu ?? (x.eslesen?.olcu ?? 'adet')}</>}{x.eslesen && x.miktar !== undefined && <div className="etk" style={{ fontSize: 11.5 }}>şu an {x.eslesen.miktar}{mod === 'ekle' ? ` → ${+(x.eslesen.miktar + x.miktar).toFixed(3)}` : ''}</div>}</td>
                <td className="etk">{x.min ?? (x.eslesen ? x.eslesen.min : 0)}</td>
                <td className="etk">{x.yer ?? ''}</td>
              </tr>
            )
          })}</tbody>
        </table>
        {satirlar.length > 300 && <div className="etk" style={{ padding: 8 }}>İlk 300 satır gösteriliyor; hepsi ({satirlar.length}) aktarılır.</div>}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
        <span className="etk">{yeniSay} yeni · {gunSay} güncellenecek · {satirlar.length - aktar.length} atlanacak</span>
        <span style={{ flex: 1 }} />
        <button className="btn ince" onClick={kapat}>Vazgeç</button>
        <button className="btn" disabled={!aktar.length || es.ad === undefined && es.kod === undefined} onClick={uygula}><I n="upload" s={14} /> {aktar.length} malzemeyi aktar</button>
      </div>
    </Pencere>
  )
}

function AdHucre({ deger, degis }: { deger: string; degis: (v: string) => void }) {
  const [yaz, setYaz] = useState<string | null>(null)
  if (yaz === null) return <b className="ml-ad-duzen" onClick={() => setYaz(deger)} title="Adı düzelt">{deger || <span className="etk">(adsız)</span>}</b>
  const bitir = () => { if (yaz.trim() && yaz.trim() !== deger) degis(yaz.trim()); setYaz(null) }
  return <input className="alan" style={{ height: 28 }} autoFocus value={yaz} onChange={(e) => setYaz(e.target.value)} onBlur={bitir} onKeyDown={(e) => { if (e.key === 'Enter') bitir(); if (e.key === 'Escape') setYaz(null) }} />
}
