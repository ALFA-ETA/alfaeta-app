// Supabase Edge Function: üç adımlı taahhütname imzasını kaydeder ve imzalı PDF'in kopyasını üyenin kendi mailine yollar.
// {is:'imzala', ...}: üyenin mailine gelen kodla açılmış oturumun jetonunu (kodJeton) ister. Açık kalmış bir oturum tek başına imza atamaz.
// {is:'kopya'}: mail gidemediyse kopyayı yeniden yollar.
// Saat, metnin sürümü ve PDF'in SHA-256'sı burada yazılır; uygulamadan gelen değerlere güvenilmez.
// verify_jwt AÇIK. Secret: SMTP_KULLANICI, SMTP_SIFRE (takım Gmail'i ve uygulama şifresi).
import { createClient } from 'npm:@supabase/supabase-js@2'
import nodemailer from 'npm:nodemailer@7'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-alfaeta-surum',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (govde: unknown, status = 200) => new Response(JSON.stringify(govde), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } })
const KOD_OMRU_SN = 20 * 60
const EN_BUYUK = 15 * 1024 * 1024   // Gmail'in 25 MB sınırına ek kodlamasıyla da sığar

const ozetle = async (b: BufferSource) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('')
const saatYaz = (iso: string) => new Date(iso).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })
const yazi = (x: unknown, sinir: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, sinir) : '')

/** Jetonun mail koduyla ne zaman açıldığı (sn). getUser imzasını doğruladıktan sonra okunur. */
function kodZamani(jeton: string): number {
  try {
    const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(jeton.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))))
    return Math.max(0, ...(p.amr ?? []).filter((a: { method?: string }) => a.method === 'otp').map((a: { timestamp?: number }) => Number(a.timestamp) || 0))
  } catch { return 0 }
}

