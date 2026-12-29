import { AydinlatmaOku } from '../gizlilik'
import { useRef, useState } from 'react'
import { useS } from '../store'
import { bugunStr, DEMO, mezunMu, type Uye } from '../data/demo'
import { yeniId } from '../hesap'
import { I } from '../ui'
import { ikiAdimDurum, ONLINE, sb } from '../online'
import { demoIkiAdim, KOD_YENI, kodHatasi } from '../ikiAdim'

// Demo hesapları: şifreler sadece bu bilgisayarda (localStorage) tutulur
const HESAP = 'alfaeta-hesaplar'
export const hesaplar = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(HESAP) ?? '{}') } catch { return {} } }
export const sifreKaydet = (mail: string, sifre: string) => { try { localStorage.setItem(HESAP, JSON.stringify({ ...hesaplar(), [mail.toLowerCase()]: sifre })) } catch { /* */ } }
export const sifreKurallari = (s: string): [string, boolean][] => [['En az 8 karakter', s.length >= 8], ['Harf ve rakam', /\p{L}/u.test(s) && /\d/.test(s)]]
export const sifreUygun = (s: string) => sifreKurallari(s).every((x) => x[1])

/** Online: cihazda bir oturum anahtarı var mı (mail doğrulanmış) */
const oturumVar = () => { try { return !!localStorage.getItem('alfaeta-oturum') } catch { return false } }

type Adim = 'giris' | 'giris-kod' | 'ilk-mail' | 'ilk-kod' | 'ilk-davet' | 'ilk-sifre' | 'unut-mail' | 'unut-kod' | 'unut-sifre'

export function SifreKurallari({ sifre }: { sifre: string }) {
  return (
    <div className="sifre-kural">
      {sifreKurallari(sifre).map(([a, ok]) => <span key={a} className={ok ? 'ok' : ''}><I n={ok ? 'check' : 'x'} s={12} w={2.6} /> {a}</span>)}
    </div>
  )
}

export function SifreAlan({ deger, degis, yer, autoFocus, enter }: { deger: string; degis: (v: string) => void; yer: string; autoFocus?: boolean; enter?: () => void }) {
  const [gor, setGor] = useState(false)
  return (
    <div className="sifre-alan">
      <input className="alan" type={gor ? 'text' : 'password'} placeholder={yer} value={deger} onChange={(e) => degis(e.target.value)} autoFocus={autoFocus} onKeyDown={(e) => e.key === 'Enter' && enter?.()} />
      <button type="button" className="ikon-btn" data-ipucu={gor ? 'Gizle' : 'Göster'} onClick={() => setGor(!gor)}><I n={gor ? 'eye-off' : 'eye'} s={16} /></button>
    </div>
  )
}

