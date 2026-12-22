// ZETA AI istemci katmanı: online modda Supabase Edge Function ('zeta') çağrılır,
// API anahtarı henüz kurulmadıysa veya demo modundaysa yerel arama motoruna (botEnvanter + yerel indeks) düşer.
import { botCevap } from './botEnvanter'
import { bugunStr, gorevBittiMi, type BirimId, type DemoVeri } from './data/demo'
import { ONLINE, sb } from './online'

export type ZetaMod = 'genel' | 'malzeme'
export type ZetaSeviye = 'hizli' | 'dengeli' | 'pro'
export interface ZetaEk { ad: string; icerik: string; etiket?: string }
export interface ZetaPrOneri { dosya: string; baslik: string; ozet: string; icerik: string; /** Önerinin dayandığı dosya sürümü (git blob sha); dosya bu arada değiştiyse PR açılmaz */ taban?: string }
export interface ZetaPrSonuc { url: string; no: number; dal: string }
export interface ZetaMesaj { rol: 'user' | 'assistant'; metin: string; ekAdlar?: string[]; prOneri?: ZetaPrOneri; prSonuc?: ZetaPrSonuc; /** Kota/bağlantı uyarısı: sohbet bağlamına katılmaz */ hata?: boolean }
export interface ZetaSonuc {
  cevap: string
  kaynak: 'ai' | 'yerel'
  kalan?: number
  limit?: number
  model?: string
  hata?: string
  prOneri?: ZetaPrOneri
}

function yerelGenelCevap(soru: string, veri: DemoVeri, aktifBirim?: BirimId, benId?: string): string {
  const q = soru.trim().toLocaleLowerCase('tr')
  if (!q) return 'Malzeme, rapor, test günlüğü, TTR, görevler veya dosyalar hakkında bir soru yazabilirsin.'

  // Takvim / çalışma / görev soruları
  if (q.includes('görev') || q.includes('gorev') || q.includes('çalışma') || q.includes('calisma') || q.includes('takvim')) {
    const bugun = bugunStr()
    const yaklasan = veri.etkinlikler.filter((e) => e.tarih >= bugun).sort((a, b) => a.tarih.localeCompare(b.tarih)).slice(0, 5)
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

/** Edge Function 2xx dışı döndüğünde supabase-js gövdeyi error.context içinde (Response) verir */
async function hataGovdesi(data: unknown, error: unknown): Promise<Record<string, unknown> | null> {
  if (data && typeof data === 'object') return data as Record<string, unknown>
  const yanit = (error as { context?: unknown } | null)?.context
  if (!(yanit instanceof Response)) return null
  try { return await yanit.clone().json() as Record<string, unknown> } catch { return null }
}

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
): Promise<ZetaSonuc> {
  if (ONLINE && sb) {
    try {
      const { data, error } = await sb.functions.invoke('zeta', {
        body: {
          soru,
          mod,
          seviye,
          birim: aktifBirim,
          gecmis: gecmis.filter((m) => !m.hata).slice(-6).map((m) => ({ rol: m.rol, metin: m.metin })),
          ...(ekler.length ? { ekler: ekler.slice(0, 3).map((e) => ({ ad: e.ad, icerik: e.icerik.slice(0, 12000), etiket: e.etiket })) } : {}),
        },
      })
      if (!error && data && typeof data === 'object' && 'cevap' in data) {
        const d = data as { cevap: string; kalan?: number; limit?: number; model?: string; prOneri?: ZetaPrOneri }
        return { cevap: d.cevap, kaynak: 'ai', kalan: d.kalan, limit: d.limit, model: d.model, prOneri: d.prOneri }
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