interface Izinler { siteAd: boolean; siteFoto: boolean; sosyal: boolean }
interface Kayit {
  id: string; sezon: string; uye_id: string; tam_ad: string; dosya_adi: string; ref: string; belge_hash: string; durum: string; imza_tarihi: string
  veri: { metinSurum?: number; metinOzet?: string; izinler?: Izinler; mail?: { zaman?: string; hata?: boolean }; onceki?: unknown[]; [k: string]: unknown }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ hata: 'Yalnızca POST desteklenir' }, 405)
  const g = await req.json().catch(() => null) as Record<string, unknown> | null
  if (g?.is !== 'imzala' && g?.is !== 'kopya' && g?.is !== 'hazir') return json({ hata: 'Bilinmeyen istek' }, 400)

  const kullanici = Deno.env.get('SMTP_KULLANICI'), sifre = Deno.env.get('SMTP_SIFRE')
  if (!kullanici || !sifre) return json({ hata: 'Mail gönderimi henüz ayarlanmadı, bu yüzden şu an imzalanamaz. Kaptanına haber ver.' }, 503)

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: benim } = await sb.auth.getUser((req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, ''))
  const ben = benim.user
  if (!ben?.email) return json({ hata: 'Oturumun geçersiz. Çıkış yapıp yeniden gir.' }, 401)
  const port = Number(Deno.env.get('SMTP_PORT') ?? 465)
  const postaci = () => nodemailer.createTransport({
    host: Deno.env.get('SMTP_HOST') ?? 'smtp.gmail.com', port, secure: port === 465, auth: { user: kullanici, pass: sifre },
    connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 40_000,
  })
  // Kaptan metni açmadan önce sorar: işlev kurulu mu, mail hesabına girilebiliyor mu
  if (g.is === 'hazir') {
    try { await postaci().verify() } catch (e) {
      console.error('smtp', e instanceof Error ? e.message : e)
      return json({ hata: 'Mail hesabına girilemedi, metin açılmadı. Mail şifresini kontrol et.' }, 503)
    }
    return json({ hazir: true })
  }
  const { data: uye, error: uyeHata } = await sb.from('uyeler').select('veri').eq('id', ben.id).eq('arsiv', false).maybeSingle()
  if (uyeHata) { console.error('uyeler', uyeHata.message); return json({ hata: 'Üyelik okunamadı, tekrar dene.' }, 500) }
  if (!uye || uye.veri.donduruldu || uye.veri.ayrildi) return json({ hata: 'Bu hesabın etkin üyeliği yok.' }, 403)
  const { data: sezonlar, error: sezonHata } = await sb.from('sezonlar').select('id, veri').eq('arsiv', false)
  if (sezonHata) { console.error('sezonlar', sezonHata.message); return json({ hata: 'Sezon okunamadı, tekrar dene.' }, 500) }
  const sezon = sezonlar.find((x) => x.veri.aktif)?.id as string | undefined
  if (!sezon) return json({ hata: 'Etkin sezon yok.' }, 409)

  const id = `th-${sezon}-${ben.id}`
  const { data: eski, error: eskiHata } = await sb.from('taahhutnameler').select('*').eq('id', id).maybeSingle<Kayit>()
  if (eskiHata) { console.error('taahhutnameler', eskiHata.message); return json({ hata: 'Kayıt okunamadı, tekrar dene.' }, 500) }

  const dosyaAl = async (ref: string) => {
    const { data, error } = await sb.storage.from('dosyalar').download(ref.replace(/^sb:/, ''))
    if (error || !data) { console.error('depo', error?.message); return null }
    return new Uint8Array(await data.arrayBuffer())
  }

  let k: Kayit, pdf: Uint8Array
  if (g.is === 'kopya') {
    if (!eski?.veri.metinSurum) return json({ hata: 'Gönderilecek imzalı belge yok.' }, 404)
    if (eski.veri.mail?.zaman) return json({ hata: 'Kopya zaten mailine gönderildi.' }, 409)
    const d = await dosyaAl(eski.ref)
    if (!d) return json({ hata: 'İmzalı PDF okunamadı, tekrar dene.' }, 500)
    k = eski; pdf = d
  } else {
    if (eski && eski.durum !== 'reddedildi') return json({ hata: 'Bu sezonun taahhütnamesini zaten imzaladın.' }, 409)

    const kodJeton = typeof g.kodJeton === 'string' ? g.kodJeton : ''
    const { data: kodlu } = await sb.auth.getUser(kodJeton)
    const kodAn = kodZamani(kodJeton)
    if (kodlu.user?.id !== ben.id || Date.now() / 1000 - kodAn > KOD_OMRU_SN) return json({ hata: 'Mail kodunun süresi doldu. Yeni kod iste.', kodGerek: true }, 403)

    const { data: metinler, error: metinHata } = await sb.from('taahhutname_metinleri').select('surum, ozet').eq('durum', 'yayinda').order('surum', { ascending: false }).limit(1)
    if (metinHata) { console.error('metin', metinHata.message); return json({ hata: 'Metin okunamadı, tekrar dene.' }, 500) }
    const metin = metinler[0]
    if (!metin) return json({ hata: 'İmzaya açık bir metin yok.' }, 409)
    if (metin.surum !== g.metinSurum || metin.ozet !== g.metinOzet) return json({ hata: 'Taahhütname metni az önce değişti. Sayfayı yenileyip yeni metni oku.' }, 409)

    const tamAd = yazi(g.tamAd, 120)
    if (tamAd.split(' ').length < 2) return json({ hata: 'Tam adını ve soyadını yaz.' }, 400)
    const ref = typeof g.ref === 'string' ? g.ref : ''
    const klasor = `sb:taahhutnameler/${sezon}/${ben.id}/`
    if (!ref.startsWith(klasor) || ref.slice(klasor.length).includes('/')) return json({ hata: 'Belge yolu geçersiz.' }, 400)
    const d = await dosyaAl(ref)
    if (!d || d.length > EN_BUYUK || new TextDecoder().decode(d.subarray(0, 5)) !== '%PDF-') return json({ hata: 'İmzalı PDF okunamadı, tekrar dene.' }, 400)
    pdf = d

    const iz = (g.izinler ?? {}) as Record<string, unknown>
    k = {
      id, sezon, uye_id: ben.id, tam_ad: tamAd, dosya_adi: yazi(g.dosyaAdi, 160) || 'taahhutname.pdf', ref,
      belge_hash: await ozetle(d as BufferSource), durum: 'bekliyor', imza_tarihi: new Date().toISOString(),
      veri: {
        birim: yazi(uye.veri.birim, 40), okul: yazi(g.okul, 200) || undefined, ogrenciNo: yazi(g.ogrenciNo, 40) || undefined, boyut: yazi(g.boyut, 20),
        metinSurum: metin.surum, metinOzet: metin.ozet, icerikKodu: yazi(g.icerikKodu, 64),
        aydinlatmaSurum: Number(g.aydinlatmaSurum) || 0, rizaSurum: Number(g.rizaSurum) || 0,
        izinler: { siteAd: iz.siteAd === true, siteFoto: iz.siteFoto === true, sosyal: iz.sosyal === true },
        dogrulama: { yontem: 'mail-kodu', mail: ben.email, zaman: new Date(kodAn * 1000).toISOString() },
        // Geri gönderilen önceki imzanın izi kaybolmaz
        onceki: eski ? [...(eski.veri.onceki ?? []), { ref: eski.ref, belge_hash: eski.belge_hash, imza_tarihi: eski.imza_tarihi, metinSurum: eski.veri.metinSurum }] : undefined,
      },
    }
    const yeni = { ...k, onaylayan: null, onay_tarihi: null, red_notu: null }
    const { data: yazilan, error: yazHata } = eski
      ? await sb.from('taahhutnameler').update(yeni).eq('id', id).eq('durum', 'reddedildi').select('id')
      : await sb.from('taahhutnameler').insert(yeni).select('id')
    if (yazHata || !yazilan?.length) { console.error('kayıt', yazHata?.message); return json({ hata: 'İmza kaydedilemedi, tekrar dene.' }, 500) }
  }

  // Kayıt yazıldıktan sonra: mail gidemezse imza geçerli kalır, üye ekrandan yeniden yollar
  const i = k.veri.izinler
  const evet = (x?: boolean) => (x ? 'izin verdin' : 'izin vermedin')
  let mail: { zaman?: string; hata?: boolean }
  try {
    await postaci().sendMail({
      from: { name: 'Alfa Eta', address: kullanici }, to: ben.email, subject: 'İmzaladığın taahhütnamenin kopyası',
      text: `Merhaba ${k.tam_ad},

Alfa Eta uygulamasında imzaladığın taahhütname ektedir. Bu mail senin kanıtındır, silme.

İmza zamanı: ${saatYaz(k.imza_tarihi)} (Türkiye saati)
Metnin sürümü: ${k.veri.metinSurum}
Metnin özeti (SHA-256): ${k.veri.metinOzet}
PDF'in özeti (SHA-256): ${k.belge_hash}

Seçimlerin:
- Adının ve görevinin sitede görünmesi: ${evet(i?.siteAd)}
- Fotoğrafının sitede görünmesi: ${evet(i?.siteFoto)}
- Fotoğraf ve videolarının sosyal medyada paylaşılması: ${evet(i?.sosyal)}

İznini istediğin zaman uygulamada Üye Kartları > Kartımı düzenle bölümünden ya da bu maile yanıt vererek değiştirebilirsin.
Bu belgeyi sen imzalamadıysan bu maile hemen yanıt ver.

GTÜ Alfa Eta Elektrikli Araç Takımı`,
      attachments: [{ filename: k.dosya_adi, content: pdf, contentType: 'application/pdf' }],
    })
    mail = { zaman: new Date().toISOString() }
  } catch (e) { console.error('mail', e instanceof Error ? e.message : e); mail = { hata: true } }

  k = { ...k, veri: { ...k.veri, mail } }
  // Yalnız bu imzaya yaz: arada kaptan geri gönderip üye yeniden imzaladıysa dokunma
  const { error: isaretHata } = await sb.from('taahhutnameler').update({ veri: k.veri }).eq('id', id).eq('belge_hash', k.belge_hash)
  if (isaretHata) console.error('mail işareti', isaretHata.message)
  if (g.is === 'kopya' && mail.hata) return json({ hata: 'Mail gönderilemedi, biraz sonra tekrar dene.' }, 502)
  return json({ kayit: k })
})
