// Online mod (Supabase). VITE_SUPABASE_URL ve VITE_SUPABASE_ANON_KEY tanımlıysa açılır; yoksa uygulama demo modunda (localStorage) çalışır.
// Sayfalar değişmez: uygulama yine tek bir DemoVeri nesnesiyle çalışır. Bu dosya
//   1) açılışta tabloları okuyup DemoVeri'yi kurar (RLS yüzünden herkes sadece görebildiğini alır),
//   2) her guncelle() sonrası eski/yeni veriyi karşılaştırıp sadece değişen kayıtları yazar,
//   3) gerçek zamanlı değişiklikleri (başkalarının yazdıkları) duruma işler.
// Anahtar notu: anon key herkese açık bir anahtardır, uygulamada durabilir. service_role ASLA burada olmaz.
import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js'
import type { DemoVeri } from './data/demo'

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const ONLINE = !!(URL && KEY)
export const sb: SupabaseClient | null = ONLINE ? createClient(URL!, KEY!, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'alfaeta-oturum' }, global: { headers: { 'x-alfaeta-surum': __SURUM__ } } }) : null

/** Yeni maile kod yollayıp doğrulamak için ayrı istemci: açık oturuma dokunmaz, cihaza bir şey yazmaz */
export const geciciIstemci = (): SupabaseClient => createClient(URL!, KEY!, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'alfaeta-gecici' }, global: { headers: { 'x-alfaeta-surum': __SURUM__ } } })

/** İki adımlı giriş (0024): açık mı, bu oturum mail koduyla mı kuruldu */
export interface IkiAdimDurum { acik: boolean; kodlu: boolean }

/** Okunamazsa (bağlantı yok ya da 0024 uygulanmamış) null */
export async function ikiAdimDurum(): Promise<IkiAdimDurum | null> {
  if (!sb) return null
  const { data, error } = await sb.rpc('iki_adim_durum')
  return error ? null : (data as IkiAdimDurum)
}

/** Sürüm karşılaştırma: a<b ise negatif */
export function surumKarsilastir(a: string, b: string): number {
  const p = (v: string) => v.split('-')[0].split('.').map((x) => parseInt(x, 10) || 0)
  const x = p(a), y = p(b)
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] ?? 0) - (y[i] ?? 0); if (d) return d }
  return 0
}

/** Sunucudaki asgari sürüm; bu sürüm ondan eskiyse o sürümü döndürür, değilse null. Okunamazsa null (engel RLS'te zaten var). */
export async function eskiSurum(): Promise<string | null> {
  if (!sb) return null
  const { data, error } = await sb.rpc('asgari_surum')
  if (error || typeof data !== 'string') return null
  return surumKarsilastir(__SURUM__, data) < 0 ? data : null
}

