// Gizlilik (KVKK, 22.12.2026): üyelere yönelik aydınlatma metni, "okudum" kaydı ve verilerini indirme.
// Bu metin bilgilendirmedir, onay değildir: açık rıza isteyen iki şey ayrıca sorulur ve geri alınabilir:
// web sitesinde ad ve fotoğraf (Üye Kartları > Kartımı düzenle) ve ZETA'ya soru sormak (zetaIzin, ilk soruda).
// Metnin anlamı değişirse AYDINLATMA_SURUM artırılır, herkese bir kez daha gösterilir.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Anahtar, I, Pencere } from './ui'
import { useS } from './store'
import { ONLINE, sb } from './online'
import { dosyaIndir } from './xlsx'
import { ZETA_IZIN_SURUM, zetaIzinBagla, zetaIzniVar } from './zeta'
import { mezunMu, zaman, type DemoVeri, type Uye } from './data/demo'

export const AYDINLATMA_SURUM = 2
export const ILETISIM = 'gtualfaeta@gtu.edu.tr'

/** İmzalanan taahhütnamenin 1. eki de bu metindir (src/TaahhutnameAdimlar.tsx) */
export const METIN: { baslik: string; maddeler: string[] }[] = [
  { baslik: 'Verilerinden kim sorumlu?', maddeler: [
    `Veri sorumlusu takımdır: Gebze Teknik Üniversitesi Robotik ve Otomasyon Kulübü bünyesindeki Alfa Eta Elektrikli Araç Takımı. İstekleri takım kaptanları yanıtlar. Her konuda ${ILETISIM} adresine yazabilirsin.`,
  ] },
  { baslik: 'Hangi bilgiler tutuluyor?', maddeler: [
    'Hesap: adın, e-postan, birimin, rolün ve katılış yılın. Şifren okunamaz biçimde saklanır, kimse göremez.',
    'Senin eklediklerin: fotoğraf, doğum günün (yıl tutulmaz), bölümün, bağlantıların, mesajların, ses kayıtların, raporların ve dosyaların.',
    'Takım çalışması: görevlerin, yoklama kayıtların, imzaladığın taahhütname (adın, imzan, verdiğin izinler ve yazarsan öğrenci numaran), giriş yaptığın cihazlar ve yaptığın işlemlerin kaydı.',
    'Hata bildirirsen yazdığın metin, sayfa adı, uygulama sürümü ve eklediğin ekran görüntüsü kaydedilir; yalnız sen ve kaptanlar görür.',
  ] },
  { baslik: 'Neden ve hangi dayanakla?', maddeler: [
    'Takımın işini yürütmek, görev dağıtmak, güvenliği sağlamak ve sezon arşivini tutmak için. Bilgiler uygulamaya senin girmenle ve uygulamayı kullanmanla otomatik toplanır.',
    `Dayanak: üyelik ilişkisinin yürütülmesi ve takımın meşru menfaati (KVKK madde 5/2-c ve 5/2-f). Sezon kadrolarında yalnız adın da bu dayanakla web sitesinde yayınlanabilir; kaldırılmasını istersen ${ILETISIM} adresine yazabilirsin. Fotoğrafının ve profilinin sitede görünmesi, fotoğraf ve videolarının sosyal medyada paylaşılması ve ZETA'ya yazdıklarının yapay zekâ hizmetlerine gitmesi yalnız açık rızana bağlıdır (madde 5/1 ve 9). İzni istediğin an geri alırsın, vermezsen uygulamanın geri kalanı aynı çalışır.`,
  ] },
  { baslik: 'Kim görebilir?', maddeler: [
    'Profilini ve e-postanı takım üyeleri, mesajları o kanalı görebilenler görür.',
    'Raporunun metnini, yoklama nedenini, taahhütnameni ve işlem kayıtlarını yalnız sen ve yetkili kaptanlar görür. Rapora eklediğin dosya Dosya Arşivi\'nde bütün üyelere açıktır.',
    'ZETA sohbetlerin uygulamada yalnız sana görünür. Sunucuyu yöneten kişi teknik olarak bütün kayıtlara ulaşabilir, bunu yalnız bakım ve güvenlik için yapar.',
  ] },
  { baslik: 'Nerede duruyor, kime gidiyor?', maddeler: [
    'Veriler Supabase\'in Almanya\'daki (Frankfurt) sunucusunda durur. Bağlantı ve sunucudaki kayıtlar şifrelidir ama uçtan uca şifreleme yoktur. Uygulamanın web sürümü Cloudflare üzerinden açılır, telefon bildirimleri cihazının bildirim servisinden geçer.',
    'Taahhütnameyi uygulamada mail koduyla imzalarsan imzalı PDF\'in bir kopyası takımın Gmail hesabından senin mailine gider. O kopya uygulamadaki kayıtların silinse de mail kutularında kalabilir, silinmesini isteyebilirsin.',
    'ZETA\'ya sorduğun soru, eklediğin metin ya da fotoğraf ve ilgili takım kayıtları cevap için Google\'a, o cevap veremezse NVIDIA\'ya gider. Kayıtlı üye adları kodla değiştirilir ama yazdığın her şey gizlenemez. Bu şirketler yazılanları hizmetlerini geliştirmek için kullanabilir. ZETA\'ya kişisel ya da gizli bilgi yazma.',
    'Bu hizmetler yurt dışındadır. Verilerin satılmaz, reklam için kullanılmaz.',
  ] },
  { baslik: 'Ne kadar süre?', maddeler: [
    'Üyeliğin boyunca. Takımdan ayrılınca hesabın kapanır, adın sezon arşivinde kalır.',
    'Hesabını silersen ya da silinmesini istersen kayıtların 14 gün sonra silinir. Şifreli yedeklerden en geç 8 hafta içinde çıkar.',
    'Kendiliğinden silinenler: bildirimler 14 gün, daveti kullanılmamış hesap 30 gün, ZETA soru sayıları 90 gün, kullanılmayan davet ve açılmayan cihaz kaydı 6 ay, işlem kayıtları 2 yıl sonra.',
  ] },
  { baslik: 'Hakların neler?', maddeler: [
    `KVKK madde 11'e göre verilerinin işlenip işlenmediğini, neden işlendiğini ve kime aktarıldığını öğrenmek; düzeltilmesini, silinmesini ve bunun aktarılan yerlere bildirilmesini istemek; yalnız otomatik sistemlerle hakkında çıkan bir sonuca itiraz etmek ve zararın varsa giderilmesini istemek hakkındır. Uygulamada verilerini kendin indirebilir, düzeltebilir ve hesabını silebilirsin. Gerisi için ${ILETISIM} adresine yaz, en geç 30 gün içinde ücretsiz cevap verilir. Cevap seni tatmin etmezse Kişisel Verileri Koruma Kurulu'na şikâyet edebilirsin.`,
  ] },
  { baslik: 'Başkalarının hakları', maddeler: [
    'Başkasının telefonunu, kimlik bilgisini ya da özel bilgisini paylaşma. Bir fotoğrafı yüklemeden önce içindekilerin haberi olsun; fotoğrafının kaldırılmasını isteyenin fotoğrafı kaldırılır.',
    'Yalnız paylaşma hakkın olan dosya ve görselleri yükle.',
  ] },
]

