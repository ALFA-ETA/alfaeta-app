import { useS } from '../store'
import { EkKart, I, Ust, useTarih } from '../ui'
import { RaporFormu } from './Bugun'
import { ZetaSorDugme } from '../ZetaMetin'

export default function Raporlar() {
  const s = useS()
  const { ben, veri, t } = s
  const tr = useTarih()
  const benim = veri.raporlar.filter((r) => r.uye === ben!.id).sort((a, b) => b.tarih.localeCompare(a.tarih))
  return (
    <>
      <Ust baslik={t('Raporlarım')} alt={`${benim.length} rapor`}>
        <div className="sag"><ZetaSorDugme soru="Son haftalık raporlardan yapılan işleri ve açık kalanları özetle." /></div>
      </Ust>
      <div className="icerik">
        <div className="izgara" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <RaporFormu />
          <div className="blok">
            <h3>{t('Gönderdiğin raporlar')}</h3>
            {benim.length === 0 && <div className="bos">Henüz rapor yazmadın.</div>}
            {benim.map((r) => {
              const e = veri.etkinlikler.find((x) => x.id === r.calisma)
              return (
                <div key={r.id} className="satir" style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 6 }}>
                  <div className="etk" style={{ display: 'flex', gap: 6, alignItems: 'center' }}><I n="calendar" s={12} />{tr.kisa(r.tarih)} · {e ? `${tr.kisaGun(e.tarih)} ${e.baslik}` : 'Çalışma dışı'}</div>
                  <div className="secilebilir" style={{ fontSize: 13.5 }}>{r.metin}</div>
                  {r.ekler.length > 0 && <div className="etiket-satir">{r.ekler.map((x, i) => <EkKart key={i} e={x} liste={r.ekler} kimden={{ yukleyen: r.uye, tarih: r.tarih }} />)}</div>}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </>
  )
}
