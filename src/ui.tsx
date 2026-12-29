import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ImgHTMLAttributes, type ReactNode, lazy, Suspense } from 'react'
import { belgeOnizlenir } from './BelgeOnizleme'
import { heicCevir, kucukResim, videoMu } from './medya'
import { depoOnbellek, depoRef, depoSifirla, dosyaUrl } from './depo'
import * as L from 'lucide-react'
import { birim, ETKINLIK_RENK, sezonYili, TOPLANTI_RENK, type BirimId, type Ek, type Uye } from './data/demo'
import { useS } from './store'

const IKON: Record<string, L.LucideIcon> = { gauge: L.Gauge, cpu: L.Cpu, package: L.Package, minus: L.Minus, 'shopping-cart': L.ShoppingCart, truck: L.Truck, repeat: L.Repeat,
  flag: L.Flag, zap: L.Zap, cog: L.Cog, layers: L.Layers, camera: L.Camera, 'scroll-text': L.ScrollText, megaphone: L.Megaphone,
  'message-square': L.MessageSquare, sun: L.Sun, 'list-checks': L.ListChecks, 'file-text': L.FileText, flask: L.FlaskConical,
  calendar: L.Calendar, 'party-popper': L.PartyPopper, users: L.Users, user: L.User, images: L.Images, search: L.Search, settings: L.Settings, 'chevron-down': L.ChevronDown,
  x: L.X, plus: L.Plus, check: L.Check, bell: L.Bell, paperclip: L.Paperclip, send: L.Send, video: L.Video, 'video-off': L.VideoOff,
  mic: L.Mic, 'mic-off': L.MicOff, 'monitor-up': L.MonitorUp, 'phone-off': L.PhoneOff, hand: L.Hand, sliders: L.SlidersHorizontal,
  award: L.Award, star: L.Star, trophy: L.Trophy, medal: L.Medal, lock: L.Lock, eye: L.Eye, info: L.Info, copy: L.Copy, upload: L.Upload, tag: L.Tag, wifi: L.Wifi, 'wifi-off': L.WifiOff,
  mail: L.Mail, handshake: L.Handshake, 'map-pin': L.MapPin, 'arrow-right': L.ArrowRight, 'chevron-left': L.ChevronLeft, 'chevron-right': L.ChevronRight,
  clock: L.Clock, shield: L.Shield, 'log-out': L.LogOut, moon: L.Moon, monitor: L.Monitor, image: L.Image, sheet: L.FileSpreadsheet,
  box: L.Box, file: L.File, folder: L.Folder, 'folder-open': L.FolderOpen, 'file-check': L.FileCheck, archive: L.Archive, grid: L.LayoutGrid, list: L.List, download: L.Download, alert: L.TriangleAlert,
  'user-plus': L.UserPlus, pencil: L.Pencil, 'square-pen': L.SquarePen, menu: L.Menu, 'arrow-up-right': L.ArrowUpRight, 'rotate': L.RotateCcw, 'rotate-cw': L.RotateCw, 'zoom-in': L.ZoomIn, 'zoom-out': L.ZoomOut, maximize: L.Maximize2, minimize: L.Minimize2, sparkles: L.Sparkles, globe: L.Globe, wrench: L.Wrench, 'git-branch': L.GitBranch, 'git-pull-request': L.GitPullRequest, 'external-link': L.ExternalLink,
  'circle-check': L.CircleCheck, 'calendar-plus': L.CalendarPlus, key: L.KeyRound, keyboard: L.Keyboard, crown: L.Crown, volume: L.Volume2, 'volume-x': L.VolumeX, pause: L.Pause, smile: L.Smile,
  car: L.Car, filter: L.Filter, 'chevron-up': L.ChevronUp, pin: L.Pin, help: L.CircleHelp, palette: L.Palette, languages: L.Languages,
  power: L.Power, 'bell-off': L.BellOff, grip: L.GripVertical, 'smile-plus': L.SmilePlus, reply: L.Reply, 'more': L.Ellipsis, 'bar-chart': L.ChartBar, 'clock-send': L.CalendarClock, 'eye-off': L.EyeOff, trash: L.Trash2, 'battery': L.BatteryCharging, 'mail-check': L.MailCheck, laptop: L.Laptop, 'user-x': L.UserX, link: L.Link, 'check-check': L.CheckCheck, 'pin-off': L.PinOff, play: L.Play, square: L.Square, smartphone: L.Smartphone, cake: L.Cake, activity: L.Activity, headphones: L.Headphones, 'graduation-cap': L.GraduationCap, 'id-card': L.IdCard, 'panel-left': L.PanelLeft, 'thumbs-up': L.ThumbsUp, 'thumbs-down': L.ThumbsDown, 'panel-left-open': L.PanelLeftOpen,
}

export function I({ n, s = 16, c, w = 2, style }: { n: string; s?: number; c?: string; w?: number; style?: CSSProperties }) {
  const C = IKON[n] ?? L.Circle
  return <C size={s} color={c ?? 'currentColor'} strokeWidth={w} style={style} />
}

