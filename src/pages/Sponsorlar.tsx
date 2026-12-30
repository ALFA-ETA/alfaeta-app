// Sponsor adayları (23.12.2026): her birimin kendi listesi (herkes hepsini görür), mail hazırlama, onay ve takımın okul adresinden gönderim.
// Uygulama maili kendisi göndermez: onaylayan kişi Outlook'ta takım hesabından gönderir, sonra burada işaretler.
import { useState } from 'react'
import { birim, bugunStr, mezunMu, type BirimId, type SponsorAday } from '../data/demo'
import { dosyaIzni } from '../depo'
import { yeniId } from '../hesap'
import { acikGonderim, acikYanit, firmaAnahtari, mailDenetle, mailGecerli, mailImza, mailYazilir, outlookAdresi, sonGonderim, SPONSOR_DURUM, tanitimEki, sponsorAsama, sponsorDuzenler, sponsorOnayci, sponsorYazilari, TAKIM_MAILI, uygulamadanGider } from '../sponsor'
import { BOSLUK, BoslukluMetin } from '../BoslukluMetin'
import { alanParcasi, ilkKalip, kalipAl, kalipAlanlari, kalipDoldur, nedenSorunu, type KalipAlan } from '../sponsorKalip'
import { KalipPencere } from '../SponsorKalipPencere'
import { AktarPencere } from '../SponsorAktarPencere'
import { GonderimPencere } from '../SponsorGonderimPencere'
import { CevapPencere, YanitPencere } from '../SponsorYanit'
import { useS } from '../store'
import { birimSecenek, disAc, EkKart, I, kisiSecenek, Pencere, Rozet, Secici, Sekme, TarihSecici, useTarih, Ust } from '../ui'
import ZetaMail from '../ZetaMail'

