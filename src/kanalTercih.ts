// Kişinin kanal tercihleri (bu cihazda): bildirim seçimi, susturma süresi, sabitlenen kanallar
import { useEffect, useState } from 'react'

export type BildirimSecim = 'hepsi' | 'etiket' | 'hic'
export interface KanalTercih { secim: BildirimSecim; sessizBitis?: number } // -1 = açana kadar
export interface KanalTercihTumu { kanal: Record<string, KanalTercih>; sabit: string[] }
const ANAHTAR = 'alfaeta-kanal-tercih'
const OLAY = 'alfaeta-kanal-tercih'

export function kanalTercihOku(): KanalTercihTumu {
  try { const v = JSON.parse(localStorage.getItem(ANAHTAR) || '{}'); return { kanal: v.kanal ?? {}, sabit: v.sabit ?? [] } } catch { return { kanal: {}, sabit: [] } }
}
/** Buluttan gelen kanal tercihlerini yerelde uygular (geri yükleme döngüsü oluşturmaz) */
export function kanalTercihEsitle(t: KanalTercihTumu) {
  try { localStorage.setItem(ANAHTAR, JSON.stringify({ kanal: t.kanal ?? {}, sabit: t.sabit ?? [] })) } catch { /* */ }
  dispatchEvent(new Event(OLAY))
}
function yaz(t: KanalTercihTumu) {
  try { localStorage.setItem(ANAHTAR, JSON.stringify(t)) } catch { /* */ }
  dispatchEvent(new Event(OLAY))
  dispatchEvent(new Event('alfaeta-tercih-degisti'))
}
export const sessizMi = (t?: KanalTercih) => !!t?.sessizBitis && (t.sessizBitis === -1 || t.sessizBitis > Date.now())

export function useKanalTercih() {
  const [t, setT] = useState(kanalTercihOku)
  useEffect(() => { const f = () => setT(kanalTercihOku()); addEventListener(OLAY, f); return () => removeEventListener(OLAY, f) }, [])
  // Süreli susturma bitince ekran kendiliğinden yenilensin (en yakın bitişe zamanlayıcı)
  useEffect(() => {
    const simdi = Date.now()
    const sonraki = Math.min(...Object.values(t.kanal).map((x) => x.sessizBitis ?? 0).filter((b) => b > simdi))
    if (!isFinite(sonraki)) return
    const z = setTimeout(() => setT(kanalTercihOku()), Math.min(sonraki - simdi + 50, 2 ** 31 - 1))
    return () => clearTimeout(z)
  }, [t])
  const tercih = (id: string): KanalTercih => t.kanal[id] ?? { secim: 'etiket' }
  return {
    tercih,
    ayarla: (id: string, p: Partial<KanalTercih>) => yaz({ ...t, kanal: { ...t.kanal, [id]: { ...tercih(id), ...p } } }),
    sabit: t.sabit,
    sabitDegis: (id: string) => yaz({ ...t, sabit: t.sabit.includes(id) ? t.sabit.filter((x) => x !== id) : [id, ...t.sabit] }),
  }
}
export const SUSTUR: [string, number][] = [['15 dakika', 15], ['1 saat', 60], ['8 saat', 480], ['24 saat', 1440], ['Ben açana kadar', -1]]
export const susturBitis = (dk: number) => (dk === -1 ? -1 : Date.now() + dk * 60000)
export function sessizYazi(t?: KanalTercih) {
  if (!sessizMi(t)) return ''
  if (t!.sessizBitis === -1) return 'Sen açana kadar susturuldu'
  const d = new Date(t!.sessizBitis!)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}'a kadar susturuldu`
}