type Nesne = Record<string, unknown>
/** basa: yeni kayıt listenin başına eklenir (en yeni üstte); sona: sona eklenir; sira: kullanıcı sıralar */
type Dizi = 'basa' | 'sona' | 'sira'
/** sil: listeden çıkan kayıt arşive düşmez, sunucudan tamamen silinir (ücretsiz katmanda yer kaplamasın) */
/** yeni: tablo sonradan geldi; sunucuda henüz yoksa uygulama yine açılır, liste tanımsız kalır ve o özellik gizlenir */
interface Liste { anahtar: keyof DemoVeri; tablo: string; dizi: Dizi; id: (x: Nesne) => string; sil?: boolean; yeni?: boolean }
const ID = (x: Nesne) => String(x.id)
const LISTELER: Liste[] = [
  { anahtar: 'uyeler', tablo: 'uyeler', dizi: 'sona', id: ID },
  { anahtar: 'gorevler', tablo: 'gorevler', dizi: 'basa', id: ID },
  { anahtar: 'raporlar', tablo: 'raporlar', dizi: 'basa', id: ID },
  { anahtar: 'etkinlikler', tablo: 'etkinlikler', dizi: 'sona', id: ID },
  { anahtar: 'duyurular', tablo: 'duyurular', dizi: 'basa', id: ID },
  { anahtar: 'mesajlar', tablo: 'mesajlar', dizi: 'sona', id: ID },
  { anahtar: 'testler', tablo: 'testler', dizi: 'basa', id: ID },
  { anahtar: 'dosyalar', tablo: 'dosyalar', dizi: 'basa', id: ID },
  { anahtar: 'sezonlar', tablo: 'sezonlar', dizi: 'sona', id: ID, sil: true },
  { anahtar: 'galeri', tablo: 'galeri', dizi: 'basa', id: ID, sil: true },
  { anahtar: 'kayitlar', tablo: 'kayitlar', dizi: 'basa', id: ID },
  { anahtar: 'emojiler', tablo: 'emojiler', dizi: 'sona', id: ID },
  { anahtar: 'malzemeler', tablo: 'malzemeler', dizi: 'sona', id: ID },
  { anahtar: 'kanallar', tablo: 'kanallar', dizi: 'sira', id: ID },
  { anahtar: 'roller', tablo: 'roller', dizi: 'sira', id: ID },
  { anahtar: 'ttr', tablo: 'ttr', dizi: 'sira', id: ID },
  { anahtar: 'davetler', tablo: 'davetler', dizi: 'basa', id: (x) => String(x.kod).toUpperCase(), sil: true },
  { anahtar: 'yanitlar', tablo: 'calisma_yanitlari', dizi: 'sona', id: ID, sil: true, yeni: true },
  { anahtar: 'hataBildirimleri', tablo: 'hata_bildirimleri', dizi: 'basa', id: ID, yeni: true },
  { anahtar: 'sponsorAdaylari', tablo: 'sponsor_adaylari', dizi: 'basa', id: ID, yeni: true },
  { anahtar: 'sponsorYazilari', tablo: 'sponsor_yazilari', dizi: 'sona', id: ID, yeni: true },
  // Adaylardan ve yazılardan sonra: sunucu sıraya giren metni onlardaki onaylı metinle karşılaştırır
  { anahtar: 'sponsorGonderimleri', tablo: 'sponsor_gonderimleri', dizi: 'sona', id: ID, yeni: true },
]
/** Son okumada sunucuda bulunamayan tablolar (migration uygulanmamış): dinlenmez, yazılmaz */
const olmayan = new Set<string>()
class TabloYok extends Error {}
/** İsteğe bağlı listeler: sunucuda hiç kayıt yoksa undefined kalır, uygulama kendi varsayılanını kullanır */
const ISTEGE_BAGLI = new Set<keyof DemoVeri>(['kanallar', 'roller', 'ttr', 'malzemeler'])
const TEKIL = ['kurallar', 'takim', 'sabitKanallar', 'alanlar', 'kurulum', 'kurallarOkuyan', 'site_sponsorlar', 'site_basvuru_ayar', 'site_haberler', 'site_hero', 'site_araclar', 'site_adres', 'site_iletisim', 'site_sponsor_sayfasi', 'site_sorular', 'site_gecmis', 'site_birimler', 'site_galeri', 'site_yarisma', 'sponsorKaliplari', 'sponsorGonderim', 'sponsorTanitim'] as const

/** Sunucuda var olduğunu bildiğimiz kayıtlar: bunlar UPDATE ile, yeniler INSERT ile yazılır (RLS ekleme kuralı başkasının kaydına tepki vermeyi engellemesin) */
const bilinen = new Set<string>()
const im = (t: string, id: string) => `${t}:${id}`

async function tumunuOku(tablo: string, sirali: boolean) {
  const sonuc: { id: string; veri: Nesne; olusturma?: string }[] = []
  const sec = tablo === 'galeri' ? 'id, veri, olusturma' : 'id, veri'
  for (let a = 0; ; a += 1000) {
    const { data, error } = await sb!.from(tablo).select(sec).eq('arsiv', false).order(sirali ? 'sira' : 'olusturma').order('id').range(a, a + 999)
    if (error) throw ['42P01', 'PGRST205'].includes(error.code) ? new TabloYok(tablo) : new Error(`${tablo}: ${error.message}`)
    sonuc.push(...(data as unknown as { id: string; veri: Nesne; olusturma?: string }[]))
    if (!data || data.length < 1000) return sonuc
  }
}

