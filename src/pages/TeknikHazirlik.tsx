// Teknik Hazırlık: TEKNOFEST Teknik Kontrol (Scrutineering), Kütle Bütçesi ve Birimler Arası Arayüz (ICD)
import { useState } from 'react'
import {
  aktifSezon, aktifSezonGuncelle, birim, bugunStr,
  VARSAYILAN_ARAC, VARSAYILAN_ARAYUZLER, VARSAYILAN_KUTLE, VARSAYILAN_TEKNIK_KONTROL,
  type AracKurulum, type ArayuzDurum, type ArayuzKayit, type BirimId, type KontrolDurum, type KutleKalem, type TeknikKontrolMadde,
} from '../data/demo'
import { yeniId } from '../hesap'
import { useS } from '../store'
import { BirimRozet, birimSecenek, I, Pencere, Rozet, Secici, Sekme, Ust } from '../ui'

const BIRIM_TEKNIK: BirimId[] = ['elektronik', 'mekanik', 'kompozit']

const KONTROL_DURUM: Record<KontrolDurum, { ad: string; renk: string }> = {
  bekliyor: { ad: 'Bekliyor', renk: '#6B7280' },
  risk: { ad: 'Riskli', renk: '#D93838' },
  hazir: { ad: 'Hazır', renk: '#3E7BE0' },
  onayli: { ad: 'Onaylandı', renk: '#2E9E5B' },
}

const ARAYUZ_DURUM: Record<ArayuzDurum, { ad: string; renk: string }> = {
  taslak: { ad: 'Taslak', renk: '#6B7280' },
  onayli: { ad: 'Onaylı', renk: '#2E9E5B' },
  degisti: { ad: 'Değişti', renk: '#E0782E' },
}

export default function TeknikHazirlik() {
  const s = useS()
  const z = aktifSezon(s.veri)
  const arac: AracKurulum = { ...VARSAYILAN_ARAC, ...z.aracModu }
  const [sekme, setSekme] = useState<'kontrol' | 'kutle' | 'arayuz'>('kontrol')

  const kontrolListe = arac.teknikKontrol ?? VARSAYILAN_TEKNIK_KONTROL
  const kutleListe = arac.kutleButce ?? VARSAYILAN_KUTLE
  const arayuzListe = arac.arayuzler ?? VARSAYILAN_ARAYUZLER
  const hedefToplamKg = arac.hedefKutleKg ?? 180

  const aracYaz = (f: (k: AracKurulum) => AracKurulum) => {
    s.guncelle((v) => ({
      ...v,
      sezonlar: aktifSezonGuncelle(v.sezonlar, (x) => ({
        ...x,
        aracModu: f({ ...VARSAYILAN_ARAC, ...x.aracModu }),
      })),
    }))
  }

  const hazirSay = kontrolListe.filter((m) => m.durum === 'hazir' || m.durum === 'onayli').length
  const riskSay = kontrolListe.filter((m) => m.durum === 'risk').length

  return (
    <>
      <Ust
        baslik="Teknik Hazırlık"
        alt={`Teknik kontrol ${hazirSay}/${kontrolListe.length} · ${riskSay ? `${riskSay} riskli madde` : 'riskli madde yok'}`}
      >
        <div className="sag" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <Sekme
            secenek={[
              ['kontrol', 'Teknik Kontrol'],
              ['kutle', 'Kütle Bütçesi'],
              ['arayuz', 'Arayüzler (ICD)'],
            ]}
            deger={sekme}
            degis={(v) => setSekme(v as 'kontrol' | 'kutle' | 'arayuz')}
          />
        </div>
      </Ust>

      <div className="icerik">
        {sekme === 'kontrol' && (
          <TeknikKontrolSekme
            liste={kontrolListe}
            kaydet={(yeni) => aracYaz((k) => ({ ...k, teknikKontrol: yeni }))}
          />
        )}
        {sekme === 'kutle' && (
          <KutleSekme
            liste={kutleListe}
            hedefToplamKg={hedefToplamKg}
            kaydet={(yeni, hedef) => aracYaz((k) => ({ ...k, kutleButce: yeni, ...(hedef !== undefined ? { hedefKutleKg: hedef } : {}) }))}
          />
        )}
        {sekme === 'arayuz' && (
          <ArayuzSekme
            liste={arayuzListe}
            kaydet={(yeni) => aracYaz((k) => ({ ...k, arayuzler: yeni }))}
          />
        )}
      </div>
    </>
  )
}

