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
export const sb: SupabaseClient | null = ONLINE ? createClient(URL!, KEY!, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'alfaeta-oturum' } }) : null

type Nesne = Record<string, unknown>
/** basa: yeni kayıt listenin başına eklenir (en yeni üstte); sona: sona eklenir; sira: kullanıcı sıralar */
type Dizi = 'basa' | 'sona' | 'sira'
interface Liste { anahtar: keyof DemoVeri; tablo: string; dizi: Dizi; id: (x: Nesne) => string }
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
  { anahtar: 'sezonlar', tablo: 'sezonlar', dizi: 'sona', id: ID },
  { anahtar: 'galeri', tablo: 'galeri', dizi: 'basa', id: ID },
  { anahtar: 'kayitlar', tablo: 'kayitlar', dizi: 'basa', id: ID },
  { anahtar: 'emojiler', tablo: 'emojiler', dizi: 'sona', id: ID },
  { anahtar: 'malzemeler', tablo: 'malzemeler', dizi: 'sona', id: ID },
  { anahtar: 'kanallar', tablo: 'kanallar', dizi: 'sira', id: ID },
  { anahtar: 'roller', tablo: 'roller', dizi: 'sira', id: ID },
  { anahtar: 'ttr', tablo: 'ttr', dizi: 'sira', id: ID },
  { anahtar: 'davetler', tablo: 'davetler', dizi: 'basa', id: (x) => String(x.kod).toUpperCase() },
]
/** İsteğe bağlı listeler: sunucuda hiç kayıt yoksa undefined kalır, uygulama kendi varsayılanını kullanır */
const ISTEGE_BAGLI = new Set<keyof DemoVeri>(['kanallar', 'roller', 'ttr', 'malzemeler'])
const TEKIL = ['kurallar', 'takim', 'sabitKanallar', 'alanlar', 'kurulum', 'kurallarOkuyan'] as const

/** Sunucuda var olduğunu bildiğimiz kayıtlar: bunlar UPDATE ile, yeniler INSERT ile yazılır (RLS ekleme kuralı başkasının kaydına tepki vermeyi engellemesin) */
const bilinen = new Set<string>()
const im = (t: string, id: string) => `${t}:${id}`

async function tumunuOku(tablo: string, sirali: boolean) {
  const sonuc: { id: string; veri: Nesne }[] = []
  for (let a = 0; ; a += 1000) {
    const { data, error } = await sb!.from(tablo).select('id, veri').eq('arsiv', false).order(sirali ? 'sira' : 'olusturma').order('id').range(a, a + 999)
    if (error) throw new Error(`${tablo}: ${error.message}`)
    sonuc.push(...(data as { id: string; veri: Nesne }[]))
    if (!data || data.length < 1000) return sonuc
  }
}

/** Sunucudaki tüm (görmeye yetkili olunan) veriyi DemoVeri biçiminde okur */
export async function veriYukle(): Promise<DemoVeri> {
  bilinen.clear()
  const v: Nesne = { yoklama: {}, yoklamaDetay: {} }
  await Promise.all([
    ...LISTELER.map(async (l) => {
      const satir = await tumunuOku(l.tablo, l.dizi === 'sira')
      satir.forEach((r) => bilinen.add(im(l.tablo, r.id)))
      const liste = satir.map((r) => r.veri)
      if (l.dizi === 'basa') liste.reverse()
      v[l.anahtar] = liste.length || !ISTEGE_BAGLI.has(l.anahtar) ? liste : undefined
    }),
    (async () => {
      const satir = await tumunuOku('tekil', false)
      satir.forEach((r) => { bilinen.add(im('tekil', r.id)); v[r.id] = r.veri })
    })(),
    (async () => {
      const satir = await tumunuOku('yoklamalar', false)
      const y: Record<string, string[]> = {}, d: Record<string, unknown> = {}
      satir.forEach((r) => { bilinen.add(im('yoklamalar', r.id)); y[r.id] = (r.veri.liste as string[]) ?? []; if (r.veri.detay) d[r.id] = r.veri.detay })
      v.yoklama = y; v.yoklamaDetay = d
    })(),
  ])
  if (v.kurallarOkuyan === undefined) v.kurallarOkuyan = []
  return v as unknown as DemoVeri
}

// ---------- Yazma ----------
type Is = () => Promise<void>
let kuyruk: Promise<void> = Promise.resolve()
let hataBildir: (m: string) => void = () => {}
let yenidenYukle: () => void = () => {}
export function onlineBaglan(hata: (m: string) => void, yenile: () => void) { hataBildir = hata; yenidenYukle = yenile }

/** Yazmaları sırayla gönderir; biri reddedilirse (yetki vb.) kullanıcıya söyler ve sunucudaki doğru hâli yeniden yükler */
function sirala(isler: Is[]) {
  if (!isler.length) return
  kuyruk = kuyruk.then(async () => {
    for (const is of isler) {
      try { await is() } catch (e) {
        const m = e instanceof Error ? e.message : String(e)
        hataBildir(/row-level security|yetki|sadece/i.test(m) ? `Kaydedilemedi: ${m.includes('row-level') ? 'bunun için yetkin yok' : m}` : `Kaydedilemedi, bağlantını kontrol et (${m})`)
        yenidenYukle()
        return
      }
    }
  })
}