/** Sunucudaki tüm (görmeye yetkili olunan) veriyi DemoVeri biçiminde okur */
export async function veriYukle(): Promise<DemoVeri> {
  const yeniBilinen = new Set<string>()
  const v: Nesne = { yoklama: {}, yoklamaDetay: {} }
  await Promise.all([
    ...LISTELER.map(async (l) => {
      const satir = await tumunuOku(l.tablo, l.dizi === 'sira').catch((e) => { if (l.yeni && e instanceof TabloYok) return null; throw e })
      if (!satir) { olmayan.add(l.tablo); return }
      olmayan.delete(l.tablo)
      satir.forEach((r) => yeniBilinen.add(im(l.tablo, r.id)))
      const liste = satir.map((r) => (l.tablo === 'galeri' && !r.veri.tarih && r.olusturma ? { ...r.veri, tarih: r.olusturma } : r.veri))
      if (l.dizi === 'basa') liste.reverse()
      v[l.anahtar] = liste.length || !ISTEGE_BAGLI.has(l.anahtar) ? liste : undefined
    }),
    (async () => {
      const satir = await tumunuOku('tekil', false)
      satir.forEach((r) => { yeniBilinen.add(im('tekil', r.id)); v[r.id] = r.veri })
    })(),
    (async () => {
      const satir = await tumunuOku('yoklamalar', false)
      const y: Record<string, string[]> = {}, d: Record<string, unknown> = {}
      satir.forEach((r) => { yeniBilinen.add(im('yoklamalar', r.id)); y[r.id] = (r.veri.liste as string[]) ?? []; if (r.veri.detay) d[r.id] = r.veri.detay })
      v.yoklama = y; v.yoklamaDetay = d
    })(),
  ])
  bilinen.clear()
  yeniBilinen.forEach((k) => bilinen.add(k))
  if (v.kurallarOkuyan === undefined) v.kurallarOkuyan = []
  return v as unknown as DemoVeri
}

// ---------- Yazma ----------
// ---------- Yazma kuyruğu ----------
// Her değişiklik veri olarak (kapanış/closure değil) kuyruğa girer ve cihazda saklanır. Bağlantı yoksa iş
// silinmez: bağlantı gelince (online olayı ya da artan aralıklı deneme) sırayla gönderilir, uygulama kapanıp
// açılsa da kaybolmaz. Sunucu reddederse (yetki vb.) kullanıcıya söylenir ve sunucudaki doğru hâl yeniden yüklenir.
type Is = { t: 'ekle'; tablo: string; satirlar: Nesne[] } | { t: 'guncelle'; tablo: string; id: string; deger: Nesne } | { t: 'sil'; tablo: string; id: string }
const BEKLEYEN = 'alfaeta-bekleyen'
let bekleyen: Is[] = (() => { try { return JSON.parse(localStorage.getItem(BEKLEYEN) || '[]') as Is[] } catch { return [] } })()
let calisiyor = false, kopuk = false, deneme = 0, zaman = 0
let hataBildir: (m: string) => void = () => {}
let yenidenYukle: () => void = () => {}
const dinleyiciler = new Set<(n: number, kopuk: boolean) => void>()
const yayinla = () => { try { localStorage.setItem(BEKLEYEN, JSON.stringify(bekleyen)) } catch { /* dolu */ } dinleyiciler.forEach((f) => f(bekleyen.length, kopuk)) }
/** Bekleyen yazma sayısını ve bağlantı kopukluğunu dinler (üstteki şerit için) */
export function bekleyenDinle(f: (n: number, kopuk: boolean) => void) { dinleyiciler.add(f); f(bekleyen.length, kopuk); return () => { dinleyiciler.delete(f) } }
export function onlineBaglan(hata: (m: string) => void, yenile: () => void) { hataBildir = hata; yenidenYukle = yenile }

