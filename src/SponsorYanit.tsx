// Firmadan gelen cevap: kaptan okul kutusundaki cevabı ekler, iletişime geçen üye yanıtını yazar, kaptan aynı yazışmada gönderir.
import { useState } from 'react'
import { bugunStr, type SponsorAday, type SponsorYazi } from './data/demo'
import { yeniId } from './hesap'
import { acikGonderim, acikYanit, mailImza, OUTLOOK_KUTU, sponsorOnayci, sponsorYazilari, TAKIM_MAILI, yanitUygulamadan } from './sponsor'
import { kalipAl, kalipDoldur } from './sponsorKalip'
import { useS } from './store'
import { disAc, I, Pencere, useTarih } from './ui'
import ZetaMail from './ZetaMail'

/** Uzun yazışmada en son mesaj görünsün (sabit fonksiyon: yalnız pencere açılınca çalışır) */
const sonaIn = (e: HTMLDivElement | null) => { if (e) e.scrollTop = e.scrollHeight }

export function CevapPencere({ a, kapat }: { a: SponsorAday; kapat: () => void }) {
  const s = useS()
  const ben = s.ben!, uye = s.uye(a.sorumlu)
  const [metin, setMetin] = useState('')
  const kaydet = () => {
    if (!metin.trim()) return s.tost('Firmanın cevabını yapıştır')
    s.guncelle((v) => ({
      ...v,
      sponsorYazilari: [...(v.sponsorYazilari ?? []), { id: yeniId('sy'), aday: a.id, tur: 'gelen', metin: metin.trim(), kisi: ben.id, zaman: new Date().toISOString() }],
      // Cevap gelince hatırlatma ve varsa hatırlatma taslağı düşer
      sponsorAdaylari: v.sponsorAdaylari!.map((x) => (x.id === a.id ? { ...x, durum: x.durum === 'oldu' ? 'oldu' : 'gorusuluyor', temas: bugunStr(), mail: undefined } : x)),
    }))
    s.kaydet('uye', 'Sponsor cevabını ekledi', a.firma)
    s.tost(a.sorumlu === ben.id ? 'Cevap kaydedildi' : 'Cevap kaydedildi, üyeye bildirildi'); kapat()
  }
  return (
    <Pencere kapat={kapat} genislik={560}>
      <h2 style={{ marginBottom: 4 }}>Cevap geldi: <span translate="no">{a.firma}</span></h2>
      <p className="etk" style={{ margin: '0 0 14px', fontSize: 13 }}>Cevabı yalnız kaptanlar ve <span translate="no">{uye?.ad ?? 'iletişime geçen üye'}</span> görür.</p>
      <div className="form-satir"><label htmlFor="sc-metin">Firmanın yazdığı</label><textarea id="sc-metin" className="alan sm-metin" autoFocus maxLength={8000} value={metin} onChange={(e) => setMetin(e.target.value)} placeholder="Cevabı okul kutusundan kopyalayıp yapıştır. Alttaki eski yazışmayı ekleme." /></div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><button type="button" className="btn ince" onClick={kapat}>Vazgeç</button><button type="button" className="btn" onClick={kaydet}>Kaydet</button></div>
    </Pencere>
  )
}

