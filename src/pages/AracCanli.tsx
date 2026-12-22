// Araç Modu, online: yalnız telemetri paketinde gerçekten gelen dört değeri gösterir (ortak/haberlesme/lora-telemetri.yaml).
// Pakette olmayan ölçümler (modül, motor sürücü, izolasyon) uydurulmaz. Örnek kokpit yalnız demo modunda açılır.
import { useEffect, useState } from 'react'
import * as L from 'lucide-react'
import { useS } from '../store'
import type { AracKurulum } from '../data/demo'
import { SICAK_KESME, SICAK_UYARI, tazelik, useSaat, useTelemetri } from '../telemetri'
import Arac3D from './Arac3D'
import { acikSurus, Cizgi, ondalik, once, sicakDurum, TAZE } from './PistGunu'

export default function AracCanli({ k }: { k: AracKurulum }) {
  const s = useS()
  const d = useTelemetri()
  const simdi = useSaat()
  const [cikis, setCikis] = useState(false)
  const kapat = () => { if (cikis) return; setCikis(true); setTimeout(() => s.katmanAc(null), 220) }
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape') kapat() }; addEventListener('keydown', f); return () => removeEventListener('keydown', f) }) // eslint-disable-line react-hooks/exhaustive-deps
  const taze = d.kaynak === 'yok' ? 'yok' : tazelik(d.son, simdi)
  // Eski değer canlıymış gibi durmasın: kesilince değer yerine çizgi görünür
  const p = taze === 'canli' || taze === 'gecikti' ? d.son : null
  const sicak = sicakDurum(p?.sicak)
  const batD = sicak === 'kesme' ? 'ariza' : sicak ? 'uyari' : 'iyi'
  const l = d.son ? d.gecmis.filter((x) => d.son!.t - x.t <= 5 * 60_000) : []
  const surus = acikSurus(s.veri.surusler)
  const arizalar = s.veri.testler.filter((t) => t.tur === 'ariza' && t.sonuc !== 'cozuldu')
  const satir = (ad: string, v: string) => <div className="am-deger"><span>{ad}</span><b>{v}</b></div>
  return (
    <div className={`am ${cikis ? 'am-cik' : ''}`}>
      <div className="am-ust">
        <div className="am-baslik"><span className="am-logo"><img src="/logo-k.png" alt="" /></span><div><b translate="no">{k.ad.toLocaleUpperCase('tr')}</b><span>Araç Modu</span></div></div>
        <span className={`am-cip canli ${taze === 'canli' ? '' : taze === 'kesildi' ? 'ariza' : 'uyari'}`}><i />{d.kaynak === 'yok' ? 'Telemetri bağlı değil' : TAZE[taze][0]}</span>
        {d.son && <span className="am-cip"><L.Timer size={14} /> Son paket {once(simdi - d.son.t)}</span>}
        {surus && <span className="am-cip"><L.Flag size={14} /> Tur {surus.turlar.length + 1} · <span translate="no">{s.uye(surus.pilot)?.ad.split(' ')[0]}</span></span>}
        <span className="am-bosluk" />
        <span className="am-cip izle"><L.Eye size={14} /> Sadece izleme</span>
        <button className="am-btn" onClick={() => { s.katmanAc(null); s.git({ sayfa: 'pist' }) }}><L.Gauge size={14} /> Pist Günü</button>
        {s.kaptan && <button className="am-btn" onClick={() => s.katmanAc('arac-ayar')}><L.Settings2 size={14} /> Ayarlar</button>}
        <button className="am-btn" onClick={kapat}><L.X size={15} /> Çık <kbd>Esc</kbd></button>
      </div>
      <div className="am-izgara">
        <section className="am-kart am-batarya">
          <h4><L.BatteryCharging size={15} /> Batarya {p?.sicak != null && <em className={batD}>{sicak === 'kesme' ? 'Kesme sınırı' : sicak ? 'Sıcak' : 'Normal'}</em>}</h4>
          <div className="am-degerler" style={{ flex: 'none' }}>
            {satir('Gerilim', `${ondalik(p?.gerilim, 1)} V`)}
            {satir('En sıcak hücre', `${ondalik(p?.sicak, 1)} °C`)}
            {satir('Kalan enerji', `${ondalik(p?.enerji)} Wh`)}
          </div>
          <div className="am-alt-baslik">Son 5 dakika <span>uyarı {SICAK_UYARI} °C, kesme {SICAK_KESME} °C</span></div>
          {d.son && (['sicak', 'gerilim', 'enerji'] as const).map((a) => <div key={a} style={{ marginBottom: 8 }}><div className="am-deger" style={{ marginBottom: 4 }}><span>{a === 'sicak' ? 'En sıcak hücre' : a === 'gerilim' ? 'Gerilim' : 'Kalan enerji'}</span></div><Cizgi l={l} alan={a} son={d.son!.t} renk="#5AA9FF" /></div>)}
          <p style={{ fontSize: 12, lineHeight: 1.5, color: '#8a94a8', margin: 'auto 0 0' }}>Modül, motor sürücü ve izolasyon ölçümleri telemetri paketinde olmadığı için burada gösterilmez.</p>
        </section>
        <section className="am-orta" style={{ gridColumn: 2, gridRow: '1 / span 2' }}>
          <Arac3D bolgeler={p ? [{ grup: 1, birim: 'elektronik', ad: 'Batarya', alt: `${ondalik(p.gerilim, 1)} V · ${ondalik(p.sicak, 1)} °C`, durum: batD, m: [-440, 465, 480] }] : []} />
          <div className="am-hiz">
            <div className="am-hiz-sayi"><b>{ondalik(p?.hiz)}</b><span>km/s</span></div>
            <div className="am-hiz-bar"><i style={{ width: `${Math.min(100, ((p?.hiz ?? 0) / Math.max(1, k.hizSinir)) * 100)}%` }} /></div>
            <div className="am-hiz-alt"><span>0</span><span>Azami {k.hizSinir} km/s</span></div>
          </div>
        </section>
        <section className="am-sag" style={{ gridColumn: 3, gridRow: '1 / span 2' }}>
          <div className="am-kart">
            <h4><L.TriangleAlert size={15} /> Açık arızalar <span className="am-not">{arizalar.length}</span></h4>
            {arizalar.slice(0, 8).map((a) => <div key={a.id} className="am-guv"><span translate="no" style={{ color: '#e8ecf4' }}>{a.baslik}</span><small translate="no">{a.altSistem}</small></div>)}
            {!arizalar.length && <div className="am-guv"><span>Açık arıza yok</span></div>}
          </div>
        </section>
      </div>
    </div>
  )
}