// Sosyal medya ekibi sponsor aramaz (Enes, 23.12): listesi yoktur, diğer listeleri yalnız okur
const BIRIMLER: BirimId[] = ['genel', 'elektronik', 'mekanik', 'kompozit']
const DURUMLAR: { id: SponsorAday['durum']; ad: string }[] = [{ id: 'yazilacak', ad: 'Yazılacak' }, { id: 'yazildi', ad: 'Cevap bekleniyor' }, { id: 'gorusuluyor', ad: 'Görüşülüyor' }, { id: 'oldu', ad: 'Sponsor oldu' }, { id: 'olmadi', ad: 'Olmadı' }]
const temizWeb = (w?: string) => { const x = w?.trim(); return x ? (/^https?:\/\//i.test(x) ? x : `https://${x}`) : undefined }

const ORNEK: Record<KalipAlan, string> = { istek: 'Ör. 20 metre silikon kablo', kullanim: 'Ör. batarya ile motor sürücü arasındaki hat', neden: 'Ör. bu kabloyu kendiniz üretiyorsunuz' }

/** Kaydı en güncel hâlinin üstüne yazar: pencere açıkken başkasının yaptığı değişiklik kaybolmaz */
function useDegistir() {
  const s = useS()
  return (id: string, f: (a: SponsorAday) => Partial<SponsorAday>) => s.guncelle((v) => ({ ...v, sponsorAdaylari: (v.sponsorAdaylari ?? []).map((a) => (a.id === id ? { ...a, ...f(a) } : a)) }))
}

type Acik = { tur: 'firma' | 'mail' | 'cevap' | 'yanit' | 'kalip' | 'aktar' | 'gonderim'; id?: string }

function FirmaPencere({ a, birimi, ac, kapat }: { a?: SponsorAday; birimi: BirimId; ac: (tur: Acik['tur']) => void; kapat: () => void }) {
  const s = useS()
  const ben = s.ben!, onayci = sponsorOnayci(ben)
  const degistir = useDegistir()
  const tr = useTarih()
  // boş alanlar kayıtta undefined durur; yayılınca '' varsayılanını ezmesin
  const [f, setF] = useState({ firma: '', birim: birimi, sorumlu: ben.id, durum: 'yazilacak' as SponsorAday['durum'], destek: '', temas: '', ilgili: '', eposta: '', telefon: '', web: '', istek: '', kullanim: '', neden: '', not: '', ...(a && (JSON.parse(JSON.stringify(a)) as SponsorAday)) })
  const [cikar, setCikar] = useState(false)
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))
  const duzenler = !a || sponsorDuzenler(a, ben)
  const kisiler = s.veri.uyeler.filter((u) => u.id === f.sorumlu || (!u.ayrildi && !u.donduruldu && !mezunMu(u) && (u.birim === f.birim || u.id === ben.id)))
  const ayni = firmaAnahtari(f.firma) ? s.veri.sponsorAdaylari!.find((x) => x.id !== a?.id && firmaAnahtari(x.firma) === firmaAnahtari(f.firma)) : undefined
  const kaydet = () => {
    const firma = f.firma.trim(), eposta = f.eposta.trim()
    if (!firma) return s.tost('Firma adını yaz')
    if (ayni) return s.tost('Bu firma listede zaten var')
    if (eposta && !mailGecerli(eposta)) return s.tost('Mail adresini kontrol et')
    if (f.temas > bugunStr()) return s.tost('İletişime geçme tarihi ileride olamaz')
    const alanlar = { firma, destek: f.destek.trim() || undefined, temas: f.temas || undefined, birim: f.birim, sorumlu: f.sorumlu, durum: f.durum, ilgili: f.ilgili.trim() || undefined, eposta: eposta || undefined, telefon: f.telefon.trim() || undefined, web: temizWeb(f.web), istek: f.istek.trim() || undefined, kullanim: f.kullanim.trim() || undefined, neden: f.neden.trim() || undefined, not: f.not.trim() || undefined }
    if (a) degistir(a.id, () => alanlar)
    else s.guncelle((v) => ({ ...v, sponsorAdaylari: [{ id: yeniId('sp'), ...alanlar, ekleyen: ben.id, zaman: new Date().toISOString() }, ...(v.sponsorAdaylari ?? [])] }))
    s.kaydet('uye', a ? 'Sponsor adayını güncelledi' : 'Sponsor adayı ekledi', firma)
    s.tost(a ? 'Kaydedildi' : 'Firma listeye eklendi')
    kapat()
  }
  return (
    <Pencere kapat={kapat} genislik={560}>
      <form onSubmit={(e) => { e.preventDefault(); if (duzenler) kaydet() }}>
        <h2 style={{ marginBottom: 14 }}>{a ? <span translate="no">{a.firma}</span> : 'Firma ekle'}</h2>
        <fieldset disabled={!duzenler} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <div className="form-satir"><label htmlFor="sp-firma">Firma adı</label><input id="sp-firma" className="alan" autoFocus={!a} maxLength={120} value={f.firma} onChange={(e) => set({ firma: e.target.value })} />
            {ayni && <span className="sm-kontrol">Bu firma listede var: {birim(ayni.birim).kisa}, {s.uye(ayni.sorumlu)?.ad ?? 'eski üye'} ilgileniyor.</span>}</div>
          <div className="yan-yana">
            <div className="form-satir"><label>Birim</label><Secici<BirimId> genislik="100%" disabled={!duzenler || !onayci} deger={f.birim} degis={(b) => set({ birim: b })} secenekler={birimSecenek(BIRIMLER)} /></div>
            <div className="form-satir"><label>İletişime geçen</label><Secici<string> ara genislik="100%" disabled={!duzenler || (a?.durum === 'gorusuluyor' && !onayci && a.sorumlu !== ben.id)} deger={f.sorumlu} degis={(sorumlu) => set({ sorumlu })} secenekler={kisiSecenek(kisiler)} /></div>
          </div>
          {a && <div className="yan-yana">
            <div className="form-satir"><label>Durum</label><Secici<SponsorAday['durum']> genislik="100%" disabled={!duzenler} deger={f.durum} degis={(durum) => set({ durum })} secenekler={DURUMLAR} /></div>
            <div className="form-satir"><label>İletişime geçme tarihi</label>{duzenler ? <TarihSecici genislik="100%" deger={f.temas} degis={(temas) => set({ temas })} /> : <div className="alan">{f.temas ? tr.kisa(f.temas) : '—'}</div>}</div>
          </div>}
          <div className="form-satir"><label htmlFor="sp-destek">Destek türü</label><input id="sp-destek" className="alan" maxLength={300} value={f.destek} onChange={(e) => set({ destek: e.target.value })} placeholder="Firma ne verebilir? Ör. lazer kesim, rulman" /></div>
          <div className="form-satir"><label htmlFor="sp-istek">Talep edilen malzeme ya da hizmet</label><input id="sp-istek" className="alan" maxLength={500} value={f.istek} onChange={(e) => set({ istek: e.target.value })} placeholder={ORNEK.istek} /></div>
          <div className="form-satir"><label htmlFor="sp-kullanim">Araçta nerede kullanılacak</label><input id="sp-kullanim" className="alan" maxLength={300} value={f.kullanim} onChange={(e) => set({ kullanim: e.target.value })} placeholder={ORNEK.kullanim} /></div>
          <div className="form-satir"><label htmlFor="sp-neden">Neden bu firma</label><input id="sp-neden" className="alan" maxLength={500} value={f.neden} onChange={(e) => set({ neden: e.target.value })} placeholder={ORNEK.neden} /></div>
          <div className="yan-yana">
            <div className="form-satir"><label htmlFor="sp-mail">Firmanın maili</label><input id="sp-mail" className="alan" type="email" maxLength={160} value={f.eposta} onChange={(e) => set({ eposta: e.target.value })} placeholder="info@firma.com" /></div>
            <div className="form-satir"><label htmlFor="sp-tel">Telefon</label><input id="sp-tel" className="alan" type="tel" maxLength={200} placeholder="Birden çoksa / ile ayır" value={f.telefon} onChange={(e) => set({ telefon: e.target.value })} /></div>
          </div>
          <div className="yan-yana">
            <div className="form-satir"><label htmlFor="sp-ilgili">Yetkili</label><input id="sp-ilgili" className="alan" maxLength={120} value={f.ilgili} onChange={(e) => set({ ilgili: e.target.value })} placeholder="Ad ve görevi" /></div>
            <div className="form-satir"><label htmlFor="sp-web">Web sitesi</label><input id="sp-web" className="alan" maxLength={200} value={f.web} onChange={(e) => set({ web: e.target.value })} placeholder="İsteğe bağlı" /></div>
          </div>
          <div className="etk" style={{ fontSize: 12.5, margin: '-4px 0 12px' }}>İletişim bilgilerini bütün takım görür. Yalnız iş mailini ve iş telefonunu yaz.</div>
          <div className="form-satir"><label htmlFor="sp-not">Not</label><textarea id="sp-not" className="alan" maxLength={1000} value={f.not} onChange={(e) => set({ not: e.target.value })} placeholder="Ör. telefonla görüştük, ocakta tekrar yazacağız" /></div>
        </fieldset>
        {!!a?.gonderimler?.length && <div className="form-satir"><label>Gönderilen mailler</label>{a.gonderimler.map((g, i) => (
          <details key={i} className="sm-giden"><summary>{tr.kisa(g.tarih)} · <span translate="no">{g.konu}</span></summary><p className="secilebilir" translate="no">{g.metin}</p>{g.ek && <p className="etk">Ek: <span translate="no">{g.ek}</span></p>}<span className="etk">{s.uye(g.kisi)?.ad ?? 'Eski üye'} gönderdi</span></details>
        ))}</div>}
        {a && <div className="etk" style={{ fontSize: 13, marginBottom: 12 }}>Ekleyen: <span translate="no">{s.uye(a.ekleyen)?.ad ?? 'Eski üye'}</span> · {tr.kisa(a.zaman.slice(0, 10))}</div>}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {a && duzenler && (onayci || !a.gonderimler?.length) && <button type="button" className="btn ince" onClick={() => {
            if (!cikar) return setCikar(true)
            s.guncelle((v) => ({ ...v, sponsorAdaylari: v.sponsorAdaylari!.filter((x) => x.id !== a.id) })); s.kaydet('uye', 'Sponsor adayını listeden çıkardı', a.firma); s.tost('Listeden çıkarıldı'); kapat()
          }}>{cikar ? 'Emin misin? Çıkar' : 'Listeden çıkar'}</button>}
          {a && onayci && !!a.gonderimler?.length && <button type="button" className="btn ince" onClick={() => ac('cevap')}>Cevap geldi</button>}
          {a && sponsorYazilari(s.veri, a, ben).length > 0 && <button type="button" className="btn ince" onClick={() => ac('yanit')}>Yazışma</button>}
          {a?.durum === 'oldu' && s.kaptan && <button type="button" className="btn ince" onClick={() => { kapat(); s.git({ sayfa: 'kaptan', sekme: 'site', kayit: 'sponsor' }) }}>Siteye ekle</button>}
          <span style={{ marginLeft: 'auto' }} />
          <button type="button" className="btn ince" onClick={kapat}>{duzenler ? 'Vazgeç' : 'Kapat'}</button>
          {duzenler && <button type="submit" className="btn">Kaydet</button>}
        </div>
      </form>
    </Pencere>
  )
}