// İngilizcesi: METIN ile aynı sıra ve sayıda; Türkçesi değişince burası da değişir. Uyuşmazlıkta Türkçe metin geçerlidir.
const METIN_EN: typeof METIN = [
  { baslik: 'Who is responsible for your data?', maddeler: [
    `The data controller is the team: the Alfa Eta Electric Vehicle Team, part of the Robotics and Automation Club at Gebze Technical University. The team captains answer requests. You can write to ${ILETISIM} about anything.`,
  ] },
  { baslik: 'What is stored?', maddeler: [
    'Account: your name, email, unit, role and joining year. Your password is stored in unreadable form and nobody can see it.',
    'What you add: photo, birthday (no year), department, links, messages, voice recordings, reports and files.',
    'Team work: your tasks, attendance records, the commitment form you sign (your name, signature, the permissions you give and, if you enter it, student number), the devices you sign in on and a log of your actions.',
    'If you report a problem, your text, the page name, the app version and any screenshot you attach are stored; only you and the captains can see them.',
  ] },
  { baslik: 'Why, and on what legal basis?', maddeler: [
    'To run the team, assign tasks, keep things secure and maintain the season archive. Data is collected when you enter it and automatically as you use the app.',
    `Basis: carrying out the membership relationship and the team's legitimate interest (Turkish Law No. 6698, Articles 5/2-c and 5/2-f). Your name alone, as part of a season roster, may also be published on the website on this basis; you can ask for it to be removed by writing to ${ILETISIM}. Showing your photo and profile there, sharing your photos and videos on social media and sending what you write to ZETA to AI services rely only on your explicit consent (Articles 5/1 and 9). You can withdraw consent at any time; if you don\'t give it, the rest of the app works the same.`,
  ] },
  { baslik: 'Who can see it?', maddeler: [
    'Team members can see your profile and email. Messages are seen by those who can see that channel.',
    'Only you and authorized captains can see the text of your reports, attendance reasons, commitment form and activity log. Files you attach to a report are open to all members in the File Archive.',
    'Your ZETA chats are visible only to you in the app. The person who runs the server can technically reach all records and does so only for maintenance and security.',
  ] },
  { baslik: 'Where is it kept, who receives it?', maddeler: [
    'Data is kept on Supabase servers in Germany (Frankfurt). Connections and stored records are encrypted, but there is no end-to-end encryption. The web version is served through Cloudflare, and phone notifications pass through your device\'s notification service.',
    'If you sign the commitment form in the app with an email code, a copy of the signed PDF is sent to your email from the team\'s Gmail account. That copy may remain in the mailboxes after your records in the app are deleted; you can ask for it to be deleted.',
    'The question you ask ZETA, the text or photo you attach and related team records go to Google for an answer, or to NVIDIA if Google cannot answer. Registered member names are replaced with codes, but not everything you write can be hidden. These companies may use what is written to improve their services. Don\'t write personal or confidential information to ZETA.',
    'These services are outside Türkiye. Your data is not sold or used for advertising.',
  ] },
  { baslik: 'For how long?', maddeler: [
    'For as long as you are a member. When you leave the team your account is closed and your name stays in the season archive.',
    'If you delete your account or ask for deletion, your records are deleted 14 days later. They leave the encrypted backups within 8 weeks at the latest.',
    'Deleted automatically: notifications after 14 days, accounts that never used an invite after 30 days, ZETA question counts after 90 days, unused invites and inactive device records after 6 months, activity logs after 2 years.',
  ] },
  { baslik: 'What are your rights?', maddeler: [
    `Under Article 11 of the Law you may learn whether your data is processed, why, and who receives it; ask for it to be corrected or deleted and for recipients to be told; object to a result about you produced solely by automated systems; and claim compensation for damage. In the app you can download and correct your data and delete your account yourself. For anything else write to ${ILETISIM}; you get a free reply within 30 days at the latest. If the reply doesn't satisfy you, you can complain to the Turkish Personal Data Protection Board.`,
  ] },
  { baslik: 'Other people\'s rights', maddeler: [
    'Don\'t share someone else\'s phone number, ID or private information. Make sure people know before you upload a photo of them; photos are removed when a person in them asks.',
    'Only upload files and images you have the right to share.',
  ] },
]

