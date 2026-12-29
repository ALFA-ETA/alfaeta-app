import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { aktifSezon, bosVeri, demoVeri, malzemeOrnek, sponsorOrnek, sezonBasYil, type BirimId, type DemoVeri, type KayitTur, type Uye, type UyeGorunum } from './data/demo'
import { rollerAyarla } from './roller'
import { kanalGorur, kanalListesi } from './hesap'
import { ceviri, type Dil } from './i18n'
import { canliBagli, canliBirak, canliDinle, farkGonder, ikiAdimDurum, mobilCihazMi, ONLINE, onlineBaglan, sb, satirIsle, bekleyenleriGonder, varlikBaglan, varlikBirak, varlikGuncelle, veriYukle, yazmaVar, type VarlikBilgi } from './online'
import { varsayilanRoller } from './roller'
import { domCeviriBaslat, domCeviriDurdur } from './ceviriDom'
import { cihazCikis, cihazKaydet } from './cihaz'
import { depoOnHazirla } from './depo'
import { kendiRozetOzeti, rozetOzeti } from './rozet'
import { kanalTercihEsitle, kanalTercihOku } from './kanalTercih'
import { sesAcik, sesEsitle } from './ses'
import type { KisayolId } from './kisayol'

export type SayfaId = 'bugun' | 'pit' | 'gorevler' | 'raporlar' | 'ttr' | 'hazirlik' | 'test' | 'malzeme' | 'takvim' | 'ekip' | 'kartlar' | 'arsiv' | 'sezonlar' | 'kaptan' | 'kanal' | 'sezon' | 'sponsor'
/** kayit: sayfada açılacak kayıt (ör. Kaptan Paneli > Görevler'de bir görev) */
export interface Konum { sayfa: SayfaId; kanal?: string; sekme?: string; kayit?: string }

export interface Ayarlar {
  tema: 'acik' | 'koyu' | 'sistem'; ton: string; yazi: 'kucuk' | 'normal' | 'buyuk'; yan: 'sol' | 'sag'; renkliYan: boolean; dil: Dil; canlilik?: number; yanGizli?: boolean; pitMod?: 'atolye' | 'pist' | 'yonetim'
  bildirim: { duyuru: boolean; gorev: boolean; toplanti: boolean; /** Eski sürümlerin alanı, artık okunmuyor */ mesaj: boolean; /** Yoksa açık */ etiket?: boolean; ses: boolean }
  uygulamaDurumu: boolean; projeGoster: boolean; renkSurum?: number
  kisayollar?: Partial<Record<KisayolId, string>>; sayfaKisayol?: boolean
}
/** Takım rengi: bu seçiliyken uygulama giriş ekranıyla birebir aynı renkleri kullanır (styles.css, data-takim) */
export const TAKIM_TON = '#B51C29'
const TAKIM_TON_KOYU = '#C4202E'
const RENK_SURUM = 2
const VARSAYILAN_AYAR: Ayarlar = {
  tema: 'acik', ton: TAKIM_TON, canlilik: 0, renkSurum: RENK_SURUM, yazi: 'normal', yan: 'sol', renkliYan: true, dil: 'tr',
  bildirim: { duyuru: true, gorev: true, toplanti: true, mesaj: false, ses: true }, uygulamaDurumu: true, projeGoster: false,
}
const ESITLENECEK_AYARLAR: (keyof Ayarlar)[] = [
  'tema', 'ton', 'canlilik', 'yazi', 'yan', 'renkliYan', 'dil',
  'bildirim', 'uygulamaDurumu', 'projeGoster', 'kisayollar', 'sayfaKisayol', 'pitMod',
]
function zetaSeviyeOku(): 'hizli' | 'dengeli' | 'pro' {
  try {
    const k = localStorage.getItem('alfaeta-zeta-seviye')
    return k === 'pro' || k === 'dengeli' ? k : 'hizli'
  } catch { return 'hizli' }
}
function zetaSeviyeEsitle(s: 'hizli' | 'dengeli' | 'pro') {
  try { localStorage.setItem('alfaeta-zeta-seviye', s) } catch { /* */ }
  window.dispatchEvent(new Event('alfaeta-zeta-seviye-esitle'))
}
function gorunumCikar(
  a: Ayarlar,
  guncelleme: number,
  ek: {
    okunanBildirim: string[]
    okunanKanal: Record<string, number>
    okunanKanalZaman: Record<string, string>
    turGoruldu: string[]
  },
): UyeGorunum {
  return {
    tema: a.tema, ton: a.ton, canlilik: a.canlilik ?? 0, renkSurum: a.renkSurum ?? RENK_SURUM,
    yazi: a.yazi, yan: a.yan, renkliYan: a.renkliYan, dil: a.dil,
    bildirim: { ...a.bildirim },
    uygulamaDurumu: a.uygulamaDurumu,
    projeGoster: a.projeGoster,
    ...(a.kisayollar ? { kisayollar: { ...a.kisayollar } } : {}),
    sayfaKisayol: a.sayfaKisayol ?? true,
    ...(a.pitMod ? { pitMod: a.pitMod } : {}),
    kanalTercih: kanalTercihOku(),
    sesAcik: sesAcik(),
    zetaSeviye: zetaSeviyeOku(),
    okunanBildirim: ek.okunanBildirim.slice(-200),
    okunanKanal: ek.okunanKanal,
    okunanKanalZaman: ek.okunanKanalZaman,
    turGoruldu: ek.turGoruldu,
    tamSync: true,
    guncelleme,
  }
}

/** Kayıtlı ayarı tamamlar. Renk sürümü eskiyse: eski varsayılan mercan kırmızısı yeni takım rengine geçer, kişinin kendi seçtiği renk korunur */
function ayarTamamla(a?: Partial<Ayarlar>): Ayarlar {
  if (!a) return VARSAYILAN_AYAR
  const y = { ...VARSAYILAN_AYAR, ...a }
  if (a.renkSurum === RENK_SURUM) return y
  const eski = !a.ton || a.ton.toUpperCase() === '#E8474F'
  return { ...y, renkSurum: RENK_SURUM, ton: eski ? TAKIM_TON : y.ton, canlilik: eski ? 0 : a.canlilik ?? 60 }
}