class AgHatasi extends Error {}
/** fetch hatası, zaman aşımı, 5xx: bağlantı sorunu sayılır (tekrar denenir); diğerleri sunucunun reddidir */
function agMi(e: { message?: string; code?: string; status?: number } | null | undefined) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  const m = e?.message ?? ''
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout|abort|jwt expired/i.test(m) || (e?.status ?? 0) >= 500 || e?.status === 401
}
async function calistir(is: Is) {
  if (is.t === 'ekle') {
    const { error } = await sb!.from(is.tablo).insert(is.satirlar)
    if (error?.code === '23505') {   // önceki deneme sunucuya ulaşmış, cevabı kaybolmuş: aynı satırlar güncellenir
      for (const r of is.satirlar) { const { id, ...d } = r; const { error: e2 } = await sb!.from(is.tablo).update(d).eq('id', id as string); if (e2) throw agMi(e2) ? new AgHatasi(e2.message) : new Error(e2.message) }
    } else if (error) throw agMi(error) ? new AgHatasi(error.message) : new Error(error.message)
    is.satirlar.forEach((r) => bilinen.add(im(is.tablo, String(r.id))))
  } else if (is.t === 'sil') {
    const { error } = await sb!.from(is.tablo).delete().eq('id', is.id)
    if (error) throw agMi(error) ? new AgHatasi(error.message) : new Error(error.message)
    bilinen.delete(im(is.tablo, is.id))
  } else {
    const { error } = await sb!.from(is.tablo).update(is.deger).eq('id', is.id)
    if (error) throw agMi(error) ? new AgHatasi(error.message) : new Error(error.message)
  }
}
async function bosalt() {
  if (calisiyor || !sb) return
  calisiyor = true; clearTimeout(zaman)
  const kopuktu = kopuk
  let red = ''
  while (bekleyen.length) {
    try { await calistir(bekleyen[0]) } catch (e) {
      if (e instanceof AgHatasi || (e instanceof TypeError)) {   // bağlantı yok: iş kuyrukta kalır, sonra tekrar
        if (!kopuk) { kopuk = true; hataBildir('Bağlantı yok. Değişikliklerin saklandı, bağlantı gelince gönderilecek.') }
        deneme++; zaman = window.setTimeout(() => void bosalt(), Math.min(60_000, 3000 * 2 ** Math.min(deneme, 5)))
        calisiyor = false; yayinla(); return
      }
      red = e instanceof Error ? e.message : String(e)   // sunucu reddetti: bu iş atılır, diğerleri sürer
    }
    bekleyen.shift(); yayinla()
  }
  calisiyor = false; deneme = 0
  if (red) {
    if (kopuktu) { kopuk = false; yayinla() }
    hataBildir(/row-level security|yetki|sadece/i.test(red) ? `Kaydedilemedi: ${red.includes('row-level') ? 'bunun için yetkin yok' : red}` : `Kaydedilemedi (${red})`)
    yenidenYukle(); return
  }
  if (kopuktu) { kopuk = false; yayinla(); hataBildir('Bağlantı geri geldi, bekleyen değişiklikler gönderildi.'); yenidenYukle() }  // kopukken gelen değişiklikler de alınır
}
if (typeof window !== 'undefined') addEventListener('online', () => { deneme = 0; void bosalt() })
const BEKLEYEN_SAHIP = 'alfaeta-bekleyen-sahip'
/** Açılışta önceki oturumdan kalan yazmaları gönderir (veri yüklenmeden önce çağrılır). Kuyruk başka bir hesaptan
 *  kaldıysa gönderilmez: o kişinin değişiklikleri yeni giren kişinin adına yazılmaya çalışılmasın. */
export async function bekleyenleriGonder(uid: string) {
  try {
    const sahip = localStorage.getItem(BEKLEYEN_SAHIP)
    if (sahip && sahip !== uid && bekleyen.length) { bekleyen = []; yayinla() }
    localStorage.setItem(BEKLEYEN_SAHIP, uid)
  } catch { /* depolama kapalı */ }
  if (bekleyen.length) await bosalt()
}
/** Kuyrukta gönderilmeyi bekleyen ya da sürmekte olan yazma var mı */
export const yazmaVar = () => calisiyor || bekleyen.length > 0

