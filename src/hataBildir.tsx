// Uygulama içi hata bildirimi (29.12.2026). Kayıt hata_bildirimleri tablosuna gider (migration 0032); GitHub'a gitmez.
// Ekran görüntüsü, kişi göndermeden önce önizlemede görünür ve silinebilir. Yalnız kaptan ve ana listeyi görür.
import { useRef, useState } from 'react'
import { resimYukle } from './depo'
import { useS } from './store'
import { heicCevir } from './medya'
import { DepoImg, I, kucult, Pencere } from './ui'
import { yeniId } from './hesap'
import type { SayfaId } from './store'
import type { HataBildirimi } from './data/demo'

/** Bu cihazın ekranını bir kez okur ve küçültülmüş JPEG olarak döndürür. Tarayıcı ya da masaüstü izin sorar; desteklenmiyorsa null. */
export async function ekranAl(): Promise<string | null> {
  const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined
  if (!md?.getDisplayMedia) return null
  let akis: MediaStream | undefined
  try {
    akis = await md.getDisplayMedia({ video: true, audio: false })
    const video = document.createElement('video')
    video.muted = true; video.srcObject = akis
    await video.play()
    await new Promise<void>((bitti) => { video.onloadeddata = () => bitti(); if (video.readyState >= 2) bitti() })
    const oran = Math.min(1, 1280 / (video.videoWidth || 1280))
    const tuval = document.createElement('canvas')
    tuval.width = Math.round(video.videoWidth * oran); tuval.height = Math.round(video.videoHeight * oran)
    tuval.getContext('2d')?.drawImage(video, 0, 0, tuval.width, tuval.height)
    return tuval.toDataURL('image/jpeg', 0.7)
  } catch {
    return null   // izin verilmedi ya da bu ortam ekran okumayı desteklemiyor: dosya seçilebilir
  } finally {
    akis?.getTracks().forEach((t) => t.stop())
  }
}

const SAYFA_AD: Partial<Record<SayfaId, string>> = { bugun: 'Bugün', pit: 'Pit duvarı', gorevler: 'Görevler', raporlar: 'Raporlar', ttr: 'TTR', hazirlik: 'Teknik hazırlık', test: 'Test günlüğü', malzeme: 'Malzeme', takvim: 'Takvim', ekip: 'Ekip', kartlar: 'Üye kartları', arsiv: 'Arşiv', sezonlar: 'Sezonlar', kaptan: 'Kaptan Paneli', kanal: 'Kanal', sezon: 'Sezon' }

export function HataBildirPencere({ ilkEkran, sayfa, kapat }: { ilkEkran: string | null; sayfa: SayfaId; kapat: () => void }) {
  const s = useS()
  const [metin, setMetin] = useState('')
  const [ekran, setEkran] = useState<string | null>(ilkEkran)
  const [gonderiliyor, setGonderiliyor] = useState(false)
  const dosya = useRef<HTMLInputElement>(null)
  // Telefon ve birçok tarayıcıda ekran okuma yok: düğme gösterilmez, galeriden dosya seçilir
  const ekranYakalanabilir = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia
  const dosyaSec = async (secilen: File | undefined) => {
    if (!secilen) return
    const f = await heicCevir(secilen).then(kucult, () => null)
    if (!f?.type.startsWith('image/')) return s.tost('Bu dosya açılamadı, başka bir görsel seç')
    const okuyucu = new FileReader()
    okuyucu.onload = () => setEkran(typeof okuyucu.result === 'string' ? okuyucu.result : null)
    okuyucu.readAsDataURL(f)
  }
  const gonder = async () => {
    if (!s.ben || metin.trim().length < 5 || gonderiliyor) return
    setGonderiliyor(true)
    try {
      const ref = ekran ? await resimYukle(ekran, 'hata', `hata/${s.ben.id}`) : undefined
      const kayit: HataBildirimi = { id: yeniId('h'), yazar: s.ben.id, zaman: new Date().toISOString(), metin: metin.trim(), sayfa: SAYFA_AD[sayfa] ?? sayfa, surum: __SURUM__, ekran: ref }
      s.guncelle((v) => ({ ...v, hataBildirimleri: [kayit, ...(v.hataBildirimleri ?? [])] }))
      s.tost('Hata bildirimi gönderildi, teşekkürler')
      kapat()
    } catch (e) {
      s.tost(e instanceof Error ? `Gönderilemedi: ${e.message}` : 'Gönderilemedi')
    } finally { setGonderiliyor(false) }
  }
  return (
    <Pencere kapat={kapat} genislik={520}>
      <h3 style={{ margin: '0 0 4px' }}>Hata bildir</h3>
      <div className="etk" style={{ marginBottom: 12 }}>Ne oldu, ne bekliyordun? Sürüm ({__SURUM__}) ve açık sayfa kendiliğinden eklenir. Yalnız takımın kaptanları görür.</div>
      <textarea className="alan" rows={4} maxLength={4000} value={metin} onChange={(e) => setMetin(e.target.value)} placeholder="Örnek: Rapor kaydedince sayfa boş kalıyor" style={{ width: '100%', boxSizing: 'border-box' }} />
      <div style={{ margin: '12px 0' }}>
        {ekran ? (
          <div>
            <DepoImg src={ekran} alt="Ekran görüntüsü önizlemesi" style={{ display: 'block', maxWidth: '100%', maxHeight: '38vh', borderRadius: 8, border: '1px solid var(--cizgi)' }} />
            <div className="etk" style={{ marginTop: 6, fontSize: 12 }}>Ekran görüntüsü gönderilecek. Üstünde kişisel bilgi varsa kaldır.</div>
            <button type="button" className="btn ince kucuk" style={{ marginTop: 6 }} onClick={() => setEkran(null)}><I n="x" s={12} /> Görüntüyü kaldır</button>
          </div>
        ) : (
          <div className="satir" style={{ gap: 8, flexWrap: 'wrap' }}>
            <span className="etk" style={{ flex: 1 }}>Ekran görüntüsü yok.</span>
            <button type="button" className="btn ince kucuk" onClick={() => dosya.current?.click()}><I n="image" s={12} /> Dosyadan seç</button>
            {ekranYakalanabilir && <button type="button" className="btn ince kucuk" onClick={() => void ekranAl().then((v) => v && setEkran(v))}><I n="eye" s={12} /> Ekranı yakala</button>}
            <input ref={dosya} type="file" accept="image/*" hidden onChange={(e) => void dosyaSec(e.target.files?.[0])} />
          </div>
        )}
      </div>
      <div className="sag" style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button type="button" className="btn ince" onClick={kapat}>Vazgeç</button>
        <button type="button" className="btn" disabled={metin.trim().length < 5 || gonderiliyor} onClick={() => void gonder()}>{gonderiliyor ? 'Gönderiliyor…' : 'Gönder'}</button>
      </div>
    </Pencere>
  )
}
