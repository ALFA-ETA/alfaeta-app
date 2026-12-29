// ZETA AI istemci katmanı: online modda Supabase Edge Function ('zeta') çağrılır,
// API anahtarı henüz kurulmadıysa veya demo modundaysa yerel arama motoruna (botEnvanter + yerel indeks) düşer.
import { botCevap } from './botEnvanter'
import { etkinlikBenim } from './hesap'
import { bugunStr, gorevBittiMi, type BirimId, type DemoVeri, type Uye } from './data/demo'
import { ONLINE, sb } from './online'

export type ZetaMod = 'genel' | 'malzeme'
export type ZetaSeviye = 'hizli' | 'dengeli' | 'pro'
export interface ZetaEk { ad: string; icerik: string; etiket?: string; /** Küçültülmüş fotoğraf (data URL) */ resim?: string }
/** Cevabın dayandığı kayıt ya da belge */
export interface ZetaKaynak { tur: 'test' | 'ttr' | 'rapor' | 'gorev' | 'etkinlik' | 'duyuru' | 'dosya' | 'malzeme' | 'kural' | 'repo'; ad: string; id?: string; url?: string }
/** Üyenin onayını bekleyen kayıt taslağı; sonuc yazılınca taslak kapanır (id yoksa vazgeçilmiştir) */
export interface ZetaKayit {
  tur: 'ariza' | 'gorev' | 'malzeme'; baslik?: string; aciklama?: string; birim?: string; altSistem?: string; kritik?: boolean; son?: string; kisi?: string
  ad?: string; miktar?: number; olcu?: string; kategori?: string; yer?: string
  sonuc?: { id?: string; ad: string }
}
export type ZetaNeden = 'yanlis' | 'eksik' | 'bulamadi' | 'anlamadi'
export interface ZetaOy { id: string; oy: 'iyi' | 'kotu'; neden?: ZetaNeden }
export interface ZetaPrOneri { dosya: string; baslik: string; ozet: string; icerik: string; /** Önerinin dayandığı dosya sürümü (git blob sha); dosya bu arada değiştiyse PR açılmaz */ taban?: string }
export interface ZetaPrSonuc { url: string; no: number; dal: string }
export interface ZetaMesaj { rol: 'user' | 'assistant'; metin: string; ekAdlar?: string[]; prOneri?: ZetaPrOneri; prSonuc?: ZetaPrSonuc; kaynaklar?: ZetaKaynak[]; kayitlar?: ZetaKayit[]; model?: string; /** İstenen model dolu olduğu için başka model cevapladı */ yedekModel?: boolean; oy?: ZetaOy; /** Kota/bağlantı uyarısı: sohbet bağlamına katılmaz */ hata?: boolean }
export interface ZetaSonuc {
  cevap: string
  kaynak: 'ai' | 'yerel'
  kalan?: number
  limit?: number
  model?: string
  hata?: string
  prOneri?: ZetaPrOneri
  kaynaklar?: ZetaKaynak[]
  kayitlar?: ZetaKayit[]
  yedekModel?: boolean
}

