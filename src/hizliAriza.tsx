// Hızlı arıza kaydı: fotoğraf çek, bir cümle yaz, kaydet. Kayıt `eksik` işaretiyle açılır;
// alt sistem, belirtiler gibi ayrıntılar sonra Test Günlüğü formunda tamamlanır.
import { useEffect, useRef, useState } from 'react'
import BenzerArizalar from './BenzerArizalar'
import { bugunStr, type BirimId, type Ek, type Test } from './data/demo'
import { yeniId } from './hesap'
import { useS } from './store'
import { Anahtar, ekleriYukle, I, Pencere, Sekme } from './ui'

const BIRIMLER: [BirimId, string][] = [['elektronik', 'Elektronik'], ['mekanik', 'Mekanik'], ['kompozit', 'Kompozit']]
const BASLIK_SINIR = 90
/** ek: yüklemesi biten fotoğrafın kaydı; bağlantı koparsa tekrar denemede yeniden yüklenmez */
interface Foto { id: string; dosya: File; url: string; ek?: Ek }

/** Uzun cümle listede taşmasın: başlık kelime sınırından kısalır, cümlenin tamamı "Ne oldu?" alanında durur */
function basligaBol(cumle: string): { baslik: string; amac: string } {
  if (cumle.length <= BASLIK_SINIR) return { baslik: cumle, amac: '' }
  const kisa = cumle.slice(0, BASLIK_SINIR)
  const bosluk = kisa.lastIndexOf(' ')
  return { baslik: `${kisa.slice(0, bosluk > 40 ? bosluk : BASLIK_SINIR)}…`, amac: cumle }
}

