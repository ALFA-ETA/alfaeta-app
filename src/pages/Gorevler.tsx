import { useState } from 'react'
import { bugunStr } from '../data/demo'
import { TTR_DURUM, ttrListesi } from '../data/ttr'
import { useS } from '../store'
import { I, Sekme, Ust, useTarih } from '../ui'

export default function Gorevler() {
  const s = useS()
  const { ben, veri, t } = s
  const tr = useTarih()
  const [sekme, setSekme] = useState<'bekliyor' | 'bitti'>('bekliyor')
  const [acik, setAcik] = useState<string | null>(null)
  const benim = veri.gorevler.filter((g) => g.atanan === ben!.id)
  const liste = benim.filter((g) => g.durum === sekme).sort((a, b) => (sekme === 'bekliyor' ? a.son.localeCompare(b.son) : (b.bitis ?? '').localeCompare(a.bitis ?? '')))
  const secili = liste.find((g) => g.id === acik) ?? liste[0]
  const b = bugunStr()
  const degistir = (id: string, durum: 'bekliyor' | 'bitti') => {
    s.guncelle((v) => ({ ...v, gorevler: v.gorevler.map((g) => (g.id === id ? { ...g, durum, bitis: durum === 'bitti' ? bugunStr() : undefined } : g)) }))
    const g = veri.gorevler.find((x) => x.id === id)
    s.kaydet('gorev', `${g?.baslik} görevini ${durum === 'bitti' ? 'bitirdi' : 'yeniden açtı'}`, g && `Veren: ${s.uye(g.atayan)?.ad ?? '—'} · Son gün: ${g.son}`)
    s.tost(durum === 'bitti' ? 'Görev tamamlandı, kaptanın görecek' : 'Görev geri alındı')
  }
  const ttrBenim = ttrListesi(veri).filter((x) => x.sorumlu.includes(ben!.id) && x.durum !== 'bitti').sort((a, c) => a.son.localeCompare(c.son))
  const bekleyen = benim.filter((g) => g.durum === 'bekliyor').length
  const biten = benim.length - bekleyen
  const geciken = benim.filter((g) => g.durum === 'bekliyor' && g.son < b).length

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
              const gec = g.durum === 'bekliyor' && g.son < b
              return (
                <div key={g.id} className={`satir gorev-satir ${secili?.id === g.id ? 'secili' : ''}`} style={{ alignItems: 'flex-start' }}>
                  <button style={{ minWidth: 0, flex: 1, textAlign: 'left' }} onClick={() => setAcik(g.id)}>
                    <b style={g.durum === 'bitti' ? { opacity: 0.6 } : undefined}>{g.baslik}</b>
                    <div className="etk" style={gec ? { color: '#D93838' } : undefined}>
                      {s.uye(g.atayan)?.ad} verdi · {g.durum === 'bitti' ? `${tr.kisa(g.bitis!)} tamamlandı` : gec ? `süresi geçti (${tr.kisa(g.son)})` : `son gün ${tr.kisa(g.son)}, ${tr.goreli(g.son)}`}
                    </div>
                  </button>
                </div>
              )
            })}
          </div>
          <div className="gorev-detay">
            {secili && <section className="blok gd-icerik"><div className="etk">Görev ayrıntısı</div><h2>{secili.baslik}</h2><p>{secili.aciklama || <span className="etk">Bu görev için açıklama eklenmemiş.</span>}</p><div className="satir"><span className="etk">Veren</span><b>{s.uye(secili.atayan)?.ad ?? '—'}</b></div><div className="satir"><span className="etk">Son gün</span><b>{tr.uzun(secili.son)}</b></div><div className="gd-eylem">{secili.durum === 'bekliyor' ? <button className="btn" onClick={() => degistir(secili.id, 'bitti')}><I n="check" s={14} /> {t('Bitti')}</button> : <button className="btn ince" onClick={() => degistir(secili.id, 'bekliyor')}>Geri al</button>}</div></section>}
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
              <I n="info" s={13} /> Görevleri birim kaptanların verir. Bitirdiğinde işaretle, kaptanın Kaptan Paneli'nde görür.
            </div>
          </div>
          </div>
        </div>
      </div>
    </>
  )
}
