// ZETA (eski adı AlfaEta bot), envanter tarafı. Çevrimdışı ve kurallı çalışır (API anahtarı gerekmez):
// 1) Takım sözlüğü: listedeki her malzemenin adı, kodu ve takma adı. Bir kod ya da takma ad bir kez
//    adlandırılınca bot onu sonraki içe aktarmalarda tanır.
// 2) Atölye kuralları: M6x20, XT90, 16 AWG, 6204-2RS, havya, avometre gibi kısa yazımları tam ada çevirir.
import { birim, MALZEME_KATEGORI, malzemeDurum, type BirimId, type Malzeme, type MalzemeBirim } from './data/demo'

export interface BotOneri { ad: string; kategori?: string; olcu?: MalzemeBirim; kaynak: 'takim' | 'kural'; aciklama: string }

export const norm = (s: unknown) => String(s ?? '').toLocaleLowerCase('tr').replace(/[ı]/g, 'i').replace(/[ç]/g, 'c').replace(/[ğ]/g, 'g').replace(/[ö]/g, 'o').replace(/[ş]/g, 's').replace(/[ü]/g, 'u').replace(/[^a-z0-9]/g, '')

type Kural = { re: RegExp; ad: (m: RegExpMatchArray) => string; kat: string; olcu?: MalzemeBirim }
const ALET = 'Alet ve cihaz'
const KURALLAR: Kural[] = [
  { re: /\bm\s?(\d{1,2})\s*[x×*]\s*(\d{1,3})\b/i, ad: (m) => `M${m[1]} × ${m[2]} cıvata`, kat: 'Bağlantı elemanı' },
  { re: /\bm\s?(\d{1,2})\b.*\b(somun|fiberli)/i, ad: (m) => `M${m[1]} ${/fiber/i.test(m[2]) ? 'fiberli somun' : 'somun'}`, kat: 'Bağlantı elemanı' },
  { re: /\bm\s?(\d{1,2})\b.*\b(pul|rondela)/i, ad: (m) => `M${m[1]} pul`, kat: 'Bağlantı elemanı' },
  { re: /\bxt\s?(30|60|90)(s)?\b/i, ad: (m) => `XT${m[1]}${m[2] ? ' (anti-spark)' : ''} konnektör`, kat: 'Kablo ve konnektör' },
  { re: /\b(\d{1,2})\s*awg\b/i, ad: (m) => `${m[1]} AWG silikon kablo`, kat: 'Kablo ve konnektör', olcu: 'm' },
  { re: /\b(jst|dupont|molex|anderson|deutsch)\b/i, ad: (m) => `${m[1].toUpperCase()} konnektör`, kat: 'Kablo ve konnektör' },
  { re: /\b(18650|21700|26650)\b/, ad: (m) => `${m[1]} Li-ion hücre`, kat: 'Batarya' },
  { re: /\bnikel\b|\bnickel\b/i, ad: () => 'Nikel şerit', kat: 'Batarya', olcu: 'm' },
  { re: /\b(stm32\w*)\b/i, ad: (m) => `${m[1].toUpperCase()} mikrodenetleyici kartı`, kat: 'Kart ve entegre' },
  { re: /\b(esp32[\w-]*|arduino\s?\w*|raspberry\s?pi\s?\w*)\b/i, ad: (m) => `${m[1]} geliştirme kartı`, kat: 'Kart ve entegre' },
  { re: /\b(tja\d{4}|mcp2551|sn65hvd\w*|mcp2515)\b/i, ad: (m) => `${m[1].toUpperCase()} CAN entegresi`, kat: 'Kart ve entegre' },
  { re: /\b(irf\w+|mosfet)\b/i, ad: (m) => `${m[1].toUpperCase()} MOSFET`, kat: 'Kart ve entegre' },
  { re: /\b(\d{1,3})\s*a\b.*sigorta|sigorta.*\b(\d{1,3})\s*a\b/i, ad: (m) => `Sigorta ${m[1] ?? m[2]} A`, kat: 'Sigorta ve koruma' },
  { re: /\blehim\s*tel|\bsolder\b/i, ad: () => 'Lehim teli', kat: 'Sarf', olcu: 'makara' },
  { re: /\bmakaron|heat\s?shrink/i, ad: () => 'Isıyla daralan makaron', kat: 'Sarf', olcu: 'paket' },
  { re: /\bflux\b|\bpasta\b/i, ad: () => 'Lehim pastası (flux)', kat: 'Sarf' },
  { re: /\b(6[0-3]\d{2})[-\s]?(2rs|zz|rs)?\b/i, ad: (m) => `${m[1]}${m[2] ? `-${m[2].toUpperCase()}` : ''} rulman`, kat: 'Rulman ve aktarma' },
  { re: /\b(rot\s?başı|rotbaşı|rotbasi|rod\s?end)\b/i, ad: () => 'Rot başı', kat: 'Rulman ve aktarma' },
  { re: /\b(balata)\b/i, ad: () => 'Fren balatası', kat: 'Fren' },
  { re: /\bdot\s?([345])\b/i, ad: (m) => `Fren hidroliği DOT ${m[1]}`, kat: 'Fren', olcu: 'L' },
  { re: /\b(kaliper|fren\s?diski)\b/i, ad: (m) => m[1][0].toUpperCase() + m[1].slice(1), kat: 'Fren' },
  { re: /\b(sigma|kutu\s?profil|boru|sac)\b/i, ad: (m) => `${m[1][0].toUpperCase()}${m[1].slice(1)} (profil/sac)`, kat: 'Profil ve sac', olcu: 'm' },
  { re: /\b(epoksi|epoxy|reçine|recine|resin)\b/i, ad: () => 'Epoksi reçine', kat: 'Reçine', olcu: 'kg' },
  { re: /\b(sertleştirici|sertlestirici|hardener)\b/i, ad: () => 'Epoksi sertleştirici', kat: 'Reçine', olcu: 'kg' },
  { re: /\b(karbon|carbon)\b/i, ad: () => 'Karbon elyaf kumaş', kat: 'Elyaf', olcu: 'm²' },
  { re: /\b(cam\s?elyaf|camelyaf|glass\s?fiber|cam\s?keçe)\b/i, ad: () => 'Cam elyaf kumaş', kat: 'Elyaf', olcu: 'm²' },
  { re: /\b(peel\s?ply|breather|vakum\s?torba|tacky|sızdırmazlık\s?bandı)\b/i, ad: (m) => m[1][0].toUpperCase() + m[1].slice(1), kat: 'Vakum ve kalıp', olcu: 'm' },
  { re: /\b(kalıp\s?ayırıcı|kalip\s?ayirici|vaks|wax)\b/i, ad: () => 'Kalıp ayırıcı vaks', kat: 'Vakum ve kalıp' },
  { re: /\b(eldiven)\b/i, ad: () => 'Eldiven', kat: 'Sarf', olcu: 'paket' },
  // Aletler ve cihazlar (takımda sık kullanılan kısa adlar)
  { re: /\bhavya\b|\bsoldering\b/i, ad: () => 'Havya', kat: ALET },
  { re: /\b(avometre|multimetre|multimeter|ölçü\s?aleti)\b/i, ad: () => 'Multimetre (avometre)', kat: ALET },
  { re: /\b(krokodil|timsah)\b/i, ad: () => 'Timsah ağızlı test kablosu', kat: ALET },
  { re: /\b(osiloskop|scope)\b/i, ad: () => 'Osiloskop', kat: ALET },
  { re: /\b(psu|güç\s?kaynağı|guc\s?kaynagi|power\s?supply)\b/i, ad: () => 'Ayarlı güç kaynağı', kat: ALET },
  { re: /\b(pens\s?ampermetre|pensampermetre|clamp)\b/i, ad: () => 'Pens ampermetre', kat: ALET },
  { re: /\b(yan\s?keski|kargaburun|pense|sıyırıcı|siyirici|kablo\s?soyucu|kerpeten|pabuç\s?sıkma)\b/i, ad: (m) => m[1][0].toUpperCase() + m[1].slice(1), kat: ALET },
  { re: /\b(spiral|avuç\s?taşlama|taşlama)\b/i, ad: () => 'Avuç taşlama makinesi', kat: ALET },
  { re: /\b(matkap|şarjlı\s?matkap|vidalama)\b/i, ad: (m) => m[1][0].toUpperCase() + m[1].slice(1), kat: ALET },
  { re: /\b(dremel)\b/i, ad: () => 'Dremel (gravür makinesi)', kat: ALET },
  { re: /\b(tork\s?anahtarı|tork\s?anahtari)\b/i, ad: () => 'Tork anahtarı', kat: ALET },
  { re: /\b(kumpas|mikrometre|komparatör)\b/i, ad: (m) => m[1][0].toUpperCase() + m[1].slice(1), kat: ALET },
  { re: /\b(alyan|allen|imbus\s?takımı)\b/i, ad: () => 'Alyan (imbus) anahtar takımı', kat: ALET },
  { re: /\b(sıcak\s?hava|sicak\s?hava|heat\s?gun|fön)\b/i, ad: () => 'Sıcak hava tabancası', kat: ALET },
  { re: /\b(vakum\s?pompa)\b/i, ad: () => 'Vakum pompası', kat: ALET },
  { re: /\b(kamera|lens|objektif|tripod|gimbal|mikrofon)\b/i, ad: (m) => m[1][0].toUpperCase() + m[1].slice(1), kat: 'Kamera ve ekipman' },
  { re: /\b(roll\s?up|afiş|afis|broşür|brosur|sticker|etiket)\b/i, ad: (m) => m[1][0].toUpperCase() + m[1].slice(1), kat: 'Baskı ve tanıtım' },
]

