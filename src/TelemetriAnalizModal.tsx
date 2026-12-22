// Pist Testi Telemetri CSV/Log Analiz Penceresi — sıfır API maliyetiyle Wh/km, tepe akım, hücre farkı ve RSSI analizi
import { useRef, useState } from 'react'
import type { Olcum, Test } from './data/demo'
import { useS } from './store'
import { I, Pencere, Rozet } from './ui'

interface AnalizSonuc {
  dosyaAd: string
  satirSayisi: number
  sureSn: number
  mesafeKm: number | null
  enerjiWh: number | null
  verimWhKm: number | null
  ortHiz: number | null
  tepeHiz: number | null
  ortAkim: number | null
  tepeAkim: number | null
  tepeGucW: number | null
  ortGerilim: number | null
  minGerilim: number | null
  maksHucreFarkMv: number | null
  maksSicaklikC: number | null
  ortRssi: number | null
  bulunanSutunlar: string[]
}

const ORNEK_CSV = `zaman_sn,hiz_kmh,gerilim_v,akim_a,hucre_min_v,hucre_max_v,sicaklik_c,rssi_dbm
0,0,74.8,1.2,4.15,4.16,28.1,-82
2,14.5,74.2,24.8,4.11,4.13,28.3,-84
4,26.2,73.9,28.4,4.09,4.12,28.6,-85
6,31.0,74.1,16.5,4.11,4.13,29.0,-88
8,32.4,74.2,13.2,4.12,4.14,29.2,-90
10,31.8,74.3,12.8,4.12,4.14,29.4,-91
12,29.5,74.4,10.4,4.13,4.15,29.6,-89
14,34.1,73.7,26.2,4.08,4.12,30.1,-93
16,35.6,73.9,18.9,4.09,4.13,30.5,-92
18,33.0,74.1,14.1,4.11,4.14,30.8,-87
20,24.0,74.5,4.2,4.13,4.15,31.0,-85`

function normBaslik(s: string): string {
  return s.trim().toLocaleLowerCase('tr')
    .replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u')
    .replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '_')
}

function sutunBul(basliklar: string[], kaliplar: RegExp[]): number {
  for (const k of kaliplar) {
    const i = basliklar.findIndex((b) => k.test(b))
    if (i >= 0) return i
  }
  return -1
}

