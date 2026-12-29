// Kaptan Paneli araçları: haftalık özet ve toplantı notundan görev taslağı. İkisi de yapay zekâsız, cihazda çalışır.
import { useState } from 'react'
import { mezunMu, type BirimId, type Gorev } from './data/demo'
import { yeniId } from './hesap'
import { haftalikOzet, NOT_SINIR, nottanGorevler, type GorevTaslak } from './oneriler'
import { izinVar } from './roller'
import { useS } from './store'
import { I, kisiSecenek, Pencere, Secici, TarihSecici } from './ui'

export function HaftalikOzet({ kap }: { kap: BirimId | 'hepsi' }) {
  const s = useS()
  const [acik, setAcik] = useState(false)
  const bolumler = acik ? haftalikOzet(s.veri, kap, s.ana || izinVar(s.ben!, 'rapor')) : []
  const kopyala = () => {
    const metin = bolumler.map((b) => `${b.baslik}\n${b.satirlar.map((x) => `- ${x}`).join('\n')}`).join('\n\n')
    navigator.clipboard.writeText(metin).then(() => s.tost('Özet kopyalandı'), () => s.tost('Kopyalanamadı'))
  }
  return (
    <>
      <button type="button" className="btn ince kucuk" onClick={() => setAcik(true)}><I n="list-checks" s={13} /> Haftalık özet</button>
      {acik && (
        <Pencere kapat={() => setAcik(false)} genislik={560}>
          <h2 style={{ margin: '0 0 4px' }}>Haftalık özet</h2>
          <div className="etk" style={{ marginBottom: 14 }}>Son 7 gün, uygulamadaki kayıtlardan.</div>
          {bolumler.map((b) => (
            <div key={b.baslik} style={{ marginBottom: 12 }}>
              <b style={{ fontWeight: 550 }}>{b.baslik}</b>
              {b.satirlar.map((x, i) => <div key={i} className="secilebilir" style={{ fontSize: 13.5, padding: '2px 0' }}>{x}</div>)}
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button type="button" className="btn" onClick={kopyala}>Kopyala</button></div>
        </Pencere>
      )}
    </>
  )
}

export function NottanGorev() {
  const s = useS()
  const ben = s.ben!
  const [acik, setAcik] = useState(false)
  const [not, setNot] = useState('')
  const [taslak, setTaslak] = useState<GorevTaslak[] | null>(null)
  const kisiler = s.veri.uyeler.filter((u) => !u.ayrildi && !u.donduruldu && !mezunMu(u) && (s.ana || u.birim === ben.birim))
  const secili = (taslak ?? []).filter((t) => t.sec)
  const eksik = secili.filter((t) => !t.atanan || !t.baslik.trim()).length
  const degis = (i: number, p: Partial<GorevTaslak>) => setTaslak((l) => l!.map((t, j) => (j === i ? { ...t, ...p } : t)))
  const kapat = () => { setAcik(false); setNot(''); setTaslak(null) }
  const ver = () => {
    if (!secili.length || eksik) return
    const yeni: Gorev[] = secili.map((t) => ({ id: yeniId('gr'), baslik: t.baslik.trim(), atayan: ben.id, atanan: t.atanan!, son: t.son, durum: 'bekliyor' }))
    s.guncelle((v) => ({ ...v, gorevler: [...yeni, ...v.gorevler] }))
    s.kaydet('gorev', `Toplantı notundan ${yeni.length} görev verdi`, yeni.map((g) => g.baslik).join(', ').slice(0, 200))
    s.tost(`${yeni.length} görev verildi`)
    kapat()
  }
  return (
    <>
      <button type="button" className="btn ince kucuk" onClick={() => setAcik(true)}><I n="pencil" s={13} /> Toplantı notundan görev</button>
      {acik && (
        // Dışarı dokununca yazılan not kaybolmasın
        <Pencere kapat={() => { if (!not.trim()) kapat() }} genislik={600}>
          <h2 style={{ margin: '0 0 4px' }}>Toplantı notundan görev</h2>
          {!taslak ? (
            <>
              <div className="etk" style={{ marginBottom: 10 }}>Her satıra bir iş yaz. Adı ve tarihi ("12.01", "12 Ocak") yazarsan kendiliğinden seçilir. En çok {NOT_SINIR} satır.</div>
              <textarea className="alan" autoFocus style={{ minHeight: 180 }} value={not} onChange={(e) => setNot(e.target.value)} placeholder={'- Ömer motor sürücü testini 12.01 tarihine kadar bitirsin\n- Fren hortumu siparişi'} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
                <button type="button" className="btn ince" onClick={kapat}>Vazgeç</button>
                <button type="button" className="btn" disabled={!not.trim()} onClick={() => setTaslak(nottanGorevler(not, kisiler))}>Taslak çıkar</button>
              </div>
            </>
          ) : (
            <>
              <div className="etk" style={{ marginBottom: 10 }}>Kontrol et. "Görevleri ver" demeden hiçbir görev açılmaz.</div>
              {!taslak.length && <div className="bos">Notta görev olabilecek satır bulunamadı.</div>}
              {taslak.map((t, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 10 }}>
                  <input type="checkbox" checked={t.sec} onChange={(e) => degis(i, { sec: e.target.checked })} aria-label="Bu görevi ver" style={{ marginTop: 10 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <input className="alan" value={t.baslik} onChange={(e) => degis(i, { baslik: e.target.value })} aria-label="Görev başlığı" />
                    <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                      <Secici<string> kucuk genislik={220} deger={t.atanan ?? ''} degis={(x) => degis(i, { atanan: x || undefined, sec: true })} secenekler={[{ id: '', ad: 'Kişi seç' }, ...kisiSecenek(kisiler)]} />
                      <TarihSecici deger={t.son} degis={(son) => degis(i, { son })} />
                    </div>
                  </div>
                </div>
              ))}
              {eksik > 0 && <div className="etk" style={{ color: 'var(--ton-yazi)' }}>{eksik} seçili satırda kişi ya da başlık eksik.</div>}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
                <button type="button" className="btn ince" onClick={() => setTaslak(null)}>Nota dön</button>
                <button type="button" className="btn" disabled={!secili.length || eksik > 0} onClick={ver}>Görevleri ver ({secili.length})</button>
              </div>
            </>
          )}
        </Pencere>
      )}
    </>
  )
}