function TeknikKontrolSekme({
  liste,
  kaydet,
}: {
  liste: TeknikKontrolMadde[]
  kaydet: (yeni: TeknikKontrolMadde[]) => void
}) {
  const s = useS()
  const [birimF, setBirimF] = useState<string>('hepsi')
  const [durumF, setDurumF] = useState<string>('hepsi')
  const [duzenle, setDuzenle] = useState<TeknikKontrolMadde | null>(null)
  const [yeniAcik, setYeniAcik] = useState(false)

  const gosterilen = liste.filter(
    (m) => (birimF === 'hepsi' || m.birim === birimF) && (durumF === 'hepsi' || m.durum === durumF),
  )
  const hazir = liste.filter((m) => m.durum === 'hazir' || m.durum === 'onayli').length
  const risk = liste.filter((m) => m.durum === 'risk').length
  const yuzde = liste.length ? Math.round((hazir / liste.length) * 100) : 0

  const durumDegistir = (id: string, durum: KontrolDurum) => {
    const yeni = liste.map((m) =>
      m.id === id ? { ...m, durum, guncelleyen: s.ben?.ad, tarih: bugunStr() } : m,
    )
    kaydet(yeni)
    s.tost(`Durum: ${KONTROL_DURUM[durum].ad}`)
  }

  const zetaRiskSor = () => {
    const riskler = liste.filter((m) => m.durum === 'risk' || m.durum === 'bekliyor')
    const ozet = riskler.slice(0, 8).map((m) => `- [${m.kural} / ${m.durum}] ${m.baslik}${m.kanit ? ` (${m.kanit})` : ''}`).join('\n')
    const soru = `Teknik kontrol hazırlığında bekleyen/riskli maddelerimiz şunlar:\n${ozet}\n\nÖncelik sırasına göre en kritik 3 riski nasıl kapatmalıyız?`
    try { sessionStorage.setItem('alfaeta-zeta-ilk-soru', soru) } catch { /* */ }
    s.katmanAc('zeta')
    window.dispatchEvent(new CustomEvent('alfaeta-zeta-soru', { detail: soru }))
  }

  return (
    <div style={{ maxWidth: 980 }}>
      <div className="blok" style={{ marginBottom: 14, display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13 }}>
            <b>Teknik kontrol hazırlığı</b>
            <span>{hazir} / {liste.length} madde hazır ({yuzde}%)</span>
          </div>
          <div style={{ height: 8, borderRadius: 99, background: 'var(--panel2)', overflow: 'hidden' }}>
            <div style={{ width: `${yuzde}%`, height: '100%', background: risk > 0 ? '#E0782E' : '#2E9E5B', transition: 'width .25s' }} />
          </div>
        </div>
        {risk > 0 && <Rozet c="#D93838"><I n="alert" s={12} /> {risk} riskli madde</Rozet>}
        <button type="button" className="btn ince kucuk" onClick={zetaRiskSor}>
          <I n="sparkles" s={13} /> ZETA&apos;ya riskleri sor
        </button>
        <button type="button" className="btn kucuk" onClick={() => setYeniAcik(true)}>
          <I n="plus" s={13} /> Madde ekle
        </button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <Secici<string>
          kucuk genislik={160} deger={birimF} degis={setBirimF}
          secenekler={[{ id: 'hepsi', ad: 'Tüm birimler' }, ...birimSecenek(BIRIM_TEKNIK)]}
        />
        <Secici<string>
          kucuk genislik={150} deger={durumF} degis={setDurumF}
          secenekler={[
            { id: 'hepsi', ad: 'Tüm durumlar' },
            ...(Object.keys(KONTROL_DURUM) as KontrolDurum[]).map((k) => ({ id: k, ad: KONTROL_DURUM[k].ad })),
          ]}
        />
        <span className="etk" style={{ marginLeft: 'auto' }}>{gosterilen.length} madde</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {gosterilen.map((m) => {
          const d = KONTROL_DURUM[m.durum]
          return (
            <div
              key={m.id}
              className="blok"
              style={{ padding: '11px 14px', borderLeft: `3px solid ${d.renk}`, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}
            >
              <div style={{ flex: 1, minWidth: 260 }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 4 }}>
                  <Rozet c="#6B7280">{m.kural}</Rozet>
                  <BirimRozet b={m.birim} />
                  {m.tarih && <span className="etk" style={{ fontSize: 11.5 }}>{m.guncelleyen ? `${m.guncelleyen} · ` : ''}{m.tarih}</span>}
                </div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{m.baslik}</div>
                {m.kanit && <div className="etk" style={{ marginTop: 3, fontSize: 12.5 }}>{m.kanit}</div>}
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <Secici<KontrolDurum>
                  kucuk genislik={130} deger={m.durum} degis={(y) => durumDegistir(m.id, y)}
                  secenekler={(Object.keys(KONTROL_DURUM) as KontrolDurum[]).map((k) => ({ id: k, ad: KONTROL_DURUM[k].ad }))}
                />
                <button type="button" className="ikon-btn" data-ipucu="Kanıt / not düzenle" onClick={() => setDuzenle(m)}>
                  <I n="pencil" s={15} />
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {(duzenle || yeniAcik) && (
        <KontrolMaddeModal
          mevcut={duzenle ?? undefined}
          kapat={() => { setDuzenle(null); setYeniAcik(false) }}
          kaydet={(madde) => {
            if (duzenle) {
              kaydet(liste.map((x) => (x.id === madde.id ? { ...madde, guncelleyen: s.ben?.ad, tarih: bugunStr() } : x)))
            } else {
              kaydet([...liste, { ...madde, id: yeniId('tk'), guncelleyen: s.ben?.ad, tarih: bugunStr() }])
            }
            setDuzenle(null)
            setYeniAcik(false)
            s.tost('Teknik kontrol maddesi kaydedildi')
          }}
        />
      )}
    </div>
  )
}

function KontrolMaddeModal({
  mevcut,
  kapat,
  kaydet,
}: {
  mevcut?: TeknikKontrolMadde
  kapat: () => void
  kaydet: (m: TeknikKontrolMadde) => void
}) {
  const [kural, setKural] = useState(mevcut?.kural ?? 'Böl.2')
  const [baslik, setBaslik] = useState(mevcut?.baslik ?? '')
  const [b, setB] = useState<BirimId>(mevcut?.birim ?? 'elektronik')
  const [durum, setDurum] = useState<KontrolDurum>(mevcut?.durum ?? 'bekliyor')
  const [kanit, setKanit] = useState(mevcut?.kanit ?? '')

  return (
    <Pencere kapat={kapat} genislik={500}>
      <h3 style={{ marginTop: 0 }}>{mevcut ? 'Kontrol maddesini düzenle' : 'Yeni teknik kontrol maddesi'}</h3>
      <div style={{ display: 'grid', gap: 10 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div>
            <div className="etk" style={{ marginBottom: 4 }}>Kural maddesi</div>
            <input className="alan" value={kural} onChange={(e) => setKural(e.target.value)} placeholder="ör. Böl.2 4.e" />
          </div>
          <div>
            <div className="etk" style={{ marginBottom: 4 }}>Birim</div>
            <Secici<BirimId> genislik={210} deger={b} degis={setB} secenekler={birimSecenek(BIRIM_TEKNIK)} />
          </div>
        </div>
        <div>
          <div className="etk" style={{ marginBottom: 4 }}>Kontrol açıklaması</div>
          <input className="alan" value={baslik} onChange={(e) => setBaslik(e.target.value)} placeholder="Teknik kontrolde ne doğrulanacak?" />
        </div>
        <div>
          <div className="etk" style={{ marginBottom: 4 }}>Durum</div>
          <Secici<KontrolDurum>
            genislik={200} deger={durum} degis={setDurum}
            secenekler={(Object.keys(KONTROL_DURUM) as KontrolDurum[]).map((k) => ({ id: k, ad: KONTROL_DURUM[k].ad }))}
          />
        </div>
        <div>
          <div className="etk" style={{ marginBottom: 4 }}>Ölçüm / kanıt notu</div>
          <textarea className="alan" rows={3} value={kanit} onChange={(e) => setKanit(e.target.value)} placeholder="Ölçülen değer, test tarihi veya kalan risk..." />
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 14 }}>
        <button type="button" className="btn ince kucuk" onClick={kapat}>Vazgeç</button>
        <button
          type="button"
          className="btn kucuk"
          disabled={!baslik.trim()}
          onClick={() => kaydet({ id: mevcut?.id ?? '', kural: kural.trim() || 'Genel', baslik: baslik.trim(), birim: b, durum, kanit: kanit.trim() || undefined })}
        >
          Kaydet
        </button>
      </div>
    </Pencere>
  )
}

function KutleSekme({
  liste,
  hedefToplamKg,
  kaydet,
}: {
  liste: KutleKalem[]
  hedefToplamKg: number
  kaydet: (yeni: KutleKalem[], hedef?: number) => void
}) {
  const s = useS()
  const [hedefStr, setHedefStr] = useState(String(hedefToplamKg))
  const [yeniAd, setYeniAd] = useState('')
  const [yeniBirim, setYeniBirim] = useState<BirimId>('elektronik')
  const [yeniHedef, setYeniHedef] = useState('')

  const toplamHedef = liste.reduce((a, x) => a + (Number(x.hedefKg) || 0), 0)
  const toplamGercek = liste.reduce((a, x) => a + (x.gercekKg ?? x.hedefKg), 0)
  const tartilanSay = liste.filter((x) => x.gercekKg !== undefined).length
  const fark = +(toplamGercek - hedefToplamKg).toFixed(1)
  const oran = hedefToplamKg > 0 ? Math.min(100, Math.round((toplamGercek / hedefToplamKg) * 100)) : 0

  const kalemGuncelle = (id: string, p: Partial<KutleKalem>) => {
    kaydet(liste.map((x) => (x.id === id ? { ...x, ...p, tarih: bugunStr() } : x)))
  }

  const kalemEkle = () => {
    const h = Number(yeniHedef.replace(',', '.'))
    if (!yeniAd.trim() || !Number.isFinite(h) || h <= 0) return s.tost('Kalem adı ve hedef ağırlık (kg) gir')
    kaydet([...liste, { id: yeniId('kg'), ad: yeniAd.trim(), birim: yeniBirim, hedefKg: h, tarih: bugunStr() }])
    setYeniAd('')
    setYeniHedef('')
    s.tost('Kütle kalemi eklendi')
  }

  return (
    <div style={{ maxWidth: 980 }}>
      <div className="blok" style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div className="etk" style={{ fontSize: 12 }}>Tahmini / tartılan araç kütlesi</div>
            <div style={{ fontSize: 24, fontWeight: 700, display: 'flex', alignItems: 'baseline', gap: 8 }}>
              {toplamGercek.toFixed(1)} kg
              <span className="etk" style={{ fontSize: 13, fontWeight: 400 }}>
                / hedef {hedefToplamKg} kg ({tartilanSay}/{liste.length} kalem tartıldı)
              </span>
            </div>
          </div>
          <Rozet c={fark > 0 ? '#D93838' : '#2E9E5B'}>
            {fark > 0 ? `+${fark} kg hedefin üstünde` : `${Math.abs(fark)} kg marj var`}
          </Rozet>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="etk">Araç hedefi (kg):</span>
            <input
              className="alan"
              style={{ width: 76, padding: '5px 8px' }}
              value={hedefStr}
              onChange={(e) => setHedefStr(e.target.value)}
              onBlur={() => {
                const n = Number(hedefStr.replace(',', '.'))
                if (Number.isFinite(n) && n > 30) kaydet(liste, n)
              }}
            />
          </div>
        </div>
        <div style={{ height: 8, borderRadius: 99, background: 'var(--panel2)', overflow: 'hidden', marginBottom: 10 }}>
          <div style={{ width: `${oran}%`, height: '100%', background: fark > 0 ? '#D93838' : '#2E9E5B' }} />
        </div>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12.5 }}>
          {BIRIM_TEKNIK.map((b) => {
            const top = liste.filter((x) => x.birim === b).reduce((a, x) => a + (x.gercekKg ?? x.hedefKg), 0)
            return (
              <span key={b} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <i style={{ width: 8, height: 8, borderRadius: 99, background: birim(b).renk, display: 'inline-block' }} />
                <b>{birim(b).kisa}:</b> {top.toFixed(1)} kg
              </span>
            )
          })}
          <span className="etk" style={{ marginLeft: 'auto' }}>Alt sistem hedef toplamı: {toplamHedef.toFixed(1)} kg</span>
        </div>
      </div>

      <div className="blok" style={{ padding: 0, overflow: 'hidden', marginBottom: 14 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px 100px 110px 90px', gap: 8, padding: '10px 14px', borderBottom: '1px solid var(--cizgi)', fontSize: 12, fontWeight: 600, color: 'var(--soluk)' }}>
          <span>Alt sistem / parça</span>
          <span>Birim</span>
          <span>Hedef (kg)</span>
          <span>Tartılan (kg)</span>
          <span>Fark</span>
        </div>
        {liste.map((x) => {
          const df = x.gercekKg !== undefined ? +(x.gercekKg - x.hedefKg).toFixed(1) : null
          return (
            <div key={x.id} style={{ display: 'grid', gridTemplateColumns: '1fr 120px 100px 110px 90px', gap: 8, padding: '9px 14px', borderBottom: '1px solid var(--cizgi)', alignItems: 'center' }}>
              <div style={{ fontSize: 13.5, fontWeight: 500 }}>{x.ad}</div>
              <div><BirimRozet b={x.birim} /></div>
              <input
                className="alan"
                style={{ padding: '4px 8px', width: 82 }}
                type="number"
                step="0.5"
                value={x.hedefKg}
                onChange={(e) => kalemGuncelle(x.id, { hedefKg: Math.max(0, Number(e.target.value) || 0) })}
              />
              <input
                className="alan"
                style={{ padding: '4px 8px', width: 90 }}
                type="number"
                step="0.1"
                placeholder="—"
                value={x.gercekKg ?? ''}
                onChange={(e) => {
                  const v = e.target.value.trim()
                  kalemGuncelle(x.id, { gercekKg: v === '' ? undefined : Math.max(0, Number(v) || 0) })
                }}
              />
              <div style={{ fontSize: 12.5, fontWeight: 600, color: df === null ? 'var(--soluk)' : df > 0 ? '#D93838' : '#2E9E5B' }}>
                {df === null ? 'Tartılmadı' : df > 0 ? `+${df} kg` : `${df} kg`}
              </div>
            </div>
          )
        })}
      </div>

      <div className="blok" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input className="alan" style={{ flex: 1, minWidth: 200 }} placeholder="Yeni parça / alt sistem adı" value={yeniAd} onChange={(e) => setYeniAd(e.target.value)} />
        <Secici<BirimId> kucuk genislik={140} deger={yeniBirim} degis={setYeniBirim} secenekler={birimSecenek(BIRIM_TEKNIK)} />
        <input className="alan" style={{ width: 100 }} placeholder="Hedef kg" value={yeniHedef} onChange={(e) => setYeniHedef(e.target.value)} />
        <button type="button" className="btn kucuk" onClick={kalemEkle}><I n="plus" s={13} /> Ekle</button>
      </div>
    </div>
  )
}

function ArayuzSekme({
  liste,
  kaydet,
}: {
  liste: ArayuzKayit[]
  kaydet: (yeni: ArayuzKayit[]) => void
}) {
  const s = useS()
  const [yeniBaslik, setYeniBaslik] = useState('')
  const [veren, setVeren] = useState<BirimId>('elektronik')
  const [alan, setAlan] = useState<BirimId>('mekanik')
  const [deger, setDeger] = useState('')

  const ekle = () => {
    if (!yeniBaslik.trim() || !deger.trim()) return s.tost('Arayüz başlığı ve ölçü/değer gir')
    kaydet([
      { id: yeniId('ic'), baslik: yeniBaslik.trim(), veren, alan, deger: deger.trim(), durum: 'taslak', guncelleyen: s.ben?.ad, tarih: bugunStr() },
      ...liste,
    ])
    setYeniBaslik('')
    setDeger('')
    s.tost('Birimler arası arayüz eklendi')
  }

  return (
    <div style={{ maxWidth: 980 }}>
      <div className="blok" style={{ marginBottom: 14, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input className="alan" style={{ flex: 1, minWidth: 200 }} placeholder="Arayüz (ör. Batarya kutusu montaj delikleri)" value={yeniBaslik} onChange={(e) => setYeniBaslik(e.target.value)} />
        <Secici<BirimId> kucuk genislik={130} deger={veren} degis={setVeren} secenekler={birimSecenek(BIRIM_TEKNIK)} />
        <I n="arrow-right" s={14} c="var(--soluk)" />
        <Secici<BirimId> kucuk genislik={130} deger={alan} degis={setAlan} secenekler={birimSecenek(BIRIM_TEKNIK)} />
        <input className="alan" style={{ flex: 1, minWidth: 200 }} placeholder="Net ölçü / konum / elektriksel değer" value={deger} onChange={(e) => setDeger(e.target.value)} />
        <button type="button" className="btn kucuk" onClick={ekle}><I n="plus" s={13} /> Ekle</button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {liste.map((ic) => {
          const d = ARAYUZ_DURUM[ic.durum]
          return (
            <div key={ic.id} className="blok" style={{ padding: '11px 14px', borderLeft: `3px solid ${d.renk}`, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 260 }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 4 }}>
                  <BirimRozet b={ic.veren} />
                  <I n="arrow-right" s={12} c="var(--soluk)" />
                  <BirimRozet b={ic.alan} />
                  {ic.tarih && <span className="etk" style={{ fontSize: 11.5 }}>{ic.guncelleyen ? `${ic.guncelleyen} · ` : ''}{ic.tarih}</span>}
                </div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{ic.baslik}</div>
                <input
                  className="alan"
                  style={{ marginTop: 6, padding: '5px 9px', fontSize: 13 }}
                  value={ic.deger}
                  onChange={(e) => kaydet(liste.map((x) => (x.id === ic.id ? { ...x, deger: e.target.value, guncelleyen: s.ben?.ad, tarih: bugunStr() } : x)))}
                />
              </div>
              <Secici<ArayuzDurum>
                kucuk genislik={125} deger={ic.durum}
                degis={(y) => kaydet(liste.map((x) => (x.id === ic.id ? { ...x, durum: y, guncelleyen: s.ben?.ad, tarih: bugunStr() } : x)))}
                secenekler={(Object.keys(ARAYUZ_DURUM) as ArayuzDurum[]).map((k) => ({ id: k, ad: ARAYUZ_DURUM[k].ad }))}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}