function MailPencere({ a, kapat }: { a: SponsorAday; kapat: () => void }) {
  const s = useS()
  const ben = s.ben!, onayci = sponsorOnayci(ben)
  const degistir = useDegistir()
  const hatirlatma = !!a.gonderimler?.length
  const kalip = kalipAl(s.veri, hatirlatma ? 'hatirlatma' : ilkKalip(a.birim))
  const [alan, setAlan] = useState({ istek: a.istek ?? '', kullanim: a.kullanim ?? '', neden: a.neden ?? '' })
  const dolu = kalipDoldur(kalip, a, s.veri, alan)
  // Mail kalıptan dolu açılır; üye yalnız firmaya özel yerleri yazar
  const [ilk] = useState(() => ({ konu: a.mail?.konu ?? dolu.konu, metin: a.mail?.metin ?? dolu.metin }))
  const [konu, setKonu] = useState(ilk.konu)
  const [metin, setMetin] = useState(ilk.metin)
  const [acildi, setAcildi] = useState(false)
  const [iade, setIade] = useState<string>()
  const onayda = a.mail?.durum === 'onayda'
  const ek = tanitimEki(a, s.veri)
  const [suruyor, setSuruyor] = useState(false)
  const uyarilar = mailDenetle({ ...a, istek: alan.istek }, konu, metin, !!ek)
  // Metne elle dokunulmadıysa alanlar kalıbı yeniden doldurur; dokunulduysa yalnız o parça, alana girerken bulunan yerinde değişir
  const [yer, setYer] = useState({ konu: -1, metin: -1 })
  const alanGir = (k: KalipAlan) => {
    const parca = alanParcasi(k, alan[k]), bul = (t: string) => (t.split(parca).length === 2 ? t.indexOf(parca) : -1)
    setYer({ konu: bul(konu), metin: bul(metin) })
    if (metin !== dolu.metin && !metin.includes(parca)) s.tost('Metni elle değiştirmişsin, bu yeri metinde de düzelt')
  }
  const alanYaz = (k: KalipAlan, x: string) => {
    const y = { ...alan, [k]: x }, n = kalipDoldur(kalip, a, s.veri, y), eski = alanParcasi(k, alan[k]), yeni = alanParcasi(k, x)
    const degis = (t: string, i: number) => (i < 0 ? t : t.slice(0, i) + yeni + t.slice(i + eski.length))
    setKonu(konu === dolu.konu ? n.konu : degis(konu, yer.konu))
    setMetin(metin === dolu.metin ? n.metin : degis(metin, yer.metin))
    setAlan(y)
  }
  const imza = mailImza(a, s.veri), tam = `${metin.trim()}\n\n${imza}`
  const eksik = () => !a.eposta ? 'Önce firmanın mail adresini ekle' : !konu.trim() ? 'Konu satırını yaz' : metin.trim().length < 40 ? 'Mail metnini yaz' : !hatirlatma && nedenSorunu(alan.neden, a, s.veri) ? nedenSorunu(alan.neden, a, s.veri) : /\[[^\]\n]*\]/.test(konu + metin) ? 'Köşeli parantezli yerleri doldur' : ''
  const alanKaydi = () => ({ istek: alan.istek.trim() || undefined, kullanim: alan.kullanim.trim() || undefined, neden: alan.neden.trim() || undefined })
  const sakla = (durum: 'taslak' | 'onayda') => {
    if (durum === 'onayda' && eksik()) return s.tost(eksik())
    degistir(a.id, (x) => ({ ...alanKaydi(), mail: { konu: konu.trim(), metin: metin.trim(), durum, yazan: onayci && x.mail ? x.mail.yazan : ben.id, ...(durum === 'taslak' && x.mail?.iade ? { iade: x.mail.iade } : {}) } }))
    if (durum === 'onayda') s.kaydet('uye', 'Sponsor mailini onaya gönderdi', a.firma)
    s.tost(durum === 'onayda' ? 'Onaya gönderildi' : 'Taslak kaydedildi'); kapat()
  }
  // Pencere yanlışlıkla kapanınca yazılan metin kaybolmasın: onayda değilse taslak olarak saklanır
  const birak = () => (!onayda && !acildi && (konu.trim() !== ilk.konu.trim() || metin.trim() !== ilk.metin.trim()) ? sakla('taslak') : kapat())
  const ac = () => {
    if (eksik()) return s.tost(eksik())
    setAcildi(true); void disAc(outlookAdresi(a.eposta!, konu.trim(), tam))
  }
  const otomatik = uygulamadanGider(s.veri), takilan = acikGonderim(s.veri, a)
  // Onaylanan metin önce firmanın kaydına, sonra sıraya yazılır; sunucu ikisinin aynı olduğunu denetler
  const siraya = async () => {
    if (eksik()) return s.tost(eksik())
    setSuruyor(true)
    const izin = ek?.ref ? await dosyaIzni(ek.ref).catch(() => null) : null
    setSuruyor(false)
    if (ek && !izin) return s.tost('Sunum maile eklenemedi, tekrar dene')
    const k = konu.trim(), m = metin.trim(), zaman = new Date().toISOString()
    s.guncelle((v) => ({
      ...v,
      sponsorAdaylari: v.sponsorAdaylari!.map((x) => (x.id === a.id ? { ...x, ...alanKaydi(), mail: { konu: k, metin: m, durum: 'onayda', yazan: x.mail?.yazan ?? ben.id } } : x)),
      sponsorGonderimleri: [...v.sponsorGonderimleri!.filter((g) => !(g.aday === a.id && g.durum === 'hata')), { id: yeniId('sg'), aday: a.id, tur: 'mail', kime: a.eposta!, konu: k, metin: m, imza, kisi: ben.id, zaman, durum: 'bekliyor', ...(ek && izin ? { ek: { ad: ek.ad, ref: ek.ref!, imza: izin } } : {}) }],
    }))
    s.kaydet('uye', hatirlatma ? 'Sponsor hatırlatma mailini onayladı' : 'Sponsor mailini onayladı', a.firma); s.tost('Onaylandı, birkaç dakika içinde gider'); kapat()
  }
  const gonderdim = () => {
    degistir(a.id, (x) => ({ ...alanKaydi(), durum: x.durum === 'yazilacak' ? 'yazildi' : x.durum, mail: undefined, temas: bugunStr(), gonderimler: [...(x.gonderimler ?? []), { kisi: ben.id, tarih: bugunStr(), konu: konu.trim(), metin: metin.trim() }].slice(0, 2) }))
    s.kaydet('uye', hatirlatma ? 'Sponsor hatırlatma maili gönderdi' : 'Sponsor maili gönderdi', a.firma); s.tost('Gönderildi olarak işaretlendi'); kapat()
  }
  const geri = () => {
    if (!iade?.trim()) return s.tost('Neyin düzelmesi gerektiğini yaz')
    degistir(a.id, (x) => (x.mail ? { mail: { ...x.mail, durum: 'taslak', iade: { kisi: ben.id, metin: iade.trim(), zaman: new Date().toISOString() } } } : {}))
    s.tost('Geri gönderildi'); kapat()
  }
  return (
    <Pencere kapat={birak} genislik={940} sinif="sm-pencere">
      <h2 style={{ marginBottom: 2 }}>{hatirlatma ? 'Hatırlatma maili' : 'Sponsor maili'}: <span translate="no">{a.firma}</span></h2>
      <div className="etk" style={{ marginBottom: 14, fontSize: 13 }}>Kime: {a.eposta ?? 'mail adresi yok'} · Gönderen: {otomatik ? 'takımın sponsor Gmail\'i' : TAKIM_MAILI}</div>
      {takilan?.durum === 'hata' && <div className="not-kutu uyari" style={{ marginBottom: 12 }}><I n="mail" s={15} /><span>Mail gönderilemedi: {takilan.hata}</span></div>}
      {a.mail?.iade && <div className="not-kutu uyari" style={{ marginBottom: 12 }}><I n="reply" s={15} /><span>{s.uye(a.mail.iade.kisi)?.ad ?? 'Kaptan'} geri gönderdi: {a.mail.iade.metin}</span></div>}
      <div className="sm-govde">
        <div>
          {kalipAlanlari(kalip).map((k) => (
            <div key={k} className="form-satir"><label htmlFor={`sm-${k}`}>{k === 'istek' ? 'Ne istiyoruz, ne kadar' : k === 'kullanim' ? 'Araçta nerede kullanılacak' : 'Neden bu firma, "çünkü" diye tamamla'}</label>
              <input id={`sm-${k}`} className={`alan${alan[k].trim() ? '' : ' eksik'}`} maxLength={300} value={alan[k]} placeholder={k === 'istek' && a.destek ? `Listede yazan destek: ${a.destek}` : ORNEK[k]} onFocus={() => alanGir(k)} onChange={(e) => alanYaz(k, e.target.value)} /></div>
          ))}
          <div className="form-satir"><label htmlFor="sm-konu">Konu</label><input id="sm-konu" className={`alan${BOSLUK.test(konu) ? ' eksik' : ''}`} maxLength={200} value={konu} onChange={(e) => setKonu(e.target.value)} /></div>
          <div className="form-satir"><label htmlFor="sm-metin">Mail</label><BoslukluMetin id="sm-metin" deger={metin} degis={setMetin} placeholder={hatirlatma ? 'Önceki maili hatırlat, isteği tek cümleyle yinele.' : 'Kim olduğun, neden bu firma, ne istediğin, karşılığında ne sunduğumuz, sonda tek bir soru.'} /></div>
          <div className="sm-imza" translate="no">{imza}</div>
          {ek ? <div className="st-is" style={{ marginTop: 10 }}><EkKart e={ek} /><span className="etk">{otomatik ? 'Maile kendiliğinden eklenir' : "Outlook'ta elle eklenir"}</span></div>
            : !hatirlatma && <div className="etk" style={{ fontSize: 12.5, marginTop: 8 }}>Bu birimin sunumu yok, mail eksiz gider.{onayci && ' Kaptan Paneli > Sponsor mailleri\'nden ekleyebilirsin.'}</div>}
          {(metin !== dolu.metin || konu !== dolu.konu) && <button type="button" className="btn ince kucuk" style={{ marginTop: 10 }} onClick={() => { setKonu(dolu.konu); setMetin(dolu.metin) }}><I n="rotate" s={13} /> Kalıba dön</button>}
          {uyarilar.length > 0 && <ul className="sm-uyari">{uyarilar.map((u) => <li key={u}>{u}</li>)}</ul>}
        </div>
        <ZetaMail a={a} konu={konu} metin={metin} setKonu={setKonu} setMetin={setMetin} />
      </div>
      {acildi && <div className="not-kutu" style={{ marginTop: 12 }}><I n="mail" s={15} /><span>Outlook açıldı. Gönderenin {TAKIM_MAILI} olduğunu kontrol et{ek && <>, <b translate="no">{ek.ad}</b> dosyasını indirip ekle</>} ve gönder, sonra buradan "Gönderdim"e bas. Metin boş geldiyse <button type="button" style={{ textDecoration: 'underline' }} onClick={() => navigator.clipboard.writeText(tam).then(() => s.tost('Mail metni kopyalandı'), () => s.tost('Kopyalanamadı'))}>metni kopyala</button>.</span></div>}
      {iade !== undefined && <div className="form-satir" style={{ marginTop: 12 }}><label htmlFor="sm-iade">Neyi düzeltsin?</label><input id="sm-iade" className="alan" autoFocus maxLength={300} value={iade} onChange={(e) => setIade(e.target.value)} /></div>}
      <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
        {onayci && onayda && (iade === undefined ? <button type="button" className="btn ince" onClick={() => setIade('')}>Geri gönder</button> : <button type="button" className="btn ince" onClick={geri}>Notla geri gönder</button>)}
        <span style={{ marginLeft: 'auto' }} />
        {!onayda && <button type="button" className="btn ince" onClick={() => sakla('taslak')}>Taslağı kaydet</button>}
        {!onayci ? <button type="button" className="btn" onClick={() => sakla('onayda')}>Onaya gönder</button>
          : otomatik ? <button type="button" className="btn" disabled={suruyor} onClick={() => void siraya()}>Onayla ve gönder</button>
          : <><button type="button" className={acildi ? 'btn ince' : 'btn'} onClick={ac}>{onayda ? "Onayla ve Outlook'ta aç" : "Outlook'ta aç"}</button>{acildi && <button type="button" className="btn" onClick={gonderdim}>Gönderdim</button>}</>}
      </div>
    </Pencere>
  )
}

