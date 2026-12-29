import { izinVar, uyeRolleri } from './roller'
import { ttrIlerleme, ttrListesi } from './data/ttr'
import { birim, bugunStr, DEMO, gun, KANALLAR, type DemoVeri, type Etkinlik, type Goren, type Kanal, type Uye } from './data/demo'

export function etkinlikGorur(e: Etkinlik, u: Uye) {
  if (u.rol !== 'uye') return true
  if (e.toplanti) return e.katilimci === 'genel' || e.katilimci === u.birim || (e.katilimci === 'kaptanlar' && u.rol !== 'uye')
  return e.birim === 'genel' || e.birim === u.birim
}

/** Kayıt kişiyi ilgilendiriyor mu: genel, kendi birimi ya da kendi düzenlediği. Bildirim yalnız buna gider (0028'deki kural ile aynı) */
export function etkinlikBenim(e: Etkinlik, u: Uye) {
  const k = e.toplanti ? e.katilimci : e.birim
  return k === 'genel' || k === u.birim || (k === 'kaptanlar' && u.rol !== 'uye') || e.duzenleyen === u.id
}

export function katilim(v: DemoVeri, u: Uye) {
  const b = bugunStr()
  const gecmis = v.etkinlikler.filter((e) => e.tarih < b && !e.toplanti && !e.etkinlik && v.yoklama[e.id])
  const say = (l: Etkinlik[]) => { const geldi = l.filter((e) => v.yoklama[e.id]?.includes(u.id)).length; return { geldi, toplam: l.length, yuzde: l.length ? Math.round((geldi / l.length) * 100) : 0 } }
  return { genel: say(gecmis.filter((e) => e.birim === 'genel')), birim: say(gecmis.filter((e) => e.birim === u.birim && u.birim !== 'genel')) }
}

export function siraliEtkinlik(l: Etkinlik[]) {
  return [...l].sort((a, b) => (a.tarih + a.saat).localeCompare(b.tarih + b.saat))
}

export const yeniId = (on: string) => `${on}${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`

export function davetKodu() {
  const h = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const p = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (x) => h[x % h.length]).join('')
  return `AE-${p()}-${p()}`
}

// ---------- Kanallar ----------
export const kanalListesi = (v: DemoVeri) => v.kanallar ?? (DEMO ? KANALLAR : KANALLAR.filter((k) => ['kurallar', 'duyurular', 'genel'].includes(k.id)))
/** null = herkes görür */
export const kanalGorenleri = (k: Kanal): Goren[] | null => (k.gorenler && k.gorenler.length ? k.gorenler : k.birim ? [k.birim] : null)
function eskiGorur(k: Kanal, u: Uye) {
  const g = kanalGorenleri(k)
  // Birim kaptanları da tüm birim kanallarını görür ve yazar (28.11 kararı); takım kaptanı kanal izinleriyle kısıtlayabilir
  if (!g || u.rol !== 'uye') return true
  return g.includes(u.birim)
}
export const HERKES = '@herkes'
/** Kanal izinleri (Discord'daki gibi). Üç durum: yasakla / varsayılan / izin ver */
export const KANAL_IZINLERI: { baslik: string; liste: [string, string, string][] }[] = [
  { baslik: 'Genel kanal izinleri', liste: [
    ['gor', 'Kanalı görüntüle', 'Üyelerin bu kanalı kenar çubuğunda görmesini ve mesajları okumasını sağlar. @herkes için kapatmak kanalı özel kanal yapar.'],
    ['yonet', 'Kanalı yönet', 'Kanalın adını, açıklamasını, ikonunu ve rengini değiştirebilir.'],
    ['izin', 'İzinleri yönet', 'Bu kanalın izinlerini değiştirebilir.'],
  ] },
  { baslik: 'Mesaj izinleri', liste: [
    ['yaz', 'Mesaj gönder', 'Bu kanala mesaj yazabilir. Kapalıysa kanalı sadece okur.'],
    ['dosya', 'Dosya ekle', 'Dosya ve fotoğraf yükleyebilir. Yüklenenler Dosya Arşivi\'ne de eklenir.'],
    ['ses', 'Sesli mesaj gönder', 'Sesli mesaj kaydedip gönderebilir.'],
    ['anket', 'Anket oluştur', 'Kanalda anket açabilir.'],
    ['tepki', 'Tepki ekle', 'Mesajlara emoji ile tepki verebilir.'],
    ['herkes', '@herkes ve rolleri etiketle', '@herkes ile kanaldaki herkese, @Elektronik gibi rollerle bir gruba bildirim gönderebilir.'],
    ['sabitle', 'Mesajları sabitle', 'Mesajları sabitleyebilir ve sabitlemeyi kaldırabilir.'],
    ['mesajYonet', 'Mesajları yönet', 'Başkalarının mesajlarını silebilir.'],
  ] },
]
/** Üzerine yazma yokken bir üyenin varsayılanı */
export function kanalTaban(k: Kanal, u: Uye, izin: string): boolean {
  switch (izin) {
    case 'gor': return eskiGorur(k, u)
    case 'yaz': return k.tur === 'duyuru' ? izinVar(u, 'duyuru') : k.tur !== 'kurallar'
    case 'sabitle': return izinVar(u, 'sabitle')
    case 'yonet': case 'izin': return izinVar(u, 'kanal')
    case 'mesajYonet': return false
    default: return true
  }
}
/** Kişinin bu kanalda bu izni var mı: varsayılan → @herkes → rolleri (bir rol izin verirse açılır) */
export function kanalIzin(k: Kanal, u: Uye | null | undefined, izin: string): boolean {
  if (!u) return false
  if (u.rol !== 'uye') return true
  let v = kanalTaban(k, u, izin)
  const h = k.izinler?.[HERKES]?.[izin]
  if (h) v = h === 'evet'
  const r = uyeRolleri(u).map((x) => k.izinler?.[x.id]?.[izin]).filter(Boolean)
  if (r.includes('evet')) v = true
  else if (r.includes('hayir')) v = false
  if (izin !== 'gor' && !kanalIzin(k, u, 'gor')) return false
  if (izin === 'ses' && !kanalIzin(k, u, 'dosya')) return false
  return v
}
export const kanalGorur = (k: Kanal, u: Uye) => kanalIzin(k, u, 'gor')
export const gorenAdi = (g: Goren) => (g === 'kaptanlar' ? 'Kaptanlar' : birim(g).kisa)
export function kanalAltYazi(k: Kanal) {
  const g = kanalGorenleri(k)
  if (!g) return 'Tüm takım'
  if (g.length === 1 && g[0] !== 'kaptanlar') return `${birim(g[0]).ad} birimi`
  return g.map(gorenAdi).join(', ') + ' görebilir'
}

