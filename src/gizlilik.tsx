// Gizlilik (KVKK, 22.12.2026): üyelere yönelik aydınlatma metni, "okudum" kaydı ve verilerini indirme.
// Bu metin bilgilendirmedir, onay değildir: onay isteyen tek şey (web sitesinde görünmek) Ayarlar > Web & Bağlantılar'da ayrıca açılır.
// Metnin anlamı değişirse AYDINLATMA_SURUM artırılır, herkese bir kez daha gösterilir.
import { useState } from 'react'
import { I, Pencere } from './ui'
import { useS } from './store'
import { ONLINE, sb } from './online'
import { dosyaIndir } from './xlsx'
import { mezunMu, zaman, type DemoVeri, type Uye } from './data/demo'

export const AYDINLATMA_SURUM = 1
const ILETISIM = 'gtualfaeta@gmail.com'

const METIN: { baslik: string; maddeler: string[] }[] = [
  { baslik: 'Verilerinden kim sorumlu?', maddeler: [
    `GTÜ Alfa Eta Elektrikli Araç Takımı yönetimi (takım kaptanları). Her konuda ${ILETISIM} adresine yazabilirsin.`,
  ] },
  { baslik: 'Hangi bilgiler tutuluyor?', maddeler: [
    'Hesap: adın, e-postan, birimin, rolün ve katılış yılın. Şifren okunamaz biçimde saklanır, kimse göremez.',
    'Senin eklediklerin: fotoğraf, doğum günün (yıl tutulmaz), bölümün, bağlantıların, mesajların, raporların ve dosyaların.',
    'Takım çalışması: görevlerin, yoklama kayıtların, imzaladığın taahhütname, giriş yaptığın cihazlar ve yaptığın işlemlerin kaydı.',
  ] },
  { baslik: 'Neden ve hangi dayanakla?', maddeler: [
    'Takımın işini yürütmek, görev dağıtmak, güvenliği sağlamak ve sezon arşivini tutmak için. Bilgiler uygulamaya senin girmenle ve uygulamayı kullanmanla otomatik toplanır.',
    'Dayanak: üyelik ilişkisinin yürütülmesi ve takımın meşru menfaati (KVKK madde 5/2-c ve 5/2-f). Web sitesinde görünmen ise yalnız açık rızana bağlıdır, istediğin an kapatırsın.',
  ] },
  { baslik: 'Kim görebilir?', maddeler: [
    'Profilini ve e-postanı takım üyeleri, mesajları o kanalı görebilenler görür.',
    'Raporunun metnini, yoklama nedenini, taahhütnameni ve işlem kayıtlarını yalnız sen ve yetkili kaptanlar görür. Rapora eklediğin dosya Dosya Arşivi\'nde bütün üyelere açıktır.',
    'ZETA sohbetlerin uygulamada yalnız sana görünür. Sunucuyu yöneten kişi teknik olarak bütün kayıtlara ulaşabilir, bunu yalnız bakım ve güvenlik için yapar.',
  ] },
  { baslik: 'Nerede duruyor, kime gidiyor?', maddeler: [
    'Veriler Supabase\'in Almanya\'daki (Frankfurt) sunucusunda durur. Bağlantı ve sunucudaki kayıtlar şifrelidir ama uçtan uca şifreleme yoktur. Uygulamanın web sürümü Cloudflare üzerinden açılır, telefon bildirimleri cihazının bildirim servisinden geçer.',
    'ZETA\'ya sorduğun soru, eklediğin metin ya da fotoğraf ve ilgili takım kayıtları cevap için Google\'a, o cevap veremezse NVIDIA\'ya gider. Kayıtlı üye adları kodla değiştirilir ama yazdığın her şey gizlenemez. Bu şirketler yazılanları hizmetlerini geliştirmek için kullanabilir. ZETA\'ya kişisel ya da gizli bilgi yazma.',
    'Bu hizmetler yurt dışındadır. Verilerin satılmaz, reklam için kullanılmaz.',
  ] },
  { baslik: 'Ne kadar süre?', maddeler: [
    'Üyeliğin boyunca. Takımdan ayrılınca hesabın kapanır, adın sezon arşivinde kalır.',
    'Hesabını silersen ya da silinmesini istersen kayıtların 14 gün sonra silinir. Şifreli yedeklerden en geç 8 hafta içinde çıkar.',
  ] },
  { baslik: 'Hakların neler?', maddeler: [
    `KVKK madde 11'e göre verilerini öğrenmek, düzeltmek, silinmesini istemek ve işlenmesine itiraz etmek hakkındır. ${ILETISIM} adresine yaz, en geç 30 gün içinde ücretsiz cevap verilir. Cevap seni tatmin etmezse Kişisel Verileri Koruma Kurulu'na şikâyet edebilirsin.`,
  ] },
]

function AydinlatmaMetni() {
  return (
    <div className="secilebilir" style={{ lineHeight: 1.55 }}>
      {METIN.map((b) => (
        <section key={b.baslik} style={{ marginBottom: 14 }}>
          <div style={{ fontWeight: 650, marginBottom: 3 }}>{b.baslik}</div>
          {b.maddeler.map((m) => <p key={m} style={{ margin: '0 0 6px' }}>{m}</p>)}
        </section>
      ))}
    </div>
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
    yoklama: Object.entries(v.yoklama).filter(([, l]) => l.includes(id)).map(([e]) => ({ etkinlik: e, ...v.yoklamaDetay?.[e]?.[id] })),
    calismaYanitlari: (v.yanitlar ?? []).filter((y) => y.uye === id),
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
      <div className="satir" style={{ marginBottom: 20 }}>
        <div style={{ flex: 1 }}><b style={{ fontWeight: 550 }}>Verilerimi sil</b><div className="etk">Hesabını sildiğinde kayıtların 14 gün sonra kalıcı olarak silinir.</div></div>
        <button className="btn ince kucuk" onClick={hesabaGit}>Hesabım'a git</button>
      </div>
      <div className="form-baslik" style={{ margin: '0 0 10px' }}>Aydınlatma metni</div>
      <AydinlatmaMetni />
    </>
  )
}