function yerelGenelCevap(soru: string, veri: DemoVeri, aktifBirim?: BirimId, benId?: string): string {
  const q = soru.trim().toLocaleLowerCase('tr')
  if (!q) return 'Malzeme, rapor, test günlüğü, TTR, görevler veya dosyalar hakkında bir soru yazabilirsin.'

  // Takvim / çalışma / görev soruları
  if (q.includes('görev') || q.includes('gorev') || q.includes('çalışma') || q.includes('calisma') || q.includes('takvim')) {
    const bugun = bugunStr()
    const ben = veri.uyeler.find((u) => u.id === benId)
    const yaklasan = veri.etkinlikler.filter((e) => e.tarih >= bugun && (!ben || etkinlikBenim(e, ben))).sort((a, b) => a.tarih.localeCompare(b.tarih)).slice(0, 5)
    const acikGorev = veri.gorevler.filter((g) => (!benId || g.atanan === benId) && !gorevBittiMi(veri, g))
    const parcalar: string[] = []
    if (yaklasan.length) parcalar.push(`Yaklaşan takvim (${yaklasan.length}):\n` + yaklasan.map((e) => `• ${e.tarih} ${e.saat} — ${e.baslik}${e.yer ? ` (${e.yer})` : ''}`).join('\n'))
    if (acikGorev.length) parcalar.push(`Bekleyen görevler (${acikGorev.length}):\n` + acikGorev.slice(0, 6).map((g) => `• ${g.baslik} (son gün: ${g.son})`).join('\n'))
    return parcalar.length ? parcalar.join('\n\n') : 'Yaklaşan etkinlik veya bekleyen görev görünmüyor.'
  }

  // Açık arıza / test soruları
  if (q.includes('arıza') || q.includes('ariza') || q.includes('test')) {
    const acik = veri.testler.filter((t) => t.tur === 'ariza' && t.sonuc !== 'cozuldu')
    if (q.includes('arıza') || q.includes('ariza')) {
      if (!acik.length) return 'Şu an açık arıza kaydı bulunmuyor.'
      return `Açık arıza kayıtları (${acik.length}):\n` + acik.slice(0, 6).map((t) => `• ${t.baslik} (${t.altSistem || 'alt sistem yazılmadı'}, ${t.tarih})`).join('\n')
    }
    const son = veri.testler.slice(0, 5)
    if (!son.length) return 'Henüz test kaydı girilmemiş.'
    return `Son test/arıza kayıtları:\n` + son.map((t) => `• ${t.baslik} — ${t.altSistem || 'alt sistem yazılmadı'} (${t.sonuc}, ${t.tarih})`).join('\n')
  }

  // TTR soruları
  if (q.includes('ttr')) {
    const ttr = veri.ttr ?? []
    const bekleyen = ttr.filter((b) => b.durum !== 'bitti')
    if (!bekleyen.length) return 'Tüm TTR bölümleri tamamlanmış görünüyor.'
    return `Devam eden TTR bölümleri (${bekleyen.length}):\n` + bekleyen.slice(0, 6).map((b) => `• ${b.ad} (${b.durum}${b.son ? `, son gün: ${b.son}` : ''})`).join('\n')
  }

  // Rapor soruları
  if (q.includes('rapor')) {
    const son = veri.raporlar.slice(0, 5)
    if (!son.length) return 'Henüz haftalık rapor girilmemiş.'
    return `Son raporlar:\n` + son.map((r) => {
      const ad = veri.uyeler.find((u) => u.id === r.uye)?.ad ?? 'Üye'
      return `• ${ad} (${r.tarih}): ${r.metin.slice(0, 120)}${r.metin.length > 120 ? '…' : ''}`
    }).join('\n')
  }

  // Dosya soruları
  if (q.includes('dosya') || q.includes('pdf')) {
    const kelimeler = q.replace(/dosya|pdf|nerede|var mı|bul/g, '').trim().split(/\s+/).filter((w) => w.length > 2)
    const eslesen = veri.dosyalar.filter((d) => !kelimeler.length || kelimeler.some((w) => d.ad.toLocaleLowerCase('tr').includes(w)))
    if (!eslesen.length) return 'Dosya Arşivi\'nde eşleşen kayıt bulunamadı.'
    return `Dosya Arşivi (${eslesen.length} kayıt):\n` + eslesen.slice(0, 6).map((d) => `• ${d.ad} (${d.klasor}${d.alan ? ` / ${d.alan}` : ''}, ${d.boyut})`).join('\n')
  }

  // Varsayılan: malzeme arama motoru
  const malzemeler = (veri.malzemeler ?? []).filter((m) => !m.arsiv)
  return botCevap(soru, aktifBirim ?? 'elektronik', malzemeler)
}

/** Başka sayfadaki "ZETA'ya sor" düğmesinin paneli açarken bıraktığı soru */
let bekleyenSoru = ''
export function zetaSoruBirak(soru: string) { bekleyenSoru = soru; window.dispatchEvent(new Event('alfaeta-zeta-soru')) }
export function zetaSoruAl(): string { const q = bekleyenSoru; bekleyenSoru = ''; return q }

export interface MalzemeTaslak { ad: string; kategori: string; kod: string; takmaAd: string; not: string }