export default function HizliAriza({ kapat, kaydedildi }: { kapat: () => void; kaydedildi?: (id: string) => void }) {
  const s = useS()
  const ben = s.ben!
  const [cumle, setCumle] = useState('')
  const [fotolar, setFotolar] = useState<Foto[]>([])
  // Genel ve sosyal medya üyelerinin arıza birimi belli değildir, kendileri seçer
  const [birim, setBirim] = useState<BirimId | undefined>(BIRIMLER.some(([b]) => b === ben.birim) ? ben.birim : undefined)
  const [kritik, setKritik] = useState(false)
  const [suruyor, setSuruyor] = useState(false)
  const [yuklenemedi, setYuklenemedi] = useState(false)
  const [cikis, setCikis] = useState(false)
  const adresler = useRef<string[]>([])
  useEffect(() => () => adresler.current.forEach((u) => URL.revokeObjectURL(u)), [])

  const fotoEkle = (dosyalar: File[]) => {
    const yeni = dosyalar.map((dosya) => { const url = URL.createObjectURL(dosya); adresler.current.push(url); return { id: yeniId('f'), dosya, url } })
    setFotolar((l) => [...l, ...yeni]); setYuklenemedi(false)
  }
  const kaydiYaz = (ekler: Ek[]) => {
    const n = new Date()
    const saat = `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`
    const t: Test = {
      id: yeniId('ts'), tarih: bugunStr(), saat, ...basligaBol(cumle.trim().replace(/\s+/g, ' ')), altSistem: '', birim: birim!, tur: 'ariza', sonuc: 'acik',
      yapanlar: [ben.id], olcumler: [], ekler, onem: kritik ? 'kritik' : undefined, eksik: true,
      gecmis: [{ zaman: `${bugunStr()}T${saat}`, kisi: ben.id, metin: 'arızayı bildirdi', durum: 'acik' }],
    }
    s.guncelle((v) => ({ ...v, testler: [t, ...v.testler] }))
    s.kaydet('test', `Arıza bildirdi: ${t.baslik}`, kritik ? 'Kritik · güvenlik' : undefined)
    s.tost(kritik ? 'Kritik arıza kaydedildi' : 'Arıza kaydedildi')
    kaydedildi?.(t.id); kapat()
  }
  const kaydet = async () => {
    if (suruyor || !cumle.trim() || !birim) return
    setSuruyor(true); setYuklenemedi(false)
    const l = [...fotolar]
    for (let i = 0; i < l.length; i++) if (!l[i].ek) l[i] = { ...l[i], ek: (await ekleriYukle([l[i].dosya], 'test', () => {}, s.ben!.id))[0] }
    setSuruyor(false); setFotolar(l)
    if (l.some((f) => !f.ek)) setYuklenemedi(true)
    else kaydiYaz(l.map((f) => f.ek!))
  }
  // Pencerenin dışına yanlışlıkla dokununca çekilen fotoğraf ve yazı kaybolmasın
  const kapatIste = () => { if (suruyor) return; if (cumle.trim() || fotolar.length) setCikis(true); else kapat() }

  const girdi = (kamera: boolean) => (
    <input type="file" accept="image/*" multiple={!kamera} capture={kamera ? 'environment' : undefined} disabled={suruyor}
      onChange={(e) => { const d = [...(e.target.files ?? [])]; e.target.value = ''; if (d.length) fotoEkle(d) }} />
  )
  return (
    <Pencere kapat={kapatIste} genislik={460}>
      <h2>Arıza bildir</h2>
      <div className="etk" style={{ marginBottom: 14 }}>Ayrıntıları sonra tamamlayabilirsin.</div>
      <div className="ha-foto-dugmeler">
        <label className="btn ince ha-kamera"><I n="camera" s={18} /> Fotoğraf çek{girdi(true)}</label>
        <label className="btn ince"><I n="images" s={18} /> <span>Fotoğraf seç</span>{girdi(false)}</label>
      </div>
      {fotolar.length > 0 && (
        <div className="ha-fotolar">
          {fotolar.map((f) => (
            <div key={f.id}><img src={f.url} alt="" /><button type="button" aria-label="Fotoğrafı kaldır" disabled={suruyor} onClick={() => { setFotolar((l) => l.filter((x) => x.id !== f.id)); setYuklenemedi(false) }}><I n="x" s={14} /></button></div>
          ))}
        </div>
      )}
      <div className="form-satir">
        <label htmlFor="ha-cumle">Ne oldu?</label>
        <textarea id="ha-cumle" className="alan ha-cumle" rows={2} maxLength={400} placeholder="Ör. Sol ön fren hortumu sızdırıyor" value={cumle} disabled={suruyor} onChange={(e) => setCumle(e.target.value)} />
      </div>
      <BenzerArizalar metin={cumle} birim={birim} />
      <div className="form-satir ha-birim"><label>Birim</label><Sekme<BirimId | ''> secenek={BIRIMLER} deger={birim ?? ''} degis={(b) => { if (b) setBirim(b) }} /></div>
      <div className="ha-kritik"><div><b>Kritik arıza</b><div className="etk">Güvenlik riski var, araç kullanılmamalı</div></div><Anahtar acik={kritik} degis={setKritik} /></div>
      {yuklenemedi && !cikis && <div className="ha-uyari" role="alert">Fotoğraf yüklenemedi. Bağlantını kontrol edip tekrar dene ya da fotoğrafsız kaydet.</div>}
      {cikis ? (
        <>
          <div className="ha-uyari" role="alert">Kaydetmeden çıkarsan yazdıkların ve fotoğrafların silinir.</div>
          <div className="ha-alt"><button type="button" className="btn kirmizi-cizgi" onClick={kapat}>Kaydetmeden çık</button><button type="button" className="btn" onClick={() => setCikis(false)}>Devam et</button></div>
        </>
      ) : (
        <div className="ha-alt">
          {yuklenemedi && <button type="button" className="btn ince" onClick={() => kaydiYaz(fotolar.flatMap((f) => (f.ek ? [f.ek] : [])))}>Fotoğrafsız kaydet</button>}
          <button type="button" className="btn" disabled={suruyor || !cumle.trim() || !birim} onClick={() => void kaydet()}>{suruyor ? 'Kaydediliyor…' : yuklenemedi ? 'Tekrar dene' : 'Kaydet'}</button>
        </div>
      )}
    </Pencere>
  )
}