/** Dış bağlantıyı tarayıcıda açar (Tauri'de opener eklentisi) */
export async function disAc(url: string) {
  try { if ('__TAURI_INTERNALS__' in window) { const { openUrl } = await import('@tauri-apps/plugin-opener'); await openUrl(url); return } } catch { /* */ }
  window.open(url, '_blank', 'noopener')
}
export const servis = (l: string) => (/meet\.google\./i.test(l) ? 'Google Meet' : /zoom\./i.test(l) ? 'Zoom' : /teams\.(microsoft|live)\./i.test(l) ? 'Microsoft Teams' : /discord\./i.test(l) ? 'Discord' : 'Online toplantı')
export const yerYazi = (e: { toplanti?: boolean; link?: string; yer?: string }) => (e.link ? servis(e.link) : e.yer ?? (e.toplanti ? 'Yer belirtilmedi' : ''))

/** Başındaki emojiyi ayırır: '🏁 Pilotlar' → ['🏁', 'Pilotlar']; emoji yoksa ['', ad] */
export function basEmoji(ad: string): [string, string] {
  const m = ad.match(/^\s*((?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:\uFE0F|\u200D|\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier})*)\s*/u)
  return m ? [m[1], ad.slice(m[0].length)] : ['', ad]
}

export const basHarf = (ad: string) => ad.split(' ').filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toLocaleUpperCase('tr')

export const DURUM: Record<Uye['durum'], [string, string]> = { on: ['Çevrimiçi', '#2EB65E'], idle: ['Boşta', '#E5A11B'], dnd: ['Rahatsız etmeyin', '#E5484D'], off: ['Çevrim dışı', '#8E8E93'] }
/** Discord gibi durum simgesi: masaüstünde nokta/ay/eksi/halka, mobil cihazda durum renginde telefon simgesi */
export function DurumIkon({ d, s = 10, kenar = 'var(--panel2)', mobil }: { d: Uye['durum']; s?: number; kenar?: string; mobil?: boolean }) {
  const c = DURUM[d][1]
  const halka = Math.max(2, s * 0.22)
  if (mobil && d !== 'off') {
    const w = Math.max(8, Math.round(s * 0.86))
    const h = Math.max(11, Math.round(s * 1.18))
    return (
      <svg width={w} height={h} viewBox="0 0 10 14" style={{ display: 'block', borderRadius: Math.max(2, s * 0.22), background: kenar, boxShadow: `0 0 0 ${halka}px ${kenar}` }}>
        <rect x="0.4" y="0.4" width="9.2" height="13.2" rx="2.1" fill={c} />
        <rect x="2.1" y="2.3" width="5.8" height="7.4" rx="0.7" fill={kenar} />
        <circle cx="5" cy="11.5" r="0.95" fill={kenar} />
      </svg>
    )
  }
  return (
    <svg width={s} height={s} viewBox="0 0 10 10" style={{ display: 'block', borderRadius: '50%', background: kenar, boxShadow: `0 0 0 ${halka}px ${kenar}` }}>
      {d === 'on' && <circle cx="5" cy="5" r="5" fill={c} />}
      {d === 'idle' && <><circle cx="5" cy="5" r="5" fill={c} /><circle cx="2.6" cy="2.9" r="3.4" fill={kenar} /></>}
      {d === 'dnd' && <><circle cx="5" cy="5" r="5" fill={c} /><rect x="2" y="4" width="6" height="2" rx="1" fill={kenar} /></>}
      {d === 'off' && <><circle cx="5" cy="5" r="5" fill={c} /><circle cx="5" cy="5" r="2.4" fill={kenar} /></>}
    </svg>
  )
}

