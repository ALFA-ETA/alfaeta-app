// Supabase Edge Function: TEKNOFEST Elektromobil Kurallar Kitapçığı Otomatik Takip
// Resmi TEKNOFEST sayfasını tarar, Bölüm 1–7 PDF'lerindeki yeni sezon / revizyonları algılar,
// Gemini ile eski ve yeni kuralları karşılaştırır, Genel Sohbet'e ZETA duyurusu atar ve
// ALFA-ETA/alfaeta-elektronik reposunda inceleme PR'ı açar.
//
// Gerekli secret'lar:
//   ZETA_API_KEY            (Gemini API anahtarı — native PDF okuma için)
//   TEKNOFEST_TAKIP_SECRET  (GitHub Actions cron tetikleme anahtarı)
//   ZETA_GITHUB_TOKEN       (isteğe bağlı — alfaeta-elektronik reposuna otomatik PR açmak için)
//   ZETA_ELEKTRONIK_REPO    (isteğe bağlı, varsayılan: ALFA-ETA/alfaeta-elektronik)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const TEKNOFEST_URL = 'https://teknofest.org/tr/yarismalar/uluslararasi-elektrikli-arac-yarislari/'
const ELEKTRONIK_REPO = Deno.env.get('ZETA_ELEKTRONIK_REPO')?.trim() || 'ALFA-ETA/alfaeta-elektronik'
const GEMINI_MODEL = Deno.env.get('ZETA_MODEL')?.trim() || 'gemini-3.5-flash-lite'
const YEDEK_MODEL = 'gemini-3.6-flash'
const MAKS_PDF_BAYT = 14 * 1024 * 1024

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret, x-alfaeta-surum',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } })

interface BulunanBelge {
  id: string
  sezon: string
  bolumNo: number
  baslik: string
  url: string
  dosyaAdi: string
}

interface KayitliBelge {
  id: string
  sezon: string
  bolum_no: number | null
  baslik: string
  url: string
  dosya_adi: string
  metin_ozeti: string
}

interface KuralDegisiklik {
  kategori: 'elektronik' | 'mekanik' | 'kompozit' | 'idari'
  bolum: string
  onem: 'kritik' | 'orta' | 'bilgi'
  baslik: string
  eski: string
  yeni: string
  etki: string
}

function simdiTrStr(): string {
  const d = new Date(Date.now() + 3 * 3600_000)
  return d.toISOString().slice(0, 16)
}

function tarihTrStr(): string {
  const d = new Date(Date.now() + 3 * 3600_000)
  return `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${d.getUTCFullYear()}`
}

function htmlTemizle(s: string): string {
  return s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
}

function belgeleriAyikla(html: string): BulunanBelge[] {
  const sonuclar: BulunanBelge[] = []
  const gorulen = new Set<string>()
  const re = /<a[^>]+href="(https:\/\/cdn\.teknofest\.org\/[^"]+\.pdf)"[^>]*>([\s\S]*?)<\/a>/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(html)) !== null) {
    const url = m[1].trim()
    const baslik = htmlTemizle(m[2])
    if (!/kurallar\s+kitap/i.test(baslik) && !/b[öo]l[üu]m[_\s-]*[1-7]/i.test(url)) continue
    const bolumM = baslik.match(/B[öo]l[üu]m\s*(\d+)/i) || decodeURIComponent(url).match(/B[öo]l[üu]m[_\s-]*(\d+)/i)
    if (!bolumM) continue
    const bolumNo = Number(bolumM[1])
    if (!Number.isFinite(bolumNo) || bolumNo < 1 || bolumNo > 12) continue
    const id = `bolum-${bolumNo}`
    if (gorulen.has(id)) continue
    gorulen.add(id)
    const sezonM = baslik.match(/\b(20\d{2})\b/) || url.match(/\b(20\d{2})\b/)
    const sezon = sezonM ? sezonM[1] : String(new Date().getFullYear())
    const dosyaAdi = decodeURIComponent(url.split('/').pop() || `${id}.pdf`)
    sonuclar.push({ id, sezon, bolumNo, baslik: baslik || `${sezon} Kurallar Kitapçığı Bölüm ${bolumNo}`, url, dosyaAdi })
  }
  return sonuclar.sort((a, b) => a.bolumNo - b.bolumNo)
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(bin)
}