export default function Giris() {
  const s = useS()
  const sonMail = (() => { try { return localStorage.getItem('alfaeta-son-mail') ?? '' } catch { return '' } })()
  // Online: mail doğrulanmış ama davet kodu girilmemiş oturum varsa davet adımından devam edilir
  const [adim, setAdim] = useState<Adim>(ONLINE && s.ben === null && s.baglanti === 'giris' && oturumVar() ? 'ilk-davet' : sonMail ? 'giris' : 'ilk-mail')
  const [bekle, setBekle] = useState(false)
  const [yeniAd, setYeniAd] = useState('')
  const yeniKatildi = useRef(false)
  const hosGeldinMesaj = (uid: string, ad: string) => {
    const n = new Date()
    const z = `${bugunStr()}T${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`
    return { id: `hg-${uid}`, kanal: 'genel', yazar: uid, zaman: z, metin: `🏎️💨 ${ad} atölyeye giriş yaptı! Alfa Eta'ya hoş geldin! ⚡`, hosGeldin: uid }
  }
  const [mail, setMail] = useState(sonMail)
  const [sifre, setSifre] = useState('')
  const [sifre2, setSifre2] = useState('')
  const [kod, setKod] = useState('')
  const [davet, setDavet] = useState('')
  const [hata, setHata] = useState('')

  const git = (a: Adim) => { setAdim(a); setHata(''); setKod(''); setSifre(''); setSifre2('') }
  const mailOk = () => /^[^@\s]+@[^@\s]+\.[^@\s]+$/i.test(mail.trim())
  const kisi = () => s.veri.uyeler.find((u) => u.mail?.toLowerCase() === mail.trim().toLowerCase())
  const gir = () => {
    try { localStorage.setItem('alfaeta-son-mail', mail.trim().toLowerCase()) } catch { /* */ }
    const u = kisi()
    if (u?.donduruldu && u.ayrildi) return setHata('Bu sezon takım kadrosunda değilsin. Dönmek ya da verilerini sildirmek için kaptanına yaz.')
    if (u?.donduruldu) s.guncelle((v) => ({ ...v, uyeler: v.uyeler.map((x) => (x.id === u.id ? { ...x, donduruldu: false } : x)) }))
    if (u?.silinecek) s.guncelle((v) => ({ ...v, uyeler: v.uyeler.map((x) => (x.id === u.id ? { ...x, silinecek: undefined } : x)) }))
    if (!u) {
      // Davetle ilk giriş: kişi davet kodundaki birim ve etiketlerle yeni üye olarak eklenir, kod kullanılmış sayılır.
      const kod = davet.trim().toUpperCase()
      const d = s.veri.davetler.find((x) => x.kod.toUpperCase() === kod)
      const m = mail.trim().toLowerCase()
      const ad = m.split('@')[0].split(/[._-]+/).filter(Boolean).map((p) => p.charAt(0).toLocaleUpperCase('tr-TR') + p.slice(1)).join(' ') || 'Yeni üye'
      const yeni: Uye = { id: yeniId('u'), ad: d?.ad || ad, birim: d?.birim ?? 'elektronik', rol: d?.rol ?? 'uye', etiketler: d?.etiketler ?? [], katilis: d?.yil ?? new Date().getFullYear(), durum: 'on', mail: m, sonGorulme: bugunStr(), aktifGun: 0, ...(d?.mezun ? { mezun: true } : {}) }
      const n = new Date(); const z = `${bugunStr()}T${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`
      const hg = hosGeldinMesaj(yeni.id, yeni.ad)
      const mezun = mezunMu(yeni)
      s.guncelle((v) => ({ ...v, uyeler: [...v.uyeler, yeni], davetler: v.davetler.filter((x) => x.kod.toUpperCase() !== kod), mesajlar: mezun || v.mesajlar.some((m) => m.id === hg.id) ? v.mesajlar : [...v.mesajlar, hg], kayitlar: [{ id: `k${Date.now()}`, kisi: yeni.id, tur: 'uye', metin: mezun ? 'mezun davetiyle hesabını açtı' : 'davet koduyla takıma katıldı', zaman: z }, ...(v.kayitlar ?? [])] }))
      s.girisYap(yeni.id)
      if (mezun) s.git({ sayfa: 'sezonlar' })
      setTimeout(() => s.tost(`Hoş geldin ${ad.split(' ')[0]}`), 300)
      return
    }
    s.girisYap(u.id)
    if (u?.silinecek) setTimeout(() => s.tost('Hesap silme isteğin iptal edildi, hoş geldin'), 300)
    else if (u?.donduruldu) setTimeout(() => s.tost('Hesabın yeniden açıldı'), 300)
  }

  /** Giriş yapan hesabın takım üyeliği var mı; okunamazsa null (üyeliği olmayan RLS yüzünden boş sonuç alır) */
  const uyelikVar = async (): Promise<boolean | null> => {
    const uid = (await sb!.auth.getSession()).data.session?.user.id
    const { data, error } = await sb!.from('uyeler').select('id').eq('id', uid ?? '').maybeSingle()
    return error ? null : !!data
  }

  /** Online giriş adımları (Supabase Auth): şifreli giriş, maile 6 haneli kod, davet kodu, şifre belirleme */
  const ileriOnline = async () => {
    const m = mail.trim().toLowerCase()
    const hataMetni = (e: { message?: string } | null | undefined) => {
      const t = e?.message ?? ''
      if (/Invalid login/i.test(t)) return 'Mail ya da şifre yanlış.'
      if (/expired|invalid.*(otp|token)/i.test(t)) return 'Kod yanlış ya da süresi dolmuş. Yeni kod iste.'
      if (/rate|seconds/i.test(t)) return 'Çok sık denedin. Biraz bekleyip tekrar dene.'
      if (/Signups not allowed|not found/i.test(t)) return 'Bu mail ile kayıtlı hesap yok. "Takıma katıl" ile başla.'
      return t || 'Bir sorun oldu, tekrar dene.'
    }
    switch (adim) {
      case 'giris': {
        if (!mailOk()) return setHata('Mailini tam gir (ad.soyad@gtu.edu.tr gibi).')
        if (!sifre) return setHata('Şifreni gir.')
        const { error } = await sb!.auth.signInWithPassword({ email: m, password: sifre })
        if (error) return setHata(hataMetni(error))
        const iki = await ikiAdimDurum()
        if (iki?.acik) {   // şifre doğru; asıl oturum maile gelen kodla kurulur
          await sb!.auth.signOut({ scope: 'local' })
          const { error: kodHata } = await sb!.auth.signInWithOtp({ email: m, options: { shouldCreateUser: false } })
          // Son bir dakikada kod istendiyse o kod hâlâ geçerlidir, kod adımına geçilir
          if (kodHata && !/seconds/i.test(kodHata.message)) return setHata(kodHatasi(kodHata.message))
          git('giris-kod')
          if (kodHata) setHata(KOD_YENI)
          return
        }
        try { localStorage.setItem('alfaeta-son-mail', m) } catch { /* */ }
        const uye = await uyelikVar()
        await s.yenile()
        if (uye === false) git('ilk-davet')   // hesabı var ama davet kodunu hiç girmemiş: davet adımından devam eder
        return
      }
      case 'giris-kod': {
        if (!/^\d{6,8}$/.test(kod.trim())) return setHata('Maile gelen kodu gir.')
        const { error } = await sb!.auth.verifyOtp({ email: m, token: kod.trim(), type: 'email' })
        if (error) return setHata(hataMetni(error))
        try { localStorage.setItem('alfaeta-son-mail', m) } catch { /* */ }
        const uye = await uyelikVar()
        await s.yenile()
        if (uye === false) git('ilk-davet')
        return
      }
      case 'ilk-mail': case 'unut-mail': {
        if (!mailOk()) return setHata('Mailini tam gir (ad.soyad@gtu.edu.tr gibi).')
        const { error } = await sb!.auth.signInWithOtp({ email: m, options: { shouldCreateUser: adim === 'ilk-mail' } })
        if (error) return setHata(hataMetni(error))
        return git(adim === 'ilk-mail' ? 'ilk-kod' : 'unut-kod')
      }
      case 'ilk-kod': case 'unut-kod': {
        if (!/^\d{6,8}$/.test(kod.trim())) return setHata('Maile gelen kodu gir.')
        const { error } = await sb!.auth.verifyOtp({ email: m, token: kod.trim(), type: 'email' })
        if (error) return setHata(hataMetni(error))
        if (adim === 'unut-kod') return git('unut-sifre')
        // Daha önce davetini kullanmış biri tekrar "Takıma katıl" dediyse doğrudan şifre adımına geçer
        return git((await uyelikVar()) ? 'ilk-sifre' : 'ilk-davet')
      }
      case 'ilk-davet': {
        if (!/^AE-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(davet.trim())) return setHata('Davet kodu AE-XXXX-XXXX biçiminde olmalı.')
        const { data, error } = await sb!.rpc('davet_kullan', { p_kod: davet.trim().toUpperCase() })
        if (error) return setHata(hataMetni(error))
        setYeniAd(String((data as { ad?: string } | null)?.ad ?? ''))
        yeniKatildi.current = true
        return git('ilk-sifre')
      }
      case 'ilk-sifre': case 'unut-sifre': {
        if (!sifreUygun(sifre)) return setHata('Şifre en az 8 karakter olmalı, harf ve rakam içermeli.')
        if (sifre !== sifre2) return setHata('Şifreler aynı değil.')
        const { error } = await sb!.auth.updateUser({ password: sifre })
        if (error && !/same/i.test(error.message)) return setHata(hataMetni(error))
        try { localStorage.setItem('alfaeta-son-mail', m) } catch { /* */ }
        if (adim === 'unut-sifre') s.tost('Şifren değişti')
        await s.yenile()
        const uid = (await sb!.auth.getUser()).data.user?.id
        if (adim === 'ilk-sifre' && yeniKatildi.current && uid) {
          yeniKatildi.current = false
          s.guncelle((v) => {
            const uye = v.uyeler.find((x) => x.id === uid)
            if (mezunMu(uye)) return v
            const ad = yeniAd || uye?.ad
            if (!ad) return v
            const hg = hosGeldinMesaj(uid, ad)
            return v.mesajlar.some((x) => x.id === hg.id) ? v : { ...v, mesajlar: [...v.mesajlar, hg] }
          })
        }
        const ad = yeniAd || s.ben?.ad
        if (adim === 'ilk-sifre') setTimeout(() => s.tost(ad ? `Hoş geldin ${ad.split(' ')[0]}` : 'Takıma hoş geldin'), 300)
        return
      }
    }
  }

  const ileri = () => {
    setHata('')
    if (ONLINE) {
      if (bekle) return
      setBekle(true)
      void ileriOnline().catch((e) => setHata(e instanceof Error ? e.message : String(e))).finally(() => setBekle(false))
      return
    }
    const m = mail.trim().toLowerCase()
    switch (adim) {
      case 'giris': {
        if (!mailOk()) return setHata('Mailini tam gir (ad.soyad@gtu.edu.tr gibi).')
        if (!sifre) return setHata('Şifreni gir.')
        const kayitli = hesaplar()[m]
        if (kayitli ? kayitli !== sifre : !sifreUygun(sifre)) return setHata('Mail ya da şifre yanlış.')
        return demoIkiAdim(m) ? git('giris-kod') : gir()
      }
      case 'giris-kod':
        if (!/^\d{6}$/.test(kod.trim())) return setHata('Maile gelen 6 haneli kodu gir.')
        return gir()
      case 'ilk-mail': case 'unut-mail':
        if (!mailOk()) return setHata('Mailini tam gir (ad.soyad@gtu.edu.tr gibi).')
        return git(adim === 'ilk-mail' ? 'ilk-kod' : 'unut-kod')
      case 'ilk-kod': case 'unut-kod':
        if (!/^\d{6}$/.test(kod.trim())) return setHata('Maile gelen 6 haneli kodu gir.')
        return git(adim === 'ilk-kod' ? 'ilk-davet' : 'unut-sifre')
      case 'ilk-davet':
      {
        if (!/^AE-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(davet.trim())) return setHata('Davet kodu AE-XXXX-XXXX biçiminde olmalı.')
        if (!kisi()) {
          const d = s.veri.davetler.find((x) => x.kod.toUpperCase() === davet.trim().toUpperCase())
          if (d && d.mail.trim().toLowerCase() !== m) return setHata('Bu davet kodu başka bir maile ait.')
          if (!d && davet.trim().toUpperCase() !== 'AE-7K4P-92QX') return setHata('Davet kodu bulunamadı ya da kullanılmış.')
        }
        return git('ilk-sifre')
      }
      case 'ilk-sifre': case 'unut-sifre':
        if (!sifreUygun(sifre)) return setHata('Şifre en az 8 karakter olmalı, harf ve rakam içermeli.')
        if (sifre !== sifre2) return setHata('Şifreler aynı değil.')
        sifreKaydet(m, sifre)
        if (adim === 'unut-sifre') { s.tost('Şifren değişti'); setAdim('giris'); setSifre(''); setSifre2(''); return }
        return gir()
    }
  }

  const ilk = adim.startsWith('ilk')
  const unut = adim.startsWith('unut')
  const adimNo = ['ilk-mail', 'ilk-kod', 'ilk-davet', 'ilk-sifre'].indexOf(adim)
  const kodAdimi = adim === 'giris-kod' || adim === 'ilk-kod' || adim === 'unut-kod'
  const baslik = adim === 'giris-kod' ? 'Mailine gelen kodu gir' : adim === 'giris' ? 'Tekrar hoş geldin' : ilk ? 'Takıma katıl' : 'Şifreni sıfırla'
  const aciklama: Record<Adim, React.ReactNode> = {
    giris: 'Mailin ve şifrenle giriş yap.',
    'giris-kod': <><b>{mail}</b> <span>adresine 6 haneli bir kod gönderdik. Gelmediyse istenmeyen klasörüne bak.</span>{!ONLINE && <b> Demo: herhangi 6 rakam.</b>}</>,
    'ilk-mail': 'İlk girişin mi? Davet edildiğin maili yaz, sana bir doğrulama kodu gönderelim.',
    'ilk-kod': <>{mail} adresine 6 haneli bir kod gönderdik.{!ONLINE && <b> Demo: herhangi 6 rakam.</b>}</>,
    'ilk-davet': <>Kaptanının sana verdiği kişiye özel davet kodunu gir.{!ONLINE && <b> Demo: AE-7K4P-92QX</b>}</>,
    'ilk-sifre': 'Son adım: bir şifre oluştur. Sonraki girişlerinde mailin ve bu şifreyle gireceksin.',
    'unut-mail': 'Hesabının mailini yaz, şifreni sıfırlaman için bir kod gönderelim.',
    'unut-kod': <>{mail} adresine 6 haneli bir kod gönderdik. Gelmediyse istenmeyen klasörüne bak.{!ONLINE && <b> Demo: herhangi 6 rakam.</b>}</>,
    'unut-sifre': 'Yeni şifreni belirle.',
  }
  const buton: Record<Adim, string> = { giris: 'Giriş yap', 'giris-kod': 'Giriş yap', 'ilk-mail': 'Kod gönder', 'ilk-kod': 'Doğrula', 'ilk-davet': 'Devam', 'ilk-sifre': 'Takıma katıl', 'unut-mail': 'Kod gönder', 'unut-kod': 'Doğrula', 'unut-sifre': 'Şifreyi kaydet' }

  return (
    <div className="giris-ekran">
      <div className="giris-kart">
        <div className="giris-kapak" style={{ background: '#1d2346', color: '#fff', position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', overflow: 'hidden' }}>
          <img src={s.veri.takim?.girisGorsel ?? '/giris.webp'} alt="" data-tauri-drag-region style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
          <div data-tauri-drag-region style={{ position: 'relative', padding: 26, background: 'linear-gradient(transparent, rgba(10,12,30,.85))' }}>
            <div style={{ fontSize: 26, fontWeight: 800 }}>Alfa Eta</div>
            <div style={{ opacity: 0.85 }}>Elektrikli Araç Takımı · Takım uygulaması</div>
          </div>
        </div>
        <div className="giris-form">
          <div className={`giris-tema ${s.koyuMu ? 'koyu' : ''}`} role="group" aria-label="Tema">
            <button type="button" aria-label="Açık tema" aria-pressed={!s.koyuMu} onClick={() => s.ayarla({ tema: 'acik' })}><I n="sun" s={15} /></button>
            <button type="button" aria-label="Koyu tema" aria-pressed={s.koyuMu} onClick={() => s.ayarla({ tema: 'koyu' })}><I n="moon" s={15} /></button>
          </div>
          <h2 style={{ margin: '0 0 4px', fontSize: 22 }}>{baslik}</h2>
          {ilk && <div className="giris-adim">{['Mail', 'Kod', 'Davet', 'Şifre'].map((a, i) => <span key={a} className={i <= adimNo ? 'tamam' : ''}><i>{i < adimNo ? <I n="check" s={10} w={3} /> : i + 1}</i>{a}</span>)}</div>}
          <div className="etk" style={{ fontSize: 13, marginBottom: 16 }}>{aciklama[adim]}</div>

          {(adim === 'giris' || adim === 'ilk-mail' || adim === 'unut-mail') && (
            <div className="form-satir" style={{ marginBottom: 10 }}><label>E-posta</label><input className="alan" placeholder="ad.soyad@gtu.edu.tr" value={mail} onChange={(e) => setMail(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && ileri()} autoFocus={adim !== 'giris' || !mail} /></div>
          )}
          {adim === 'giris' && (
            <div className="form-satir" style={{ marginBottom: 4 }}>
              <label style={{ display: 'flex' }}>Şifre<button className="etk sag giris-link" onClick={() => git('unut-mail')}>Şifremi unuttum</button></label>
              <SifreAlan deger={sifre} degis={setSifre} yer="Şifren" autoFocus={!!mail} enter={ileri} />
            </div>
          )}
          {kodAdimi && <input className="alan" aria-label="Kod" autoComplete="one-time-code" placeholder="000000" inputMode="numeric" maxLength={8} value={kod} onChange={(e) => setKod(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Enter' && ileri()} autoFocus style={{ letterSpacing: '.3em', fontSize: 18 }} />}
          {adim === 'ilk-davet' && <input className="alan" placeholder="AE-XXXX-XXXX" value={davet} onChange={(e) => setDavet(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && ileri()} autoFocus style={{ letterSpacing: '.08em', fontSize: 17 }} />}
          {(adim === 'ilk-sifre' || adim === 'unut-sifre') && <>
            <div className="form-satir" style={{ marginBottom: 8 }}><label>{unut ? 'Yeni şifre' : 'Şifre'}</label><SifreAlan deger={sifre} degis={setSifre} yer="En az 8 karakter" autoFocus enter={ileri} /></div>
            <div className="form-satir" style={{ marginBottom: 6 }}><label>Şifre tekrar</label><SifreAlan deger={sifre2} degis={setSifre2} yer="Aynı şifreyi yaz" enter={ileri} /></div>
            <SifreKurallari sifre={sifre} />
          </>}
          {hata && <div className="giris-hata" style={{ fontSize: 12.5, marginTop: 6 }}>{hata}</div>}
          <button className="btn" style={{ marginTop: 12, padding: '10px 13px' }} onClick={ileri} disabled={bekle}>{bekle ? 'Bekle…' : buton[adim]} <I n="arrow-right" s={15} /></button>
          {kodAdimi && <button className="etk giris-link" style={{ marginTop: 10 }} onClick={() => { if (!ONLINE) return s.tost('Kod yeniden gönderildi'); void sb!.auth.signInWithOtp({ email: mail.trim().toLowerCase(), options: { shouldCreateUser: adim === 'ilk-kod' } }).then(({ error }) => (error ? setHata('Çok sık denedin. Biraz bekleyip tekrar dene.') : s.tost('Kod yeniden gönderildi'))) }}>Kodu tekrar gönder</button>}
          <div className="etk" style={{ marginTop: 12, fontSize: 13, textAlign: 'center' }}>
            {adim === 'giris' && <>İlk kez mi giriyorsun? <button className="giris-link" onClick={() => git('ilk-mail')}>Takıma katıl</button></>}
            {ilk && <>Hesabın var mı? <button className="giris-link" onClick={() => git('giris')}>Giriş yap</button></>}
            {(unut || adim === 'giris-kod') && <button className="giris-link" onClick={() => git('giris')}>Girişe dön</button>}
          </div>
          <AydinlatmaOku />
          {DEMO && <button className="btn ince" style={{ width: '100%', marginTop: 14 }} onClick={() => {
            if (!s.veri.uyeler.some((u) => u.id === 'enes')) return s.tost('Demo hesabı bulunamadı. Örnek veriyi yeniden yükle.')
            s.girisYap('enes')
          }}><I n="arrow-right" s={15} /> Demo olarak gir</button>}
        </div>
      </div>
    </div>
  )
}
