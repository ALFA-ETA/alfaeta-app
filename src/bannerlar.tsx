// Profil kartı bannerları: kişinin rolüne göre otomatik, kişi değiştiremez.
// Görseller public/bannerlar/ içinde (Antigravity / Gemini ile üretildi, 15.12.2026).
import type { Uye } from './data/demo'

export type BannerTur = 'kaptan' | 'kompozit' | 'mekanik' | 'elektronik' | 'sosyal'

export const BANNER_ADI: Record<BannerTur, string> = {
  kaptan: 'Takım Kaptanı', kompozit: 'Kompozit', mekanik: 'Mekanik', elektronik: 'Elektronik', sosyal: 'Sosyal Medya',
}

export function bannerTuru(u: Uye): BannerTur {
  if (u.rol === 'ana' || u.birim === 'genel') return 'kaptan'
  return u.birim as BannerTur
}

// Yazının görselde durduğu dikey konum (kırpma yazıyı ortalasın diye)
const DIKEY: Record<BannerTur, string> = { kaptan: '52%', kompozit: '50%', mekanik: '50%', elektronik: '50%', sosyal: '50%' }

export function Banner({ tur, yukseklik = 150 }: { tur: BannerTur; yukseklik?: number }) {
  return (
    <img
      src={`/bannerlar/${tur}.webp`}
      alt=""
      draggable={false}
      style={{ display: 'block', width: '100%', height: yukseklik, objectFit: 'cover', objectPosition: `center ${DIKEY[tur]}`, background: '#111' }}
    />
  )
}