interface Kayit {
  ayar: Ayarlar; veri: DemoVeri; oturum: string | null; turGoruldu: string[]
  okunanKanal: Record<string, number>; okunanBildirim?: string[]; okunanKanalZaman?: Record<string, string>; surum: number
}
const ANAHTAR = ONLINE ? 'alfaeta-online' : 'alfaeta-demo'
const BOSTA_DK = 10
const OKUNDU_GECIKME = 5000
/** Son görülme yazısı: ISO zaman ise göreli ("12 dk önce"), eski serbest yazılar olduğu gibi */
export function sonGorulmeYazi(z: string): string {
  const t = Date.parse(z); if (!/^\d{4}-\d\d-\d\dT/.test(z) || Number.isNaN(t)) return z
  const dk = Math.floor((Date.now() - t) / 60_000)
  if (dk < 2) return 'az önce'
  if (dk < 60) return `${dk} dk önce`
  if (dk < 24 * 60) return `${Math.floor(dk / 60)} saat önce`
  if (dk < 48 * 60) return 'dün'
  if (dk < 7 * 24 * 60) return `${Math.floor(dk / 1440)} gün önce`
  return new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })
}
/** Seçilen durum + gerçek durum. bosta: undefined ise uygulaması kapalı (online). acikVarsay: presence bilgisi yoksa açık say. */
export function gorunenDurum(secim: Uye['durum'], bosta: boolean | undefined, acikVarsay: boolean): Uye['durum'] {
  if (secim === 'off') return 'off'                          // görünmez
  if (bosta === undefined && !acikVarsay) return 'off'       // uygulaması kapalı
  if (secim === 'dnd') return 'dnd'                          // rahatsız etmeyin boşta olsa da kalır
  return secim === 'idle' || bosta ? 'idle' : 'on'
}
const SURUM = 9

/** Renk kodunu HSL'de verilen derece kadar döndürür */
export function tonKaydir(hex: string, derece: number): string {
  const [h, sa, l] = hexHsl(hex); return hslHex((h + derece) % 360, sa, l)
}
export function hexHsl(hex: string): [number, number, number] {
  const m = hex.replace('#', ''); const n = parseInt(m.length === 3 ? m.split('').map((x) => x + x).join('') : m, 16)
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn
  if (!d) return [0, 0, l * 100]
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [(h * 60 + 360) % 360, s * 100, l * 100]
}
export function hslHex(h: number, s: number, l: number): string {
  s /= 100; l /= 100
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l)
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, '0')
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase()
}

/** Eski kayıtta hiç olmayan zorunlu liste alanlarını boş liste yapar; var olan veriye dokunmaz */
function eksikTamamla(v: DemoVeri): DemoVeri {
  const t = { ...v } as unknown as Record<string, unknown>
  // Sadece zorunlu listeler; isteğe bağlı olanlar (kanallar, roller, ttr…) yoksa uygulama kendi varsayılanını kullanır
  const zorunlu: (keyof DemoVeri)[] = ['uyeler', 'gorevler', 'raporlar', 'etkinlikler', 'duyurular', 'mesajlar', 'testler', 'dosyalar', 'sezonlar', 'galeri', 'kurallarOkuyan', 'kayitlar', 'emojiler', 'davetler']
  for (const a of zorunlu) if (t[a] === undefined) t[a] = []
  if (t.yoklama === undefined) t.yoklama = {}
  // 03.12.2026: malzeme listesi sonradan geldi; örnek verili demoya örnek malzemeler eklenir
  if (t.malzemeler === undefined) t.malzemeler = v.uyeler.some((u) => u.id === 'yusuf') ? malzemeOrnek() : []
  // 22.12.2026: çalışma yanıtları. Online'da tanımsız bırakılır: tablo yoksa düğmeler görünmez
  if (!ONLINE && t.yanitlar === undefined) t.yanitlar = []
  if (!ONLINE && t.sponsorAdaylari === undefined) t.sponsorAdaylari = v.uyeler.some((u) => u.id === 'yusuf') ? sponsorOrnek() : []
  if (!ONLINE && t.sponsorYazilari === undefined) t.sponsorYazilari = []
  if (!ONLINE && t.sponsorGonderimleri === undefined) t.sponsorGonderimleri = []
  return t as unknown as DemoVeri
}

/** Silme süresi (14 gün) dolan hesapları ve onaydaki verilerini (mesaj, rapor, yoklama, dosya) kalıcı siler */
export function suresiDolanlariSil(v: DemoVeri): DemoVeri {
  const d = new Date()
  const bugun = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const giden = new Set(v.uyeler.filter((u) => u.silinecek && u.silinecek <= bugun).map((u) => u.id))
  if (!giden.size) return v
  const kal = (id: string) => !giden.has(id)
  const yoklama = Object.fromEntries(Object.entries(v.yoklama).map(([e, l]) => [e, l.filter(kal)]))
  const yoklamaDetay = v.yoklamaDetay && Object.fromEntries(Object.entries(v.yoklamaDetay).map(([e, m]) => [e, Object.fromEntries(Object.entries(m).filter(([id]) => kal(id)))]))
  const mesajlar = v.mesajlar.filter((m) => kal(m.yazar)).map((m) => ({
    ...m,
    ...(m.anket ? { anket: { ...m.anket, secenekler: m.anket.secenekler.map((o) => ({ ...o, oy: o.oy.filter(kal) })) } } : {}),
    ...(m.tepkiler ? { tepkiler: Object.fromEntries(Object.entries(m.tepkiler).map(([e, l]) => [e, l.filter(kal)]).filter(([, l]) => l.length)) } : {}),
  }))
  return {
    ...v,
    uyeler: v.uyeler.filter((u) => kal(u.id)),
    mesajlar,
    raporlar: v.raporlar.filter((r) => kal(r.uye)),
    dosyalar: v.dosyalar.filter((f) => kal(f.yukleyen)),
    yoklama,
    ...(yoklamaDetay ? { yoklamaDetay } : {}),
    ...(v.yanitlar ? { yanitlar: v.yanitlar.filter((y) => kal(y.uye)) } : {}),
    duyurular: v.duyurular.map((x) => ({ ...x, gordum: x.gordum.filter(kal) })),
    kayitlar: v.kayitlar.filter((k) => kal(k.kisi)),
    sezonlar: v.sezonlar.map((z) => (z.kadro ? { ...z, kadro: z.kadro.map((k) => (k.uye && !kal(k.uye) ? { id: k.id, ad: 'Eski üye', birim: k.birim, rol: k.rol, durum: k.durum } : k)) } : z)),
    kurallarOkuyan: v.kurallarOkuyan.filter(kal),
    ...(v.roller ? { roller: v.roller.map((r) => (r.uyeler ? { ...r, uyeler: r.uyeler.filter(kal) } : r)) } : {}),
  }
}