export function YanitPencere({ a, kapat }: { a: SponsorAday; kapat: () => void }) {
  const s = useS()
  const ben = s.ben!, onayci = sponsorOnayci(ben)
  const tr = useTarih()
  const yazilar = sponsorYazilari(s.veri, a, ben), taslak = acikYanit(yazilar), gelen = yazilar.filter((y) => y.tur === 'gelen').at(-1)
  const [ilk] = useState(() => taslak?.metin ?? (yazilar.at(-1)?.tur === 'gelen' ? kalipDoldur(kalipAl(s.veri, 'yanit'), a, s.veri, { istek: a.istek ?? '', kullanim: a.kullanim ?? '', neden: a.neden ?? '' }).metin : ''))
  const [metin, setMetin] = useState(ilk)
  const [acildi, setAcildi] = useState(false)
  const [iade, setIade] = useState<string>()
  const onayda = taslak?.durum === 'onayda'
  const imza = mailImza(a, s.veri), tam = `${metin.trim()}\n\n${imza}`
  const yaz = (p: Partial<SponsorYazi>) => s.guncelle((v) => {
    const l = v.sponsorYazilari ?? [], var_ = acikYanit(l.filter((y) => y.aday === a.id))
    return { ...v, sponsorYazilari: var_ ? l.map((y) => (y.id === var_.id ? { ...y, metin: metin.trim(), ...p } : y))
      : [...l, { id: yeniId('sy'), aday: a.id, tur: 'giden', durum: 'taslak', metin: metin.trim(), kisi: ben.id, zaman: new Date().toISOString(), ...p }] }
  })
  const eksik = () => (metin.trim().length < 10 ? 'Yanıtını yaz' : /\[[^\]\n]*\]/.test(metin) ? 'Köşeli parantezli yerleri doldur' : '')
  const sakla = (durum: 'taslak' | 'onayda') => {
    if (durum === 'onayda' ? eksik() : !metin.trim()) return s.tost(eksik() || 'Yanıtını yaz')
    yaz(durum === 'onayda' ? { durum, iade: undefined } : { durum })
    if (durum === 'onayda') s.kaydet('uye', 'Sponsor mailini onaya gönderdi', a.firma)
    s.tost(durum === 'onayda' ? 'Onaya gönderildi' : 'Taslak kaydedildi'); kapat()
  }
  const birak = () => (!onayda && !acildi && metin.trim() && metin.trim() !== ilk.trim() ? sakla('taslak') : kapat())
  const ac = () => {
    if (eksik()) return s.tost(eksik())
    setAcildi(true)
    // Önce kopyala, sonra aç: Outlook öne gelince tarayıcı panoya yazmaya izin vermez
    void navigator.clipboard.writeText(tam).then(() => s.tost('Yanıt kopyalandı'), () => s.tost('Kopyalanamadı')).then(() => disAc(OUTLOOK_KUTU))
  }
  const otomatik = yanitUygulamadan(s.veri, a), sirada = acikGonderim(s.veri, a)
  const siraya = () => {
    if (eksik()) return s.tost(eksik())
    const m = metin.trim(), zaman = new Date().toISOString(), id = taslak?.id ?? yeniId('sy')
    s.guncelle((v) => ({
      ...v,
      sponsorYazilari: taslak ? v.sponsorYazilari!.map((y) => (y.id === id ? { ...y, metin: m, durum: 'onayda', iade: undefined } : y)) : [...(v.sponsorYazilari ?? []), { id, aday: a.id, tur: 'giden', durum: 'onayda', metin: m, kisi: ben.id, zaman }],
      sponsorGonderimleri: [...v.sponsorGonderimleri!.filter((g) => !(g.aday === a.id && g.durum === 'hata')), { id: yeniId('sg'), aday: a.id, tur: 'yanit', yazi: id, kime: a.eposta ?? '', konu: '', metin: m, imza, kisi: ben.id, zaman, durum: 'bekliyor' }],
    }))
    s.kaydet('uye', 'Sponsor yanıtını onayladı', a.firma); s.tost('Onaylandı, birkaç dakika içinde gider'); kapat()
  }
  const gonderdim = () => {
    yaz({ durum: 'gonderildi', iade: undefined, zaman: new Date().toISOString() })
    s.guncelle((v) => ({ ...v, sponsorAdaylari: v.sponsorAdaylari!.map((x) => (x.id === a.id ? { ...x, temas: bugunStr() } : x)) }))
    s.kaydet('uye', 'Sponsora yanıt gönderdi', a.firma); s.tost('Gönderildi olarak işaretlendi'); kapat()
  }
  const geri = () => {
    if (!iade?.trim()) return s.tost('Neyin düzelmesi gerektiğini yaz')
    yaz({ durum: 'taslak', iade: { kisi: ben.id, metin: iade.trim(), zaman: new Date().toISOString() } }); s.tost('Geri gönderildi'); kapat()
  }
  return (
    <Pencere kapat={birak} genislik={940} sinif="sm-pencere">
      <h2 style={{ marginBottom: 2 }}>Yazışma: <span translate="no">{a.firma}</span></h2>
      <div className="etk" style={{ marginBottom: 14, fontSize: 13 }}>Yalnız kaptanlar ve iletişime geçen üye görür.</div>
      <div className="sm-yazisma" ref={sonaIn}>
        {a.gonderimler?.map((g, i) => <div key={i} className="biz"><b>{s.uye(a.sorumlu)?.ad ?? 'Takım'} · {tr.kisa(g.tarih)}</b><p className="secilebilir" translate="no">{g.metin}</p></div>)}
        {yazilar.filter((y) => y !== taslak).map((y) => <div key={y.id} className={y.tur === 'giden' ? 'biz' : ''}><b><span translate="no">{y.tur === 'gelen' ? a.firma : s.uye(y.kisi)?.ad ?? 'Takım'}</span> · {tr.kisa(y.zaman.slice(0, 10))}</b><p className="secilebilir" translate="no">{y.metin}</p></div>)}
      </div>
      {taslak?.iade && <div className="not-kutu uyari" style={{ marginBottom: 12 }}><I n="reply" s={15} /><span>{s.uye(taslak.iade.kisi)?.ad ?? 'Kaptan'} geri gönderdi: {taslak.iade.metin}</span></div>}
      {sirada && <div className="not-kutu uyari" style={{ marginBottom: 12 }}><I n="mail" s={15} /><span>{sirada.durum === 'hata' ? `Yanıt gönderilemedi: ${sirada.hata}` : 'Yanıt gönderiliyor.'}</span></div>}
      <div className="sm-govde">
        <div>
          <div className="form-satir"><label htmlFor="sy-metin">Yanıtın</label><textarea id="sy-metin" className="alan sm-metin" maxLength={4000} value={metin} onChange={(e) => setMetin(e.target.value)} placeholder="Teşekkür et, sorularını tek tek cevapla, sıradaki adımı yaz." /></div>
          <div className="sm-imza" translate="no">{imza}</div>
        </div>
        <ZetaMail a={a} cevap={gelen?.metin} konu="" metin={metin} setKonu={() => {}} setMetin={setMetin} />
      </div>
      {acildi && <div className="not-kutu" style={{ marginTop: 12 }}><I n="mail" s={15} /><span>{TAKIM_MAILI} kutusunda firmanın mailini aç, "Yanıtla"ya bas ve kopyalanan metni yapıştır. Gönderince buradan "Gönderdim"e bas.</span></div>}
      {iade !== undefined && <div className="form-satir" style={{ marginTop: 12 }}><label htmlFor="sy-iade">Neyi düzeltsin?</label><input id="sy-iade" className="alan" autoFocus maxLength={300} value={iade} onChange={(e) => setIade(e.target.value)} /></div>}
      <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
        {onayci && onayda && <button type="button" className="btn ince" onClick={() => (iade === undefined ? setIade('') : geri())}>{iade === undefined ? 'Geri gönder' : 'Notla geri gönder'}</button>}
        <span style={{ marginLeft: 'auto' }} />
        {!onayda && <button type="button" className="btn ince" onClick={() => sakla('taslak')}>Taslağı kaydet</button>}
        {!onayci ? <button type="button" className="btn" onClick={() => sakla('onayda')}>Onaya gönder</button>
          : otomatik ? <button type="button" className="btn" disabled={!!sirada && sirada.durum !== 'hata'} onClick={siraya}>Onayla ve gönder</button>
          : <><button type="button" className={acildi ? 'btn ince' : 'btn'} onClick={ac}>{onayda ? "Onayla ve Outlook'ta aç" : "Kopyala ve Outlook'u aç"}</button>{acildi && <button type="button" className="btn" onClick={gonderdim}>Gönderdim</button>}</>}
      </div>
    </Pencere>
  )
}
