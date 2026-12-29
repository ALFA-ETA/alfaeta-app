import { useEffect, useState } from 'react'
import { birim, bugunStr, gorevAnahtar, gorevAsama, gorevBitisTarihi, gorevBittiMi, gun, type Gorev } from '../data/demo'
import { TTR_DURUM, ttrListesi } from '../data/ttr'
import { ASAMA_AD, GorevDetay, isiDegis, SonGunRozet } from '../gorev'
import { useS } from '../store'
import { I, Rozet, Sekme, Ust, useTarih } from '../ui'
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
  }, [s.konum.sayfa, s.konum.sekme]) // eslint-disable-line react-hooks/exhaustive-deps
  const b = bugunStr()
  const benim = veri.gorevler.filter((g) => g.atanan === ben!.id)
  const bekleyen = benim.filter((g) => !gorevBittiMi(veri, g)).sort((x, y) => x.son.localeCompare(y.son))
  const biten = benim.filter((g) => gorevBittiMi(veri, g)).sort((x, y) => (gorevBitisTarihi(veri, y) ?? '').localeCompare(gorevBitisTarihi(veri, x) ?? ''))
  const yapilacak = bekleyen.filter((g) => gorevAsama(veri, g) !== 'kontrol')
  const gruplar: [string, Gorev[]][] = sekme === 'bitti' ? [['Biten', biten]] : [
    ['Geciken', yapilacak.filter((g) => g.son < b)],
    ['Bu hafta', yapilacak.filter((g) => g.son >= b && g.son <= gun(7))],
    ['İleri tarihli', yapilacak.filter((g) => g.son > gun(7))],
    ['Kaptanın kontrolünde', bekleyen.filter((g) => gorevAsama(veri, g) === 'kontrol')],
  ]
  const liste = gruplar.flatMap(([, l]) => l)
  // Kaptan bağlı bir işe geçtiyse o görev kendi listesinde olmayabilir
  const acikGorev = veri.gorevler.find((g) => g.id === acik)
  const secili = acikGorev ?? liste[0]
  const ttrBenim = sekme === 'bitti' ? [] : ttrListesi(veri).filter((x) => x.sorumlu.includes(ben!.id) && x.durum !== 'bitti').sort((x, y) => x.son.localeCompare(y.son))

  return (
    <>
      <Ust baslik={t('Görevlerim')} alt={`${bekleyen.length} ${t('bekleyen')}`}>
        <div className="sag"><Sekme secenek={[['bekliyor', t('Bekleyen')], ['bitti', t('Biten')]]} deger={sekme} degis={(x) => { setSekme(x); setAcik(null) }} /></div>
      </Ust>
      <div className="icerik">
        <div className={`gorev-iki-sutun ${acikGorev ? 'detay-acik' : ''}`}>
          <div className="blok gorev-liste">
            {liste.length === 0 && <div className="bos">{sekme === 'bekliyor' ? 'Bekleyen görevin yok, tebrikler.' : 'Henüz biten görev yok.'}</div>}
            {gruplar.map(([ad, l]) => l.length > 0 && (
              <div key={ad} className="gorev-grup">
                {sekme === 'bekliyor' && <h3>{ad}</h3>}
                {l.map((g) => {
                  const bitis = gorevBitisTarihi(veri, g)
                  return (
                    <button key={g.id} type="button" className={`gorev-satir ${secili?.id === g.id ? 'secili' : ''}`} onClick={() => setAcik(g.id)}>
                      <span className="gorev-ad"><b translate="no">{g.baslik}</b><span className="etk">{s.uye(g.atayan)?.ad} verdi{g.test ? ' · Test görevi' : ''}{(g.ekip?.length ?? 0) > 1 ? ` · ${g.ekip!.length} kişi` : ''}</span></span>
                      {sekme === 'bitti' ? <span className="etk">{bitis ? tr.kisa(bitis) : ''}</span> : ad === 'Kaptanın kontrolünde' ? <Rozet c="#3E7BE0">{ASAMA_AD.kontrol}</Rozet> : <SonGunRozet g={g} />}
                    </button>
                  )
                })}
              </div>
            ))}
            {ttrBenim.length > 0 && (
              <div className="gorev-grup">
                <h3>TTR bölümlerin</h3>
                {ttrBenim.map((x) => (
                  <button key={x.id} type="button" className="gorev-satir" onClick={() => s.git({ sayfa: 'ttr', sekme: x.id })}>
                    <span className="gorev-ad"><b>{x.ad}</b><span className="etk">{x.son < b ? `gecikti (${tr.kisa(x.son)})` : `son gün ${tr.kisa(x.son)}`}</span></span>
                    <Rozet c={TTR_DURUM[x.durum][1]}>{TTR_DURUM[x.durum][0]}</Rozet>
                  </button>
                ))}
              </div>
            )}
          </div>
          {secili && (
            <div className="blok gorev-detay">
              <GorevDetay key={gorevAnahtar(secili)} g={secili} testGir={() => setTestFormu(secili)} ac={(x) => setAcik(x.id)}
                ust={<button type="button" className="btn ince gorev-geri" onClick={() => setAcik(null)}><I n="chevron-left" s={16} /> Görevlerim</button>} />
            </div>
          )}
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
            s.guncelle((v) => isiDegis(v, gorevAnahtar(testFormu), (x) => ({ ...x, durum: 'bitti', bitis, asama: undefined })))
            s.kaydet('gorev', `${testFormu.baslik} test görevini tamamladı`, `${birim(testFormu.test!.birim).kisa} · ${testFormu.test!.altSistem}`)
            s.tost('Test kaydedildi, görev tamamlandı')
            setTestFormu(null)
          }}
        />
      )}
    </>
  )
}
