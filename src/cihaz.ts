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

/** Tarayıcıda çalışırken cihaz adı, işletim sistemi ve ikon tahmini */
export function tarayiciCihaz(): { ad: string; os: string; ikon: 'smartphone' | 'laptop' | 'monitor' } {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  const pwa = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)
  const ek = pwa ? ' · PWA' : ' · Tarayıcı'
  // iPhone/iPad kontrolleri Mac OS X'ten önce gelmeli (iOS UA "like Mac OS X" içerir)
  if (/iPhone/.test(ua)) return { ad: 'iPhone', os: `iOS${ek}`, ikon: 'smartphone' }
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1)) {
    return { ad: 'iPad', os: `iPadOS${ek}`, ikon: 'smartphone' }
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
  return tarayiciCihaz()
}

export async function cihazKaydet(uyeId: string): Promise<void> {
  if (!ONLINE || !sb || !uyeId) return
  try {
    const bilgi = await cihazBilgisiAl()
    const id = `${uyeId}:${buCihazId()}`
    await sb.from('cihazlar').upsert({
      id,
      uye_id: uyeId,
      ad: bilgi.ad,
      os: bilgi.os,
      ikon: bilgi.ikon,
      surum: typeof __SURUM__ !== 'undefined' ? __SURUM__ : '',
      son_aktif: new Date().toISOString(),
    })
  } catch { /* tablo henüz oluşturulmadıysa sessizce geç */ }
}
