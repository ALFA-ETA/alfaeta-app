import { ONLINE, sb } from './online'

export interface CihazKayit {
  id: string
  ad: string
  os: string
  ikon: 'smartphone' | 'laptop' | 'monitor'
  surum: string
  son_aktif: string
}

const ID_ANAHTAR = 'alfaeta-cihaz-id'

export function buCihazId(): string {
  try {
    let id = localStorage.getItem(ID_ANAHTAR)
    if (!id) {
      id = typeof crypto !== 'undefined' && crypto.randomUUID ? `dev-${crypto.randomUUID()}` : `dev-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`
      localStorage.setItem(ID_ANAHTAR, id)
    }
    return id
  } catch {
    return 'dev-gecici'
  }
}

/** Ekran mantıksal boyutundan Apple cihaz modeli tahmini (Apple gizlilik nedeniyle UA'da model adını vermez) */
function appleModelTahmin(tur: 'iPhone' | 'iPad'): string {
  if (typeof screen === 'undefined') return tur
  const a = Math.min(screen.width, screen.height)
  const b = Math.max(screen.width, screen.height)
  const dpr = Math.round(window.devicePixelRatio || 1)
  const key = `${a}x${b}@${dpr}`
  if (tur === 'iPhone') {
    const harita: Record<string, string> = {
      '402x874@3': 'iPhone 16 Pro',
      '440x956@3': 'iPhone 16 Pro Max',
      '393x852@3': 'iPhone 15 / 16',
      '430x932@3': 'iPhone 15 / 16 Plus',
      '390x844@3': 'iPhone 13 / 14',
      '428x926@3': 'iPhone 13 / 14 Plus',
      '375x812@3': 'iPhone X / XS / mini',
      '414x896@3': 'iPhone XS / 11 Pro Max',
      '414x896@2': 'iPhone XR / 11',
      '375x667@2': 'iPhone SE',
    }
    return harita[key] ?? 'iPhone'
  }
  const ipadHarita: Record<string, string> = {
    '820x1180@2': 'iPad Air',
    '834x1194@2': 'iPad Pro 11"',
    '834x1210@2': 'iPad Pro 11" (M4)',
    '1024x1366@2': 'iPad Pro / Air 13"',
    '1032x1376@2': 'iPad Pro 13" (M4)',
    '744x1133@2': 'iPad mini',
    '810x1080@2': 'iPad',
    '768x1024@2': 'iPad',
  }
  return ipadHarita[key] ?? 'iPad'
}

/** Tarayıcıda çalışırken cihaz adı, işletim sistemi ve ikon tahmini */
export function tarayiciCihaz(): { ad: string; os: string; ikon: 'smartphone' | 'laptop' | 'monitor' } {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  const pwa = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)
  const ek = pwa ? ' · PWA' : ' · Tarayıcı'
  // iPhone/iPad kontrolleri Mac OS X'ten önce gelmeli (iOS UA "like Mac OS X" içerir)
  if (/iPhone/.test(ua)) return { ad: appleModelTahmin('iPhone'), os: `iOS${ek}`, ikon: 'smartphone' }
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1)) {
    return { ad: appleModelTahmin('iPad'), os: `iPadOS${ek}`, ikon: 'smartphone' }
  }
  if (/Android/.test(ua)) {
    const tablet = !/Mobile/.test(ua)
    return { ad: tablet ? 'Android tablet' : 'Android telefon', os: `Android${ek}`, ikon: 'smartphone' }
  }
  if (/Mac OS X/.test(ua)) return { ad: 'Mac', os: `macOS${ek}`, ikon: 'laptop' }
  if (/Windows/.test(ua)) return { ad: 'Windows bilgisayar', os: `Windows${ek}`, ikon: 'monitor' }
  if (/Linux/.test(ua)) return { ad: 'Linux bilgisayar', os: `Linux${ek}`, ikon: 'laptop' }
  return { ad: 'Bu cihaz', os: 'Tarayıcı', ikon: 'laptop' }
}

export async function cihazBilgisiAl(): Promise<{ ad: string; os: string; ikon: 'smartphone' | 'laptop' | 'monitor' }> {
  if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
    try {
      const { invoke } = await import('@tauri-apps/api/core')
      const b = await invoke<string>('cihaz_bilgisi')
      const [ad, ...alt] = b.split(' · ')
      const ikon: 'laptop' | 'monitor' = /iMac|Mac mini|Mac Studio|Mac Pro|Windows|Linux|Ubuntu/i.test(b) && !/Book/i.test(b) ? 'monitor' : 'laptop'
      return { ad: ad || 'Bilgisayar', os: alt.join(' · ') || ad || 'Masaüstü', ikon }
    } catch { /* tarayıcı tahminine düş */ }
  }
  const temel = tarayiciCihaz()
  // Android Chrome'da Client Hints API gerçek model adını verebilir
  if (temel.os.startsWith('Android')) {
    try {
      const uad = (navigator as Navigator & { userAgentData?: { getHighEntropyValues?: (k: string[]) => Promise<{ model?: string }> } }).userAgentData
      const v = await uad?.getHighEntropyValues?.(['model'])
      if (v?.model?.trim()) return { ...temel, ad: v.model.trim() }
    } catch { /* sessizce geç */ }
  }
  return temel
}

/** Bu cihazı listeye yazar. Cihaz uzaktan çıkarıldıysa (sunucu oturumu kapatmış) buradaki oturum da kapanır. */
export async function cihazKaydet(uyeId: string): Promise<void> {
  if (!ONLINE || !sb || !uyeId) return
  try {
    const bilgi = await cihazBilgisiAl()
    const id = `${uyeId}:${buCihazId()}`
    const { error } = await sb.from('cihazlar').upsert({
      id,
      uye_id: uyeId,
      ad: bilgi.ad,
      os: bilgi.os,
      ikon: bilgi.ikon,
      surum: typeof __SURUM__ !== 'undefined' ? __SURUM__ : '',
      son_aktif: new Date().toISOString(),
    })
    if (error) {
      if (/oturum_kapatildi/.test(error.message)) await sb.auth.signOut({ scope: 'local' })
      return
    }
    // Uygulama silinip yeniden kurulunca eski kimlikle kalan kopya: aynı ad ve sistemde, iki haftadır açılmamış kayıt.
    // Son günlerde kullanılan benzer cihaz (ör. iki Windows bilgisayar) listede kalır.
    const sinir = new Date(Date.now() - 14 * 86_400_000).toISOString()
    await sb.from('cihazlar').delete().eq('uye_id', uyeId).eq('ad', bilgi.ad).eq('os', bilgi.os).neq('id', id).lt('son_aktif', sinir)
  } catch { /* bağlantı yok: bir sonraki açılışta yazılır */ }
}

/** Çıkış yaparken bu cihazı listeden düşürür */
export async function cihazCikis(uyeId: string): Promise<void> {
  if (!ONLINE || !sb) return
  try { await sb.from('cihazlar').delete().eq('id', `${uyeId}:${buCihazId()}`) } catch { /* çıkışı engellemesin */ }
}

/** Başka bir cihazın oturumunu kapatıp listeden çıkarır. kapandi: eski sürümle yazılmış kayıtta oturum bilinmez, yalnız listeden düşer. */
export async function cihazKaldir(id: string): Promise<{ kapandi: boolean; hata?: string }> {
  if (!ONLINE || !sb) return { kapandi: false }
  const { data, error } = await sb.rpc('cihaz_kaldir', { p_id: id })
  return error ? { kapandi: false, hata: error.message } : { kapandi: data === true }
}