export function Av({ u, s = 32, durum, kenar }: { u?: Uye; s?: number; durum?: boolean; kenar?: string }) {
  if (!u) return null
  const c = u.rol === 'ana' ? '#E0313B' : birim(u.birim).renk
  return (
    <span style={{ position: 'relative', display: 'inline-flex', flexShrink: 0, opacity: u.donduruldu ? 0.5 : 1 }}>
      <span className="av" style={{ ['--c' as string]: c, width: s, height: s, fontSize: s * 0.36, position: 'relative' }}>
        {basHarf(u.ad)}
        {u.foto && <DepoImg src={u.foto} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
      </span>
      {durum && <span style={{ position: 'absolute', right: -1, bottom: -1 }}><DurumIkon d={u.durum} mobil={u.mobil} s={Math.round(s * 0.3)} kenar={kenar} /></span>}
    </span>
  )
}

export function Rozet({ c, children, style }: { c?: string; children: ReactNode; style?: CSSProperties }) {
  return <span className="rozet" style={{ ['--c' as string]: c, ...style }}>{children}</span>
}
export const BirimRozet = ({ b }: { b: BirimId }) => <Rozet c={birim(b).renk}>{birim(b).kisa}</Rozet>
/** Takvim kaydının türüne göre rozet: toplantı, etkinlik ya da birim çalışması */
export const TurRozet = ({ e, ek = '' }: { e: { toplanti?: boolean; etkinlik?: boolean; birim: BirimId }; ek?: string }) =>
  e.toplanti ? <Rozet c={TOPLANTI_RENK}><I n="users" s={11} /> Canlı Toplantı</Rozet>
    : e.etkinlik ? <Rozet c={ETKINLIK_RENK}><I n="party-popper" s={11} /> Etkinlik</Rozet>
    : <Rozet c={birim(e.birim).renk}>{birim(e.birim).kisa}{ek}</Rozet>

/** Kıdem rozeti: katılış yılından sezon sayısı */
export function kidem(u: Uye) { return Math.max(1, sezonYili() - u.katilis + 1) }
export function KidemRozet({ u }: { u: Uye }) {
  const n = kidem(u)
  const [c, ik] = n >= 4 ? ['#B54AC4', 'trophy'] : n === 3 ? ['#C9A227', 'award'] : n === 2 ? ['#3E7BE0', 'medal'] : ['#8E8E93', 'star']
  return <Rozet c={c}><I n={ik} s={11} /> {n >= 4 ? '4+' : n}. sezon</Rozet>
}

export function Pencere({ kapat, genislik = 560, children, style, sinif = '' }: { kapat: () => void; genislik?: number; children: ReactNode; style?: CSSProperties; sinif?: string }) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') kapat() }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [kapat])
  return (
    <div className="ortu" onMouseDown={(e) => { if (e.target === e.currentTarget) kapat() }}>
      <div className={`pencere ${sinif}`} style={{ width: genislik, ...style }}>
        <button className="ikon-btn kapat" onClick={kapat} aria-label="Kapat"><I n="x" s={18} /></button>
        {children}
      </div>
    </div>
  )
}

export const Anahtar = ({ acik, degis }: { acik: boolean; degis: (v: boolean) => void }) => (
  <button className={`anahtar ${acik ? 'acik' : ''}`} onClick={() => degis(!acik)} role="switch" aria-checked={acik}><i /></button>
)

export function Sekme<T extends string>({ secenek, deger, degis }: { secenek: [T, string][]; deger: T; degis: (v: T) => void }) {
  return <div className="sekme">{secenek.map(([k, a]) => <button key={k} className={deger === k ? 'secili' : ''} onClick={() => degis(k)}>{a}</button>)}</div>
}

export function Ust({ baslik, alt, children, ikon }: { baslik: string; alt?: ReactNode; children?: ReactNode; ikon?: ReactNode }) {
  return (
    <div className="ust" data-tauri-drag-region>
      <button type="button" className="ikon-btn mobil-menu-btn" aria-label="Menüyü aç" onClick={() => window.dispatchEvent(new CustomEvent('alfaeta-mobil-menu'))}>
        <I n="menu" s={18} />
      </button>
      {ikon}<h1>{baslik}</h1>{alt && <span className="s" style={{ whiteSpace: 'nowrap' }}>{alt}</span>}{children}
    </div>
  )
}

export const DOSYA_IKON: Record<Ek['tur'], [string, string]> = { pdf: ['file-text', '#D93838'], gorsel: ['image', '#3E7BE0'], tablo: ['sheet', '#2E9E5B'], cad: ['box', '#E0782E'], belge: ['file', '#6B7280'] }
const DosyaOnizleme = lazy(() => import('./DosyaOnizleme'))

/** Videonun ayrı bir türü yok (eski kayıtlar 'belge'): simgesi ada bakılarak seçilir */
export const dosyaIkonu = (e: { ad: string; tur: Ek['tur'] }): [string, string] => (videoMu(e.ad) ? ['video', '#8E6BD6'] : DOSYA_IKON[e.tur])
export const onizlenir = (e: { ad: string; tur: Ek['tur'] }) => e.tur === 'pdf' || e.tur === 'gorsel' || videoMu(e.ad) || belgeOnizlenir(e.ad)

/** Kartın içini dolduran küçük görsel; yoksa (PDF, belge, eski video) null */
export function KucukGorsel({ e }: { e: Ek }) {
  const src = e.kucuk ?? (e.tur === 'gorsel' && !/\.(heic|heif)$/i.test(e.ad) ? e.ref : undefined)
  if (!src) return null
  return (
    <>
      <DepoImg src={src} alt="" loading="lazy" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
      {videoMu(e.ad) && <span className="video-isareti"><I n="play" s={14} c="#fff" /></span>}
    </>
  )
}

/** Mesaj, rapor ve test ekleri: resim, PDF ve video önizlenir, diğerleri indirilir */
/** liste: aynı kayıttaki bütün ekler; görüntüleyicide aralarında gezilir.
 *  kimden: ekin içinde yazmayan (eski) kayıtlarda yükleyen ve zaman kaydın kendisinden gelir */
