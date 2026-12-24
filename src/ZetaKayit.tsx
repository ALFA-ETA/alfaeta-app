// ZETA'nın cümleden hazırladığı kayıt taslağı: üye alanları görür, düzeltir ve onaylar. Onaylanmadan hiçbir şey yazılmaz.
import { useState } from 'react'
import { ALT_SISTEMLER, bugunStr, gun, MALZEME_KATEGORI, mezunMu, type BirimId, type DemoVeri, type Gorev, type Malzeme, type MalzemeBirim, type Test, type Uye } from './data/demo'
import { yeniId } from './hesap'
import { izinVar } from './roller'
import { useS } from './store'
import { Anahtar, birimSecenek, I, kisiSecenek, Secici, TarihSecici } from './ui'
import type { ZetaKayit } from './zeta'

const ARIZA_BIRIM: BirimId[] = ['elektronik', 'mekanik', 'kompozit']
const OLCULER: MalzemeBirim[] = ['adet', 'm', 'm²', 'kg', 'L', 'paket', 'makara', 'rulo']
const AD: Record<ZetaKayit['tur'], [string, string]> = { ariza: ['Arıza kaydı', 'alert'], gorev: ['Görev', 'list-checks'], malzeme: ['Malzeme', 'package'] }
const sade = (x: string) => x.trim().toLocaleLowerCase('tr').replace(/\s+/g, ' ')
const saat = () => { const n = new Date(); return `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}` }

/** Üyenin açabileceği kayıt türleri (veritabanındaki yetkilerle aynı) */
export const kayitTurleri = (u?: Uye | null): ZetaKayit['tur'][] =>
  !u ? [] : ['ariza', ...(izinVar(u, 'gorev') ? ['gorev' as const] : []), ...(MALZEME_KATEGORI[u.birim] ? ['malzeme' as const] : [])]

const gorevAlabilir = (v: DemoVeri, ben: Uye, hepsi: boolean) => v.uyeler.filter((u) => !u.ayrildi && !mezunMu(u) && !u.donduruldu && (hepsi || u.birim === ben.birim))

/** Kendi görevi Görevlerim'de, başkasınınki (yetkisi varsa) Kaptan Paneli'nde açılır */
export const gorevKonum = (v: DemoVeri, id: string, ben: Uye, kaptan: boolean) =>
  kaptan && v.gorevler.some((g) => g.id === id && g.atanan !== ben.id) ? { sayfa: 'kaptan' as const, sekme: 'gorevler', kayit: id } : { sayfa: 'gorevler' as const, sekme: id }

/** ZETA adı kısa yazmış olabilir; tek kişiye uymuyorsa seçim üyeye bırakılır */
function kisiBul(ad: string | undefined, liste: Uye[]): string | undefined {
  const q = sade(ad ?? '')
  if (!q) return undefined
  const tam = liste.filter((u) => sade(u.ad) === q)
  const l = tam.length ? tam : liste.filter((u) => sade(u.ad).startsWith(`${q} `) || sade(u.ad).split(' ').includes(q))
  return l.length === 1 ? l[0].id : undefined
}

