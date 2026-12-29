// Supabase Edge Function: Azure'daki dosya için süreli yükleme ya da okuma adresi verir (verify_jwt açık).
// Yetki ve kota kararı veritabanında (0027: az_yukle_izni, az_oku_izni), çağıranın kendi oturumuyla sorulur.
// Secret'lar: AZ_HESAP (storage account adı), AZ_ANAHTAR (access key), AZ_KAP (varsayılan dosyalar). Anahtar yanıta ve loga yazılmaz.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { imzaliAdres } from './azure.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-alfaeta-surum',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (govde: unknown, status = 200) => new Response(JSON.stringify(govde), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ hata: 'Yalnızca POST desteklenir' }, 405)
  const g = await req.json().catch(() => null) as { islem?: unknown; yol?: unknown; boyut?: unknown } | null
  if (!g || typeof g.yol !== 'string' || (g.islem !== 'oku' && g.islem !== 'yukle')) return json({ hata: 'Eksik bilgi' }, 400)

  const hesap = Deno.env.get('AZ_HESAP'), anahtar = Deno.env.get('AZ_ANAHTAR')
  if (!hesap || !anahtar) return json({ hata: 'Azure deposu henüz kurulmadı' }, 503)

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data, error } = g.islem === 'oku'
    ? await sb.rpc('az_oku_izni', { p_yol: g.yol })
    : await sb.rpc('az_yukle_izni', { p_yol: g.yol, p_boyut: Number.isSafeInteger(g.boyut) ? g.boyut : 0 })
  if (error) { console.error('izin', error.message); return json({ hata: 'Yetki denetlenemedi, tekrar dene' }, 500) }
  if (data === 'dolu') return json({ hata: 'Depo dolu, kaptana haber ver' }, 507)
  if (data !== true && data !== 'tamam') return json({ hata: 'Bu dosya için yetkin yok' }, 403)

  // Okuma 24 saat (Supabase'deki adreslerle aynı), yükleme yavaş bağlantı için 2 saat
  const bitis = new Date(Date.now() + (g.islem === 'oku' ? 24 : 2) * 3600_000)
  const url = await imzaliAdres({ hesap, anahtar, kap: Deno.env.get('AZ_KAP') || 'dosyalar' }, g.yol, g.islem === 'oku' ? 'r' : 'c', bitis)
  return json({ url })
})