/** Fotoğraftan malzeme kaydı taslağı çıkarır. Kayıt açmaz; kullanıcı formda kontrol edip kaydeder. */
export async function zetaFotoTani(resim: string, kategoriler: string[], veri: DemoVeri, birim: BirimId, benId: string): Promise<{ ok: true; taslak: MalzemeTaslak } | { ok: false; hata: string }> {
  const soru = `Ekteki fotoğraftaki atölye malzemesini tanımla. Yalnız tek bir JSON nesnesi döndür, başka hiçbir şey yazma: {"ad":"","kategori":"","kod":"","takmaAd":"","not":""}. ad: Türkçe kısa ve açık ad. kategori: şunlardan biri: ${kategoriler.join(', ')}. kod: yalnız fotoğrafta okunan parça kodu. takmaAd: atölyede kullanılan yaygın ad. not: ne işe yarar, tek cümle. Emin olmadığın alanı boş bırak.`
  const r = await zetaSor(soru.slice(0, 1000), 'malzeme', veri, birim, [], benId, [{ ad: 'malzeme.jpg', icerik: '', resim }])
  if (r.hata) return { ok: false, hata: r.hata }
  if (r.kaynak !== 'ai') return { ok: false, hata: 'Fotoğraftan tanıma için çevrimiçi ZETA gerekli.' }
  try {
    const d = JSON.parse(r.cevap.slice(r.cevap.indexOf('{'), r.cevap.lastIndexOf('}') + 1)) as Record<string, unknown>
    const al = (k: string, n = 120) => (typeof d[k] === 'string' ? (d[k] as string).trim().slice(0, n) : '')
    const taslak = { ad: al('ad'), kategori: al('kategori', 60), kod: al('kod', 40), takmaAd: al('takmaAd', 60), not: al('not', 200) }
    if (taslak.ad) return { ok: true, taslak }
  } catch { /* JSON değil */ }
  return { ok: false, hata: 'ZETA fotoğraftaki parçayı tanıyamadı. Daha yakından, sade zeminde çek.' }
}

/** Edge Function 2xx dışı döndüğünde supabase-js gövdeyi error.context içinde (Response) verir */
async function hataGovdesi(data: unknown, error: unknown): Promise<Record<string, unknown> | null> {
  if (data && typeof data === 'object') return data as Record<string, unknown>
  const yanit = (error as { context?: unknown } | null)?.context
  if (!(yanit instanceof Response)) return null
  try { return await yanit.clone().json() as Record<string, unknown> } catch { return null }
}

// ZETA açık rızası (src/gizlilik.tsx): izin yoksa soru cihazdan çıkmaz. Pencereyi Shell'deki ZetaIzinPenceresi gösterir.
export const ZETA_IZIN_SURUM = 1
export const zetaIzniVar = (u?: Uye | null) => (u?.zetaIzin?.surum ?? 0) >= ZETA_IZIN_SURUM
let izinSor: (() => Promise<boolean>) | null = null
export const zetaIzinBagla = (f: (() => Promise<boolean>) | null) => { izinSor = f }
const IZIN_YOK = 'ZETA\'yı kullanmak için izin vermen gerekiyor. Ayarlar › Gizlilik ve verilerim bölümünden de açabilirsin.'

/** ZETA'ya soru sorar. Online'da Supabase Edge Function kullanır; kurulu değilse yerel aramaya düşer. */
export async function zetaSor(
  soru: string,
  mod: ZetaMod,
  veri: DemoVeri,
  aktifBirim?: BirimId,
  gecmis: ZetaMesaj[] = [],
  benId?: string,
  ekler: ZetaEk[] = [],
  seviye: ZetaSeviye = 'hizli',
  /** Üyenin açabileceği kayıt türleri; verilirse ZETA cümleden taslak hazırlayabilir */
  taslak: ZetaKayit['tur'][] = [],
): Promise<ZetaSonuc> {
  if (ONLINE && sb) {
    if (!zetaIzniVar(veri.uyeler.find((u) => u.id === benId)) && !(await izinSor?.())) return { cevap: IZIN_YOK, kaynak: 'ai', hata: IZIN_YOK }
    try {
      const { data, error } = await sb.functions.invoke('zeta', {
        body: {
          soru,
          mod,
          seviye,
          birim: aktifBirim,
          gecmis: gecmis.filter((m) => !m.hata).slice(-6).map((m) => ({ rol: m.rol, metin: m.metin })),
          ...(ekler.length ? { ekler: ekler.slice(0, 3).map((e) => ({ ad: e.ad, icerik: e.icerik.slice(0, 30000), etiket: e.etiket, resim: e.resim })) } : {}),
          ...(taslak.length ? { taslak } : {}),
        },
      })
      if (!error && data && typeof data === 'object' && 'cevap' in data) {
        const d = data as Omit<ZetaSonuc, 'kaynak' | 'hata'>
        return { cevap: d.cevap, kaynak: 'ai', kalan: d.kalan, limit: d.limit, model: d.model, prOneri: d.prOneri, kaynaklar: d.kaynaklar, kayitlar: d.kayitlar, yedekModel: d.yedekModel }
      }
      const errData = await hataGovdesi(data, error)
      if (errData && 'hata' in errData && !('yapilandirilmadi' in errData)) {
        const hata = String(errData.hata)
        const kalan = typeof errData.kalan === 'number' ? errData.kalan : undefined
        return { cevap: hata, kaynak: 'ai', kalan, limit: typeof errData.limit === 'number' ? errData.limit : undefined, hata }
      }
    } catch {
      // Edge Function henüz yayınlanmadıysa yerel aramaya düş
    }
  }

  const malzemeler = (veri.malzemeler ?? []).filter((m) => !m.arsiv)
  const cevap = mod === 'malzeme'
    ? botCevap(soru, aktifBirim ?? 'elektronik', malzemeler)
    : yerelGenelCevap(soru, veri, aktifBirim, benId)
  return { cevap, kaynak: 'yerel' }
}

