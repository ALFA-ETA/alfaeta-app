// Sponsor maillerinin uygulamadan gitmesi: takımın sponsor Gmail'ini bağlama ve gönderimi açıp kapatma (yalnız kaptanlar)
import { useEffect, useState } from 'react'
import { ONLINE, sb } from './online'
import { sponsorBetigi } from './sponsorBetik'
import { useS } from './store'
import { disAc, I, Pencere, useTarih } from './ui'

interface Durum { kurulu: boolean; son: string | null; bugun: number }

export function GonderimPencere({ kapat }: { kapat: () => void }) {
  const s = useS()
  const tr = useTarih()
  const acik = s.veri.sponsorGonderim?.yol === 'uygulama'
  const [d, setD] = useState<Durum>()
  const [hata, setHata] = useState('')
  const [emin, setEmin] = useState(false)
  const [kopya, setKopya] = useState(false)
  useEffect(() => {
    if (!sb) return
    const oku = () => void sb!.rpc('sponsor_posta_durum').then(({ data, error }) => (error ? setHata('Durum okunamadı. Sunucu kurulumu henüz yapılmamış olabilir.') : (setHata(''), setD(data as Durum))))
    oku()
    const z = setInterval(oku, 20000)
    return () => clearInterval(z)
  }, [])
  // Betik beş dakikada bir uğrar; yirmi dakika ses yoksa bağlantı kopmuştur
  const bagli = !!d?.son && Date.now() - Date.parse(d.son) < 20 * 60000
  const kopyala = async () => {
    if (d?.kurulu && !emin) return setEmin(true)
    // Safari panoya yalnız tıklama sürerken yazdırır, bu yüzden metin söz olarak verilir
    const kod = sb!.rpc('sponsor_posta_anahtar').then(({ data, error }) => { if (error || typeof data !== 'string') throw new Error(); return sponsorBetigi(import.meta.env.VITE_SUPABASE_URL!, import.meta.env.VITE_SUPABASE_ANON_KEY!, data) })
    try {
      if (typeof ClipboardItem !== 'undefined') await navigator.clipboard.write([new ClipboardItem({ 'text/plain': kod.then((t) => new Blob([t], { type: 'text/plain' })) })])
      else await navigator.clipboard.writeText(await kod)
      setKopya(true); setEmin(false); setD((x) => ({ bugun: 0, ...x, kurulu: true, son: null })); s.kaydet('uye', 'Sponsor gönderim kodunu yeniledi'); s.tost('Kod kopyalandı')
    } catch { s.tost('Kod kopyalanamadı, tekrar dene') }
  }
  const cevir = () => {
    s.guncelle((v) => ({ ...v, sponsorGonderim: { yol: acik ? 'outlook' : 'uygulama' } }))
    s.kaydet('uye', acik ? 'Uygulamadan sponsor maili göndermeyi kapattı' : 'Uygulamadan sponsor maili göndermeyi açtı'); s.tost(acik ? 'Kapatıldı, sıradaki mailler bekler' : 'Açıldı')
  }
  return (
    <Pencere kapat={kapat} genislik={560}>
      <h2 style={{ marginBottom: 4 }}>Gönderim</h2>
      <p className="etk" style={{ margin: '0 0 14px', fontSize: 13 }}>{acik ? 'Kaptan onaylayınca mail takımın sponsor Gmail\'inden kendiliğinden gider, cevaplar buraya düşer.' : 'Şu an kaptan onayladığı maili Outlook\'tan kendisi gönderiyor.'}</p>
      {!ONLINE ? <p>Demo sürümünde Gmail bağlanamaz.</p> : <>
        {hata && <p role="alert">{hata}</p>}
        {d && <div className={`not-kutu${bagli ? '' : ' uyari'}`} style={{ marginBottom: 14 }}><I n={bagli ? 'check' : 'mail'} s={15} /><span>{bagli ? `Gmail bağlı. Son 24 saatte ${d.bugun} mail gitti, sınır 20.` : d.son ? `Gmail'den ses yok. Son bağlantı ${tr.kisa(d.son.slice(0, 10))}. Betiği yeniden kur.` : 'Gmail henüz bağlı değil.'}</span></div>}
        {!bagli && <ol className="sp-kurulum">
          <li>Sponsor mailleri için ayrı bir Gmail aç ve ona giriş yap. Giriş kodlarını gönderen Gmail'i kullanma.</li>
          <li><button type="button" className="btn ince kucuk" disabled={!d} onClick={() => void kopyala()}>{emin ? 'Eski kod çalışmaz olur, yine de kopyala' : kopya ? 'Kopyalandı, yeniden kopyala' : 'Kodu kopyala'}</button></li>
          <li><button type="button" className="btn ince kucuk" onClick={() => void disAc('https://script.google.com/home/projects/create')}>Google Apps Script'i aç</button> Oradaki yazıyı sil, kodu yapıştır, kaydet.</li>
          <li>"kur" seçiliyken Çalıştır'a bas ve izin ver. Google "doğrulanmadı" derse Gelişmiş'ten devam et, betik senin.</li>
          <li>Bir dakika içinde burada "Gmail bağlı" yazar. Sonra gönderimi aç.</li>
        </ol>}
      </>}
      <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        {ONLINE && bagli && <button type="button" className="btn ince" onClick={() => void kopyala()}>{emin ? 'Eski kod çalışmaz olur, yine de kopyala' : 'Kodu yenile'}</button>}
        <button type="button" className="btn ince" onClick={kapat}>Kapat</button>
        {(acik || !ONLINE || bagli) && <button type="button" className="btn" onClick={cevir}>{acik ? 'Uygulamadan gönderimi kapat' : 'Uygulamadan gönderimi aç'}</button>}
      </div>
    </Pencere>
  )
}
