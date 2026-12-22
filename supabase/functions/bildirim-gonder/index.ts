// Supabase Edge Function: sıradaki bildirimleri telefonlara ve tarayıcılara gönderir (Web Push).
// Veritabanı (migration 0015, bildirim_uyandir) pg_net ile çağırır. İstek içerik taşımaz ve gövdesi okunmaz: işlev yalnız
// bildirimler tablosunda bekleyen satırları gönderir, bu yüzden dışarıdan çağrılması zararsızdır (verify_jwt kapalı).
// Elle girilecek secret yok: VAPID anahtarı ilk çalışmada üretilir, gizli yarısı Supabase Vault'ta durur.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const SITE = 'https://alfaeta-app.gtualfaeta.workers.dev'
const ACIL = new Set(['ariza', 'toplanti'])

interface Satir {
  anahtar: string; tur: string; baslik: string; metin: string; hedef: Record<string, string>; sessiz: boolean
  kalan_omur: number; cihaz_id: string; uc: string; p256dh: string; auth: string
}
interface Anahtar { acik: string; gizli: string }

const json = (govde: unknown, status = 200) => new Response(JSON.stringify(govde), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } })

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ hata: 'Yalnızca POST desteklenir' }, 405)
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const cagir = async <T>(ad: string, p?: Record<string, unknown>): Promise<T> => {
    const { data, error } = await sb.rpc(ad, p)
    if (error) throw new Error(`${ad}: ${error.message}`)
    return data as T
  }

  /** Geçici hatada (429, 5xx, ağ) bir kez daha dener. Dönen değer: servisin son durum kodu, ulaşılamadıysa 0 */
  const gonder = async (s: Satir, vapid: Anahtar): Promise<number> => {
    const istek = webpush.generateRequestDetails(
      { endpoint: s.uc, keys: { p256dh: s.p256dh, auth: s.auth } },
      JSON.stringify({ anahtar: s.anahtar, baslik: s.baslik, metin: s.metin, hedef: s.hedef, sessiz: s.sessiz }),
      { vapidDetails: { subject: SITE, publicKey: vapid.acik, privateKey: vapid.gizli }, TTL: s.kalan_omur, urgency: ACIL.has(s.tur) ? 'high' : 'normal' },
    )
    let kod = 0
    for (let i = 0; i < 2; i++) {
      if (i) await new Promise((r) => setTimeout(r, 1500))
      try {
        const r = await fetch(istek.endpoint, { method: 'POST', headers: istek.headers as Record<string, string>, body: istek.body, signal: AbortSignal.timeout(10_000) })
        await r.body?.cancel()
        kod = r.status
      } catch { kod = 0 }
      if (kod !== 0 && kod !== 429 && kod < 500) break
    }
    return kod
  }

  try {
    let [vapid] = await cagir<Anahtar[]>('bildirim_anahtar_oku')
    if (!vapid) {
      const y = webpush.generateVAPIDKeys();
      [vapid] = await cagir<Anahtar[]>('bildirim_anahtar_yaz', { p_acik: y.publicKey, p_gizli: y.privateKey })
    }
    let giden = 0, basarisiz = 0
    for (let tur = 0; tur < 10; tur++) {
      const satirlar = await cagir<Satir[]>('bildirim_al', { p_sinir: 100 })
      if (!satirlar.length) break
      const olu: string[] = []
      for (let i = 0; i < satirlar.length; i += 20) {
        await Promise.all(satirlar.slice(i, i + 20).map(async (s) => {
          let kod = 0
          try { kod = await gonder(s, vapid) } catch (e) { console.error('Bildirim hazırlanamadı', s.tur, e instanceof Error ? e.message : e) }
          if (kod >= 200 && kod < 300) giden++
          else { basarisiz++; if (kod === 404 || kod === 410) olu.push(s.uc); else console.error('Gönderilemedi', kod, new URL(s.uc).host) }
        }))
      }
      if (olu.length) await cagir('bildirim_olu_abonelik', { p_ucler: olu })
    }
    return json({ giden, basarisiz })
  } catch (e) {
    console.error(e)
    return json({ hata: 'Bildirimler gönderilemedi' }, 500)
  }
})