export function EkKart({ e, liste, kimden }: { e: Ek; liste?: Ek[]; kimden?: { yukleyen: string; tarih: string; saat?: string } }) {
  const s = useS()
  const [acik, setAcik] = useState(false)
  const [ik, c] = dosyaIkonu(e)
  if (!e.ref) return <span className="ek"><I n={ik} s={14} c={c} />{e.ad}<span className="etk">{e.boyut}</span></span>
  const onizle = onizlenir(e)
  const ac = async () => {
    if (onizle) return setAcik(true)
    const { dosyaIndirRef } = await import('./depo')
    const r = await dosyaIndirRef(e.ref, e.ad)
    s.tost(r === 'yok' ? `${e.ad} bulunamadı` : r === 'tamam' ? `${e.ad} indirildi` : `Kaydedildi: İndirilenler/${r.split(/[\\/]/).pop()}`)
  }
  const gorselVar = !!e.kucuk || e.tur === 'gorsel'
  return (
    <>
      <button type="button" className="ek tikla" onClick={(ev) => { ev.stopPropagation(); void ac() }} title={onizle ? 'Önizle' : 'İndir'}>
        {gorselVar ? <span className="ek-kucuk"><I n={ik} s={14} c={c} /><KucukGorsel e={e} /></span> : <I n={ik} s={14} c={c} />}
        {e.ad}<span className="etk">{e.boyut}</span>
      </button>
      {acik && <Suspense fallback={null}><DosyaOnizleme d={{ ...kimden, ...e }} liste={liste?.filter((x) => x.ref && onizlenir(x)).map((x) => ({ ...kimden, ...x }))} kapat={() => setAcik(false)} /></Suspense>}
    </>
  )
}

