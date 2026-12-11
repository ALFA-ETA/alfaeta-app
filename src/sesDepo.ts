// Sesli mesaj kayıtları dosya deposunda tutulur (demo: IndexedDB "idb:", online: Supabase Storage "sb:").
// Mesajda sadece referans durur. Eski kayıtlarda data: URL de olabilir.
import { dosyaUrl, dosyaYukle } from './depo'

export const sesKaydet = (blob: Blob): Promise<string> => dosyaYukle(blob, 'sesli-mesaj.webm', 'ses')
/** Oynatılabilir adres: data: URL olduğu gibi, idb:/sb: referansı adrese çevrilir */
export const sesAdresi = (ref: string): Promise<string | null> => dosyaUrl(ref)