export default function ZetaKayitKart({ k, bitti, acildi }: { k: ZetaKayit; bitti: (sonuc: NonNullable<ZetaKayit['sonuc']>) => void; acildi: () => void }) {
  const s = useS()
  const ben = s.ben!, { veri } = s
  const alanlar = veri.alanlar ?? ALT_SISTEMLER
  const kisiler = gorevAlabilir(veri, ben, s.ana)
  const [baslik, setBaslik] = useState(k.baslik ?? k.ad ?? '')
  const [aciklama, setAciklama] = useState(k.aciklama ?? '')
  const [birim, setBirim] = useState<BirimId | undefined>(() => ARIZA_BIRIM.find((b) => b === k.birim) ?? ARIZA_BIRIM.find((b) => b === ben.birim))
  const [altSistem, setAltSistem] = useState(() => (birim && (alanlar[birim] ?? []).find((a) => sade(a) === sade(k.altSistem ?? ''))) || '')
  const [kritik, setKritik] = useState(!!k.kritik)
  const [son, setSon] = useState(k.son && k.son >= bugunStr() ? k.son : gun(7))
  const [kisi, setKisi] = useState<string | undefined>(() => kisiBul(k.kisi, kisiler))
  const kategoriler = [...new Set([...(MALZEME_KATEGORI[ben.birim] ?? []), ...(veri.malzemeler ?? []).filter((m) => m.birim === ben.birim && !m.arsiv).map((m) => m.kategori)])]
  const [miktar, setMiktar] = useState(String(k.miktar ?? 0).replace('.', ','))
  const [olcu, setOlcu] = useState<MalzemeBirim>(OLCULER.find((o) => o === k.olcu) ?? 'adet')
  const [kategori, setKategori] = useState(kategoriler.find((x) => sade(x) === sade(k.kategori ?? '')) ?? 'Sarf')
  const [yer, setYer] = useState(k.yer ?? '')

  const [ad, ikon] = AD[k.tur]
  const ac = (tur: ZetaKayit['tur'], id: string) => {
    acildi()
    if (tur === 'malzeme') { window.location.hash = `malzeme=${id}`; return }
    if (tur === 'ariza') return s.git({ sayfa: 'test', sekme: id })
    s.git(gorevKonum(veri, id, ben, s.kaptan))
  }

  if (k.sonuc) {
    return (
      <div className="zeta-kayit bitti">
        <I n={k.sonuc.id ? 'circle-check' : 'x'} s={14} c="var(--soluk)" />
        <span>{ad}: {k.sonuc.ad}</span>
        {k.sonuc.id ? <button type="button" className="zeta-kaynak" onClick={() => ac(k.tur, k.sonuc!.id!)}>Aç</button> : <span className="etk">Vazgeçildi</span>}
      </div>
    )
  }
  if (!kayitTurleri(ben).includes(k.tur)) return null

  const n = Number(miktar.replace(',', '.'))
  const ayni = k.tur === 'malzeme' ? (veri.malzemeler ?? []).find((m) => !m.arsiv && m.birim === ben.birim && sade(m.ad) === sade(baslik)) : undefined
  const eksik = !baslik.trim() ? 'Başlık yaz' : k.tur === 'ariza' && !birim ? 'Birim seç' : k.tur === 'gorev' && !kisi ? 'Kişi seç' : k.tur === 'malzeme' && !(n >= 0) ? 'Miktarı düzelt' : ''

  const kaydet = () => {
    if (eksik || ayni) return
    const zaman = `${bugunStr()}T${saat()}`, b = baslik.trim(), a = aciklama.trim()
    if (k.tur === 'ariza') {
      const t: Test = {
        id: yeniId('ts'), tarih: bugunStr(), saat: saat(), baslik: b, altSistem, birim: birim!, tur: 'ariza', sonuc: 'acik', yapanlar: [ben.id], amac: a === b ? '' : a,
        olcumler: [], ekler: [], onem: kritik ? 'kritik' : undefined, eksik: !altSistem || undefined,
        gecmis: [{ zaman, kisi: ben.id, metin: 'arızayı bildirdi', durum: 'acik' }],
      }
      s.guncelle((v) => ({ ...v, testler: [t, ...v.testler] }))
      s.kaydet('test', `Arıza bildirdi: ${b}`, kritik ? 'Kritik · güvenlik' : undefined)
      s.tost(kritik ? 'Kritik arıza kaydedildi' : 'Arıza kaydedildi')
      bitti({ id: t.id, ad: b })
    } else if (k.tur === 'gorev') {
      const g: Gorev = { id: yeniId('gr'), baslik: b, aciklama: a || undefined, atayan: ben.id, atanan: kisi!, son, durum: 'bekliyor' }
      s.guncelle((v) => ({ ...v, gorevler: [g, ...v.gorevler] }))
      s.kaydet('gorev', `${s.uye(kisi!)?.ad ?? 'Üye'} kişisine görev verdi`, b)
      s.tost('Görev verildi')
      bitti({ id: g.id, ad: b })
    } else {
      const m: Malzeme = { id: yeniId('ml'), birim: ben.birim, ad: b, kategori, miktar: n, olcu, min: 0, yer: yer.trim() || undefined, gecmis: [{ zaman, kisi: ben.id, metin: 'listeye ekledi', degisim: n }] }
      s.guncelle((v) => ({ ...v, malzemeler: [...(v.malzemeler ?? []), m] }))
      s.kaydet('malzeme', 'Listeye malzeme ekledi', b)
      s.tost(`${b} eklendi`)
      bitti({ id: m.id, ad: b })
    }
  }

  return (
    <div className="zeta-kayit">
      <div className="zeta-kayit-ust"><I n={ikon} s={14} c="var(--soluk)" /><b>{ad} taslağı</b><span className="etk">Henüz kaydedilmedi</span></div>
      <input className="alan" aria-label={k.tur === 'malzeme' ? 'Malzeme adı' : 'Başlık'} maxLength={120} value={baslik} onChange={(e) => setBaslik(e.target.value)} />
      {k.tur !== 'malzeme' && <textarea className="alan" aria-label="Açıklama" rows={2} maxLength={1000} placeholder="Açıklama" value={aciklama} onChange={(e) => setAciklama(e.target.value)} />}
      {k.tur === 'ariza' && (
        <>
          <div className="zeta-kayit-iki">
            <Secici<BirimId> kucuk genislik="100%" yer="Birim seç" deger={birim} degis={(b) => { setBirim(b); setAltSistem('') }} secenekler={birimSecenek(ARIZA_BIRIM)} />
            <Secici<string> kucuk ara genislik="100%" yer="Alt sistem" deger={altSistem || undefined} degis={setAltSistem} secenekler={(birim ? alanlar[birim] ?? [] : []).map((x) => ({ id: x, ad: x }))} />
          </div>
          <div className="zeta-kayit-kritik"><span>Kritik: araç kullanılmamalı</span><Anahtar acik={kritik} degis={setKritik} /></div>
        </>
      )}
      {k.tur === 'gorev' && (
        <div className="zeta-kayit-alanlar">
          <Secici<string> kucuk ara genislik="100%" yer="Kişi seç" deger={kisi} degis={setKisi} secenekler={kisiSecenek(kisiler)} />
          <TarihSecici genislik="100%" min={bugunStr()} deger={son} degis={setSon} />
        </div>
      )}
      {k.tur === 'malzeme' && (
        <>
          <div className="zeta-kayit-iki">
            <input className="alan" aria-label="Miktar" inputMode="decimal" value={miktar} onChange={(e) => setMiktar(e.target.value)} />
            <Secici<MalzemeBirim> kucuk genislik="100%" deger={olcu} degis={setOlcu} secenekler={OLCULER.map((o) => ({ id: o, ad: o }))} />
          </div>
          <div className="zeta-kayit-iki">
            <Secici<string> kucuk genislik="100%" deger={kategori} degis={setKategori} secenekler={kategoriler.map((x) => ({ id: x, ad: x }))} />
            <input className="alan" aria-label="Yer" placeholder="Yer (dolap, raf)" maxLength={60} value={yer} onChange={(e) => setYer(e.target.value)} />
          </div>
        </>
      )}
      {ayni && <div className="etk">Bu malzeme listede zaten var. <button type="button" className="zeta-kaynak" onClick={() => ac('malzeme', ayni.id)}>Kaydı aç</button></div>}
      <div className="zeta-kayit-alt">
        {eksik && <span className="etk">{eksik}</span>}
        <button type="button" className="btn ince kucuk" onClick={() => bitti({ ad: baslik.trim() || ad })}>Vazgeç</button>
        <button type="button" className="btn kucuk" disabled={!!eksik || !!ayni} onClick={kaydet}>Kaydet</button>
      </div>
    </div>
  )
}