/** Online modda başlangıç: boş veri (gerçek veri sunucudan gelir), sadece kişisel ayarlar cihazda */
function bosOnline(): DemoVeri { return eksikTamamla({ uyeler: [] } as unknown as DemoVeri) }

function yukle(): Kayit {
  if (ONLINE) {
    try {
      const k = JSON.parse(localStorage.getItem(ANAHTAR) ?? '{}') as Partial<Kayit>
      return { ayar: ayarTamamla(k.ayar), veri: bosOnline(), oturum: null, turGoruldu: k.turGoruldu ?? [], okunanKanal: k.okunanKanal ?? {}, okunanBildirim: k.okunanBildirim ?? [], okunanKanalZaman: k.okunanKanalZaman ?? {}, surum: SURUM }
    } catch { return { ayar: VARSAYILAN_AYAR, veri: bosOnline(), oturum: null, turGoruldu: [], okunanKanal: {}, okunanBildirim: [], okunanKanalZaman: {}, surum: SURUM } }
  }
  try {
    const s = localStorage.getItem(ANAHTAR)
    if (s) {
      const k = JSON.parse(s) as Kayit
      // Eksik alanlar boş değerle tamamlanır (eski kayıtta olmayan yeni alanlar yüzünden sayfa bozulmasın), mevcut veri korunur
      if (k.surum === SURUM) return { ...k, veri: suresiDolanlariSil(eksikTamamla(k.veri)), okunanKanal: k.okunanKanal ?? {}, okunanBildirim: k.okunanBildirim ?? [], okunanKanalZaman: k.okunanKanalZaman ?? {}, turGoruldu: k.turGoruldu ?? [], ayar: ayarTamamla(k.ayar) }
      // Veri yapısı değişmiş eski demo: eski veri silinmez, yedek anahtara taşınır; kişisel ayarlar korunur
      try { localStorage.setItem(`${ANAHTAR}-yedek-${k.surum ?? 'eski'}`, s) } catch { /* yer yok */ }
      return { ayar: ayarTamamla(k.ayar), veri: demoVeri(), oturum: k.oturum ?? null, turGoruldu: k.turGoruldu ?? [], okunanKanal: {}, okunanBildirim: [], okunanKanalZaman: {}, surum: SURUM }
    }
  } catch { /* boş */ }
  return { ayar: VARSAYILAN_AYAR, veri: demoVeri(), oturum: null, turGoruldu: [], okunanKanal: {}, okunanBildirim: [], okunanKanalZaman: {}, surum: SURUM }
}

interface Tost { id: number; metin: string }

interface Durum {
  ayar: Ayarlar; ayarla: (p: Partial<Ayarlar>) => void
  veri: DemoVeri; guncelle: (f: (v: DemoVeri) => DemoVeri) => void
  ben: Uye | null; girisYap: (id: string) => void; cikisYap: () => void
  kaptan: boolean; ana: boolean; kapsam: BirimId[]
  konum: Konum; git: (k: Konum) => void
  sezon: string; aktifSezonId: string; sezonSec: (s: string) => void
  t: (s: string) => string
  tost: (m: string) => void; tostlar: Tost[]
  katman: string | null; katmanAc: (k: string | null) => void
  turGoruldu: string[]; turBitir: (id: string) => void; turYeniden: () => void; turTekrar: (anahtar: string) => void
  okunanKanal: Record<string, number>; kanalOku: (id: string) => void
  okunanBildirim: string[]; bildirimOku: (ids: string[]) => void
  okunanKanalZaman: Record<string, string>; kanalZamanOku: (kanalId: string, zaman: string) => void
  uye: (id: string) => Uye | undefined
  kanalGorunur: (id: string) => boolean
  sifirla: () => void
  sifirdanBasla: () => void
  kaydet: (tur: KayitTur, metin: string, detay?: string) => void
  durumSec: (d: Uye['durum']) => void
  koyuMu: boolean
  /** online: 'yukleniyor' açılışta, 'giris' oturum yok/üyelik yok, 'hazir'. Demoda hep 'hazir'. */
  baglanti: 'yukleniyor' | 'giris' | 'hazir'
  online: boolean
  yenile: () => Promise<void>
}

const Baglam = createContext<Durum | null>(null)
export const useS = () => useContext(Baglam)!