export function AydinlatmaMetni() {
  const { ayar } = useS()
  return (
    <div className="secilebilir" style={{ lineHeight: 1.55 }}>
      {(ayar.dil === 'en' ? METIN_EN : METIN).map((b) => (
        <section key={b.baslik} style={{ marginBottom: 14 }}>
          <div style={{ fontWeight: 650, marginBottom: 3 }}>{b.baslik}</div>
          {b.maddeler.map((m) => <p key={m} style={{ margin: '0 0 6px' }}>{m}</p>)}
        </section>
      ))}
    </div>
  )
}

/** Giriş ekranı: metin, bilgi toplanmadan önce okunabilsin (KVKK madde 10) */
export function AydinlatmaOku() {
  const [acik, setAcik] = useState(false)
  return (
    <>
      <button type="button" className="etk giris-link" style={{ display: 'block', margin: '10px auto 0', fontSize: 12.5 }} onClick={() => setAcik(true)}>Kişisel verilerin nasıl kullanılıyor?</button>
      {acik && (
        <Pencere kapat={() => setAcik(false)} genislik={560}>
          <h2>Bilgilerin nasıl kullanılıyor?</h2>
          <div className="etk" style={{ margin: '4px 0 14px' }}>Kişisel verilerin korunması aydınlatma metni.</div>
          <div style={{ maxHeight: 'min(460px, 58vh)', overflowY: 'auto', paddingRight: 8 }} tabIndex={0}><AydinlatmaMetni /></div>
        </Pencere>
      )}
    </>
  )
}

/** Açık rıza: ilk ZETA sorusunda bir kez sorulur, kaydı üyenin kendi kaydında durur */
const zetaIzinYaz = (s: ReturnType<typeof useS>, ver: boolean) => s.guncelle((v) => ({
  ...v, uyeler: v.uyeler.map((x) => (x.id === s.ben!.id ? { ...x, zetaIzin: ver ? { surum: ZETA_IZIN_SURUM, zaman: zaman(0, new Date().toTimeString().slice(0, 5)) } : undefined } : x)),
}))

