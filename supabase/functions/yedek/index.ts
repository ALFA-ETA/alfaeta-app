// Supabase Edge Function: takım verisinin haftalık şifreli yedeği.
// Gizli ALFA-ETA/alfaeta-yedek reposundaki GitHub Action pazar günleri çağırır ve çıktıyı orada saklar.
//
//  - Yalnız okur, veritabanına hiçbir şey yazmaz.
//  - Dışarı yalnız age ile ŞİFRELİ veri çıkar. Aşağıdaki açık anahtar sadece kilitler; açan gizli anahtar Enes'te,
//    ne Supabase'te ne GitHub'da vardır.
//  - Çağıranı GitHub'ın imzaladığı kimlik belgesiyle (OIDC) tanır: yalnız o reponun main dalındaki iş girebilir.
//    Bu yüzden saklanacak ortak bir şifre yoktur (verify_jwt kapalıdır, denetimi bu dosya yapar).
//
// İstek gövdesi: {is:'tablolar'} | {is:'liste'} | {is:'dosya', id}

import { createClient } from 'npm:@supabase/supabase-js@2'
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@6'
import { Encrypter } from 'npm:age-encryption@0.4.0'

const ACIK_ANAHTAR = 'age1j07nhxy0fx0jdwt4xschql42hun6dfxgs9800ke6nvppmaerde6s527qhy'
const REPO = 'ALFA-ETA/alfaeta-yedek'
const REPO_NO = 'YEDEK_REPO_NO'   // ad değişse ya da başkası aynı adı alsa bile yalnız bu repo

const GITHUB = 'https://token.actions.githubusercontent.com'
const anahtarlar = createRemoteJWKSet(new URL(`${GITHUB}/.well-known/jwks`))

const hata = (durum: number, mesaj: string) =>
  new Response(JSON.stringify({ hata: mesaj }), { status: durum, headers: { 'Content-Type': 'application/json; charset=utf-8' } })

async function yetkili(req: Request): Promise<boolean> {
  const belge = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!belge) return false
  try {
    const { payload } = await jwtVerify(belge, anahtarlar, { issuer: GITHUB, audience: 'alfaeta-yedek' })
    return String(payload.repository).toLowerCase() === REPO.toLowerCase()
      && payload.repository_id === REPO_NO && payload.ref === 'refs/heads/main'
  } catch { return false }
}

async function sifreli(veri: ReadableStream<Uint8Array>): Promise<Response> {
  const e = new Encrypter()
  e.addRecipient(ACIK_ANAHTAR)
  return new Response(await e.encrypt(veri), { headers: { 'Content-Type': 'application/octet-stream' } })
}

Deno.serve(async req => {
  if (req.method !== 'POST') return hata(405, 'Yalnız POST')
  if (!await yetkili(req)) return hata(401, 'Yetkisiz')

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const { is, id } = await req.json().catch(() => ({}))

  if (is === 'tablolar') {
    const { data, error } = await sb.rpc('yedek_al')
    if (error || typeof data !== 'string') { console.error('yedek_al', error); return hata(500, 'Tablolar okunamadı') }
    return sifreli(new Blob([data]).stream())
  }

  if (is === 'liste' || is === 'dosya') {
    // PostgREST tek seferde en çok 1000 satır verir: sayfa sayfa oku
    const liste: { id: string; kova: string; yol: string; boyut: number }[] = []
    for (;;) {
      const { data, error } = await sb.rpc('yedek_dosyalar').range(liste.length, liste.length + 999)
      if (error) { console.error('yedek_dosyalar', error); return hata(500, 'Dosya listesi okunamadı') }
      liste.push(...data)
      if (data.length < 1000) break
    }
    // Dosya adları kişisel bilgi içerebilir: dışarı yalnız kimlik ve boyut verilir
    if (is === 'liste') return Response.json(liste.map(d => ({ id: d.id, boyut: d.boyut })))

    const d = liste.find(x => x.id === id)
    if (!d) return hata(404, 'Dosya yok')
    const { data, error } = await sb.storage.from(d.kova).download(d.yol).asStream()
    if (error || !data) { console.error('indirme', d.id, error); return hata(502, 'Dosya indirilemedi') }
    return sifreli(data)
  }

  return hata(400, 'Bilinmeyen istek')
})