async function pdfIndirBase64(url: string): Promise<string | null> {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'alfaeta-zeta-kural-takip' } })
    if (!r.ok) return null
    const buf = new Uint8Array(await r.arrayBuffer())
    if (buf.byteLength === 0 || buf.byteLength > MAKS_PDF_BAYT) return null
    return bytesToBase64(buf)
  } catch {
    return null
  }
}

/** ZETA soruya uygun satırları seçtiği için her satır tek başına anlaşılır olmalı ve madde numarasını taşımalı */
const OZET_BICIMI = `"yeniOzet" biçimi: her satırda tek kural, satır başında kitapçıktaki madde numarası (ör. "Madde 4.e: Acil stop düğmesi en az 8 cm çaplı sarı daire içinde olmalı"). Satırları \\n ile ayır. Numara belgede yoksa uydurma, yalnız konu başlığını yaz. En fazla 12000 karakter.`

async function geminiPdfAnaliz(
  apiKey: string,
  belge: BulunanBelge,
  pdfBase64: string,
  oncekiOzet: string,
  ilkKurulum: boolean,
): Promise<{
  yeniOzet: string
  genelOzet: string
  degisiklikler: KuralDegisiklik[]
  elektronikNot?: string
} | null> {
  const prompt = ilkKurulum
    ? `Bu PDF, TEKNOFEST Uluslararası Elektrikli Araç Yarışları "${belge.baslik}" (${belge.sezon}) belgesidir.
Takım bu özeti hem kural sorularını yanıtlamak hem de gelecek yılın kitapçığıyla karşılaştırmak için kullanacak. Belgedeki tüm önemli teknik, elektriksel, mekanik, kompozit, güvenlik, ağırlık, boyut, sigorta, gerilim, akım, rapor, puan ve takvim kurallarını somut sayısal değerleriyle Türkçe yaz.
${OZET_BICIMI}
Yalnızca geçerli JSON döndür:
{"yeniOzet":"...","genelOzet":"","degisiklikler":[]}`
    : `Bu PDF, TEKNOFEST Uluslararası Elektrikli Araç Yarışları "${belge.baslik}" (${belge.sezon}) belgesinin YENİ sürümüdür.

AŞAĞIDA ÖNCEKİ SÜRÜMÜN ÖZETİ VAR:
${oncekiOzet || '(Önceki özet yok — ilk kez karşılaştırılıyor, en kritik maddeleri yeni kural olarak listele.)'}

GÖREVİN:
1. Yeni PDF ile önceki özeti karşılaştır. Gerçekten değişen, yeni eklenen veya kaldırılan önemli kuralları bul (yazım/biçim farklarını geç).
2. Her değişikliği şu kategorilerden birine koy: "elektronik", "mekanik", "kompozit", "idari".
3. Önem derecesini seç: "kritik" (araç teknik kontrolden kalabilir / donanım değişikliği gerekir), "orta" (tasarım/rapor ayarı gerekir), "bilgi" (takvim/idari güncelleme).
4. Gelecek karşılaştırmalar için yeni PDF'in eksiksiz özetini (sayısal değerlerle) "yeniOzet" alanına yaz. ${OZET_BICIMI}
5. Eğer Bölüm 2 veya Bölüm 3 ise ve elektrik/elektronik/batarya/BMS/motor/telemetri/acil stop/izolasyon maddeleri değiştiyse, "elektronikNot" alanına ALFA-ETA/alfaeta-elektronik reposundaki kurallar klasörü için kısa Markdown özeti yaz.

Yalnızca geçerli JSON döndür:
{
  "yeniOzet": "...",
  "genelOzet": "1-2 cümlelik kısa özet",
  "degisiklikler": [
    {
      "kategori": "elektronik",
      "bolum": "${belge.baslik}",
      "onem": "kritik",
      "baslik": "Kısa başlık",
      "eski": "Önceki sürümdeki değer/kural (yoksa 'Yoktu')",
      "yeni": "Yeni sürümdeki değer/kural",
      "etki": "Takım için ne anlama geliyor, ne yapılmalı"
    }
  ],
  "elektronikNot": "İsteğe bağlı Markdown özet"
}`

  const istek = (model: string) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },   // anahtar adreste değil başlıkta: günlüklere düşmez
    signal: AbortSignal.timeout(90_000),
    body: JSON.stringify({
      contents: [{
        role: 'user',
        parts: [
          { inline_data: { mime_type: 'application/pdf', data: pdfBase64 } },
          { text: prompt },
        ],
      }],
      generationConfig: {
        temperature: 0.15,
        responseMimeType: 'application/json',
      },
    }),
  })
  let r = await istek(GEMINI_MODEL)
  if (!r.ok && YEDEK_MODEL !== GEMINI_MODEL && (r.status === 404 || r.status === 429 || r.status >= 500)) r = await istek(YEDEK_MODEL)
  if (!r.ok) { console.error(`Gemini ${belge.id}: ${r.status} ${(await r.text().catch(() => '')).slice(0, 300)}`); return null }
  const d = await r.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
  const metin = d.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
  if (!metin) return null
  try {
    const parsed = JSON.parse(metin) as {
      yeniOzet?: string | string[]
      genelOzet?: string
      degisiklikler?: KuralDegisiklik[]
      elektronikNot?: string
    }
    return {
      yeniOzet: (Array.isArray(parsed.yeniOzet) ? parsed.yeniOzet.join('\n') : String(parsed.yeniOzet ?? '')).slice(0, 14_000),
      genelOzet: String(parsed.genelOzet ?? '').slice(0, 600),
      degisiklikler: Array.isArray(parsed.degisiklikler) ? parsed.degisiklikler.slice(0, 30) : [],
      elektronikNot: parsed.elektronikNot ? String(parsed.elektronikNot).slice(0, 8000) : undefined,
    }
  } catch {
    return null
  }
}

