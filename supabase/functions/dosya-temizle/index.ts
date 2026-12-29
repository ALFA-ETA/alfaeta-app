// Supabase Edge Function: silinen hesapların depodaki dosyalarını kalıcı siler.
// Gece çalışan suresi_dolan_hesaplari_sil (migration 0018) pg_net ile çağırır. İstek içerik taşımaz ve gövdesi okunmaz:
// işlev yalnız silinecek_dosyalar tablosunda sırada bekleyen yolları siler, bu yüzden verify_jwt kapalı olabilir.
import { createClient } from 'npm:@supabase/supabase-js@2'

const json = (govde: unknown, status = 200) => new Response(JSON.stringify(govde), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } })

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ hata: 'Yalnızca POST desteklenir' }, 405)
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  let silinen = 0
  for (let tur = 0; tur < 50; tur++) {
    const { data, error } = await sb.from('silinecek_dosyalar').select('yol').order('zaman').limit(100)
    if (error) { console.error('silinecek_dosyalar', error); return json({ hata: 'Liste okunamadı' }, 500) }
    if (!data.length) break
    const yollar = data.map((x) => x.yol as string)
    // Zaten olmayan dosya hata vermez; hata olursa yollar tabloda kalır ve ertesi gece yeniden denenir
    const { error: depoHata } = await sb.storage.from('dosyalar').remove(yollar)
    if (depoHata) { console.error('depo', depoHata); return json({ hata: 'Dosyalar silinemedi' }, 500) }
    const { error: siraHata } = await sb.from('silinecek_dosyalar').delete().in('yol', yollar)
    if (siraHata) { console.error('sıra', siraHata); return json({ hata: 'Sıra temizlenemedi' }, 500) }
    silinen += yollar.length
  }
  return json({ silinen })
})
