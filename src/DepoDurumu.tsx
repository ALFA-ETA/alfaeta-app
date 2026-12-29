// Kaptan için depo doluluğu (0034 depo_durumu). Yalnız kaptanlara gösterilir; demoda ya da sınır okunamazsa gizli kalır.
import { useEffect, useState } from 'react'
import { boyutYazi } from './dosyaOku'
import { depoDurumu, ONLINE, type DepoDurumu as Durum } from './online'

export function DepoDurumuKarti() {
  const [d, setD] = useState<Durum | null>(null)
  const [yuklendi, setYuklendi] = useState(false)
  useEffect(() => {
    if (!ONLINE) return
    let iptal = false
    void depoDurumu().then((v) => { if (!iptal) { setD(v); setYuklendi(true) } })
    return () => { iptal = true }
  }, [])
  if (!ONLINE || !yuklendi || !d) return null
  const satir = (ad: string, kullanilan: number, sinir: number) => {
    const oran = Math.min(100, (kullanilan / sinir) * 100)
    const uyari = oran >= 80
    return (
      <div style={{ flex: 1, minWidth: 220 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
          <span>{ad}</span>
          <span className="etk">{boyutYazi(kullanilan)} / {boyutYazi(sinir)} · %{Math.round(oran)}</span>
        </div>
        <div style={{ height: 6, borderRadius: 3, background: 'var(--cizgi)', overflow: 'hidden' }}>
          <div style={{ width: `${oran}%`, height: '100%', background: uyari ? '#F97316' : 'var(--yazi)', opacity: uyari ? 1 : 0.55 }} />
        </div>
      </div>
    )
  }
  return (
    <div className="blok" style={{ display: "flex", gap: 18, flexWrap: "wrap", alignItems: "center", padding: "10px 14px", marginBottom: 12 }}>
      <span className="etk" style={{ alignSelf: 'center' }}>Depo (ücretsiz sınır)</span>
      {satir('Veritabanı', d.veritabani, d.veritabaniSiniri)}
      {satir('Dosyalar', d.dosya, d.dosyaSiniri)}
    </div>
  )
}