export function ZetaIzinPenceresi() {
  const s = useS()
  const [acik, setAcik] = useState(false)
  const bekleyen = useRef<((izin: boolean) => void)[]>([])
  useEffect(() => {
    zetaIzinBagla(() => new Promise((tamam) => { bekleyen.current.push(tamam); setAcik(true) }))
    return () => { zetaIzinBagla(null); bekleyen.current.splice(0).forEach((f) => f(false)) }
  }, [])
  const bitir = useCallback((izin: boolean) => { setAcik(false); bekleyen.current.splice(0).forEach((f) => f(izin)) }, [])
  const vazgec = useCallback(() => bitir(false), [bitir])
  if (!acik) return null
  return (
    <Pencere kapat={vazgec} genislik={460} sinif="zeta-izin">
      <h2>ZETA'ya izin veriyor musun?</h2>
      <p style={{ margin: '6px 0 10px', lineHeight: 1.55 }}>Sorduğun soru, eklediğin dosya ya da fotoğraf ve soruyla ilgili takım kayıtları cevap için yurt dışına, Google'a (o cevap veremezse NVIDIA'ya) gönderilir. Bu şirketler yazılanları hizmetlerini geliştirmek için kullanabilir.</p>
      <p className="etk" style={{ margin: 0, lineHeight: 1.55 }}>Üye adları kodla değiştirilir ama yazdığın her şey gizlenemez. İzin vermezsen uygulamanın geri kalanı aynı çalışır. İznini Ayarlar › Gizlilik ve verilerim bölümünden geri alabilirsin.</p>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
        <button className="btn ince" onClick={vazgec}>Şimdi değil</button>
        <button className="btn" onClick={() => { zetaIzinYaz(s, true); bitir(true) }}>İzin veriyorum</button>
      </div>
    </Pencere>
  )
}

export const aydinlatmaGerek = (u: Uye) => (u.aydinlatma?.surum ?? 0) < AYDINLATMA_SURUM

/** Girişten sonra bir kez gösterilir; "Okudum" kaydı üyenin kendi kaydına yazılır */
export function AydinlatmaPenceresi() {
  const s = useS()
  const u = s.ben!
  const [sonra, setSonra] = useState(false)   // kapatılırsa bir sonraki açılışta yeniden sorulur
  const okudum = () => s.guncelle((v) => ({
    ...v, uyeler: v.uyeler.map((x) => (x.id === u.id ? { ...x, aydinlatma: { surum: AYDINLATMA_SURUM, zaman: zaman(0, new Date().toTimeString().slice(0, 5)) } } : x)),
  }))
  if (sonra) return null
  return (
    <Pencere kapat={() => setSonra(true)} genislik={560}>
      <h2>Bilgilerin nasıl kullanılıyor?</h2>
      <div className="etk" style={{ margin: '4px 0 14px' }}>Kişisel verilerin korunması aydınlatma metni. İstediğinde Ayarlar › Gizlilik ve verilerim bölümünden yeniden okuyabilirsin.</div>
      <div style={{ maxHeight: 'min(420px, 52vh)', overflowY: 'auto', paddingRight: 8 }} tabIndex={0}><AydinlatmaMetni /></div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        <button className="btn ince" onClick={() => s.cikisYap()}>Çıkış yap</button>
        <button className="btn" onClick={okudum}>Okudum, anladım</button>
      </div>
    </Pencere>
  )
}