export default function Sponsorlar() {
  const s = useS()
  const ben = s.ben!, onayci = sponsorOnayci(ben)
  const tr = useTarih()
  const benimki = BIRIMLER.includes(ben.birim)
  const liste = s.veri.sponsorAdaylari!
  /** Sıradaki adım hangi pencerede: ilk mail ya da hatırlatma mi, firmaya yanıt mı */
  const yaziTuru = (a: SponsorAday) => {
    const y = sponsorYazilari(s.veri, a, ben)
    return sponsorDuzenler(a, ben) && mailYazilir(a, y, acikGonderim(s.veri, a)) ? (y.length ? 'yanit' as const : 'mail' as const) : null
  }
  // Bildirimden gelince o firmanın sıradaki adımı açılır
  const gelen = liste.find((a) => a.id === s.konum.sekme)
  const [pencere, setPencere] = useState<Acik | null>(gelen ? { tur: yaziTuru(gelen) ?? 'firma', id: gelen.id } : null)
  const [suz, setSuz] = useState<'acik' | 'oldu' | 'olmadi'>('acik')
  // Üye kendi biriminin listesiyle başlar; onaylayan kişi bütün birimleri birlikte görür
  const [b, setB] = useState<BirimId | 'hepsi'>(onayci || !benimki ? 'hepsi' : ben.birim)
  const [ara, setAra] = useState('')
  const yeniBirim = onayci && b !== 'hepsi' ? b : benimki ? ben.birim : 'genel'
  const grup = (a: SponsorAday) => (a.durum === 'oldu' || a.durum === 'olmadi' ? a.durum : 'acik')
  const birimde = liste.filter((a) => b === 'hepsi' || a.birim === b)
  const q = firmaAnahtari(ara)
  const gorunen = birimde.filter((a) => grup(a) === suz && firmaAnahtari(`${a.firma} ${a.destek ?? ''} ${a.istek ?? ''}`).includes(q))
  const say = (g: typeof suz) => birimde.filter((a) => grup(a) === g).length
  const secili = pencere?.id ? liste.find((a) => a.id === pencere.id) : undefined
  const excel = async () => {
    const [{ xlsxOlustur, dosyaIndir }, { BASLIKLAR, tabloyaCevir }] = await Promise.all([import('../xlsx'), import('../sponsorAktar')])
    const sayfalar = (b === 'hepsi' ? BIRIMLER : [b]).map((x) => ({ ad: birim(x).kisa, genislik: [38, 46, 32, 24, 24, 24, 34, 22, 34, 46, 30, 30, 14],
      satirlar: [BASLIKLAR.map((v) => ({ v, stil: 'baslik' as const })), ...tabloyaCevir(liste.filter((a) => a.birim === x), (id) => s.uye(id)?.ad ?? 'Eski üye')] }))
    const ad = `Sponsor listesi ${tr.kisa(bugunStr())}.xlsx`
    try { const yol = await dosyaIndir(ad, xlsxOlustur(sayfalar)); s.kaydet('uye', 'Sponsor listesini Excel\'e aktardı', b === 'hepsi' ? 'Bütün birimler' : birim(b).kisa); s.tost(yol ? `Kaydedildi: İndirilenler/${yol.split(/[\\/]/).pop()}` : `${ad} indirildi`) } catch (e) { s.tost(`Kaydedilemedi: ${String(e)}`) }
  }
  const eylem = (a: SponsorAday) => {
    const y = sponsorYazilari(s.veri, a, ben), g = acikGonderim(s.veri, a), x = sponsorAsama(a, y, g), tur = yaziTuru(a)
    // Mail yola çıkmadan (yaklaşık iki dakika) kaptan vazgeçebilir
    if (x === 'gidiyor') return onayci && g!.durum === 'bekliyor' ? <button type="button" className="btn ince" onClick={() => { s.guncelle((v) => ({ ...v, sponsorGonderimleri: v.sponsorGonderimleri!.filter((z) => z.id !== g!.id) })); s.tost('Durduruldu, mail onayda bekliyor') }}>Durdur</button> : null
    if (!tur) return onayci && a.gonderimler?.length && (x === 'yazildi' || x === 'gorusuluyor') ? <button type="button" className="btn ince" onClick={() => setPencere({ tur: 'cevap', id: a.id })}>Cevap geldi</button> : null
    const ad = x === 'gitmedi' ? (onayci ? 'Yeniden gönder' : 'Maili gör') : x === 'onay' ? (onayci ? 'İncele' : 'Maili gör') : x === 'duzelt' ? 'Maili düzelt' : x === 'cevapla' ? (acikYanit(y) ? 'Yanıta devam et' : 'Yanıt yaz') : x === 'hatirlat' ? 'Hatırlatma yaz' : a.mail ? 'Taslağa devam et' : 'Mail yaz'
    return <button type="button" className={`btn ${(x === 'onay' || x === 'gitmedi') && onayci ? '' : 'ince'}`} onClick={() => setPencere({ tur, id: a.id })}>{ad}</button>
  }
  return (
    <>
      <Ust baslik="Sponsorlar" alt="Birimlerin aday listeleri" ikon={<I n="handshake" s={19} c="var(--ton-yazi)" />}>
        {(onayci || benimki) && <div className="sag" style={{ display: 'flex', gap: 8 }}>{onayci && <button type="button" className="btn ince" onClick={() => setPencere({ tur: 'kalip' })}>Kalıplar</button>}{onayci && s.veri.sponsorGonderimleri && <button type="button" className="btn ince" onClick={() => setPencere({ tur: 'gonderim' })}>Gönderim</button>}<button type="button" className="btn ince" onClick={() => setPencere({ tur: 'aktar' })}>Excel'den aktar</button><button type="button" className="btn" onClick={() => setPencere({ tur: 'firma' })}><I n="plus" s={14} /> Firma ekle</button></div>}
      </Ust>
      <div className="icerik">
        <div className="sp-ust">
          <Sekme<BirimId | 'hepsi'> secenek={[['hepsi', 'Bütün birimler'], ...BIRIMLER.map((x): [BirimId, string] => [x, birim(x).kisa])]} deger={b} degis={setB} />
        </div>
        <div className="sp-ust">
          <Secici<typeof suz> kucuk genislik={170} deger={suz} degis={setSuz} secenekler={[{ id: 'acik', ad: 'Süren', alt: String(say('acik')) }, { id: 'oldu', ad: 'Sponsor oldu', alt: String(say('oldu')) }, { id: 'olmadi', ad: 'Olmadı', alt: String(say('olmadi')) }]} />
          <input className="alan" style={{ width: 200 }} placeholder="Firma ya da destek ara" aria-label="Firma ya da destek ara" value={ara} onChange={(e) => setAra(e.target.value)} />
          <button type="button" className="btn ince" disabled={!birimde.length} onClick={() => void excel()}><I n="download" s={14} /> Excel'e aktar</button>
        </div>
        <div className="blok" style={{ padding: '6px 14px' }}>
          {gorunen.length === 0 ? <div className="bos">{birimde.length === 0 ? 'Bu listede henüz firma yok.' : 'Bu süzgeçte firma yok.'}</div> : (
            <table className="tablo sp-tablo">
              <thead><tr><th>Firma</th>{b === 'hepsi' && <th>Birim</th>}<th>İletişim</th><th>İletişime geçen</th><th>Tarih</th><th>Durum</th><th>Sıradaki adım</th></tr></thead>
              <tbody>{gorunen.map((a) => {
                const x = sponsorAsama(a, sponsorYazilari(s.veri, a, ben), acikGonderim(s.veri, a)), g = a.temas ?? sonGonderim(a)?.tarih
                return (
                  <tr key={a.id}>
                    <td className="sp-ad"><button type="button" onClick={() => setPencere({ tur: 'firma', id: a.id })}><b translate="no">{a.firma}</b><span className="etk">{a.destek ?? a.istek ?? 'Destek türü yazılmadı'}</span></button></td>
                    {b === 'hepsi' && <td className="sp-birim"><span className="gp-birim"><i style={{ background: birim(a.birim).renk }} />{birim(a.birim).kisa}</span></td>}
                    <td className="sp-ilet secilebilir" translate="no">{[a.ilgili, a.eposta, a.telefon].filter(Boolean).map((x) => <span key={x}>{x}</span>)}{!a.ilgili && !a.eposta && !a.telefon && <span className="etk sp-bos">—</span>}</td>
                    <td className="sp-kisi"><span translate="no">{s.uye(a.sorumlu)?.ad ?? 'Eski üye'}</span><span className="etk">Ekleyen: <span translate="no">{s.uye(a.ekleyen)?.ad ?? 'Eski üye'}</span></span></td>
                    <td>{g ? tr.kisa(g) : <span className="etk sp-bos">—</span>}</td>
                    <td className="sp-durum"><Rozet c={SPONSOR_DURUM[x][1]}>{SPONSOR_DURUM[x][0]}</Rozet></td>
                    <td className="sp-eylem">{eylem(a)}</td>
                  </tr>
                )
              })}</tbody>
            </table>
          )}
        </div>
      </div>
      {pencere?.tur === 'firma' && (!pencere.id || secili) && <FirmaPencere key={pencere.id ?? 'yeni'} a={secili} ac={(tur) => setPencere({ tur, id: secili?.id })} birimi={yeniBirim} kapat={() => setPencere(null)} />}
      {pencere?.tur === 'aktar' && <AktarPencere birimi={yeniBirim} birimler={onayci ? BIRIMLER : undefined} kapat={() => setPencere(null)} />}
      {pencere?.tur === 'gonderim' && onayci && <GonderimPencere kapat={() => setPencere(null)} />}
      {pencere?.tur === 'kalip' && onayci && <KalipPencere kapat={() => setPencere(null)} />}
      {pencere?.tur === 'cevap' && secili && <CevapPencere key={secili.id} a={secili} kapat={() => setPencere(null)} />}
      {pencere?.tur === 'yanit' && secili && <YanitPencere key={secili.id} a={secili} kapat={() => setPencere(null)} />}
      {pencere?.tur === 'mail' && secili && <MailPencere key={secili.id} a={secili} kapat={() => setPencere(null)} />}
    </>
  )
}