/** Birim hedefli duyuruyu o birim, kaptanlar ve yazan görür; 'genel' hedefli duyuruyu herkes görür. */
export const duyuruGorur = (d: { hedef: string; yazar: string }, u: { id: string; rol: string; birim: string }) => d.hedef === 'genel' || u.rol !== 'uye' || u.birim === d.hedef || d.yazar === u.id

/** Takım enerjisi: yoklama, görevler, haftalık raporlar ve TTR ilerleyişinin ağırlıklı ortalaması (0-100).
 *  Verisi olmayan parça (hiç yoklama alınmamış, vadesi gelmiş görev yok…) hesaba katılmaz, ağırlığı diğerlerine dağılır. */
export function takimEnerjisi(v: DemoVeri) {
  const uyeler = v.uyeler.filter((u) => !u.donduruldu)
  const n = Math.max(1, uyeler.length)
  const b = bugunStr()
  const yoklamali = v.etkinlikler.some((e) => e.tarih < b && !e.toplanti && !e.etkinlik && v.yoklama[e.id])
  const yoklama = yoklamali ? uyeler.reduce((a, u) => a + katilim(v, u).genel.yuzde, 0) / n : null
  // Vadesi gelmemiş bekleyen görev enerjiyi düşürmez: bitenler + süresi geçmiş bekleyenler sayılır
  const vadeli = v.gorevler.filter((g) => g.durum === 'bitti' || g.son <= b)
  const gorev = vadeli.length ? (vadeli.filter((g) => g.durum === 'bitti').length / vadeli.length) * 100 : null
  const hafta = gun(-7)
  const rapor = uyeler.length ? (uyeler.filter((u) => v.raporlar.some((r) => r.uye === u.id && r.tarih >= hafta)).length / n) * 100 : null
  const tl = ttrListesi(v)
  const ttr = tl.length ? ttrIlerleme(tl) * 100 : null
  const ham: [string, number | null, number, string][] = [['Yoklama', yoklama, 0.3, '#E0313B'], ['Görevler', gorev, 0.25, '#2E9E5B'], ['Raporlar', rapor, 0.2, '#3E7BE0'], ['TTR', ttr, 0.25, '#C9A227']]
  const topW = ham.reduce((a, [, y, w]) => a + (y === null ? 0 : w), 0)
  const parcalar = ham.map(([ad, y, w, renk]) => ({ ad, yuzde: Math.round(y ?? 0), agirlik: y === null || !topW ? 0 : w / topW, renk, veriYok: y === null }))
  return { toplam: Math.round(ham.reduce((a, [, y], i) => a + (y ?? 0) * parcalar[i].agirlik, 0)), parcalar }
}