/** Büyük fotoğrafları uzun kenarı 1920 px olacak şekilde küçültür (JPEG %85); diğer dosyalar olduğu gibi kalır. */
export async function kucult(f: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 600 * 1024) return f
  try {
    const bmp = await createImageBitmap(f)
    const o = Math.min(1, 1920 / Math.max(bmp.width, bmp.height))
    if (o === 1 && f.size < 2 * 1024 * 1024) return f
    const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * o); cv.height = Math.round(bmp.height * o)
    cv.getContext('2d')!.drawImage(bmp, 0, 0, cv.width, cv.height)
    const b = await new Promise<Blob | null>((ok) => cv.toBlob(ok, 'image/jpeg', 0.85))
    return b && b.size < f.size ? b : f
  } catch { return f }
}
const simdiYerel = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16) }
/** Küçük görseli yükler; olmazsa dosya yine de eklenir */
export async function kucukYukle(b: Blob, ad: string, klasor: string): Promise<string | undefined> {
  const k = await kucukResim(b, ad)
  if (!k) return undefined
  const { dosyaYukle } = await import('./depo')
  return dosyaYukle(k, 'kucuk.jpg', klasor).catch(() => undefined)
}
/** Seçilen dosyaları depoya yükler (fotoğraflar küçültülerek) ve ek listesi döndürür. Yüklenemeyen dosya için hata() çağrılır. */
export async function ekleriYukle(dosyalar: File[], klasor: string, hata: (m: string) => void, yukleyen?: string): Promise<Ek[]> {
  const { dosyaYukle } = await import('./depo')
  const l: Ek[] = []
  for (const f of dosyalar) {
    try {
      const x = await heicCevir(f)
      const b = await kucult(x)
      const ad = b !== x && !/\.jpe?g$/i.test(x.name) ? x.name.replace(/\.[^.]+$/, '') + '.jpg' : x.name
      const ref = await dosyaYukle(b, ad, klasor)
      l.push({ ad, tur: dosyaTuru(ad), boyut: boyutYaz(b.size), ref, kucuk: await kucukYukle(b, ad, klasor), yukleyen, yuklendi: simdiYerel() })
    } catch (e) { hata(`${f.name}: ${e instanceof Error ? e.message : String(e)}`) }
  }
  return l
}
export function dosyaTuru(ad: string): Ek['tur'] {
  const u = ad.toLowerCase().split('.').pop() ?? ''
  if (u === 'pdf') return 'pdf'
  if (['png', 'jpg', 'jpeg', 'heic', 'heif', 'gif', 'webp'].includes(u)) return 'gorsel'
  if (['xlsx', 'xls', 'csv', 'ods'].includes(u)) return 'tablo'
  if (['sldprt', 'sldasm', 'step', 'stp', 'f3d', 'kicad_pcb', 'kicad_sch', 'dwg', 'stl'].includes(u)) return 'cad'
  return 'belge'
}
export const boyutYaz = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`)

// ---------- Tarih biçimleri ----------
const AYLAR = { tr: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] }
const KISA_GUN = { tr: ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] }
const GUNLER = { tr: ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'], en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] }
export function useTarih() {
  const { ayar } = useS()
  const d = ayar.dil
  const tarihAl = (s: string) => { const [y, m, g] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, g) }
  return {
    ay: (i: number) => AYLAR[d][i],
    gunAd: (i: number) => GUNLER[d][i],
    kisaGun: (s: string) => KISA_GUN[d][tarihAl(s).getDay()],
    kisaGunNo: (i: number) => KISA_GUN[d][i],
    uzun: (s: string) => { const t = tarihAl(s); return d === 'tr' ? `${t.getDate()} ${AYLAR.tr[t.getMonth()]} ${GUNLER.tr[t.getDay()]}` : `${GUNLER.en[t.getDay()]}, ${AYLAR.en[t.getMonth()]} ${t.getDate()}` },
    kisa: (s: string) => { const t = tarihAl(s); return d === 'tr' ? `${t.getDate()} ${AYLAR.tr[t.getMonth()].slice(0, 3)}` : `${AYLAR.en[t.getMonth()].slice(0, 3)} ${t.getDate()}` },
    gunNo: (s: string) => tarihAl(s).getDate(),
    goreli: (s: string) => {
      const bugun = new Date(); bugun.setHours(0, 0, 0, 0)
      const fark = Math.round((tarihAl(s).getTime() - bugun.getTime()) / 864e5)
      if (d === 'en') return fark === 0 ? 'today' : fark === 1 ? 'tomorrow' : fark === -1 ? 'yesterday' : fark > 0 ? `in ${fark} days` : `${-fark} days ago`
      return fark === 0 ? 'bugün' : fark === 1 ? 'yarın' : fark === -1 ? 'dün' : fark > 0 ? `${fark} gün sonra` : `${-fark} gün önce`
    },
  }
}

// ---------- Özel açılır menü (hiçbir yerde sistemin düz menüsü yok) ----------
export interface SecOge<T extends string | number> { id: T; ad: string; alt?: string; ikon?: ReactNode; grup?: string; grupRenk?: string; renk?: string }
export function Secici<T extends string | number>({ deger, degis, secenekler, ara, genislik, yer = 'Seç', stil, disabled, kucuk, sagaYasla }: {
  deger: T | undefined; degis: (v: T) => void; secenekler: SecOge<T>[]; ara?: boolean; genislik?: number | string; yer?: string; stil?: CSSProperties; disabled?: boolean; kucuk?: boolean; sagaYasla?: boolean
}) {
  const [acik, setAcik] = useState(false)
  const [q, setQ] = useState('')
  const [imlec, setImlec] = useState(0)
  const [listaKonum, setListaKonum] = useState<CSSProperties>()
  const kutu = useRef<HTMLDivElement>(null)
  const liste = useRef<HTMLDivElement>(null)
  const sec = secenekler.find((x) => x.id === deger)
  const sonuc = q.trim() ? secenekler.filter((x) => (x.ad + ' ' + (x.alt ?? '')).toLocaleLowerCase('tr').includes(q.trim().toLocaleLowerCase('tr'))) : secenekler
  useLayoutEffect(() => {
    if (!acik) return
    const yerles = () => {
      const btn = kutu.current?.querySelector('.secici-btn')
      if (!btn) return
      const r = btn.getBoundingClientRect()
      const bosAlta = window.innerHeight - r.bottom - 12
      const bosUste = r.top - 12
      const yukari = bosAlta < 220 && bosUste > bosAlta
      const maxYukseklik = Math.max(96, Math.min(300, (yukari ? bosUste : bosAlta) - (ara ? 62 : 14)))
      // Liste düğmeden geniş olabilir; gerçek genişliğine göre ekranın içinde tutulur
      const gen = Math.min(window.innerWidth - 16, 360, Math.max(r.width, 120, kutu.current?.querySelector<HTMLElement>('.secici-liste')?.offsetWidth ?? 0))
      const yatay = sagaYasla ? { right: Math.max(8, Math.min(window.innerWidth - r.right, window.innerWidth - gen - 8)), left: 'auto' } : { left: Math.max(8, Math.min(r.left, window.innerWidth - gen - 8)) }
      setListaKonum({ position: 'fixed', ...yatay, top: yukari ? undefined : r.bottom + 6, bottom: yukari ? window.innerHeight - r.top + 6 : undefined, minWidth: r.width, maxWidth: 'min(360px, calc(100vw - 16px))', zIndex: 500, ['--secici-max-yukseklik' as string]: `${maxYukseklik}px` })
    }
    yerles()
    const kare = requestAnimationFrame(yerles)   // liste artık asıl genişliğinde
    window.addEventListener('resize', yerles)
    window.addEventListener('scroll', yerles, true)
    setImlec(Math.max(0, sonuc.findIndex((x) => x.id === deger)))
    const f = (e: MouseEvent) => { if (!kutu.current?.contains(e.target as Node)) setAcik(false) }
    document.addEventListener('mousedown', f); return () => { cancelAnimationFrame(kare); document.removeEventListener('mousedown', f); window.removeEventListener('resize', yerles); window.removeEventListener('scroll', yerles, true) }
  }, [acik]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const container = liste.current
    const item = container?.querySelector<HTMLElement>('.imlec')
    if (!container || !item) return
    const c = container.getBoundingClientRect(), r = item.getBoundingClientRect()
    if (r.bottom > c.bottom) container.scrollTop += r.bottom - c.bottom
    else if (r.top < c.top) container.scrollTop -= c.top - r.top
  }, [imlec, acik])
  const tus = (e: React.KeyboardEvent) => {
    if (!acik) { if (['Enter', ' ', 'ArrowDown'].includes(e.key)) { e.preventDefault(); setAcik(true) } return }
    if (e.key === 'ArrowDown') { e.preventDefault(); setImlec((i) => Math.min(sonuc.length - 1, i + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setImlec((i) => Math.max(0, i - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); const x = sonuc[imlec]; if (x) { degis(x.id); setAcik(false); setQ('') } }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setAcik(false) }
  }
  let sonGrup: string | undefined
  return (
    <div ref={kutu} className={`secici ${kucuk ? 'kucuk' : ''}`} style={{ width: genislik, ...stil }} onKeyDown={tus}>
      <button type="button" className={`secici-btn ${acik ? 'acik' : ''}`} disabled={disabled} onClick={() => setAcik(!acik)}>
        {sec?.ikon}<span className="secici-ad" style={{ color: sec?.renk }}>{sec ? sec.ad : <span className="etk">{yer}</span>}</span><I n="chevron-down" s={14} style={{ marginLeft: 'auto', flexShrink: 0, opacity: 0.6, transform: acik ? 'rotate(180deg)' : undefined, transition: 'transform .15s' }} />
      </button>
      {acik && (
        <div className="secici-liste" style={listaKonum}>
          {ara && <div className="secici-ara"><I n="search" s={14} /><input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setImlec(0) }} placeholder="Ara" /></div>}
          <div ref={liste} className="secici-kaydir">
            {sonuc.map((x, i) => {
              const baslik = x.grup && x.grup !== sonGrup ? x.grup : null
              sonGrup = x.grup
              return (
                <div key={String(x.id)}>
                  {baslik && <div className="secici-grup"><i style={{ background: x.grupRenk ?? 'var(--soluk)' }} />{baslik}</div>}
                  <button type="button" className={`secici-oge ${i === imlec ? 'imlec' : ''} ${x.id === deger ? 'secili' : ''}`} onMouseEnter={() => setImlec(i)} onClick={() => { degis(x.id); setAcik(false); setQ('') }}>
                    {x.ikon}<div style={{ minWidth: 0, flex: 1 }}><div className="secici-ad" style={{ color: x.renk }}>{x.ad}</div>{x.alt && <div className="etk secici-alt">{x.alt}</div>}</div>
                    {x.id === deger && <I n="check" s={15} c="var(--ton)" />}
                  </button>
                </div>
              )
            })}
            {!sonuc.length && <div className="etk" style={{ padding: '10px 12px' }}>Sonuç yok</div>}
          </div>
        </div>
      )}
    </div>
  )
}
/** Kişi seçici seçenekleri: fotoğraf + ad + birim · alan, birime göre gruplu */
export function kisiSecenek(uyeler: Uye[]): SecOge<string>[] {
  const sira: BirimId[] = ['genel', 'kompozit', 'mekanik', 'elektronik', 'sosyal']
  return [...uyeler].sort((a, b) => sira.indexOf(a.birim) - sira.indexOf(b.birim) || (a.rol === 'uye' ? 1 : 0) - (b.rol === 'uye' ? 1 : 0) || a.ad.localeCompare(b.ad, 'tr'))
    .map((u) => ({ id: u.id, ad: u.ad, alt: u.rol === 'ana' ? 'Takım Kaptanı' : `${birim(u.birim).kisa}${u.rol === 'kaptan' ? ' Kaptanı' : ''} · ${u.etiketler.join(', ')}`, ikon: <Av u={u} s={24} />, grup: u.birim === 'genel' ? 'Takım Kaptanı' : birim(u.birim).kisa, grupRenk: birim(u.birim).renk }))
}
export const birimSecenek = (l: BirimId[], genelAd = 'Tüm takım'): SecOge<BirimId>[] => l.map((b) => ({ id: b, ad: b === 'genel' ? genelAd : birim(b).kisa, ikon: <i className="secici-nokta" style={{ background: birim(b).renk }} /> }))

/** Pil hücresi gibi bölmeli yüzde çubuğu (%50 altı sarı) */
export function HucreCubuk({ yuzde, renk, hucre = 10, ince }: { yuzde: number; renk?: string; hucre?: number; ince?: boolean }) {
  const dolu = Math.round((yuzde / 100) * hucre)
  const c = yuzde < 50 ? '#E5A11B' : renk ?? 'var(--ton)'
  return <span className={`hucre ${ince ? 'ince' : ''}`}>{Array.from({ length: hucre }, (_, i) => <i key={i} style={i < dolu ? { background: c } : undefined} />)}</span>
}
/** Takım enerjisi: yatay pil, içi doluluk oranında */
export function Pil({ yuzde, genislik = 150 }: { yuzde: number; genislik?: number }) {
  const c = yuzde < 50 ? '#E5A11B' : yuzde < 70 ? '#7FB539' : '#2EB65E'
  return (
    <span className="pil" style={{ width: genislik }}>
      <span className="pil-ic"><i style={{ width: `${yuzde}%`, background: c }} /><b>%{yuzde}</b></span><span className="pil-uc" />
    </span>
  )
}

// ---------- Sağ tık menüsü ----------
export function SagMenu({ x, y, kapat, children, genislik = 230 }: { x: number; y: number; kapat: () => void; children: ReactNode; genislik?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [konum, setKonum] = useState({ x, y })
  useEffect(() => {
    const h = ref.current?.offsetHeight ?? 0
    setKonum({ x: Math.max(8, Math.min(x, innerWidth - genislik - 8)), y: Math.max(8, Math.min(y, innerHeight - h - 8)) })
    const f = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) kapat() }
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') kapat() }
    const t = setTimeout(() => { document.addEventListener('mousedown', f); document.addEventListener('contextmenu', f) })
    document.addEventListener('keydown', k); addEventListener('blur', kapat); addEventListener('resize', kapat)
    return () => { clearTimeout(t); document.removeEventListener('mousedown', f); document.removeEventListener('contextmenu', f); document.removeEventListener('keydown', k); removeEventListener('blur', kapat); removeEventListener('resize', kapat) }
  }, [x, y]) // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={ref} className="sag-menu" style={{ left: konum.x, top: konum.y, width: genislik }} onContextMenu={(e) => e.preventDefault()}>{children}</div>
}
export function MenuOge({ ikon, ad, alt, onClick, tehlike, secili, children, sagda }: { ikon?: string; ad: string; alt?: string; onClick?: () => void; tehlike?: boolean; secili?: boolean; children?: ReactNode; sagda?: ReactNode }) {
  const [ac, setAc] = useState(false)
  return (
    <div className="mo-kap" onMouseEnter={() => children && setAc(true)} onMouseLeave={() => setAc(false)}>
      <button className={`mo ${tehlike ? 'tehlike' : ''}`} onClick={onClick}>
        <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}><div>{ad}</div>{alt && <div className="mo-alt">{alt}</div>}</div>
        {sagda}{secili && <I n="check" s={15} />}{children ? <I n="chevron-right" s={14} /> : ikon && <I n={ikon} s={15} />}
      </button>
      {children && ac && <div className="sag-menu alt-menu">{children}</div>}
    </div>
  )
}
export const MenuAyrac = () => <div className="mo-ayrac" />

const AY_AD = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
const GUN_AD = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** Uygulamaya özel tarih seçici (takvim açılır) */
export function TarihSecici({ deger, degis, genislik, min }: { deger: string; degis: (v: string) => void; genislik?: number | string; min?: string }) {
  const [acik, setAcik] = useState(false)
  const d0 = deger ? new Date(deger + 'T12:00') : new Date()
  const [ay, setAy] = useState(new Date(d0.getFullYear(), d0.getMonth(), 1))
  const kutu = useRef<HTMLDivElement>(null)
  const [konum, setKonum] = useState<CSSProperties>({})
  // Açılır takvim fixed konumlu: düğmenin altına (yer yoksa üstüne) yerleştir, ekrandan taşmasın
  useLayoutEffect(() => {
    if (!acik) return
    const yerles = () => {
      const btn = kutu.current?.querySelector('.secici-btn')
      if (!btn) return
      const r = btn.getBoundingClientRect()
      const gen = 280, yuk = 340
      const bosAlta = window.innerHeight - r.bottom - 12
      const yukari = bosAlta < yuk && r.top - 12 > bosAlta
      setKonum({ position: 'fixed', left: Math.max(8, Math.min(r.left, window.innerWidth - gen - 8)), top: yukari ? undefined : r.bottom + 6, bottom: yukari ? window.innerHeight - r.top + 6 : undefined, zIndex: 500 })
    }
    yerles()
    window.addEventListener('resize', yerles)
    window.addEventListener('scroll', yerles, true)
    return () => { window.removeEventListener('resize', yerles); window.removeEventListener('scroll', yerles, true) }
  }, [acik])
  useEffect(() => {
    if (!acik) return
    setAy(new Date(d0.getFullYear(), d0.getMonth(), 1))
    const f = (e: MouseEvent) => { if (!kutu.current?.contains(e.target as Node)) setAcik(false) }
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setAcik(false) } }
    document.addEventListener('mousedown', f); document.addEventListener('keydown', k, true)
    return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', k, true) }
  }, [acik]) // eslint-disable-line react-hooks/exhaustive-deps
  const bas = (ay.getDay() + 6) % 7
  const gunSay = new Date(ay.getFullYear(), ay.getMonth() + 1, 0).getDate()
  const bugun = iso(new Date())
  const hucre = Array.from({ length: Math.ceil((bas + gunSay) / 7) * 7 }, (_, i) => i - bas + 1)
  return (
    <div ref={kutu} className="secici" style={{ width: genislik }}>
      <button type="button" className={`secici-btn ${acik ? 'acik' : ''}`} title={deger ? GUN_AD[d0.getDay()] : undefined} onClick={() => setAcik(!acik)}>
        <I n="calendar" s={15} style={{ opacity: 0.6, flexShrink: 0 }} />
        <span className="secici-ad">{deger ? `${d0.getDate()} ${AY_AD[d0.getMonth()]} ${d0.getFullYear()}` : <span className="etk">Tarih seç</span>}</span>
        <I n="chevron-down" s={14} style={{ marginLeft: 'auto', flexShrink: 0, opacity: 0.6, transform: acik ? 'rotate(180deg)' : undefined, transition: 'transform .15s' }} />
      </button>
      {acik && (
        <div className="secici-liste tarih-pop" style={konum}>
          <div className="tp-ust">
            <button type="button" className="ikon-btn" onClick={() => setAy(new Date(ay.getFullYear(), ay.getMonth() - 1, 1))}><I n="chevron-left" s={16} /></button>
            <b>{AY_AD[ay.getMonth()]} {ay.getFullYear()}</b>
            <button type="button" className="ikon-btn" onClick={() => setAy(new Date(ay.getFullYear(), ay.getMonth() + 1, 1))}><I n="chevron-right" s={16} /></button>
          </div>
          <div className="tp-izgara">
            {['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'].map((g) => <span key={g} className="tp-gun">{g}</span>)}
            {hucre.map((n, i) => {
              if (n < 1 || n > gunSay) return <span key={i} />
              const z = iso(new Date(ay.getFullYear(), ay.getMonth(), n))
              const kapali = !!min && z < min
              return <button type="button" key={i} disabled={kapali} className={`tp-h ${z === deger ? 'secili' : ''} ${z === bugun ? 'bugun' : ''}`} onClick={() => { degis(z); setAcik(false) }}>{n}</button>
            })}
          </div>
          <div className="tp-alt"><button type="button" className="giris-link" onClick={() => { degis(bugun); setAcik(false) }}>Bugün</button></div>
        </div>
      )}
    </div>
  )
}
/** 15 dakikalık adımlarla saat seçici */
export const SAATLER: SecOge<string>[] = Array.from({ length: 96 }, (_, i) => { const s = `${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`; return { id: s, ad: s } })
export function SaatSecici({ deger, degis, genislik = 120 }: { deger: string; degis: (v: string) => void; genislik?: number | string }) {
  const l = SAATLER.some((x) => x.id === deger) ? SAATLER : [...SAATLER, { id: deger, ad: deger }].sort((a, b) => a.id.localeCompare(b.id))
  return <Secici<string> genislik={genislik} deger={deger} degis={degis} secenekler={l} />
}

// ---------- Depodaki resimler ----------
/** "sb:" / "idb:" referansını gösterilebilir adrese çevirir; data:, http ve /yol olduğu gibi döner */
export function useDepoUrl(ref?: string | null, deneme = 0): string | null {
  const [st, setSt] = useState<{ r?: string | null; d: number; url: string | null }>({ r: undefined, d: 0, url: null })
  useEffect(() => {
    if (!depoRef(ref)) return
    const hazir = deneme === 0 ? depoOnbellek(ref!) : null
    if (hazir) { setSt({ r: ref, d: deneme, url: hazir }); return }
    let canli = true
    void dosyaUrl(ref!).then((url) => { if (canli) setSt({ r: ref, d: deneme, url }) })
    return () => { canli = false }
  }, [ref, deneme])
  if (!depoRef(ref)) return ref ?? null
  return st.r === ref && st.d === deneme ? st.url : (deneme === 0 ? depoOnbellek(ref!) : null)
}
/** img gibi, ama src depo referansı da olabilir; imzalı adres düşerse bir kez otomatik yeniler */
export function DepoImg({ src, onError, onLoad, style, ...p }: Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & { src?: string | null }) {
  const [deneme, setDeneme] = useState(0)
  const [yuklendi, setYuklendi] = useState(false)
  const imgRef = useRef<HTMLImageElement>(null)
  const oncekiSrc = useRef(src)
  const u = useDepoUrl(src, deneme)
  useEffect(() => {
    if (oncekiSrc.current !== src) {
      oncekiSrc.current = src
      setDeneme(0)
      setYuklendi(false)
    }
  }, [src])
  useEffect(() => {
    const el = imgRef.current
    if (u && el && el.complete && el.naturalWidth > 0) setYuklendi(true)
  }, [u])
  if (!u) return null
  return (
    <img
      ref={imgRef}
      src={u}
      {...p}
      style={{ ...style, opacity: yuklendi ? (style?.opacity ?? 1) : 0, transition: 'opacity .15s ease' }}
      onLoad={(e) => { setYuklendi(true); onLoad?.(e) }}
      onError={(e) => {
        if (src && depoRef(src) && deneme === 0) {
          depoSifirla(src)
          setYuklendi(false)
          setDeneme(1)
        }
        onError?.(e)
      }}
    />
  )
}