const ekle = (tablo: string, satirlar: Nesne[]): Is => async () => {
  const { error } = await sb!.from(tablo).insert(satirlar)
  if (error) throw new Error(error.message)
  satirlar.forEach((s) => bilinen.add(im(tablo, String(s.id))))
}
const guncelle = (tablo: string, id: string, deger: Nesne): Is => async () => {
  const { error } = await sb!.from(tablo).update(deger).eq('id', id)
  if (error) throw new Error(error.message)
}

/** Eski ve yeni veri arasındaki farkı sunucuya yazar. Nesneler değişmez (immutable) güncellendiği için değişen kayıt yeni bir referanstır. */
export function farkGonder(eski: DemoVeri, yeni: DemoVeri) {
  if (!sb || eski === yeni) return
  const isler: Is[] = []
  const E = eski as unknown as Nesne, Y = yeni as unknown as Nesne
  for (const l of LISTELER) {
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
    // Listeden çıkanlar silinmez, arşivlenir
    for (const id of eskiler.keys()) if (bilinen.has(im(l.tablo, id))) isler.push(guncelle(l.tablo, id, { arsiv: true }))
  }
  for (const k of TEKIL) {
    if (E[k] === Y[k]) continue
    const deger = Y[k] === undefined ? { veri: null, arsiv: true } : { veri: Y[k], arsiv: false }
    if (bilinen.has(im('tekil', k))) isler.push(guncelle('tekil', k, Y[k] === undefined ? { arsiv: true } : deger))
    else if (Y[k] !== undefined) isler.push(ekle('tekil', [{ id: k, ...deger }]))
  }
  if (eski.yoklama !== yeni.yoklama || eski.yoklamaDetay !== yeni.yoklamaDetay) {
    const idler = new Set([...Object.keys(yeni.yoklama ?? {}), ...Object.keys(yeni.yoklamaDetay ?? {})])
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
export function satirIsle(v: DemoVeri, tablo: string, r: { id: string; veri: Nesne; arsiv: boolean; sira?: number }): DemoVeri {
  bilinen.add(im(tablo, r.id))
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
export function canliDinle(isle: (tablo: string, r: { id: string; veri: Nesne; arsiv: boolean; sira?: number }) => void) {
  canliBirak()
  if (!sb) return
  const c = sb.channel('alfaeta-veri')
  for (const t of [...LISTELER.map((l) => l.tablo), 'tekil', 'yoklamalar']) {
    c.on('postgres_changes', { event: '*', schema: 'public', table: t }, (p) => {
      const r = p.new as { id?: string; veri: Nesne; arsiv: boolean; sira?: number }
      if (r?.id) isle(t, r as { id: string; veri: Nesne; arsiv: boolean; sira?: number })
    })
  }
  kanal = c.subscribe()
}
export function canliBirak() { if (kanal && sb) void sb.removeChannel(kanal); kanal = null }

// ---------- Çevrimiçi durumu (Realtime Presence) ----------
// Uygulaması açık olan herkes 'alfaeta-varlik' kanalına kendi id'siyle katılır; kapatınca kanaldan düşer ve
// diğerleri onu çevrim dışı görür. bosta: 10 dakikadır klavye/fare hareketi yok. Görünmez (durum 'off') seçen
// kişi kanala yazılmaz, sadece dinler. Veritabanına yazılmaz, kota dostu.
let varlik: RealtimeChannel | null = null
let varlikDurum: { bosta: boolean; gorunur: boolean } = { bosta: false, gorunur: true }
export function varlikBaglan(id: string, degisti: (l: Record<string, boolean>) => void, gorunur: boolean) {
  varlikBirak()
  if (!sb) return
  varlikDurum = { bosta: false, gorunur }
  const c = sb.channel('alfaeta-varlik', { config: { presence: { key: id } } })
  c.on('presence', { event: 'sync' }, () => {
    const st = c.presenceState<{ bosta?: boolean }>()
    const l: Record<string, boolean> = {}
    for (const [k, metalar] of Object.entries(st)) l[k] = metalar.every((m) => m.bosta)   // birden çok cihazdan biri etkinse etkin
    degisti(l)
  })
  c.subscribe((d) => { if (d === 'SUBSCRIBED' && varlikDurum.gorunur) void c.track({ bosta: varlikDurum.bosta }) })
  varlik = c
}
export function varlikGuncelle(bosta: boolean, gorunur: boolean) {
  const once = varlikDurum; varlikDurum = { bosta, gorunur }
  if (!varlik || (once.bosta === bosta && once.gorunur === gorunur)) return
  if (!gorunur) void varlik.untrack()
  else void varlik.track({ bosta })
}
export function varlikBirak() { if (varlik && sb) void sb.removeChannel(varlik); varlik = null }