/** Kişinin kendisine ait bütün kayıtlar. Başkalarının kayıtlarından yalnız kişiyle ilgili kısım alınır. */
function verilerimiTopla(v: DemoVeri, u: Uye) {
  const id = u.id
  return {
    profil: u,
    sezonKayitlari: v.sezonlar.flatMap((z) => (z.kadro ?? []).filter((k) => k.uye === id).map((k) => ({ sezon: z.ad, ...k }))),
    mesajlar: v.mesajlar.filter((m) => m.yazar === id),
    tepkiVeOylar: v.mesajlar.flatMap((m) => {
      const tepkiler = Object.entries(m.tepkiler ?? {}).filter(([, l]) => l.includes(id)).map(([e]) => e)
      const oylar = (m.anket?.secenekler ?? []).filter((o) => o.oy.includes(id)).map((o) => o.ad)
      return tepkiler.length || oylar.length ? [{ mesaj: m.id, tepkiler, oylar }] : []
    }),
    raporlar: v.raporlar.filter((r) => r.uye === id),
    gorevler: v.gorevler.filter((g) => g.atanan === id || g.atayan === id || !!g.ekip?.includes(id)),
    dosyalar: v.dosyalar.filter((d) => d.yukleyen === id),
    fotograflar: v.galeri.filter((g) => g.yukleyen === id),
    duyurular: v.duyurular.filter((d) => d.yazar === id),
    testVeArizalar: v.testler.filter((t) => t.sorumlu === id || t.yapanlar.includes(id)),
    yoklama: Object.entries(v.yoklama).filter(([, l]) => l.includes(id)).map(([e]) => ({ etkinlik: e, ...v.yoklamaDetay?.[e]?.[id] })),
    calismaYanitlari: (v.yanitlar ?? []).filter((y) => y.uye === id),
    hataBildirimleri: (v.hataBildirimleri ?? []).filter((h) => h.yazar === id),
    sponsorAdaylari: (v.sponsorAdaylari ?? []).filter((a) => [a.ekleyen, a.sorumlu, a.mail?.yazan].includes(id) || a.gonderimler?.some((g) => g.kisi === id)),
    sponsorYanitlari: (v.sponsorYazilari ?? []).filter((y) => y.kisi === id && y.tur === 'giden'),
    sponsorGonderimleri: (v.sponsorGonderimleri ?? []).filter((g) => g.kisi === id),
    islemKayitlari: v.kayitlar.filter((k) => k.kisi === id),
  }
}

export function GizlilikBolumu({ hesabaGit }: { hesabaGit: () => void }) {
  const s = useS()
  const u = s.ben!
  const [iniyor, setIniyor] = useState(false)
  const indir = async () => {
    setIniyor(true)
    try {
      const sunucu: Record<string, unknown> = {}
      if (ONLINE && sb) {
        for (const [ad, tablo, alan] of [['zetaSohbetleri', 'zeta_sohbetler', 'uye_id'], ['zetaDegerlendirmeleri', 'zeta_geri_bildirim', 'uye_id'], ['taahhutnameler', 'taahhutnameler', 'uye_id'], ['cihazlar', 'cihazlar', 'uye_id'], ['bildirimler', 'bildirimler', 'uye_id']] as const) {
          if (mezunMu(u) && tablo === 'zeta_sohbetler') continue
          const { data, error } = await sb.from(tablo).select('*').eq(alan, u.id)
          if (error) throw new Error(error.message)
          sunucu[ad] = data
        }
      }
      const icerik = { aciklama: 'Alfa Eta uygulamasındaki kişisel verilerin', tarih: new Date().toISOString(), ...verilerimiTopla(s.veri, u), ...sunucu }
      await dosyaIndir('alfaeta-verilerim.json', new Blob([JSON.stringify(icerik, null, 2)], { type: 'application/json' }))
      s.tost('Verilerin indirildi')
    } catch (e) {
      s.tost(`Verilerin indirilemedi: ${e instanceof Error ? e.message : e}`)
    } finally { setIniyor(false) }
  }
  return (
    <>
      <h2>Gizlilik ve verilerim</h2>
      <div className="satir">
        <div style={{ flex: 1 }}><b style={{ fontWeight: 550 }}>Verilerimi indir</b><div className="etk">Profilin, mesajların, raporların ve sana ait diğer kayıtlar tek dosyada iner.</div></div>
        <button className="btn ince kucuk" disabled={iniyor} onClick={() => void indir()}><I n="download" s={13} /> {iniyor ? 'Hazırlanıyor…' : 'İndir'}</button>
      </div>
      {!mezunMu(u) && (
        <div className="satir">
          <div style={{ flex: 1 }}><b style={{ fontWeight: 550 }}>ZETA izni</b><div className="etk">Sorularının cevap için yurt dışındaki yapay zekâ hizmetlerine gitmesine izin verirsin. Kapatırsan ZETA bir sonraki soruda yeniden sorar.</div></div>
          <Anahtar acik={zetaIzniVar(u)} degis={(v) => zetaIzinYaz(s, v)} />
        </div>
      )}
      <div className="satir" style={{ marginBottom: 20 }}>
        <div style={{ flex: 1 }}><b style={{ fontWeight: 550 }}>Verilerimi sil</b><div className="etk">Hesabını sildiğinde kayıtların 14 gün sonra kalıcı olarak silinir.</div></div>
        <button className="btn ince kucuk" onClick={hesabaGit}>Hesabım'a git</button>
      </div>
      <div className="form-baslik" style={{ margin: '0 0 10px' }}>Aydınlatma metni</div>
      <AydinlatmaMetni />
    </>
  )
}