/** Kural kategorisi o birimde yoksa en yakın genel kategoriye düşer */
const birimKat = (b: BirimId, k: string) => { const l = MALZEME_KATEGORI[b] ?? []; return l.includes(k) ? k : k === ALET ? ALET : l.includes('Sarf') ? 'Sarf' : k }

/** Bir kodu, takma adı ya da kısa yazımı tanır. Önce takımın kendi listesine, sonra atölye kurallarına bakar. */
export function botTani(metinler: (string | undefined)[], b: BirimId, mevcut: Malzeme[]): BotOneri | null {
  const adaylar = metinler.map((x) => (x ?? '').trim()).filter(Boolean)
  for (const x of adaylar) {
    const n = norm(x); if (n.length < 2) continue
    const m = mevcut.find((y) => !y.arsiv && (norm(y.kod) === n || (y.takmaAd ?? '').split(',').some((t) => norm(t) === n)))
    if (m) return { ad: m.ad, kategori: m.birim === b ? m.kategori : birimKat(b, m.kategori), olcu: m.olcu, kaynak: 'takim', aciklama: `${birim(m.birim).kisa} listesinde "${x}" = ${m.ad}` }
  }
  for (const x of adaylar) for (const k of KURALLAR) {
    const m = x.match(k.re)
    if (m) return { ad: k.ad(m), kategori: birimKat(b, k.kat), olcu: k.olcu, kaynak: 'kural', aciklama: `"${x}" atölyede genelde ${k.ad(m)} demek` }
  }
  return null
}