function sayiCoz(s?: string): number | null {
  if (!s) return null
  const n = Number(s.trim().replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

function csvAnalizEt(metin: string, dosyaAd: string): AnalizSonuc | null {
  const satirlar = metin.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
  if (satirlar.length < 2) return null

  const ayirici = satirlar[0].includes(';') ? ';' : satirlar[0].includes('\t') ? '\t' : ','
  const hamBaslik = satirlar[0].split(ayirici).map((x) => x.trim())
  const norm = hamBaslik.map(normBaslik)

  const iZaman = sutunBul(norm, [/^zaman/, /^time/, /^t(_?(s|sn|sec|ms))?_*$/, /^sn$/, /^sec/, /^ms$/])
  const iHiz = sutunBul(norm, [/hiz/, /speed/, /kmh/, /vel/])
  const iGerilim = sutunBul(norm, [/gerilim/, /volt/, /^v_?bat/, /^v$/])
  const iAkim = sutunBul(norm, [/akim/, /current/, /amp/, /^i_?bat/, /^i$/])
  const iHMin = sutunBul(norm, [/hucre_?min/, /cell_?min/, /v_?min/])
  const iHMax = sutunBul(norm, [/hucre_?max/, /cell_?max/, /v_?max/])
  const iSicak = sutunBul(norm, [/sicak/, /temp/, /^t_?max/, /bat_?t/])
  const iRssi = sutunBul(norm, [/rssi/, /sinyal/])

  const zamanMsMi = iZaman >= 0 && /(^|_)ms_*$|milis/.test(norm[iZaman])

  let oncekiZaman: number | null = null
  let ilkZaman: number | null = null
  let sonZaman: number | null = null
  let mesafeKm = 0
  let enerjiWh = 0
  let hizTop = 0, hizSay = 0, tepeHiz = -Infinity
  let akimTop = 0, akimSay = 0, tepeAkim = -Infinity
  let gerilimTop = 0, gerilimSay = 0, minGerilim = Infinity
  let tepeGucW = -Infinity
  let maksHucreFarkMv = -Infinity
  let maksSicaklikC = -Infinity
  let rssiTop = 0, rssiSay = 0
  let gecerliSatir = 0

  for (let r = 1; r < satirlar.length; r++) {
    const c = satirlar[r].split(ayirici)
    // Virgül hem ayraç hem ondalık işareti olarak kullanılmışsa sütunlar kayar; yanlış sonuç üretmek yerine satır atlanır
    if (c.slice(hamBaslik.length).some((x) => x.trim())) continue
    const zHam = iZaman >= 0 ? sayiCoz(c[iZaman]) : r - 1
    const zSn = zHam !== null ? (zamanMsMi ? zHam / 1000 : zHam) : r - 1
    // İlk satırda ve aynı zamanlı satırlarda geçen süre yoktur (mesafe ve enerji şişmesin)
    const dtSn = oncekiZaman !== null && zSn > oncekiZaman ? zSn - oncekiZaman : 0
    if (ilkZaman === null) ilkZaman = zSn
    sonZaman = zSn
    oncekiZaman = zSn

    const hiz = iHiz >= 0 ? sayiCoz(c[iHiz]) : null
    const v = iGerilim >= 0 ? sayiCoz(c[iGerilim]) : null
    const a = iAkim >= 0 ? sayiCoz(c[iAkim]) : null
    const hMin = iHMin >= 0 ? sayiCoz(c[iHMin]) : null
    const hMax = iHMax >= 0 ? sayiCoz(c[iHMax]) : null
    const sic = iSicak >= 0 ? sayiCoz(c[iSicak]) : null
    const rssi = iRssi >= 0 ? sayiCoz(c[iRssi]) : null

    if (hiz === null && v === null && a === null && sic === null && rssi === null) continue
    gecerliSatir++

    if (hiz !== null) {
      hizTop += hiz; hizSay++
      if (hiz > tepeHiz) tepeHiz = hiz
      mesafeKm += (hiz * dtSn) / 3600
    }
    if (v !== null) {
      gerilimTop += v; gerilimSay++
      if (v < minGerilim) minGerilim = v
    }
    if (a !== null) {
      akimTop += a; akimSay++
      if (a > tepeAkim) tepeAkim = a
    }
    if (v !== null && a !== null) {
      const guc = v * a
      if (guc > tepeGucW) tepeGucW = guc
      enerjiWh += (guc * dtSn) / 3600
    }
    // Hücre gerilimi volt (≤10) ya da milivolt (≥1000) olabilir; aradaki değer paket gerilimidir, hücre farkı sayılmaz
    if (hMin !== null && hMax !== null && hMax >= hMin && (hMax <= 10 || hMin >= 1000)) {
      const fark = hMax > 10 ? (hMax - hMin) : (hMax - hMin) * 1000
      if (fark > maksHucreFarkMv) maksHucreFarkMv = fark
    }
    if (sic !== null && sic > maksSicaklikC) maksSicaklikC = sic
    if (rssi !== null) { rssiTop += rssi; rssiSay++ }
  }

  if (gecerliSatir === 0) return null
  const sureSn = ilkZaman !== null && sonZaman !== null && sonZaman > ilkZaman ? sonZaman - ilkZaman : gecerliSatir
  const verimWhKm = mesafeKm > 0.005 && enerjiWh > 0 ? enerjiWh / mesafeKm : null

  return {
    dosyaAd,
    satirSayisi: gecerliSatir,
    sureSn,
    mesafeKm: hizSay > 0 ? mesafeKm : null,
    enerjiWh: gerilimSay > 0 && akimSay > 0 ? enerjiWh : null,
    verimWhKm,
    ortHiz: hizSay > 0 ? hizTop / hizSay : null,
    tepeHiz: hizSay > 0 ? tepeHiz : null,
    ortAkim: akimSay > 0 ? akimTop / akimSay : null,
    tepeAkim: akimSay > 0 ? tepeAkim : null,
    tepeGucW: Number.isFinite(tepeGucW) ? tepeGucW : null,
    ortGerilim: gerilimSay > 0 ? gerilimTop / gerilimSay : null,
    minGerilim: Number.isFinite(minGerilim) ? minGerilim : null,
    maksHucreFarkMv: Number.isFinite(maksHucreFarkMv) ? maksHucreFarkMv : null,
    maksSicaklikC: Number.isFinite(maksSicaklikC) ? maksSicaklikC : null,
    ortRssi: rssiSay > 0 ? rssiTop / rssiSay : null,
    bulunanSutunlar: hamBaslik.filter((_, i) => [iZaman, iHiz, iGerilim, iAkim, iHMin, iHMax, iSicak, iRssi].includes(i)),
  }
}

export default function TelemetriAnalizModal({
  kapat,
  testeAktar,
}: {
  kapat: () => void
  testeAktar: (ilk: Partial<Test>) => void
}) {
  const s = useS()
  const dosyaRef = useRef<HTMLInputElement>(null)
  const [sonuc, setSonuc] = useState<AnalizSonuc | null>(null)
  const [hata, setHata] = useState<string | null>(null)

  const metinOku = (metin: string, ad: string) => {
    const r = csvAnalizEt(metin, ad)
    if (!r) {
      setHata('CSV sütunları çözümlenemedi. Başlık satırında hız, gerilim, akım, sıcaklık veya RSSI sütunları olmalı.')
      setSonuc(null)
    } else {
      setHata(null)
      setSonuc(r)
    }
  }

  const dosyaSec = async (f?: File) => {
    if (!f) return
    const metin = await f.text()
    metinOku(metin, f.name)
  }

  const olcumlereDonustur = (r: AnalizSonuc): Olcum[] => {
    const l: Olcum[] = []
    if (r.verimWhKm !== null) l.push({ ad: 'Enerji verimliliği', deger: r.verimWhKm.toFixed(1), birim: 'Wh/km', max: '35' })
    if (r.tepeGucW !== null) l.push({ ad: 'Tepe güç', deger: String(Math.round(r.tepeGucW)), birim: 'W', max: '5000' })
    if (r.tepeAkim !== null) l.push({ ad: 'Tepe akım', deger: r.tepeAkim.toFixed(1), birim: 'A', max: '50' })
    if (r.ortHiz !== null) l.push({ ad: 'Ortalama hız', deger: r.ortHiz.toFixed(1), birim: 'km/s' })
    if (r.maksHucreFarkMv !== null) l.push({ ad: 'Maks hücre farkı', deger: String(Math.round(r.maksHucreFarkMv)), birim: 'mV', max: '50' })
    if (r.maksSicaklikC !== null) l.push({ ad: 'Maks sıcaklık', deger: r.maksSicaklikC.toFixed(1), birim: '°C', max: '55' })
    if (r.ortRssi !== null) l.push({ ad: 'Ortalama LoRa RSSI', deger: String(Math.round(r.ortRssi)), birim: 'dBm', min: '-105' })
    return l
  }

  const zetaAnaliz = () => {
    if (!sonuc) return
    const satirlar = olcumlereDonustur(sonuc).map((o) => `- ${o.ad}: ${o.deger} ${o.birim ?? ''}${o.max ? ` (üst sınır ${o.max})` : ''}`).join('\n')
    const soru = `Pist testi telemetri logu (${sonuc.dosyaAd}, ${sonuc.satirSayisi} örnek, ${Math.round(sonuc.sureSn)} sn) analiz sonuçları:\n${satirlar}\n\nVerimlilik, batarya sağlığı ve 5 kW kuralı açısından değerlendirip bir sonraki test için 3 somut öneri ver.`
    try { sessionStorage.setItem('alfaeta-zeta-ilk-soru', soru) } catch { /* */ }
    kapat()
    s.katmanAc('zeta')
    window.dispatchEvent(new CustomEvent('alfaeta-zeta-soru', { detail: soru }))
  }

  return (
    <Pencere kapat={kapat} genislik={660}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <h3 style={{ margin: 0, flex: 1 }}>Pist Testi CSV / Telemetri Log Analizi</h3>
      </div>

      <p className="etk" style={{ marginTop: 0, marginBottom: 12, lineHeight: 1.5 }}>
        LoRa veya SD kart telemetri CSV dosyasını yükle: Wh/km verimliliği, tepe akım/güç, hücre gerilim farkı, sıcaklık ve RSSI otomatik hesaplanır.
      </p>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        <input
          ref={dosyaRef}
          type="file"
          accept=".csv,.txt,.log"
          style={{ display: 'none' }}
          onChange={(e) => { void dosyaSec(e.target.files?.[0]); e.target.value = '' }}
        />
        <button type="button" className="btn kucuk" onClick={() => dosyaRef.current?.click()}>
          <I n="file-text" s={13} /> CSV / Log dosyası seç
        </button>
        <button type="button" className="btn ince kucuk" onClick={() => metinOku(ORNEK_CSV, 'ornek-pist-turu.csv')}>
          Örnek pist logu ile dene
        </button>
      </div>

      {hata && <div className="blok" style={{ color: '#D93838', marginBottom: 12 }}>{hata}</div>}

      {sonuc && (
        <>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10, alignItems: 'center' }}>
            <Rozet c="#3E7BE0">{sonuc.dosyaAd}</Rozet>
            <span className="etk">{sonuc.satirSayisi} satır · {Math.round(sonuc.sureSn)} sn</span>
            {sonuc.tepeGucW !== null && sonuc.tepeGucW > 5000 && (
              <Rozet c="#D93838"><I n="alert" s={11} /> 5 kW sınırı aşıldı!</Rozet>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))', gap: 8, marginBottom: 14 }}>
            {sonuc.verimWhKm !== null && <MetrikKutu ad="Verimlilik" deger={`${sonuc.verimWhKm.toFixed(1)} Wh/km`} alt={sonuc.mesafeKm ? `${sonuc.mesafeKm.toFixed(2)} km · ${sonuc.enerjiWh?.toFixed(1)} Wh` : undefined} />}
            {sonuc.ortHiz !== null && <MetrikKutu ad="Hız (ort / tepe)" deger={`${sonuc.ortHiz.toFixed(1)} / ${sonuc.tepeHiz?.toFixed(1)}`} alt="km/s" />}
            {sonuc.tepeAkim !== null && <MetrikKutu ad="Akım (ort / tepe)" deger={`${sonuc.ortAkim?.toFixed(1)} / ${sonuc.tepeAkim.toFixed(1)} A`} />}
            {sonuc.tepeGucW !== null && <MetrikKutu ad="Tepe Güç" deger={`${Math.round(sonuc.tepeGucW)} W`} uyari={sonuc.tepeGucW > 5000} alt="Kural sınırı: 5000 W" />}
            {sonuc.maksHucreFarkMv !== null && <MetrikKutu ad="Maks Hücre Farkı" deger={`${Math.round(sonuc.maksHucreFarkMv)} mV`} uyari={sonuc.maksHucreFarkMv > 50} />}
            {sonuc.maksSicaklikC !== null && <MetrikKutu ad="Maks Sıcaklık" deger={`${sonuc.maksSicaklikC.toFixed(1)} °C`} uyari={sonuc.maksSicaklikC >= 55} alt="Uyarı: 55 °C" />}
            {sonuc.ortRssi !== null && <MetrikKutu ad="Ort. LoRa RSSI" deger={`${Math.round(sonuc.ortRssi)} dBm`} uyari={sonuc.ortRssi < -105} />}
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <button type="button" className="btn ince kucuk" onClick={zetaAnaliz}>
              <I n="sparkles" s={13} /> ZETA&apos;ya analiz ettir
            </button>
            <button
              type="button"
              className="btn kucuk"
              onClick={() => {
                testeAktar({
                  tur: 'test',
                  birim: 'elektronik',
                  altSistem: 'Telemetri',
                  baslik: `Pist testi — ${sonuc.dosyaAd.replace(/\.[^.]+$/, '')}`,
                  amac: `Telemetri CSV analizi (${sonuc.satirSayisi} satır, ${Math.round(sonuc.sureSn)} sn)`,
                  olcumler: olcumlereDonustur(sonuc),
                })
                kapat()
              }}
            >
              <I n="check" s={13} /> Test Günlüğüne ölçüm olarak aktar
            </button>
          </div>
        </>
      )}
    </Pencere>
  )
}

function MetrikKutu({ ad, deger, alt, uyari }: { ad: string; deger: string; alt?: string; uyari?: boolean }) {
  return (
    <div className="blok" style={{ padding: '9px 11px', borderLeft: uyari ? '3px solid #D93838' : undefined }}>
      <div className="etk" style={{ fontSize: 11.5 }}>{ad}</div>
      <div style={{ fontSize: 16, fontWeight: 700, marginTop: 2, color: uyari ? '#D93838' : undefined }}>{deger}</div>
      {alt && <div className="etk" style={{ fontSize: 11, marginTop: 2 }}>{alt}</div>}
    </div>
  )
}