export function Saglayici({ children }: { children: ReactNode }) {
  const ilk = useRef(yukle()).current
  const [ayar, setAyar] = useState(ilk.ayar)
  const [veri, setVeriHam] = useState(ilk.veri)
  // guncelle() art arda çağrılabilir; en güncel veri ref'te tutulur ki online fark doğru hesaplansın
  const veriRef = useRef(ilk.veri)
  const setVeri = useCallback((x: DemoVeri | ((v: DemoVeri) => DemoVeri)) => {
    const y = typeof x === 'function' ? x(veriRef.current) : x
    veriRef.current = y; setVeriHam(y)
  }, [])
  const yazmaNo = useRef(0)   // kullanıcının kaç değişiklik yaptığı (tam eşitleme sırasında yeni değişiklik oldu mu)
  /** Kullanıcının yaptığı değişiklik: duruma işlenir, online'da sunucuya yazılır */
  const degistir = useCallback((f: (v: DemoVeri) => DemoVeri) => {
    const eski = veriRef.current, yeni = f(eski)
    if (yeni === eski) return
    veriRef.current = yeni; setVeriHam(yeni); yazmaNo.current++
    if (ONLINE) farkGonder(eski, yeni)
  }, [])
  const [baglanti, setBaglanti] = useState<Durum['baglanti']>(ONLINE ? 'yukleniyor' : 'hazir')
  const [oturum, setOturum] = useState(ilk.oturum)
  const [turGoruldu, setTur] = useState(ilk.turGoruldu)
  const [okunanKanal, setOkunan] = useState(ilk.okunanKanal)
  const [okunanBildirim, setOkunanBildirim] = useState<string[]>(ilk.okunanBildirim ?? [])
  const [okunanKanalZaman, setOkunanKanalZaman] = useState<Record<string, string>>(ilk.okunanKanalZaman ?? {})
  const turGorulduRef = useRef(turGoruldu); turGorulduRef.current = turGoruldu
  const okunanKanalRef = useRef(okunanKanal); okunanKanalRef.current = okunanKanal
  const okunanBildirimRef = useRef(okunanBildirim); okunanBildirimRef.current = okunanBildirim
  const okunanKanalZamanRef = useRef(okunanKanalZaman); okunanKanalZamanRef.current = okunanKanalZaman
  const [konum, setKonum] = useState<Konum>({ sayfa: 'bugun' })
  const [sezonSecim, setSezon] = useState<string | null>(null)   // null: aktif sezon (sezon kapanınca kendiliğinden yenisine geçer)
  const [tostlar, setTostlar] = useState<Tost[]>([])
  const [katman, katmanAc] = useState<string | null>(null)
  const [sistemKoyu, setSistemKoyu] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)

  useEffect(() => {
    const m = matchMedia('(prefers-color-scheme: dark)')
    const f = () => setSistemKoyu(m.matches)
    m.addEventListener('change', f); return () => m.removeEventListener('change', f)
  }, [])

  useEffect(() => {
    // Online modda ortak veri cihaza yazılmaz (sunucuda); sadece kişisel ayarlar
    try { localStorage.setItem(ANAHTAR, JSON.stringify(ONLINE ? { ayar, turGoruldu, okunanKanal, okunanBildirim, okunanKanalZaman, surum: SURUM } : { ayar, veri, oturum, turGoruldu, okunanKanal, okunanBildirim, okunanKanalZaman, surum: SURUM })) } catch { /* boş */ }
  }, [ayar, veri, oturum, turGoruldu, okunanKanal, okunanBildirim, okunanKanalZaman])

  // ---------- Online: oturum, veri yükleme, gerçek zamanlı ----------
  const tostRef = useRef<(m: string) => void>(() => {})
  const sonEsitle = useRef(0)
  /** Tam eşitleme sürerken gelen canlı değişiklikler: indirilen (daha eski) kopyanın üstüne yeniden işlenir, kaybolmaz */
  const esitlemeTampon = useRef<Parameters<typeof satirIsle>[]>([])
  const esitleniyor = useRef(false)
  /** Bütün tabloları yeniden okur (trafik harcar). enAz: son eşitlemeden bu kadar ms geçmediyse atlanır. */
  const sessizYenile = useCallback(async (enAz = 4000) => {
    if (!sb || esitleniyor.current || yazmaVar() || Date.now() - sonEsitle.current < enAz) return
    esitleniyor.current = true; esitlemeTampon.current = []
    const once = yazmaNo.current
    try {
      const okunan = eksikTamamla(await veriYukle())
      // Okuma sırasında kullanıcı bir şey yazdıysa indirilen kopya eskidir; sonraki eşitlemeye bırakılır
      if (yazmaVar() || yazmaNo.current !== once) return
      const taze = esitlemeTampon.current.reduce((v, [, tablo, r]) => satirIsle(v, tablo, r), okunan)
      sonEsitle.current = Date.now()
      setVeri((eski) => (JSON.stringify(eski) === JSON.stringify(taze) ? eski : taze))
    } catch { /* sessiz geç, bir sonraki turda tekrar dener */ } finally { esitleniyor.current = false; esitlemeTampon.current = [] }
  }, [setVeri])
  const yenile = useCallback(async () => {
    if (!sb) return
    const { data } = await sb.auth.getSession()
    const uid = data.session?.user.id ?? null
    if (!uid) { canliBirak(); setVeri(bosOnline()); setOturum(null); setBaglanti('giris'); return }
    try {
      // İki adımlı giriş açılmış ama bu oturumda kod girilmemiş: sunucu veriyi vermez, baştan kodla girilir
      const iki = await ikiAdimDurum()
      if (iki?.acik && !iki.kodlu) { await sb.auth.signOut({ scope: 'local' }); return }   // SIGNED_OUT burayı yeniden çalıştırır
      await bekleyenleriGonder(uid)   // önceki oturumdan (bağlantısız) kalan değişiklikler önce gider
      // Hesabını kendisi devre dışı bıraktıysa tekrar girişte açılır (sunucu işi; sezon sonunda ayrılanlar açamaz)
      const { data: acildi } = await sb.rpc('hesabimi_ac')
      let v = eksikTamamla(await veriYukle())
      const benKayit = v.uyeler.find((u) => u.id === uid)
      setOturum(uid)
      if (!benKayit) { setVeri(v); setBaglanti('giris'); return }   // mail doğrulandı ama davet kodu henüz girilmedi
      setVeri(v)
      if (acildi) setTimeout(() => tostRef.current('Hesabın yeniden açıldı'), 400)
      // Silme isteği verip 14 gün dolmadan giren: istek iptal olur
      if (benKayit.silinecek) {
        degistir((x) => ({ ...x, uyeler: x.uyeler.map((u) => (u.id === uid ? { ...u, silinecek: undefined } : u)) }))
        setTimeout(() => tostRef.current('Hesap silme isteğin iptal edildi, hoş geldin'), 400)
      }
      // Takım kaptanının ilk girişi: sunucu boşsa temel yapı kurulur ve kurulum sihirbazı açılır
      if (benKayit.rol === 'ana' && !v.sezonlar.length && !v.kanallar) {
        const b = bosVeri()
        degistir((x) => ({ ...x, sezonlar: b.sezonlar.map((z) => ({ ...z, kaptan: benKayit.ad })), kanallar: b.kanallar, ttr: b.ttr, takim: b.takim, alanlar: b.alanlar, kurallar: b.kurallar, roller: varsayilanRoller(b.alanlar).map((r) => (r.uyeler ? { ...r, uyeler: [] } : r)), kurulum: true }))
        v = veriRef.current
      }
      canliDinle((tablo, r) => {
        setVeri((x) => { if (esitleniyor.current) esitlemeTampon.current.push([x, tablo, r]); return satirIsle(x, tablo, r) })
      }, () => { void sessizYenile() })
      setBaglanti('hazir')
    } catch (e) {
      tostRef.current(`Veriler yüklenemedi: ${e instanceof Error ? e.message : e}`)
      setBaglanti('giris')
    }
  }, [setVeri, degistir, sessizYenile])

  useEffect(() => {
    if (!sb) return
    onlineBaglan((m) => tostRef.current(m), () => { void yenile() })
    void yenile()
    const { data } = sb.auth.onAuthStateChange((olay) => { if (olay === 'SIGNED_OUT') void yenile() })
    return () => { data.subscription.unsubscribe(); canliBirak() }
  }, [yenile])

  // Değişiklikler gerçek zamanlı kanaldan gelir. Bütün tabloları yeniden okumak pahalıdır (ücretsiz trafik kotası),
  // bu yüzden yalnız yedek olarak yapılır: kanal bağlıyken 15 dakikada bir, kopukken dakikada bir; internet dönünce hemen.
  useEffect(() => {
    if (!sb || baglanti !== 'hazir') return
    const esitle = () => { if (!document.hidden) void sessizYenile(canliBagli() ? 15 * 60_000 : 60_000) }
    const internet = () => { void sessizYenile() }
    window.addEventListener('focus', esitle)
    window.addEventListener('online', internet)
    document.addEventListener('visibilitychange', esitle)
    const t = setInterval(esitle, 60_000)
    return () => {
      window.removeEventListener('focus', esitle)
      window.removeEventListener('online', internet)
      document.removeEventListener('visibilitychange', esitle)
      clearInterval(t)
    }
  }, [baglanti, sessizYenile])

  const koyuMu = ayar.tema === 'koyu' || (ayar.tema === 'sistem' && sistemKoyu)
  useEffect(() => {
    const r = document.documentElement
    r.dataset.tema = koyuMu ? 'koyu' : 'acik'
    r.dataset.renkli = ayar.renkliYan ? 'evet' : 'hayir'
    r.dataset.mac = /Mac/.test(navigator.userAgent) && '__TAURI_INTERNALS__' in window ? 'evet' : 'hayir'
    r.dataset.win = /Windows/.test(navigator.userAgent) ? 'evet' : 'hayir'
    const takim = ayar.ton.toUpperCase() === TAKIM_TON
    const ton = takim && koyuMu ? TAKIM_TON_KOYU : ayar.ton
    r.dataset.takim = takim ? 'evet' : 'hayir'
    r.style.setProperty('--ton', ton)
    // Canlılık (0-100): arka planın vurgu rengini ne kadar taşıdığı (0 = nötr gri); ikinci ton biraz kaydırılmış renk (Arc gibi geçişli zemin)
    const c = ayar.canlilik ?? 0
    r.style.setProperty('--k-acik', `${Math.round(c * 0.55)}%`)
    r.style.setProperty('--k-koyu', `${Math.round(c * 0.4)}%`)
    r.style.setProperty('--ton2', tonKaydir(ton, 32))
    r.lang = ayar.dil
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', koyuMu ? '#141519' : '#f4f5f7')
    if (ayar.dil === 'en') domCeviriBaslat(); else domCeviriDurdur()
  }, [koyuMu, ayar.renkliYan, ayar.ton, ayar.dil, ayar.canlilik])

  const tost = useCallback((metin: string) => {
    const id = Date.now() + Math.random()
    setTostlar((l) => [...l, { id, metin }])
    setTimeout(() => setTostlar((l) => l.filter((x) => x.id !== id)), 2600)
  }, [])
  tostRef.current = tost

  // ---------- Çevrimiçi durumu: 10 dk hareketsizlikte boşta, online'da kim açık (presence) ----------
  const [bosta, setBosta] = useState(false)
  useEffect(() => {
    let son = Date.now()
    const hareket = () => { son = Date.now(); setBosta(false) }
    const olaylar = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'focus'] as const
    olaylar.forEach((o) => window.addEventListener(o, hareket, { passive: true }))
    const t = setInterval(() => { if (Date.now() - son >= BOSTA_DK * 60_000) setBosta(true) }, 30_000)
    return () => { olaylar.forEach((o) => window.removeEventListener(o, hareket)); clearInterval(t) }
  }, [])
  const [acik, setAcik] = useState<Record<string, VarlikBilgi> | null>(null)   // online'da uygulaması açık olanlar: id -> { bosta, mobil }
  const benSecim = veri.uyeler.find((u) => u.id === oturum)?.durum
  const hazirOnline = ONLINE && baglanti === 'hazir' && !!oturum
  const ayarRef = useRef(ayar); ayarRef.current = ayar
  const sonGorunumRef = useRef(0)
  const gorunumIlkYuklendiRef = useRef<string | null>(null)
  const gorunumZamanlayiciRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (gorunumZamanlayiciRef.current) clearTimeout(gorunumZamanlayiciRef.current) }, [])

  // Cihazlar arası tüm kişisel ayar + okundu bilgisi eşitleme (görünüm, etkinlik durumu, bildirimler, okunan bildirimler/kanallar, kısayollar, kanal tercihleri, ses, ZETA modeli)
  useEffect(() => {
    if (!hazirOnline || !oturum) {
      sonGorunumRef.current = 0
      gorunumIlkYuklendiRef.current = null
      return
    }
    const kendim = veri.uyeler.find((u) => u.id === oturum)
    if (!kendim) return
    // Eski yerel anahtarda kalan okunan bildirimleri bir kez içeri al
    let eskiBildirim: string[] = []
    try {
      const ham = JSON.parse(localStorage.getItem(`alfaeta-bildirim-${oturum}`) || '[]')
      if (Array.isArray(ham)) eskiBildirim = ham.filter((x): x is string => typeof x === 'string')
    } catch { /* */ }
    const g = kendim.gorunum
    const yerelBildirim = [...new Set([...okunanBildirimRef.current, ...eskiBildirim])].slice(-200)
    const yerelKanal = okunanKanalRef.current
    const yerelKanalZaman = okunanKanalZamanRef.current
    const yerelTur = turGorulduRef.current

    if (g) {
      const ts = g.guncelleme ?? 1
      const bulutBildirim = g.okunanBildirim ?? []
      const birlesikBildirim = [...new Set([...yerelBildirim, ...bulutBildirim])].slice(-200)
      const birlesikKanal: Record<string, number> = { ...yerelKanal }
      for (const [k, v] of Object.entries(g.okunanKanal ?? {})) birlesikKanal[k] = Math.max(birlesikKanal[k] ?? 0, v)
      const birlesikKanalZaman: Record<string, string> = { ...yerelKanalZaman }
      for (const [k, v] of Object.entries(g.okunanKanalZaman ?? {})) if (!birlesikKanalZaman[k] || v > birlesikKanalZaman[k]) birlesikKanalZaman[k] = v

      if (birlesikBildirim.length !== okunanBildirimRef.current.length) {
        okunanBildirimRef.current = birlesikBildirim
        setOkunanBildirim(birlesikBildirim)
      }
      if (JSON.stringify(birlesikKanal) !== JSON.stringify(yerelKanal)) {
        okunanKanalRef.current = birlesikKanal
        setOkunan(birlesikKanal)
      }
      if (JSON.stringify(birlesikKanalZaman) !== JSON.stringify(yerelKanalZaman)) {
        okunanKanalZamanRef.current = birlesikKanalZaman
        setOkunanKanalZaman(birlesikKanalZaman)
      }

      if (ts > sonGorunumRef.current) {
        sonGorunumRef.current = ts
        setAyar((a) => ({
          ...a,
          ...(g.tema ? { tema: g.tema } : {}),
          ...(g.ton ? { ton: g.ton } : {}),
          ...(g.canlilik !== undefined ? { canlilik: g.canlilik } : {}),
          ...(g.renkSurum !== undefined ? { renkSurum: g.renkSurum } : {}),
          ...(g.yazi ? { yazi: g.yazi } : {}),
          ...(g.yan ? { yan: g.yan } : {}),
          ...(g.renkliYan !== undefined ? { renkliYan: g.renkliYan } : {}),
          ...(g.dil ? { dil: g.dil } : {}),
          ...(g.bildirim ? { bildirim: { ...a.bildirim, ...g.bildirim } } : {}),
          ...(g.uygulamaDurumu !== undefined ? { uygulamaDurumu: g.uygulamaDurumu } : {}),
          ...(g.projeGoster !== undefined ? { projeGoster: g.projeGoster } : {}),
          ...(g.tamSync ? { kisayollar: g.kisayollar as Ayarlar['kisayollar'] } : g.kisayollar ? { kisayollar: g.kisayollar as Ayarlar['kisayollar'] } : {}),
          ...(g.sayfaKisayol !== undefined ? { sayfaKisayol: g.sayfaKisayol } : {}),
          ...(g.pitMod ? { pitMod: g.pitMod } : {}),
        }))
        if (g.kanalTercih) kanalTercihEsitle(g.kanalTercih)
        if (g.sesAcik !== undefined) sesEsitle(g.sesAcik)
        if (g.zetaSeviye) zetaSeviyeEsitle(g.zetaSeviye)
        if (g.turGoruldu) {
          turGorulduRef.current = g.turGoruldu
          setTur(g.turGoruldu)
        }
      }
      // Eski sürümden kalan kayıtta tamSync yoksa ya da bu cihazda bulutta olmayan okundu/özelleştirme varsa bir kez buluta aktar
      if (gorunumIlkYuklendiRef.current === oturum) return
      gorunumIlkYuklendiRef.current = oturum
      const a = ayarRef.current
      const kt = kanalTercihOku()
      const eksikOkundu =
        birlesikBildirim.some((id) => !bulutBildirim.includes(id)) ||
        Object.entries(birlesikKanal).some(([k, v]) => (g.okunanKanal?.[k] ?? 0) < v) ||
        Object.entries(birlesikKanalZaman).some(([k, v]) => (g.okunanKanalZaman?.[k] ?? '') < v) ||
        (!g.turGoruldu && yerelTur.length > 0)
      const yeniOzellestirme = !g.tamSync && (
        a.uygulamaDurumu !== VARSAYILAN_AYAR.uygulamaDurumu ||
        a.projeGoster !== VARSAYILAN_AYAR.projeGoster ||
        JSON.stringify(a.bildirim) !== JSON.stringify(VARSAYILAN_AYAR.bildirim) ||
        (a.kisayollar && Object.keys(a.kisayollar).length > 0) ||
        a.sayfaKisayol === false ||
        !!a.pitMod ||
        Object.keys(kt.kanal).length > 0 ||
        kt.sabit.length > 0 ||
        !sesAcik() ||
        zetaSeviyeOku() !== 'hizli'
      )
      if (!yeniOzellestirme && !eksikOkundu) return
      const yeniTs = Math.max(Date.now(), ts + 1)
      sonGorunumRef.current = yeniTs
      const birlesikAyar: Ayarlar = {
        ...a,
        ...(g.tema ? { tema: g.tema } : {}),
        ...(g.ton ? { ton: g.ton } : {}),
        ...(g.canlilik !== undefined ? { canlilik: g.canlilik } : {}),
        ...(g.renkSurum !== undefined ? { renkSurum: g.renkSurum } : {}),
        ...(g.yazi ? { yazi: g.yazi } : {}),
        ...(g.yan ? { yan: g.yan } : {}),
        ...(g.renkliYan !== undefined ? { renkliYan: g.renkliYan } : {}),
        ...(g.dil ? { dil: g.dil } : {}),
        ...(g.bildirim ? { bildirim: { ...a.bildirim, ...g.bildirim } } : {}),
        ...(g.uygulamaDurumu !== undefined ? { uygulamaDurumu: g.uygulamaDurumu } : {}),
        ...(g.projeGoster !== undefined ? { projeGoster: g.projeGoster } : {}),
        ...(g.sayfaKisayol !== undefined ? { sayfaKisayol: g.sayfaKisayol } : {}),
        ...(g.pitMod ? { pitMod: g.pitMod } : {}),
      }
      const tam = gorunumCikar(birlesikAyar, yeniTs, {
        okunanBildirim: birlesikBildirim,
        okunanKanal: birlesikKanal,
        okunanKanalZaman: birlesikKanalZaman,
        turGoruldu: g.turGoruldu ?? yerelTur,
      })
      degistir((v) => ({ ...v, uyeler: v.uyeler.map((u) => (u.id === oturum ? { ...u, gorunum: tam } : u)) }))
      return
    }
    if (gorunumIlkYuklendiRef.current === oturum) return
    gorunumIlkYuklendiRef.current = oturum
    if (yerelBildirim.length !== okunanBildirimRef.current.length) {
      okunanBildirimRef.current = yerelBildirim
      setOkunanBildirim(yerelBildirim)
    }
    const a = ayarRef.current
    const kt = kanalTercihOku()
    const ozellestirilmis =
      a.tema !== VARSAYILAN_AYAR.tema ||
      a.ton.toUpperCase() !== VARSAYILAN_AYAR.ton.toUpperCase() ||
      (a.canlilik ?? 0) !== (VARSAYILAN_AYAR.canlilik ?? 0) ||
      a.yazi !== VARSAYILAN_AYAR.yazi ||
      a.yan !== VARSAYILAN_AYAR.yan ||
      a.renkliYan !== VARSAYILAN_AYAR.renkliYan ||
      a.dil !== VARSAYILAN_AYAR.dil ||
      a.uygulamaDurumu !== VARSAYILAN_AYAR.uygulamaDurumu ||
      a.projeGoster !== VARSAYILAN_AYAR.projeGoster ||
      JSON.stringify(a.bildirim) !== JSON.stringify(VARSAYILAN_AYAR.bildirim) ||
      (a.kisayollar && Object.keys(a.kisayollar).length > 0) ||
      a.sayfaKisayol === false ||
      !!a.pitMod ||
      Object.keys(kt.kanal).length > 0 ||
      kt.sabit.length > 0 ||
      !sesAcik() ||
      zetaSeviyeOku() !== 'hizli' ||
      yerelBildirim.length > 0 ||
      Object.keys(yerelKanal).length > 0 ||
      Object.keys(yerelKanalZaman).length > 0 ||
      yerelTur.length > 0
    if (!ozellestirilmis) return
    const ts = Date.now()
    sonGorunumRef.current = ts
    const yeniGorunum = gorunumCikar(a, ts, {
      okunanBildirim: yerelBildirim,
      okunanKanal: yerelKanal,
      okunanKanalZaman: yerelKanalZaman,
      turGoruldu: yerelTur,
    })
    degistir((v) => ({ ...v, uyeler: v.uyeler.map((u) => (u.id === oturum ? { ...u, gorunum: yeniGorunum } : u)) }))
  }, [hazirOnline, oturum, veri.uyeler, degistir])

  /** gecikme: okundu bilgisi gibi sık değişenler uzun aralıkla toplu yazılır (her yazma üye kaydını herkese yayınlar) */
  const bulutaAyarYaz = useCallback((gecikme = 300) => {
    if (!hazirOnline || !oturum) return
    const ts = Date.now()
    sonGorunumRef.current = ts
    if (gorunumZamanlayiciRef.current) clearTimeout(gorunumZamanlayiciRef.current)
    gorunumZamanlayiciRef.current = setTimeout(() => {
      gorunumZamanlayiciRef.current = null
      const yeniGorunum = gorunumCikar(ayarRef.current, ts, {
        okunanBildirim: okunanBildirimRef.current,
        okunanKanal: okunanKanalRef.current,
        okunanKanalZaman: okunanKanalZamanRef.current,
        turGoruldu: turGorulduRef.current,
      })
      degistir((v) => ({ ...v, uyeler: v.uyeler.map((u) => (u.id === oturum ? { ...u, gorunum: yeniGorunum } : u)) }))
    }, gecikme)
  }, [hazirOnline, oturum, degistir])

  useEffect(() => {
    if (!hazirOnline || !oturum) return
    const dinle = () => bulutaAyarYaz()
    window.addEventListener('alfaeta-tercih-degisti', dinle)
    return () => window.removeEventListener('alfaeta-tercih-degisti', dinle)
  }, [hazirOnline, oturum, bulutaAyarYaz])

  const ayarla = useCallback((p: Partial<Ayarlar>) => {
    const yeni = { ...ayarRef.current, ...p }
    ayarRef.current = yeni
    setAyar(yeni)
    if (ESITLENECEK_AYARLAR.some((k) => k in p)) bulutaAyarYaz()
  }, [bulutaAyarYaz])
  useEffect(() => {
    if (!hazirOnline) { setAcik(null); return }
    void cihazKaydet(oturum!)
    varlikBaglan(oturum!, setAcik, veriRef.current.uyeler.find((u) => u.id === oturum)?.durum !== 'off')
    return () => varlikBirak()
  }, [hazirOnline, oturum])
  useEffect(() => {
    if (!hazirOnline) return
    const refs = veri.uyeler.flatMap((u) => [u.foto, u.banner])
    if (refs.length) void depoOnHazirla(refs)
  }, [hazirOnline, veri.uyeler])
  useEffect(() => {
    if (!hazirOnline || !oturum) return
    // Kısa bekleme: sezon kapanırken tablolar parça parça gelir, eski sezonun sayıları yeni sezona yazılmasın
    const zaman = setTimeout(() => {
      const kendim = veri.uyeler.find((u) => u.id === oturum)
      if (!kendim) return
      const yeni = kendiRozetOzeti(veri, kendim)
      const mevcut = rozetOzeti(veri, kendim)
      const degisti = Object.entries(yeni).some(([k, v]) => (mevcut[k] ?? 0) < v)
      if (!degisti) return
      const birlesik: Record<string, number> = { ...mevcut, sezon: sezonBasYil(aktifSezon(veri).id) }
      for (const [k, v] of Object.entries(yeni)) birlesik[k] = Math.max(birlesik[k] ?? 0, v)
      degistir((v) => ({ ...v, uyeler: v.uyeler.map((u) => (u.id === oturum ? { ...u, rozetOzet: birlesik } : u)) }))
    }, 5000)
    return () => clearTimeout(zaman)
  }, [hazirOnline, oturum, veri, degistir])
  useEffect(() => { if (hazirOnline) varlikGuncelle(bosta || benSecim === 'idle', benSecim !== 'off') }, [hazirOnline, bosta, benSecim])
  // Cihazlar arası geçişte (PC ↔ telefon/tablet) son odaklanılan cihazın aktif görünmesi için zaman damgasını yenile
  useEffect(() => {
    if (!hazirOnline) return
    const odak = () => { if (!document.hidden) varlikGuncelle(bosta || benSecim === 'idle', benSecim !== 'off', true) }
    window.addEventListener('focus', odak)
    document.addEventListener('visibilitychange', odak)
    return () => { window.removeEventListener('focus', odak); document.removeEventListener('visibilitychange', odak) }
  }, [hazirOnline, bosta, benSecim])
  // Son görülme: online'da açılışta ve etkin kaldıkça 10 dakikada bir kendi kaydına yazılır (kapanınca son değer kalır)
  useEffect(() => {
    if (!hazirOnline || bosta) return
    const yaz = () => degistir((v) => ({ ...v, uyeler: v.uyeler.map((u) => (u.id === oturum ? { ...u, sonGorulme: new Date().toISOString() } : u)) }))
    yaz(); const t = setInterval(yaz, BOSTA_DK * 60_000)
    return () => clearInterval(t)
  }, [hazirOnline, bosta, oturum, degistir])
  /** Ekranda görünen veri: kişinin seçtiği durum, gerçekte açık olup olmamasıyla ve son etkin cihazla (mobil/masaüstü) birleşir */
  const veriG = useMemo<DemoVeri>(() => {
    const yerMobil = mobilCihazMi()
    if (!oturum || (!bosta && !acik && !yerMobil)) return veri
    const benMobil = acik?.[oturum]?.mobil ?? yerMobil
    return { ...veri, uyeler: veri.uyeler.map((u) => {
      const info = acik?.[u.id]
      const d = gorunenDurum(u.durum, u.id === oturum ? bosta : info?.bosta, u.id === oturum || !acik)
      const mobil = d !== 'off' && (u.id === oturum ? benMobil : Boolean(info?.mobil))
      return d === u.durum && Boolean(u.mobil) === mobil ? u : { ...u, durum: d, mobil }
    }) }
  }, [veri, oturum, bosta, acik])

  rollerAyarla(veri.roller, veri.alanlar)
  const aktifSezonId = aktifSezon(veri).id
  const sezon = sezonSecim && veri.sezonlar.some((z) => z.id === sezonSecim) ? sezonSecim : aktifSezonId
  const ben = veriG.uyeler.find((u) => u.id === oturum) ?? null
  const kaptan = !!ben && ben.rol !== 'uye'
  // Yönetimde ana kaptan ile birim kaptanları arasında fark yok: tüm kaptanlar her şeyi yönetir
  const ana = kaptan
  const kapsam: BirimId[] = ana ? ['genel', 'elektronik', 'mekanik', 'kompozit', 'sosyal'] : ben ? [ben.birim] : []

  const deger = useMemo<Durum>(() => ({
    ayar, ayarla,
    veri: veriG, guncelle: degistir,
    ben, girisYap: (id) => { setOturum(id); setKonum({ sayfa: 'bugun' }); setSezon(null) }, cikisYap: () => {
      katmanAc(null)
      if (!sb) { setOturum(null); return }
      // Yalnız bu cihazın oturumu kapanır (varsayılan kapsam bütün cihazlardan çıkarır)
      const istemci = sb
      void (async () => {
        if (oturum) await cihazCikis(oturum)
        const { error } = await istemci.auth.signOut({ scope: 'local' })
        if (error) tost(`Çıkış yapılamadı: ${error.message}`)
      })()
    },
    kaptan, ana, kapsam,
    konum, git: (k) => {
      setKonum(k)
      if (k.sayfa === 'kanal' && k.kanal) {
        const yeni = { ...okunanKanalRef.current, [k.kanal]: Date.now() }
        okunanKanalRef.current = yeni
        setOkunan(yeni)
        bulutaAyarYaz(OKUNDU_GECIKME)
      }
    },
    sezon, aktifSezonId, sezonSec: (s) => { setSezon(s === aktifSezonId ? null : s); setKonum(s === aktifSezonId ? { sayfa: 'bugun' } : { sayfa: 'sezon' }) },
    t: ceviri(ayar.dil),
    tost, tostlar, katman, katmanAc,
    turGoruldu,
    turBitir: (id) => {
      const yeni = [...new Set([...turGorulduRef.current, id])]
      turGorulduRef.current = yeni
      setTur(yeni)
      bulutaAyarYaz()
    },
    turYeniden: () => {
      const yeni = turGorulduRef.current.filter((x) => x !== oturum && !x.startsWith(`${oturum}:`))
      turGorulduRef.current = yeni
      setTur(yeni)
      bulutaAyarYaz()
      katmanAc(null); setKonum({ sayfa: 'bugun' })
    },
    turTekrar: (anahtar) => {
      const yeni = turGorulduRef.current.filter((x) => x !== anahtar)
      turGorulduRef.current = yeni
      setTur(yeni)
      bulutaAyarYaz()
      katmanAc(null)
    },
    okunanKanal,
    kanalOku: (id) => {
      const yeni = { ...okunanKanalRef.current, [id]: Date.now() }
      okunanKanalRef.current = yeni
      setOkunan(yeni)
      bulutaAyarYaz(OKUNDU_GECIKME)
    },
    okunanBildirim,
    bildirimOku: (ids) => {
      if (!ids.length) return
      const yeni = [...new Set([...okunanBildirimRef.current, ...ids])].slice(-200)
      if (yeni.length === okunanBildirimRef.current.length) return
      okunanBildirimRef.current = yeni
      setOkunanBildirim(yeni)
      if (oturum) try { localStorage.setItem(`alfaeta-bildirim-${oturum}`, JSON.stringify(yeni)) } catch { /* */ }
      bulutaAyarYaz(OKUNDU_GECIKME)
    },
    okunanKanalZaman,
    kanalZamanOku: (kanalId, zaman) => {
      if ((okunanKanalZamanRef.current[kanalId] ?? '') >= zaman) return
      const yeni = { ...okunanKanalZamanRef.current, [kanalId]: zaman }
      okunanKanalZamanRef.current = yeni
      setOkunanKanalZaman(yeni)
      bulutaAyarYaz(OKUNDU_GECIKME)
    },
    uye: (id) => veriG.uyeler.find((u) => u.id === id),
    kanalGorunur: (id) => {
      const k = kanalListesi(veri).find((x) => x.id === id)
      if (!k || !ben) return false
      return kanalGorur(k, ben)
    },
    sifirla: () => { if (ONLINE) return tost('Online sürümde örnek veri yüklenemez'); setVeri(demoVeri()); setTur([]); setOkunan({}); setOkunanBildirim([]); setOkunanKanalZaman({}); katmanAc(null); setKonum({ sayfa: 'bugun' }); tost('Örnek veri yüklendi') },
    sifirdanBasla: () => { if (ONLINE) return; setVeri(bosVeri()); setOturum('kaptan'); setTur(['kaptan']); setOkunan({}); setOkunanBildirim([]); setOkunanKanalZaman({}); katmanAc(null); setKonum({ sayfa: 'bugun' }); setSezon(null) },
    koyuMu, baglanti, online: ONLINE, yenile,
    kaydet: (tur, metin, detay) => {
      if (!oturum) return
      const d = new Date(); const z = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
      degistir((v) => ({ ...v, kayitlar: [{ id: `k${Date.now()}${Math.random()}`, kisi: oturum, tur, metin, zaman: z, detay }, ...(v.kayitlar ?? [])] }))
    },
    durumSec: (d) => degistir((v) => ({ ...v, uyeler: v.uyeler.map((u) => (u.id === oturum ? { ...u, durum: d } : u)) })),
  }), [ayar, ayarla, bulutaAyarYaz, veri, veriG, aktifSezonId, ben, kaptan, ana, kapsam, konum, sezon, tost, tostlar, katman, turGoruldu, okunanKanal, okunanBildirim, okunanKanalZaman, oturum, koyuMu, baglanti, yenile, degistir, setVeri])

  return <Baglam.Provider value={deger}>{children}</Baglam.Provider>
}
