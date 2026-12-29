// Azure Blob için süreli imzalı adres (service SAS). Azure SDK'sı yerine Web Crypto: işlev küçük kalır, hızlı açılır.
// Alan sırası: learn.microsoft.com/rest/api/storageservices/create-service-sas (sürüm 2020-12-06 ve sonrası)
const SURUM = '2022-11-02'
export interface AzureHesap { hesap: string; anahtar: string; kap: string }

/** izin: r oku, c yalnız yeni dosya oluştur (üstüne yazamaz), d sil */
export async function imzaliAdres(h: AzureHesap, yol: string, izin: 'r' | 'c' | 'd', bitis: Date): Promise<string> {
  const se = bitis.toISOString().slice(0, 19) + 'Z'
  const metin = [izin, '', se, `/blob/${h.hesap}/${h.kap}/${yol}`, '', '', 'https', SURUM, 'b', '', '', '', '', '', '', ''].join('\n')
  const anahtar = await crypto.subtle.importKey('raw', Uint8Array.from(atob(h.anahtar), (c) => c.charCodeAt(0)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const imza = new Uint8Array(await crypto.subtle.sign('HMAC', anahtar, new TextEncoder().encode(metin)))
  const q = new URLSearchParams({ sv: SURUM, spr: 'https', se, sr: 'b', sp: izin, sig: btoa(String.fromCharCode(...imza)) })
  return `https://${h.hesap}.blob.core.windows.net/${h.kap}/${yol.split('/').map(encodeURIComponent).join('/')}?${q}`
}
