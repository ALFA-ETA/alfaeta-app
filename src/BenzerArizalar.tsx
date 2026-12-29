import type { BirimId } from './data/demo'
import { benzerArizalar } from './oneriler'
import { useS } from './store'

/** Yazılan ya da açık olan arızaya benzeyen eski kayıtlar ve çözümleri */
export default function BenzerArizalar({ metin, birim, haric, ac }: { metin: string; birim?: BirimId; haric?: string; ac?: (id: string) => void }) {
  const s = useS()
  const l = benzerArizalar(s.veri.testler, metin, birim, haric)
  if (!l.length) return null
  return (
    <div style={{ margin: '4px 0 12px' }}>
      <div className="etk" style={{ fontWeight: 600, marginBottom: 4 }}>BENZER ESKİ ARIZALAR</div>
      {l.map((t) => {
        const ic = (
          <>
            <b style={{ fontWeight: 550 }}>{t.baslik}</b>
            <div className="etk" style={{ fontSize: 12.5 }}>{t.tarih.split('-').reverse().join('.')} · {t.cozum ? `Çözüm: ${t.cozum}` : t.sonuc === 'cozuldu' ? 'Çözüldü, çözüm yazılmamış' : 'Henüz çözülmedi'}</div>
          </>
        )
        return ac
          ? <button key={t.id} type="button" className="satir" style={{ width: '100%', textAlign: 'left', display: 'block' }} onClick={() => ac(t.id)}>{ic}</button>
          : <div key={t.id} className="satir" style={{ display: 'block' }}>{ic}</div>
      })}
    </div>
  )
}