function sirala(isler: Is[]) {
  if (!isler.length) return
  bekleyen.push(...isler); yayinla()
  void bosalt()
}
const ekle = (tablo: string, satirlar: Nesne[]): Is => ({ t: 'ekle', tablo, satirlar })
const guncelle = (tablo: string, id: string, deger: Nesne): Is => ({ t: 'guncelle', tablo, id, deger })

/** Eski ve yeni veri arasındaki farkı sunucuya yazar. Nesneler değişmez (immutable) güncellendiği için değişen kayıt yeni bir referanstır. */
export function farkGonder(eski: DemoVeri, yeni: DemoVeri) {
  if (!sb || eski === yeni) return
  const isler: Is[] = []
  const E = eski as unknown as Nesne, Y = yeni as unknown as Nesne
  for (const l of LISTELER) {
    if (olmayan.has(l.tablo)) continue
    const a = (E[l.anahtar] as Nesne[] | undefined) ?? [], b = (Y[l.anahtar] as Nesne[] | undefined) ?? []
    if (a === b) continue
    const eskiler = new Map(a.map((x, i) => [l.id(x), { x, i }]))
    const yeniler: Nesne[] = []
    b.forEach((x, i) => {
      const id = l.id(x), o = eskiler.get(id)
      eskiler.delete(id)
      if (o && o.x === x && (l.dizi !== 'sira' || o.i === i)) return
      const satir: Nesne = { veri: x, arsiv: false, ...(l.dizi === 'sira' ? { sira: i } : {}) }
      if (bilinen.has(im(l.tablo, id))) isler.push(guncelle(l.tablo, id, satir))
      else yeniler.push({ id, ...satir })
    })
    if (yeniler.length) isler.push(ekle(l.tablo, l.dizi === 'basa' ? [...yeniler].reverse() : yeniler))
    // Listeden çıkanlar silinmez, arşivlenir (davetler gibi sil: true olanlar hariç)
    for (const id of eskiler.keys()) if (bilinen.has(im(l.tablo, id))) isler.push(l.sil ? { t: 'sil', tablo: l.tablo, id } : guncelle(l.tablo, id, { arsiv: true }))
  }
  for (const k of TEKIL) {
    if (E[k] === Y[k]) continue
    const deger = Y[k] === undefined ? { veri: null, arsiv: true } : { veri: Y[k], arsiv: false }
    if (bilinen.has(im('tekil', k))) isler.push(guncelle('tekil', k, Y[k] === undefined ? { arsiv: true } : deger))
    else if (Y[k] !== undefined) isler.push(ekle('tekil', [{ id: k, ...deger }]))
  }
  if (eski.yoklama !== yeni.yoklama || eski.yoklamaDetay !== yeni.yoklamaDetay) {
    const idler = new Set([...Object.keys(yeni.yoklama ?? {}), ...Object.keys(yeni.yoklamaDetay ?? {})])
    // Kaldırılan yoklama (ör. sezon kapanınca) silinmez, arşivlenir
    for (const id of new Set([...Object.keys(eski.yoklama ?? {}), ...Object.keys(eski.yoklamaDetay ?? {})])) if (!idler.has(id) && bilinen.has(im('yoklamalar', id))) isler.push(guncelle('yoklamalar', id, { arsiv: true }))
    for (const id of idler) {
      if (eski.yoklama?.[id] === yeni.yoklama?.[id] && eski.yoklamaDetay?.[id] === yeni.yoklamaDetay?.[id]) continue
      const satir = { veri: { liste: yeni.yoklama?.[id] ?? [], detay: yeni.yoklamaDetay?.[id] ?? null }, arsiv: false }
      isler.push(bilinen.has(im('yoklamalar', id)) ? guncelle('yoklamalar', id, satir) : ekle('yoklamalar', [{ id, ...satir }]))
    }
  }
  sirala(isler)
}

// ---------- Gerçek zamanlı ----------
const TABLO_LISTE = new Map(LISTELER.map((l) => [l.tablo, l]))
const ayni = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)