/** Ad kısa bir kod ya da takma ad gibi mi görünüyor (bot tam ad önermeli mi)? */
export const kisaYazim = (ad: string) => { const t = ad.trim(); return !t || t.length <= 4 || !/\s/.test(t) || /^[A-ZÇĞİÖŞÜ0-9][A-ZÇĞİÖŞÜ0-9\-_./ ×x]{1,14}$/.test(t) }

const say = (n: number) => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
const BIRIM_AD: [RegExp, BirimId][] = [[/elektronik/, 'elektronik'], [/mekanik/, 'mekanik'], [/kompozit/, 'kompozit'], [/sosyal/, 'sosyal']]

/** Malzeme sayfasındaki "Bota sor" kutusu: nerede, kaç tane, ne eksik gibi soruları listeye bakarak cevaplar. */
export function botCevap(soru: string, b: BirimId, tum: Malzeme[]): string {
  const q = soru.toLocaleLowerCase('tr').trim()
  if (!q) return 'Bir malzeme adı, kodu ya da takma adı yaz. Ör. "krokodil nerede", "XT90 kaç tane", "mekanikte ne eksik".'
  const hedef = BIRIM_AD.find(([r]) => r.test(q))?.[1] ?? b
  const liste = tum.filter((m) => !m.arsiv)
  if (/eksik|az kal|bitti|biten|alınacak|alinacak|sipariş|siparis|lazım|lazim/.test(q) && !/nerede|kaç|kac/.test(q)) {
    const l = liste.filter((m) => m.birim === hedef && (malzemeDurum(m) !== 'yeterli' || m.talep))
    if (!l.length) return `${birim(hedef).kisa} listesinde eksik görünen malzeme yok.`
    return `${birim(hedef).kisa} biriminde ${l.length} kalem alınmalı: ${l.map((m) => `${m.ad} (${say(m.miktar)}/${say(m.min)} ${m.olcu}${m.siparis ? ', siparişte' : ''})`).join('; ')}.`
  }
  const sozcuk = q.replace(/nerede|nerde|kaç|kac|tane|adet|var mı|var mi|kaldı|kaldi|\?|ne demek|nedir/g, ' ').split(/\s+/).map(norm).filter((x) => x.length >= 2)
  const puan = (m: Malzeme) => { const h = [m.ad, m.kod, m.takmaAd, m.kategori].map(norm).join(' '); return sozcuk.reduce((t, s) => t + (norm(m.kod) === s || (m.takmaAd ?? '').split(',').some((x) => norm(x) === s) ? 3 : h.includes(s) ? 1 : 0), 0) }
  const bulunan = liste.map((m) => [m, puan(m)] as const).filter(([, p]) => p > 0).sort((x, y) => y[1] - x[1] || (x[0].birim === hedef ? -1 : 1))
  if (!bulunan.length) {
    const t = botTani([soru.replace(/nerede|kaç|tane|\?/gi, '')], hedef, liste)
    return t ? `Listede bulamadım. ${t.aciklama}; ${birim(hedef).kisa} listesine eklemek istersen "Malzeme ekle"yi kullan.` : 'Listede bununla eşleşen malzeme bulamadım. Kodu ya da takma adı farklı yazılmış olabilir.'
  }
  const en = bulunan[0][1]
  return bulunan.filter(([, p]) => p === en).slice(0, 4).map(([m]) => {
    const d = malzemeDurum(m)
    return `${m.ad}${m.kod ? ` (${m.kod})` : ''}: ${say(m.miktar)} ${m.olcu}${m.yer ? `, ${m.yer}` : ''} · ${birim(m.birim).kisa}${d === 'bitti' ? ' · bitti' : d === 'az' ? ' · az kaldı' : ''}${m.siparis ? ' · siparişte' : ''}`
  }).join('\n')
}
