// Supabase Edge Function: üyenin giriş mailini değiştirir (Ayarlar > Hesabım > E-posta).
// Eski posta kutusuna erişim gerekmez: mezun olunca okul maili kapanabilir. Yerine iki şey birden istenir:
//   1) hesabın şifresi, 2) yeni posta kutusunun sahipliği (uygulama yeni maile giriş kodu yollar, kodla açılan oturumun jetonu buraya gelir).
// Kodla açılan geçici hesap silinir, mail asıl hesaba yazılır; üyenin kimliği (id) ve bütün kayıtları aynı kalır.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-alfaeta-surum',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (govde: unknown, status = 200) => new Response(JSON.stringify(govde), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ hata: 'Yalnızca POST desteklenir' }, 405)

  const govde = await req.json().catch(() => null) as { yeniJeton?: unknown; sifre?: unknown } | null
  if (typeof govde?.yeniJeton !== 'string' || typeof govde.sifre !== 'string' || !govde.yeniJeton || !govde.sifre) return json({ hata: 'Eksik bilgi' }, 400)

  const url = Deno.env.get('SUPABASE_URL')!
  const ayar = { auth: { persistSession: false, autoRefreshToken: false } }
  const yonetici = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, ayar)

  const jeton = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: benim } = await yonetici.auth.getUser(jeton)
  const ben = benim.user
  if (!ben?.email) return json({ hata: 'Oturumun geçersiz. Çıkış yapıp yeniden gir.' }, 401)

  // İki adımlı giriş açıksa çağıran oturum da mail koduyla kurulmuş olmalı (kural veritabanında, 0024)
  const cagiran = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { ...ayar, global: { headers: { Authorization: `Bearer ${jeton}` } } })
  const { data: tamam, error: tamamHata } = await cagiran.rpc('iki_adim_tamam')
  if (tamamHata) { console.error('iki_adim_tamam', tamamHata.message); return json({ hata: 'Oturumun denetlenemedi, tekrar dene.' }, 500) }
  if (tamam !== true) return json({ hata: 'Çıkış yapıp maile gelen kodla yeniden gir.' }, 403)

  const { data: uye, error: uyeHata } = await yonetici.from('uyeler').select('id').eq('id', ben.id).eq('arsiv', false).maybeSingle()
  if (uyeHata) { console.error('uyeler', uyeHata.message); return json({ hata: 'Üyelik okunamadı, tekrar dene.' }, 500) }
  if (!uye) return json({ hata: 'Bu hesabın takım üyeliği yok.' }, 403)

  const { data: yeniHesap } = await yonetici.auth.getUser(govde.yeniJeton)
  const yeni = yeniHesap.user
  if (!yeni?.email || !yeni.email_confirmed_at) return json({ hata: 'Yeni mail doğrulanamadı. Yeni kod iste.' }, 400)
  if (yeni.id === ben.id) return json({ hata: 'Bu zaten hesabının maili.' }, 400)

  // Şifre sunucuda da sorulur: açık kalmış bir oturum tek başına hesabı başka maile taşıyamaz
  const deneme = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, ayar)
  const { error: sifreHata } = await deneme.auth.signInWithPassword({ email: ben.email, password: govde.sifre })
  if (sifreHata) {
    if (sifreHata.status === 429) return json({ hata: 'Çok sık denedin. Biraz bekleyip tekrar dene.' }, 429)
    return json({ hata: 'Şifren yanlış.' }, 403)
  }
  await deneme.auth.signOut({ scope: 'local' })

  // Arşivdeki üyelik de sayılır: başkasının hesabı bu yolla silinemez
  const { data: sahibi, error: sahipHata } = await yonetici.from('uyeler').select('id').eq('id', yeni.id).maybeSingle()
  if (sahipHata) { console.error('uyeler', sahipHata.message); return json({ hata: 'Üyelik okunamadı, tekrar dene.' }, 500) }
  if (sahibi) return json({ hata: 'Bu mail başka bir üyeye ait.' }, 409)

  const { error: silHata } = await yonetici.auth.admin.deleteUser(yeni.id)
  if (silHata) { console.error('geçici hesap', silHata.message); return json({ hata: 'Mail değiştirilemedi, tekrar dene.' }, 500) }
  const { error: mailHata } = await yonetici.auth.admin.updateUserById(ben.id, { email: yeni.email, email_confirm: true })
  if (mailHata) { console.error('mail', mailHata.message); return json({ hata: 'Mail değiştirilemedi. Yeni kod isteyip tekrar dene.' }, 500) }

  // Buradan sonrası yalnız görünen bilgi: giriş maili değişti, hata olsa da işlem başarılı sayılır
  for (let i = 0; i < 2; i++) {
    const { data } = await yonetici.from('uyeler').select('veri').eq('id', ben.id).maybeSingle()
    const { error } = await yonetici.from('uyeler').update({ veri: { ...(data?.veri as object), mail: yeni.email } }).eq('id', data ? ben.id : '')
    if (data && !error) break
    console.error('uyeler.mail yazılamadı', error?.message)
  }
  const zaman = new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Istanbul' }).slice(0, 16).replace(' ', 'T')
  const id = `k${Date.now()}`
  const { error: kayitHata } = await yonetici.from('kayitlar').insert({ id, veri: { id, kisi: ben.id, tur: 'hesap', metin: 'e-postasını değiştirdi', zaman } })
  if (kayitHata) console.error('kayitlar', kayitHata.message)

  return json({ mail: yeni.email })
})
