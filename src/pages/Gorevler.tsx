import { useEffect, useState } from 'react'
import { birim, bugunStr, gorevBitisTarihi, gorevBittiMi, gorevTesti, type Gorev } from '../data/demo'
import { TTR_DURUM, ttrListesi } from '../data/ttr'
import { useS } from '../store'
import { Av, I, Rozet, Sekme, Ust, useTarih } from '../ui'
import { TestKayitFormu } from './TestGunlugu'

export default function Gorevler() {
  const s = useS()
  const { ben, veri, t } = s
  const tr = useTarih()
  const [sekme, setSekme] = useState<'bekliyor' | 'bitti'>('bekliyor')
  const [acik, setAcik] = useState<string | null>(s.konum.sayfa === 'gorevler' ? s.konum.sekme ?? null : null)
  const [testFormu, setTestFormu] = useState<Gorev | null>(null)
  useEffect(() => {
    if (s.konum.sayfa === 'gorevler' && s.konum.sekme) {
      setAcik(s.konum.sekme)
      const g = veri.gorevler.find((x) => x.id === s.konum.sekme)
      if (g) setSekme(gorevBittiMi(veri, g) ? 'bitti' : 'bekliyor')
    }
  }, [s.konum.sayfa, s.konum.sekme, veri])
  const benim = veri.gorevler.filter((g) => g.atanan === ben!.id)
  const bittiMi = (g: Gorev) => gorevBittiMi(veri, g)
  const liste = benim
    .filter((g) => (sekme === 'bitti' ? bittiMi(g) : !bittiMi(g)))
    .sort((a, b) => (sekme === 'bekliyor' ? a.son.localeCompare(b.son) : (gorevBitisTarihi(veri, b) ?? '').localeCompare(gorevBitisTarihi(veri, a) ?? '')))
  const secili = liste.find((g) => g.id === acik) ?? liste[0]
  const seciliTest = secili ? gorevTesti(veri, secili) : undefined
  const seciliBitti = secili ? bittiMi(secili) : false
  const b = bugunStr()
  const degistir = (g: Gorev, durum: 'bekliyor' | 'bitti') => {
    const hedefId = g.id
    s.guncelle((v) => ({
      ...v,
      gorevler: v.gorevler.map((x) => {
        const es = s.kaptan && g.grup ? x.grup === g.grup : x.id === hedefId
        return es ? { ...x, durum, bitis: durum === 'bitti' ? bugunStr() : undefined } : x
      }),
    }))
    s.kaydet('gorev', `${g.baslik} görevini ${durum === 'bitti' ? 'bitirdi' : 'yeniden açtı'}`, `Veren: ${s.uye(g.atayan)?.ad ?? '—'} · Son gün: ${g.son}`)
    s.tost(durum === 'bitti' ? 'Görev tamamlandı, kaptanın görecek' : 'Görev geri alındı')
  }
  const ttrBenim = ttrListesi(veri).filter((x) => x.sorumlu.includes(ben!.id) && x.durum !== 'bitti').sort((a, c) => a.son.localeCompare(c.son))
  const bekleyen = benim.filter((g) => !bittiMi(g)).length
  const biten = benim.length - bekleyen
  const geciken = benim.filter((g) => !bittiMi(g) && g.son < b).length

  return (
    <>
      <Ust baslik={t('Görevlerim')} alt={`${bekleyen} ${t('bekleyen')}`}>
        <div className="sag"><Sekme secenek={[['bekliyor', t('Bekleyen')], ['bitti', t('Biten')]]} deger={sekme} degis={setSekme} /></div>
      </Ust>
      <div className="icerik">
        <div className="gorev-iki-sutun">
          <div className="blok gorev-liste">
            {liste.length === 0 && <div className="bos">{sekme === 'bekliyor' ? 'Bekleyen görevin yok, tebrikler.' : 'Henüz biten görev yok.'}</div>}
            {liste.map((g) => {
              const bitti = bittiMi(g)
              const gec = !bitti && g.son < b
              const bitis = gorevBitisTarihi(veri, g)
              return (
                <div key={g.id} className={`satir gorev-satir ${secili?.id === g.id ? 'secili' : ''}`} style={{ alignItems: 'flex-start' }}>
                  <button style={{ minWidth: 0, flex: 1, textAlign: 'left' }} onClick={() => setAcik(g.id)}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <b style={bitti ? { opacity: 0.6 } : undefined}>{g.baslik}</b>
                      {g.test && <Rozet c="#3E7BE0"><I n="flask" s={10} /> Test</Rozet>}
                      {(g.ekip?.length ?? 0) > 1 && <span className="etk" style={{ fontSize: 11.5 }}>· {g.ekip!.length} kişi</span>}
                    </div>
                    <div className="etk" style={gec ? { color: '#D93838' } : undefined}>
                      {s.uye(g.atayan)?.ad} verdi · {bitti ? `${bitis ? tr.kisa(bitis) : ''} tamamlandı`.trim() : gec ? `süresi geçti (${tr.kisa(g.son)})` : `son gün ${tr.kisa(g.son)}, ${tr.goreli(g.son)}`}
                    </div>
                  </button>
                </div>
              )
            })}
          </div>
          <div className="gorev-detay">
            {secili && (
              <section className="blok gd-icerik">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="etk">Görev ayrıntısı</span>
                  {secili.test && <Rozet c="#3E7BE0"><I n="flask" s={11} /> Test görevi</Rozet>}
                </div>
                <h2>{secili.baslik}</h2>
                <p>{secili.aciklama || <span className="etk">Bu görev için açıklama eklenmemiş.</span>}</p>
                <div className="satir"><span className="etk">Veren</span><b>{s.uye(secili.atayan)?.ad ?? '—'}</b></div>
                <div className="satir"><span className="etk">Son gün</span><b>{tr.uzun(secili.son)}</b></div>
                {secili.test && (
                  <div className="satir">
                    <span className="etk">Test alanı</span>
                    <b>{birim(secili.test.birim).kisa}{secili.test.altSistem ? ` · ${secili.test.altSistem}` : ''}</b>
                  </div>
                )}
                {(secili.ekip?.length ?? 0) > 1 && (
                  <div className="satir" style={{ alignItems: 'flex-start', gap: 10 }}>
                    <span className="etk" style={{ paddingTop: 2 }}>Ortak ekip</span>
                    <div className="etiket-satir" style={{ flex: 1 }}>
                      {secili.ekip!.map((id) => (
                        <span key={id} className="ttr-kisi"><Av u={s.uye(id)} s={18} />{s.uye(id)?.ad ?? 'Üye'}</span>
                      ))}
                    </div>
                  </div>
                )}
                <div className="gd-eylem" style={{ flexWrap: 'wrap' }}>
                  {secili.test ? (
                    seciliBitti ? (
                      seciliTest ? (
                        <button className="btn ince" onClick={() => s.git({ sayfa: 'test', sekme: seciliTest.id })}>
                          <I n="flask" s={14} /> Test kaydını gör
                        </button>
                      ) : (
                        <Rozet c="#2E9E5B"><I n="check" s={12} /> Tamamlandı</Rozet>
                      )
                    ) : (
                      <>
                        <button className="btn" onClick={() => setTestFormu(secili)}>
                          <I n="flask" s={14} /> Test kaydını gir
                        </button>
                        <span className="etk" style={{ fontSize: 12 }}>Test Günlüğü'ne kayıt girilince görev otomatik tamamlanır.</span>
                      </>
                    )
                  ) : (
                    seciliBitti
                      ? <button className="btn ince" onClick={() => degistir(secili, 'bekliyor')}>Geri al</button>
                      : <button className="btn" onClick={() => degistir(secili, 'bitti')}><I n="check" s={14} /> {t('Bitti')}</button>
                  )}
                </div>
              </section>
            )}
            <div className="izgara" style={{ gap: 12 }}>
              {sekme === 'bekliyor' && ttrBenim.length > 0 && (
                <div className="blok">
                  <h3>TTR bölümlerin</h3>
                  {ttrBenim.map((x) => (
                    <button key={x.id} className="satir" style={{ width: '100%', textAlign: 'left' }} onClick={() => s.git({ sayfa: 'ttr', sekme: x.id })}>
                      <div style={{ minWidth: 0, flex: 1 }}><b style={{ fontWeight: 600 }}>{x.ad}</b><div className="etk" style={x.son < b ? { color: '#D93838' } : undefined}>{x.son < b ? `gecikti (${tr.kisa(x.son)})` : `son gün ${tr.kisa(x.son)}`}</div></div>
                      <span className="ttr-durum" style={{ color: TTR_DURUM[x.durum][1], background: `${TTR_DURUM[x.durum][1]}1F` }}>{TTR_DURUM[x.durum][0]}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="blok">
                <h3>{t('Özet')}</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div className="sayi-kutu"><b>{bekleyen}</b><span className="etk">{t('Görev')}</span></div>
                  <div className="sayi-kutu"><b>{biten}</b><span className="etk">{t('Biten görev')}</span></div>
                </div>
                {geciken > 0 && <div className="etk" style={{ color: '#D93838', marginTop: 10 }}><I n="alert" s={12} /> {geciken} görevin süresi geçti</div>}
              </div>
              <div className="blok etk" style={{ fontSize: 12.5 }}>
                <I n="info" s={13} /> Görevleri birim kaptanların verir. Bitirdiğinde işaretle, kaptanın Kaptan Paneli'nde görür. Test görevleri Test Günlüğü'ne kayıt girilince tamamlanır.
              </div>
            </div>
          </div>
        </div>
      </div>
      {testFormu && testFormu.test && (
        <TestKayitFormu
          gorevKilit
          ilk={{
            tur: 'test',
            baslik: testFormu.baslik,
            birim: testFormu.test.birim,
            altSistem: testFormu.test.altSistem,
            yapanlar: testFormu.ekip?.length ? testFormu.ekip : [testFormu.atanan],
            amac: testFormu.aciklama ?? '',
            gorevGrup: testFormu.grup ?? testFormu.id,
          }}
          kapat={() => setTestFormu(null)}
          sec={() => {
            const bitis = bugunStr()
            s.guncelle((v) => ({
              ...v,
              gorevler: v.gorevler.map((x) => {
                const es = s.kaptan && testFormu.grup ? x.grup === testFormu.grup : x.id === testFormu.id
                return es ? { ...x, durum: 'bitti', bitis } : x
              }),
            }))
            s.kaydet('gorev', `${testFormu.baslik} test görevini tamamladı`, `${birim(testFormu.test!.birim).kisa} · ${testFormu.test!.altSistem}`)
            s.tost('Test kaydedildi, görev tamamlandı')
            setTestFormu(null)
          }}
        />
      )}
    </>
  )
}
