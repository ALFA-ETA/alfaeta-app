// Excel'den sponsor listesi aktarma: dosya cihazda okunur, sonuç önce gösterilir, "Aktar" denmeden hiçbir şey yazılmaz.
import { useState } from 'react'
import { birim, mezunMu, type BirimId } from './data/demo'
import { tabloOku, type OkunanSayfa } from './excelOku'
import { yeniId } from './hesap'
import { sayfaSec, tabloyuCevir, type AktarSatir } from './sponsorAktar'
import { useS } from './store'
import { birimSecenek, I, Pencere, Secici } from './ui'

export function AktarPencere({ birimi, birimler, kapat }: { birimi: BirimId; /** Boşsa birim değişmez (üye yalnız kendi birimine ekler) */ birimler?: BirimId[]; kapat: () => void }) {
  const s = useS()
  const ben = s.ben!
  const [b, setB] = useState(birimi)
  const [tablo, setTablo] = useState<OkunanSayfa[]>()
  const [hata, setHata] = useState('')
  const uyeler = s.veri.uyeler.filter((u) => u.birim === b && !u.ayrildi && !u.donduruldu && !mezunMu(u))
  const satirlar = tablo && tabloyuCevir(sayfaSec(tablo, birim(b).kisa), b, ben, uyeler, s.veri.sponsorAdaylari ?? [])
  const al = satirlar?.filter((x) => !x.atla) ?? [], sorunlu = al.filter((x) => x.uyari.length), atlanan = satirlar?.filter((x) => x.atla) ?? []
  const sec = async (f?: File) => {
    if (!f) return
    setTablo(undefined); setHata('')
    if (f.size > 5e6) return setHata('Dosya 5 MB\'tan büyük.')
    const t = await tabloOku(f).catch(() => null)
    if (!t) return setHata('Dosya okunamadı. Excel\'de .xlsx olarak kaydedip tekrar dene.')
    setTablo(t)
  }
  const aktar = () => {
    const zaman = new Date().toISOString()
    s.guncelle((v) => ({ ...v, sponsorAdaylari: [...al.map((x) => ({ id: yeniId('sp'), ...x.aday, ekleyen: ben.id, zaman })), ...(v.sponsorAdaylari ?? [])] }))
    s.kaydet('uye', 'Excel\'den sponsor adayı aktardı', `${al.length} firma, ${birim(b).kisa}`); s.tost(`${al.length} firma eklendi`); kapat()
  }
  const liste = (l: AktarSatir[], yaz: (x: AktarSatir) => string) => <ul className="sp-aktar">{l.map((x, i) => <li key={i}><b translate="no">{x.aday.firma || '—'}</b> {yaz(x)}</li>)}</ul>
  return (
    <Pencere kapat={kapat} genislik={600}>
      <h2 style={{ marginBottom: 4 }}>Excel'den aktar</h2>
      <p className="etk" style={{ margin: '0 0 14px', fontSize: 13 }}>Birimin sponsor tablosunu seç. Sütun başlıklarından en az "Firma İsmi" olmalı. Aktarmadan önce sonucu görürsün.</p>
      {birimler && <div className="form-satir"><label>Birim</label><Secici<BirimId> genislik="100%" deger={b} degis={setB} secenekler={birimSecenek(birimler)} /></div>}
      <label className="btn ince" style={{ cursor: 'pointer' }}><I n="upload" s={14} /> {tablo ? 'Başka dosya seç' : 'Dosya seç'}<input type="file" accept=".xlsx" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void sec(f) }} /></label>
      {hata && <p role="alert">{hata}</p>}
      {satirlar === null && <p role="alert">Bu dosyada "Firma İsmi" sütunu bulunamadı.</p>}
      {satirlar && <div style={{ marginTop: 14, fontSize: 13.5 }}>
        <p style={{ margin: '0 0 10px' }}><b>{al.length} firma eklenecek.</b> İletişime geçen kişi tabloda yazıyorsa o üye, yoksa sen olursun.</p>
        {sorunlu.length > 0 && <details className="sm-giden" open><summary>{sorunlu.length} firmada eksik ya da hatalı bilgi var, yine de eklenir</summary>{liste(sorunlu, (x) => x.uyari.join(' · '))}</details>}
        {atlanan.length > 0 && <details className="sm-giden" open><summary>{atlanan.length} satır atlanacak</summary>{liste(atlanan, (x) => x.atla!)}</details>}
      </div>}
      <div style={{ display: 'flex', gap: 8, marginTop: 16, justifyContent: 'flex-end' }}>
        <button type="button" className="btn ince" onClick={kapat}>Vazgeç</button>
        <button type="button" className="btn" disabled={!al.length} onClick={aktar}>{al.length ? `${al.length} firmayı ekle` : 'Aktar'}</button>
      </div>
    </Pencere>
  )
}