/** Sunucudan gelen tek bir satır değişikliğini veriye işler (aynıysa veriyi değiştirmez) */
export function satirIsle(v: DemoVeri, tablo: string, r: { id: string; veri: Nesne; arsiv: boolean; sira?: number; silindi?: boolean }): DemoVeri {
  if (r.silindi) bilinen.delete(im(tablo, r.id)); else bilinen.add(im(tablo, r.id))
  const V = v as unknown as Nesne
  if (tablo === 'tekil') {
    const yeniDeger = r.arsiv ? undefined : r.veri
    return ayni(V[r.id], yeniDeger) ? v : ({ ...V, [r.id]: yeniDeger } as unknown as DemoVeri)
  }
  if (tablo === 'yoklamalar') {
    const liste = r.arsiv ? undefined : ((r.veri.liste as string[]) ?? [])
    const detay = r.arsiv ? undefined : (r.veri.detay ?? undefined)
    if (ayni(v.yoklama?.[r.id], liste) && ayni(v.yoklamaDetay?.[r.id], detay)) return v
    const yoklama = { ...v.yoklama }, yoklamaDetay = { ...(v.yoklamaDetay ?? {}) } as Record<string, unknown>
    if (liste) yoklama[r.id] = liste; else delete yoklama[r.id]
    if (detay) yoklamaDetay[r.id] = detay; else delete yoklamaDetay[r.id]
    return { ...v, yoklama, yoklamaDetay } as DemoVeri
  }
  const l = TABLO_LISTE.get(tablo)
  if (!l) return v
  const eski = (V[l.anahtar] as Nesne[] | undefined) ?? []
  const i = eski.findIndex((x) => l.id(x) === r.id)
  if (r.arsiv) return i < 0 ? v : ({ ...V, [l.anahtar]: eski.filter((_, j) => j !== i) } as unknown as DemoVeri)
  if (i >= 0 && ayni(eski[i], r.veri) && (l.dizi !== 'sira' || r.sira === undefined || r.sira === i)) return v
  let liste = i >= 0 ? eski.filter((_, j) => j !== i) : [...eski]
  if (l.dizi === 'sira' && r.sira !== undefined) liste.splice(Math.min(r.sira, liste.length), 0, r.veri)
  else if (i >= 0) { liste = [...eski]; liste[i] = r.veri }
  else if (l.dizi === 'basa') liste.unshift(r.veri)
  else liste.push(r.veri)
  return { ...V, [l.anahtar]: liste } as unknown as DemoVeri
}

let kanal: RealtimeChannel | null = null
let kanalBagli = false
/** Gerçek zamanlı kanal şu an bağlı mı (bağlı değilse uygulama daha sık elle eşitler) */
export const canliBagli = () => kanalBagli
/** Kanalı kapatır. Önce `kanal` boşaltılır ki kapanan kanalın CLOSED olayı yeniden bağlanmayı tetiklemesin. */
function kanaliKapat() {
  const eski = kanal
  kanal = null; kanalBagli = false
  if (eski && sb) void sb.removeChannel(eski)
}
let yenidenTimer: ReturnType<typeof setTimeout> | null = null
export function canliDinle(
  isle: (tablo: string, r: { id: string; veri: Nesne; arsiv: boolean; sira?: number; silindi?: boolean }) => void,
  baglandi?: () => void,
) {
  canliBirak()
  if (!sb) return
  const baglan = () => {
    if (!sb) return
    kanaliKapat()
    const c = sb.channel(`alfaeta-veri-${Date.now()}`)
    for (const t of [...LISTELER.map((l) => l.tablo).filter((x) => !olmayan.has(x)), 'tekil', 'yoklamalar']) {
      c.on('postgres_changes', { event: '*', schema: 'public', table: t }, (p) => {
        // Silinen satır (DELETE): sadece id gelir, uygulamada arşivlenmiş gibi listeden çıkar
        if (p.eventType === 'DELETE') { const id = (p.old as { id?: string })?.id; if (id) { isle(t, { id, veri: {}, arsiv: true, silindi: true }) } return }
        const r = p.new as { id?: string; veri: Nesne; arsiv: boolean; sira?: number }
        if (r?.id) isle(t, r as { id: string; veri: Nesne; arsiv: boolean; sira?: number })
      })
    }
    kanal = c.subscribe((durum) => {
      if (durum === 'SUBSCRIBED') {
        kanalBagli = true
        baglandi?.()   // yükleme ile abonelik arasında (ya da kopukken) kaçan değişiklikler için bir kez eşitlenir
      } else if (durum === 'CHANNEL_ERROR' || durum === 'TIMED_OUT' || durum === 'CLOSED') {
        if (kanal !== c) return
        kanalBagli = false
        if (yenidenTimer) clearTimeout(yenidenTimer)
        yenidenTimer = setTimeout(() => { yenidenTimer = null; baglan() }, 3000)
      }
    })
  }
  baglan()
}
export function canliBirak() {
  if (yenidenTimer) { clearTimeout(yenidenTimer); yenidenTimer = null }
  kanaliKapat()
}