function ghHeaders(token: string): Record<string, string> {
  return {
    'Authorization': `Bearer ${token}`,
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'alfaeta-zeta-kural-takip',
  }
}

function utf8Base64(s: string): string {
  const bytes = new TextEncoder().encode(s)
  return bytesToBase64(bytes)
}

async function elektronikReposundaPrAc(
  token: string,
  sezon: string,
  belgeler: BulunanBelge[],
  degisiklikler: KuralDegisiklik[],
  elektronikNotlar: string[],
  genelOzet: string,
): Promise<string | null> {
  try {
    const h = ghHeaders(token)
    const refR = await fetch(`https://api.github.com/repos/${ELEKTRONIK_REPO}/git/ref/heads/main`, { headers: h })
    if (!refR.ok) return null
    const sha = ((await refR.json()) as { object?: { sha?: string } }).object?.sha
    if (!sha) return null

    const damga = new Date().toISOString().slice(0, 10)
    const dal = `kurallar/teknofest-${sezon}-${damga}-${Math.random().toString(36).slice(2, 6)}`
    const dalR = await fetch(`https://api.github.com/repos/${ELEKTRONIK_REPO}/git/refs`, {
      method: 'POST',
      headers: { ...h, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ref: `refs/heads/${dal}`, sha }),
    })
    if (!dalR.ok) return null

    const dosyaYaz = async (yol: string, icerik: string, mesaj: string) => {
      const mevcutR = await fetch(`https://api.github.com/repos/${ELEKTRONIK_REPO}/contents/${yol}?ref=${dal}`, { headers: h })
      let mevcutSha: string | undefined
      if (mevcutR.ok) mevcutSha = ((await mevcutR.json()) as { sha?: string }).sha
      const yazR = await fetch(`https://api.github.com/repos/${ELEKTRONIK_REPO}/contents/${yol}`, {
        method: 'PUT',
        headers: { ...h, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: mesaj, content: utf8Base64(icerik), branch: dal, ...(mevcutSha ? { sha: mevcutSha } : {}) }),
      })
      if (!yazR.ok) throw new Error(`${yol} yazılamadı (${yazR.status})`)
    }

    // 1. Güncel kaynak-takip.json
    const kaynakJson = JSON.stringify({
      kaynak: TEKNOFEST_URL,
      sonKontrol: tarihTrStr(),
      sezon,
      belgeler: belgeler.map((b) => ({ id: b.id, bolumNo: b.bolumNo, sezon: b.sezon, baslik: b.baslik, dosyaAdi: b.dosyaAdi, url: b.url })),
    }, null, 2) + '\n'
    await dosyaYaz('kurallar/kaynak-takip.json', kaynakJson, `kurallar: ${sezon} TEKNOFEST kaynak listesini güncelle`)

    // 2. Otomatik değişiklik özeti
    const elDegisiklik = degisiklikler.filter((d) => d.kategori === 'elektronik')
    const digerDegisiklik = degisiklikler.filter((d) => d.kategori !== 'elektronik')
    const mdSatir = (d: KuralDegisiklik) =>
      `- **[${d.onem.toUpperCase()}] ${d.baslik}** *(${d.bolum})*\n  - Eski: ${d.eski}\n  - Yeni: ${d.yeni}\n  - Etki: ${d.etki}`

    const ozetMd = [
      `# TEKNOFEST ${sezon} Kurallar Kitapçığı Değişiklik Özeti`,
      '',
      `> Otomatik oluşturuldu: ${tarihTrStr()} (ZETA Kural Takip). Birleştirmeden önce kaptan/owner onayı gerekir.`,
      '',
      genelOzet,
      '',
      '## Elektrik / Elektronik Değişiklikleri',
      ...(elDegisiklik.length ? elDegisiklik.map(mdSatir) : ['- Elektrik/elektronik maddelerinde önemli değişiklik tespit edilmedi.']),
      '',
      ...(elektronikNotlar.length ? ['## Ayrıntılı Elektronik Notları', ...elektronikNotlar, ''] : []),
      '## Diğer Birimler (Mekanik / Kompozit / İdari)',
      ...(digerDegisiklik.length ? digerDegisiklik.map(mdSatir) : ['- Diğer birimlerde önemli değişiklik tespit edilmedi.']),
      '',
      '## Kaynak PDF Linkleri',
      ...belgeler.map((b) => `- [${b.baslik}](${b.url})`),
      '',
    ].join('\n')

    await dosyaYaz(`kurallar/${sezon}/degisiklik-ozeti-${damga}.md`, ozetMd, `kurallar: ${sezon} TEKNOFEST değişiklik özeti (ZETA)`)

    const prBody = [
      `## TEKNOFEST ${sezon} Kurallar Kitapçığı Güncellemesi`,
      '',
      genelOzet,
      '',
      `- Toplam tespit edilen değişiklik: **${degisiklikler.length}** (Elektronik: **${elDegisiklik.length}**)`,
      `- Kaynak: ${TEKNOFEST_URL}`,
      '',
      '> Bu PR ZETA otomatik kural takibi tarafından açılmıştır. `kurallar/README.md` ve `elektrik-kurallari.md` dosyalarını inceleyip onayladıktan sonra birleştirin.',
    ].join('\n')

    const prR = await fetch(`https://api.github.com/repos/${ELEKTRONIK_REPO}/pulls`, {
      method: 'POST',
      headers: { ...h, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: `kurallar: TEKNOFEST ${sezon} kitapçık güncellemesi (${tarihTrStr()})`,
        head: dal,
        base: 'main',
        body: prBody,
        draft: true,
      }),
    })
    if (!prR.ok) return null
    const pr = await prR.json() as { html_url?: string }
    return pr.html_url ?? null
  } catch (e) {
    console.error('Elektronik PR açılamadı', e)
    return null
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ hata: 'Yalnızca POST desteklenir' }, 405)

  const sbUrl = Deno.env.get('SUPABASE_URL')!
  const sbAnon = Deno.env.get('SUPABASE_ANON_KEY')!
  const sbService = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const cronSecret = Deno.env.get('TEKNOFEST_TAKIP_SECRET')?.trim() || ''
  const apiKey = Deno.env.get('ZETA_API_KEY')?.trim() || ''

  // Yetki kontrolü: ya x-cron-secret ya da kaptan/ana JWT
  const gelenSecret = req.headers.get('x-cron-secret')?.trim() || ''
  let yetkili = !!cronSecret && gelenSecret === cronSecret
  if (!yetkili) {
    const auth = req.headers.get('Authorization') ?? ''
    if (auth.startsWith('Bearer ')) {
      const sbUser = createClient(sbUrl, sbAnon, { global: { headers: { Authorization: auth, 'x-alfaeta-surum': req.headers.get('x-alfaeta-surum') || '99.0.0' } } })
      const { data: userData } = await sbUser.auth.getUser()
      if (userData?.user) {
        const { data: uyeRow } = await sbUser.from('uyeler').select('veri').eq('id', userData.user.id).eq('arsiv', false).maybeSingle()
        const rol = (uyeRow?.veri as { rol?: string } | null)?.rol
        if (rol === 'ana' || rol === 'kaptan') yetkili = true
      }
    }
  }
  if (!yetkili) return json({ hata: 'Yetkisiz istek' }, 401)
  if (!apiKey) return json({ hata: 'ZETA_API_KEY tanımlı değil' }, 503)

  let body: { zorla?: boolean; duyur?: boolean } = {}
  try { body = await req.json() } catch { /* boş gövde olabilir */ }

  // 1. TEKNOFEST sayfasını çek
  const sayfaR = await fetch(TEKNOFEST_URL, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AlfaEtaZeta/1.0)' } })
  if (!sayfaR.ok) return json({ hata: `TEKNOFEST sayfası okunamadı (${sayfaR.status})` }, 502)
  const html = await sayfaR.text()
  const bulunanlar = belgeleriAyikla(html)
  if (!bulunanlar.length) return json({ hata: 'Sayfada Kurallar Kitapçığı PDF bağlantısı bulunamadı' }, 502)

  // 2. Mevcut kayıtları oku
  const sbAdmin = createClient(sbUrl, sbService)
  const { data: kayitRows, error: kayitErr } = await sbAdmin.from('teknofest_kural_belgeleri').select('*')
  if (kayitErr) return json({ hata: `Veritabanı okuma hatası: ${kayitErr.message}` }, 500)

  const kayitMap = new Map<string, KayitliBelge>()
  for (const r of (kayitRows ?? []) as KayitliBelge[]) kayitMap.set(r.id, r)
  const ilkKurulum = kayitMap.size === 0

  const degisenler = body.zorla
    ? bulunanlar
    : bulunanlar.filter((b) => {
      const eski = kayitMap.get(b.id)
      return !eski || eski.url !== b.url || eski.dosya_adi !== b.dosyaAdi
    })

  if (!degisenler.length) {
    // Özeti boş kalmış kitapçıklar sessizce tamamlanır (duyuru ve PR yok). Süre sınırı yüzünden her çalışmada en çok 3 kitapçık.
    const ozetsiz = bulunanlar.filter((b) => !kayitMap.get(b.id)?.metin_ozeti?.trim())
    const tamamlanan: string[] = []
    await Promise.all(ozetsiz.slice(0, 3).map(async (belge) => {
      try {
        const pdfB64 = await pdfIndirBase64(belge.url)
        if (!pdfB64) console.error(`${belge.id}: PDF indirilemedi ya da ${MAKS_PDF_BAYT} bayttan büyük`)
        const analiz = pdfB64 && await geminiPdfAnaliz(apiKey, belge, pdfB64, '', true)
        if (!analiz || !analiz.yeniOzet.trim()) return
        const { error } = await sbAdmin.from('teknofest_kural_belgeleri').update({ metin_ozeti: analiz.yeniOzet, guncelleme: new Date().toISOString() }).eq('id', belge.id)
        if (error) console.error(`${belge.id} özeti yazılamadı`, error.message)
        else tamamlanan.push(belge.id)
      } catch (e) { console.error(`${belge.id} özetlenemedi`, e) }
    }))
    return json({
      durum: 'guncel',
      mesaj: 'Yeni veya güncellenmiş TEKNOFEST kural belgesi yok.',
      belgeSayisi: bulunanlar.length,
      ...(ozetsiz.length ? { ozetTamamlanan: tamamlanan, ozetKalan: ozetsiz.length - tamamlanan.length } : {}),
    })
  }

  // 3. Değişen PDF'leri indir ve Gemini ile analiz et
  const tumDegisiklikler: KuralDegisiklik[] = []
  const ozetParcalari: string[] = []
  const elektronikNotlar: string[] = []
  const degisenBelgeOzet: { id: string; baslik: string; url: string; oncekiUrl?: string; durum: 'yeni' | 'guncellendi' }[] = []

  // Belgeler üçer üçer işlenir (hepsi sırayla süre sınırına, aynı anda bellek sınırına takılır)
  const analizler = new Map<string, NonNullable<Awaited<ReturnType<typeof geminiPdfAnaliz>>>>()
  const kuyruk = [...degisenler]
  await Promise.all([0, 1, 2].map(async () => {
    for (let belge = kuyruk.shift(); belge; belge = kuyruk.shift()) {
      try {
        const pdfB64 = await pdfIndirBase64(belge.url)
        const analiz = pdfB64 && await geminiPdfAnaliz(apiKey, belge, pdfB64, kayitMap.get(belge.id)?.metin_ozeti ?? '', ilkKurulum && !body.duyur)
        if (analiz) analizler.set(belge.id, analiz)
      } catch (e) { console.error(`${belge.id} incelenemedi`, e) }
    }
  }))

  // İncelenemeyen belge kaydedilmez: adresi eski kaldığı için bir sonraki çalışmada yeniden denenir
  const islenenler = degisenler.filter((b) => analizler.has(b.id))
  const incelenemeyen = degisenler.filter((b) => !analizler.has(b.id)).map((b) => b.baslik)
  if (!islenenler.length) return json({ hata: 'Değişen belgeler incelenemedi, sonraki çalışmada yeniden denenecek.', incelenemeyen }, 502)

  for (const belge of islenenler) {
    const eski = kayitMap.get(belge.id), analiz = analizler.get(belge.id)!
    if (analiz.genelOzet) ozetParcalari.push(analiz.genelOzet)
    tumDegisiklikler.push(...analiz.degisiklikler)
    if (analiz.elektronikNot) elektronikNotlar.push(`### ${belge.baslik}\n${analiz.elektronikNot}`)
    degisenBelgeOzet.push({
      id: belge.id,
      baslik: belge.baslik,
      url: belge.url,
      ...(eski?.url ? { oncekiUrl: eski.url } : {}),
      durum: eski ? 'guncellendi' : 'yeni',
    })
  }
  const belgeleriKaydet = async () => {
    const { error } = await sbAdmin.from('teknofest_kural_belgeleri').upsert(islenenler.map((belge) => ({
      id: belge.id,
      sezon: belge.sezon,
      bolum_no: belge.bolumNo,
      baslik: belge.baslik,
      url: belge.url,
      dosya_adi: belge.dosyaAdi,
      metin_ozeti: analizler.get(belge.id)!.yeniOzet || (kayitMap.get(belge.id)?.metin_ozeti ?? ''),
      guncelleme: new Date().toISOString(),
    })))
    return error
  }

  // İlk kurulumda (temel kayıt oluşturma) duyur:true verilmediyse sohbete mesaj atma
  if (ilkKurulum && !body.duyur) {
    const kayitHata = await belgeleriKaydet()
    if (kayitHata) return json({ hata: `Belgeler kaydedilemedi: ${kayitHata.message}` }, 500)
    return json({
      durum: 'ilk_kurulum',
      mesaj: `${islenenler.length} TEKNOFEST kural belgesi temel referans olarak kaydedildi.`,
      belgeler: degisenBelgeOzet.map((b) => b.baslik),
      incelenemeyen,
    })
  }

  // 4. Güncelleme kaydı oluştur
  const yeniSezon = islenenler[0].sezon
  const oncekiSezon = kayitMap.get(islenenler[0].id)?.sezon ?? [...kayitMap.values()].map((b) => b.sezon).sort().pop() ?? null
  const yeniSezonMu = Boolean(oncekiSezon && oncekiSezon !== yeniSezon)
  const baslik = yeniSezonMu
    ? `YENİ ${yeniSezon} TEKNOFEST KURALLARI GELDİ`
    : `TEKNOFEST ${yeniSezon} KURALLARI GÜNCELLENDİ`
  const genelOzet = ozetParcalari.slice(0, 3).join(' ') ||
    `${islenenler.length} kitapçıkta güncelleme tespit edildi (${islenenler.map((b) => `Bölüm ${b.bolumNo}`).join(', ')}).`

  // 5. Elektronik reposunda taslak PR aç (token varsa)
  const ghToken = Deno.env.get('ZETA_GITHUB_TOKEN')?.trim() || ''
  let elektronikPrUrl: string | null = null
  if (ghToken) {
    elektronikPrUrl = await elektronikReposundaPrAc(ghToken, yeniSezon, bulunanlar, tumDegisiklikler, elektronikNotlar, genelOzet)
  }

  const guncellemeId = `tk-${yeniSezon}-${Date.now().toString(36)}`
  const { error: guncellemeHata } = await sbAdmin.from('teknofest_kural_guncellemeleri').insert({
    id: guncellemeId,
    sezon: yeniSezon,
    onceki_sezon: oncekiSezon,
    baslik,
    ozet: genelOzet,
    degisiklikler: tumDegisiklikler,
    belgeler: degisenBelgeOzet,
    elektronik_pr_url: elektronikPrUrl,
  })
  if (guncellemeHata) return json({ hata: `Güncelleme kaydedilemedi: ${guncellemeHata.message}` }, 500)
  const belgeHata = await belgeleriKaydet()
  if (belgeHata) console.error('Belge kayıtları yazılamadı', belgeHata.message)

  // 6. Genel Sohbet kanalına ZETA bildirim kartı gönder
  const kritikSayisi = tumDegisiklikler.filter((d) => d.onem === 'kritik').length
  const mesajId = `m-${guncellemeId}`
  const mesajVeri = {
    id: mesajId,
    kanal: 'genel',
    yazar: 'alfaeta',
    zaman: simdiTrStr(),
    metin: `${baslik} — ${genelOzet}`,
    kuralGuncelleme: {
      id: guncellemeId,
      sezon: yeniSezon,
      ...(oncekiSezon ? { oncekiSezon } : {}),
      baslik,
      ozet: genelOzet,
      degisiklikSayisi: tumDegisiklikler.length,
      kritikSayisi,
      belgeSayisi: islenenler.length,
      ...(elektronikPrUrl ? { elektronikPrUrl } : {}),
    },
  }
  const { error: mesajHata } = await sbAdmin.from('mesajlar').insert({ id: mesajId, veri: mesajVeri, arsiv: false })
  if (mesajHata) console.error('Sohbet duyurusu yazılamadı', mesajHata.message)

  return json({
    durum: 'guncellendi',
    guncellemeId,
    baslik,
    degisiklikSayisi: tumDegisiklikler.length,
    kritikSayisi,
    elektronikPrUrl,
    incelenemeyen,
  })
})
