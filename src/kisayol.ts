// Kısayol tuşu yazısı ve özelleştirilebilir klavye kısayolları
export const MAC = typeof navigator !== 'undefined' && /Mac/.test(navigator.userAgent)
export const KMD = MAC ? '⌘' : 'Ctrl+'

export type KisayolId = 'ara' | 'zeta' | 'zetaProje' | 'yan' | 'ayarlar'

export interface KisayolTanimi {
  id: KisayolId
  ad: string
  aciklama: string
  varsayilan: string
}

export const KISAYOLLAR: KisayolTanimi[] = [
  { id: 'ara', ad: 'Hızlı arama', aciklama: 'Sayfa, kişi, görev, dosya ve mesaj ara', varsayilan: 'mod+k' },
  { id: 'zeta', ad: 'ZETA AI Asistanı', aciklama: 'Yan ZETA sohbet panelini aç / kapat', varsayilan: 'mod+j' },
  { id: 'zetaProje', ad: 'ZETA Proje Stüdyosu', aciklama: 'Tam ekran ZETA Proje modunu aç / kapat', varsayilan: 'mod+shift+j' },
  { id: 'yan', ad: 'Kenar çubuğu', aciklama: 'Sol menüyü gizle veya göster', varsayilan: 'mod+s' },
  { id: 'ayarlar', ad: 'Ayarlar', aciklama: 'Uygulama ayarları penceresini aç', varsayilan: 'mod+,' },
]

export const VARSAYILAN_KISAYOLLAR: Record<KisayolId, string> = Object.fromEntries(
  KISAYOLLAR.map((k) => [k.id, k.varsayilan]),
) as Record<KisayolId, string>

export function kisayolAl(ozel: Partial<Record<KisayolId, string>> | undefined, id: KisayolId): string {
  if (ozel && id in ozel) return ozel[id] ?? ''
  return VARSAYILAN_KISAYOLLAR[id]
}

const MOD_TUSLAR = new Set(['Meta', 'Control', 'Shift', 'Alt', 'AltGraph', 'CapsLock', 'NumLock', 'ScrollLock'])

function tusNormalle(key: string): string {
  if (key === ' ') return 'space'
  const k = key.toLowerCase()
  if (/^[a-z0-9]$/.test(k)) return k
  if (/^f([1-9]|1[0-2])$/.test(k)) return k
  if ([',', '.', '/', ';', '-', '=', '[', ']', '\\', '`'].includes(k)) return k
  return ''
}

/** Kayıt sırasında basılan tuş kombinasyonunu kanonik metne çevirir ('mod+shift+k'). Geçersizse null. */
export function olaydanKisayol(e: KeyboardEvent): string | null {
  if (MOD_TUSLAR.has(e.key)) return null
  const tus = tusNormalle(e.key)
  if (!tus) return null
  const mod = e.metaKey || e.ctrlKey
  const alt = e.altKey
  const shift = e.shiftKey
  const fTusu = /^f\d+$/.test(tus)
  // Yazı yazarken çakışmaması için F-tuşu değilse en az bir değiştirici (⌘/Ctrl veya Alt) zorunlu
  if (!mod && !alt && !fTusu) return null
  const parca: string[] = []
  if (mod) parca.push('mod')
  if (shift) parca.push('shift')
  if (alt) parca.push('alt')
  parca.push(tus)
  return parca.join('+')
}

export function kisayolEslesir(e: KeyboardEvent, combo: string): boolean {
  if (!combo) return false
  const parca = combo.split('+')
  const hedefTus = parca[parca.length - 1]
  const modGerek = parca.includes('mod')
  const shiftGerek = parca.includes('shift')
  const altGerek = parca.includes('alt')
  const modVar = e.metaKey || e.ctrlKey
  if (modVar !== modGerek || e.shiftKey !== shiftGerek || e.altKey !== altGerek) return false
  return tusNormalle(e.key) === hedefTus
}

function tusEtiket(tus: string): string {
  if (tus === 'mod') return MAC ? '⌘' : 'Ctrl'
  if (tus === 'shift') return MAC ? '⇧' : 'Shift'
  if (tus === 'alt') return MAC ? '⌥' : 'Alt'
  if (tus === 'space') return 'Space'
  return tus.length === 1 ? tus.toUpperCase() : tus.toUpperCase()
}

export function kisayolTuslar(combo: string): string[] {
  if (!combo) return []
  return combo.split('+').map(tusEtiket)
}

export function kisayolYazi(combo: string): string {
  if (!combo) return ''
  const l = kisayolTuslar(combo)
  return MAC ? l.join('') : l.join('+')
}