// ---------- Çevrimiçi durumu (Realtime Presence) ----------
// Uygulaması açık olan herkes 'alfaeta-varlik' kanalına kendi id'siyle katılır; kapatınca kanaldan düşer ve
// diğerleri onu çevrim dışı görür. bosta: 10 dakikadır klavye/fare hareketi yok. Görünmez (durum 'off') seçen
// kişi kanala yazılmaz, sadece dinler. Veritabanına yazılmaz, kota dostu.
export interface VarlikBilgi { bosta: boolean; mobil: boolean }
export function mobilCihazMi(): boolean {
  if (typeof navigator === 'undefined') return false
  if ('__TAURI_INTERNALS__' in window) return false
  return /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}
let varlik: RealtimeChannel | null = null
let varlikDurum: { bosta: boolean; gorunur: boolean } = { bosta: false, gorunur: true }
export function varlikBaglan(id: string, degisti: (l: Record<string, VarlikBilgi>) => void, gorunur: boolean) {
  varlikBirak()
  if (!sb) return
  varlikDurum = { bosta: false, gorunur }
  const mobil = mobilCihazMi()
  const c = sb.channel('alfaeta-varlik', { config: { presence: { key: id } } })
  c.on('presence', { event: 'sync' }, () => {
    const st = c.presenceState<{ bosta?: boolean; mobil?: boolean; ts?: number }>()
    const l: Record<string, VarlikBilgi> = {}
    for (const [k, metalar] of Object.entries(st)) {
      if (!metalar.length) continue
      const aktifler = metalar.filter((m) => !m.bosta)
      const adaylar = aktifler.length ? aktifler : metalar
      const enSon = adaylar.reduce((a, b) => ((b.ts ?? 0) >= (a.ts ?? 0) ? b : a), adaylar[0])
      l[k] = { bosta: aktifler.length === 0, mobil: Boolean(enSon?.mobil) }
    }
    degisti(l)
  })
  c.subscribe((d) => { if (d === 'SUBSCRIBED' && varlikDurum.gorunur) void c.track({ bosta: varlikDurum.bosta, mobil, ts: Date.now() }) })
  varlik = c
}
export function varlikGuncelle(bosta: boolean, gorunur: boolean, zorla = false) {
  const once = varlikDurum; varlikDurum = { bosta, gorunur }
  if (!varlik || (!zorla && once.bosta === bosta && once.gorunur === gorunur)) return
  if (!gorunur) void varlik.untrack()
  else void varlik.track({ bosta, mobil: mobilCihazMi(), ts: Date.now() })
}
export function varlikBirak() { if (varlik && sb) void sb.removeChannel(varlik); varlik = null }

/** Kaptan depo doluluğu (0034): veritabanı ve dosya toplamı, ücretsiz sınırlarla birlikte. Demoda ya da yetkisizse null. */
export interface DepoDurumu { veritabani: number; dosya: number; veritabaniSiniri: number; dosyaSiniri: number }
export async function depoDurumu(): Promise<DepoDurumu | null> {
  if (!sb) return null
  const { data, error } = await sb.rpc('depo_durumu')
  if (error || !data) return null
  const d = data as { veritabani: number; dosya: number; veritabani_siniri: number; dosya_siniri: number }
  return { veritabani: Number(d.veritabani), dosya: Number(d.dosya), veritabaniSiniri: Number(d.veritabani_siniri), dosyaSiniri: Number(d.dosya_siniri) }
}