export interface ZetaMailOneri { eski: string; yeni: string; neden: string; kontrol?: boolean }
export interface ZetaMailYardim { yorum: string; sorular: string[]; konular: string[]; oneriler: ZetaMailOneri[] }
/** Sponsor maili yardımı: ZETA metni okur, soru sorar ve küçük öneriler verir; metni üye yazar */
export async function zetaMailYardim(mail: Record<string, unknown>, ben: Uye): Promise<{ yardim: ZetaMailYardim } | { hata: string }> {
  if (!ONLINE || !sb) return { hata: 'ZETA demo sürümünde bağlı değil. Alttaki yazım uyarıları yine çalışır.' }
  if (!zetaIzniVar(ben) && !(await izinSor?.())) return { hata: IZIN_YOK }
  try {
    const { data, error } = await sb.functions.invoke('zeta', { body: { islem: 'sponsor_mail', mail } })
    const d = await hataGovdesi(data, error)
    if (!error && d?.yardim) return { yardim: d.yardim as ZetaMailYardim }
    return { hata: typeof d?.hata === 'string' ? d.hata : 'ZETA\'ya ulaşılamadı. Birazdan tekrar dene.' }
  } catch { return { hata: 'ZETA\'ya ulaşılamadı. Birazdan tekrar dene.' } }
}

/** Paylaşılan yere (kanal, duyuru) yazılacak cevapta hata metni ya da çevrimdışı arama sonucu kullanılmaz; null = yazılabilir */
export const zetaPaylasimHatasi = (r: ZetaSonuc): string | null =>
  r.hata ?? (ONLINE && r.kaynak === 'yerel' ? 'ZETA\'ya ulaşılamadı. Birazdan tekrar dene.' : null)

/** Cevap değerlendirmesi: yalnız oy, neden, model ve kaynak türleri gider; soru ve cevap metni gönderilmez */
export async function zetaOyla(o: ZetaOy, model?: string, kaynaklar: ZetaKaynak[] = []): Promise<boolean> {
  if (!ONLINE || !sb) return true
  const { error } = await sb.from('zeta_geri_bildirim').upsert({ id: o.id, oy: o.oy, neden: o.neden ?? null, model: model?.slice(0, 60) ?? null, kaynaklar: [...new Set(kaynaklar.map((k) => k.tur))] })
  return !error
}

/** ZETA'nın önerdiği DURUM.md güncellemesi için sunucu tarafında korumalı dal + Pull Request açar. */
export async function zetaPrAc(pr: ZetaPrOneri): Promise<{ ok: true; pr: ZetaPrSonuc } | { ok: false; hata: string }> {
  if (!ONLINE || !sb) return { ok: false, hata: 'PR açmak için çevrimiçi oturum gerekli.' }
  try {
    const { data, error } = await sb.functions.invoke('zeta', {
      body: { islem: 'pr_ac', dosya: pr.dosya, baslik: pr.baslik, ozet: pr.ozet, icerik: pr.icerik, taban: pr.taban },
    })
    if (!error && data && typeof data === 'object' && 'prUrl' in data) {
      const d = data as { prUrl: string; prNo: number; dal: string }
      return { ok: true, pr: { url: d.prUrl, no: d.prNo, dal: d.dal } }
    }
    const govde = await hataGovdesi(data, error)
    return { ok: false, hata: typeof govde?.hata === 'string' ? govde.hata : (error?.message ?? 'PR açılamadı.') }
  } catch (e) {
    return { ok: false, hata: e instanceof Error ? e.message : 'PR açılırken bağlantı hatası oluştu.' }
  }
}
