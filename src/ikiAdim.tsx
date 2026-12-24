import { useRef, useState } from 'react'
import { geciciIstemci, ikiAdimDurum, ONLINE, sb } from './online'
import { useS } from './store'
import { Pencere } from './ui'

/**
 * İki adımlı giriş: şifreden sonra maile gelen kod. Kuralı veritabanı uygular (0024): açıksa yalnız kodla kurulan
 * oturum veriye ulaşır. Buradaki ekranlar yalnız o oturumu kurar.
 */

/** Bir dakika içinde ikinci istek: yeni mail gitmez */
export const KOD_YENI = 'Az önce bir kod istedin, yenisi gönderilmedi. Son gelen kodu yaz ya da bir dakika sonra yeni kod iste.'

export const kodHatasi = (t: string) =>
  /seconds/i.test(t) ? 'Az önce kod istedin. Bir dakika bekleyip tekrar dene.'
    : /rate/i.test(t) ? 'Şu an kod gönderilemiyor: saatlik mail sınırı doldu. Biraz sonra tekrar dene.'
      : /expired|invalid/i.test(t) ? 'Kod yanlış ya da süresi dolmuş. Yeni kod iste.'
        : 'Bir sorun oldu, tekrar dene.'

// Demo: tercih yalnız bu cihazda tutulur
const DEMO_IKI = 'alfaeta-iki-adim'
const demoListe = (): string[] => { try { return JSON.parse(localStorage.getItem(DEMO_IKI) ?? '[]') } catch { return [] } }
export const demoIkiAdim = (mail: string) => demoListe().includes(mail.toLowerCase())
const demoIkiYaz = (mail: string, acik: boolean) => {
  const m = mail.toLowerCase(), l = demoListe().filter((x) => x !== m)
  try { localStorage.setItem(DEMO_IKI, JSON.stringify(acik ? [...l, m] : l)) } catch { /* */ }
}

/** Açma ve kapatma: ikisi de maile gelen kodla onaylanır */
export function IkiAdimPenceresi({ mail, acik, degisti, kapat }: { mail: string; acik: boolean; degisti: (acik: boolean) => void; kapat: () => void }) {
  const s = useS()
  const [adim, setAdim] = useState<'bilgi' | 'kod'>('bilgi')
  const [kod, setKod] = useState('')
  const [hata, setHata] = useState('')
  const [bekle, setBekle] = useState(false)
  const istemci = useRef<ReturnType<typeof geciciIstemci> | null>(null)
  const dogrulandi = useRef(false)   // kod bir kez kullanılır; sonraki adım hata verirse aynı oturumla yeniden denenir
  const m = mail.trim().toLowerCase()

  const kodGonder = async () => {
    let yeniYok = false
    if (ONLINE) {
      istemci.current ??= geciciIstemci()
      const { error } = await istemci.current.auth.signInWithOtp({ email: m, options: { shouldCreateUser: false } })
      // Son bir dakikada istenen kod hâlâ geçerli: ilk adımda kod ekranına geçilir
      if (error && !(adim === 'bilgi' && /seconds/i.test(error.message))) return setHata(kodHatasi(error.message))
      yeniYok = !!error
    }
    if (yeniYok) setHata(KOD_YENI)
    dogrulandi.current = false; setKod(''); setAdim('kod')
  }

  const onayla = async () => {
    if (!/^\d{6,8}$/.test(kod.trim())) return setHata('Maile gelen kodu gir.')
    if (ONLINE && sb) {
      const g = istemci.current!
      if (!dogrulandi.current) {
        const { error } = await g.auth.verifyOtp({ email: m, token: kod.trim(), type: 'email' })
        if (error) return setHata(kodHatasi(error.message))
        dogrulandi.current = true
      }
      const { error } = await g.rpc('iki_adim_ayarla', { p_acik: !acik })
      if (error) {
        if (/kod_gerekli/.test(error.message)) { dogrulandi.current = false; return setHata('Kodun süresi doldu. Yeni kod iste.') }
        return setHata('Kaydedilemedi, tekrar dene.')
      }
      const oturum = (await g.auth.getSession()).data.session
      if (!acik && !(await ikiAdimDurum())?.kodlu && oturum) {
        // Bu cihazdaki oturum şifreyle kurulmuştu ve az önce kapandı: yerine kodla kurulan geçer
        const { error: gecis } = await sb.auth.setSession({ access_token: oturum.access_token, refresh_token: oturum.refresh_token })
        if (gecis) { await sb.auth.signOut({ scope: 'local' }); return }
      } else await g.auth.signOut({ scope: 'local' })
    } else demoIkiYaz(m, !acik)
    degisti(!acik)
    s.tost(acik ? 'İki adımlı giriş kapatıldı' : 'İki adımlı giriş açıldı')
    kapat()
  }

  const calistir = (is: () => Promise<void>) => {
    if (bekle) return
    setHata(''); setBekle(true)
    void is().catch(() => setHata('Bağlantı kurulamadı, tekrar dene.')).finally(() => setBekle(false))
  }
  const hataSatiri = hata && <div role="alert" style={{ color: '#D93838', fontSize: 12.5, marginTop: 8 }}>{hata}</div>
  return (
    <Pencere kapat={kapat} genislik={440}>
      <h2>{acik ? 'İki adımlı girişi kapat' : 'İki adımlı girişi aç'}</h2>
      {adim === 'bilgi' ? (
        <>
          {acik
            ? <div className="etk">Bundan sonra girişte yalnız mailin ve şifren sorulur. Kapatmak için mailine bir kod göndereceğiz.</div>
            : <ul className="madde">
                <li>Yeni bir girişte şifrenden sonra mailine gelen kodu da yazarsın. Şifreni bilen biri mailine ulaşamadan giremez.</li>
                <li>Açık kalan cihazlarda her seferinde kod sorulmaz.</li>
                <li>Şifreyle girdiğin diğer cihazlardan çıkış yapılır, oralarda bir kez kodla girersin.</li>
              </ul>}
          {hataSatiri}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn" disabled={bekle} onClick={() => calistir(kodGonder)}>Kod gönder</button></div>
        </>
      ) : (
        <>
          <div className="etk" style={{ marginBottom: 14 }}><b>{m}</b> <span>adresine gelen kodu yaz. Gelmediyse istenmeyen klasörüne bak.</span>{!ONLINE && <b> Demo: herhangi 6 rakam.</b>}</div>
          <input className="alan" aria-label="Kod" placeholder="000000" inputMode="numeric" autoComplete="one-time-code" maxLength={8} autoFocus value={kod} onChange={(e) => setKod(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Enter' && calistir(onayla)} style={{ letterSpacing: '.3em', fontSize: 18 }} />
          {hataSatiri}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 16 }}><button className="giris-link" disabled={bekle} onClick={() => calistir(kodGonder)}>Yeni kod iste</button><span style={{ flex: 1 }} /><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn" disabled={bekle} onClick={() => calistir(onayla)}>{acik ? 'Kapat' : 'Aç'}</button></div>
        </>
      )}
    </Pencere>
  )
}
