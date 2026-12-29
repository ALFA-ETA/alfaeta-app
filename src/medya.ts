// Resim ve video yardımcıları: iPhone (HEIC) fotoğrafını JPEG'e çevirme ve listeler için küçük görsel.
export const videoMu = (ad: string) => /\.(mp4|mov|m4v|webm)$/i.test(ad)
const heicMu = (f: File) => /\.(heic|heif)$/i.test(f.name) || /^image\/hei[cf]/.test(f.type)

/** HEIC'i Windows ve Android gösteremez: yüklemeden önce JPEG'e çevrilir. Diğer dosyalar olduğu gibi döner. */
export async function heicCevir(f: File): Promise<File> {
  if (!heicMu(f)) return f
  const { heicTo } = await import('heic-to')   // büyük kütüphane: yalnız HEIC seçilince iner
  const b = await heicTo({ blob: f, type: 'image/jpeg', quality: 0.85 })
  return new File([b], f.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg', lastModified: f.lastModified })
}

const ciz = (kaynak: CanvasImageSource, g: number, y: number): Promise<Blob | null> => {
  const o = Math.min(1, 480 / Math.max(g, y))
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(g * o)); c.height = Math.max(1, Math.round(y * o))
  c.getContext('2d')!.drawImage(kaynak, 0, 0, c.width, c.height)
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.75))
}

function videoKaresi(f: Blob): Promise<Blob | null> {
  return new Promise((ok) => {
    const url = URL.createObjectURL(f), v = document.createElement('video')
    const bitir = (b: Blob | null) => { clearTimeout(sure); URL.revokeObjectURL(url); v.removeAttribute('src'); ok(b) }
    const sure = setTimeout(() => bitir(null), 8000)   // çözemediği biçimde tarayıcı hiç olay vermeyebiliyor
    v.muted = true; v.playsInline = true; v.preload = 'auto'
    v.onloadedmetadata = () => { v.currentTime = Math.min(0.5, (v.duration || 1) / 2) }
    v.onseeked = () => { if (v.videoWidth) void ciz(v, v.videoWidth, v.videoHeight).then(bitir); else bitir(null) }
    v.onerror = () => bitir(null)
    v.src = url
  })
}

/** Liste ve kartlar için en çok 480 px'lik JPEG. Resim ya da video değilse, küçükse ya da açılamazsa null. */
export async function kucukResim(f: Blob, ad: string): Promise<Blob | null> {
  try {
    if (videoMu(ad)) return await videoKaresi(f)
    if (!/\.(jpe?g|png|webp)$/i.test(ad) || f.size < 60 * 1024) return null
    const bmp = await createImageBitmap(f)
    return await ciz(bmp, bmp.width, bmp.height)
  } catch { return null }
}
