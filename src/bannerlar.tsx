// Profil kartı bannerları: varsayılanı kişinin rolüne göre gelir, kişi Ayarlar > Profilim'den kendi görselini seçebilir.
// Görseller public/bannerlar/ içinde (Antigravity / Gemini ile üretildi, 15.12.2026).
import type { BannerKonum, Uye } from './data/demo'
import { DepoImg } from './ui'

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

export function Banner({ tur, yukseklik = 150, ozel, konum }: { tur: BannerTur; yukseklik?: number; ozel?: string; konum?: BannerKonum }) {
  const style = { display: 'block', width: '100%', height: yukseklik, objectFit: 'cover' as const, objectPosition: `center ${DIKEY[tur]}`, background: '#111' }
  if (ozel) {
    if (konum) {
      const transform = [
        konum.olcek && konum.olcek !== 1 ? `scale(${konum.olcek})` : '',
        konum.aci ? `rotate(${konum.aci}deg)` : '',
      ].filter(Boolean).join(' ')
      return (
        <div style={{ width: '100%', height: yukseklik, overflow: 'hidden', background: '#111', position: 'relative' }}>
          <DepoImg
            src={ozel}
            alt=""
            draggable={false}
            style={{
              display: 'block',
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: `${konum.x}% ${konum.y}%`,
              ...(transform ? { transform, transformOrigin: `${konum.x}% ${konum.y}%` } : {}),
            }}
          />
        </div>
      )
    }
    return (
      <div style={{ width: '100%', height: yukseklik, overflow: 'hidden', background: '#111', position: 'relative' }}>
        <DepoImg src={ozel} alt="" draggable={false} style={{ ...style, height: '100%' }} />
      </div>
    )
  }
  return (
    <img
      src={`/bannerlar/${tur}.webp`}
      alt=""
      draggable={false}
      style={style}
    />
  )
}
