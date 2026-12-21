// Harici profil bağlantıları (LinkedIn, GitHub, kişisel site) için doğrulama, sadeleştirme ve marka ikonları.
import type { UyeBaglanti } from './data/demo'

export function linkedinTemizle(girdi: string): string | null {
  const s = girdi.trim()
  if (!s) return ''
  // Kullanıcı sadece kullanıcı adı yazdıysa (ör. "enes-araz" veya "in/enes-araz")
  if (!s.includes('.') && !s.includes('://')) {
    const slug = s.replace(/^@/, '').replace(/^in\//i, '').replace(/^\/+|\/+$/g, '')
    if (!/^[a-zA-Z0-9._%-]{2,100}$/.test(slug)) return null
    return `https://www.linkedin.com/in/${slug}`
  }
  const tam = /^https?:\/\//i.test(s) ? s : `https://${s}`
  try {
    const u = new URL(tam)
    if (!/(^|\.)linkedin\.com$/i.test(u.hostname)) return null
    const parca = u.pathname.replace(/^\/+|\/+$/g, '').split('/')
    if (parca[0]?.toLowerCase() === 'in' && parca[1]) return `https://www.linkedin.com/in/${parca[1]}`
    return null
  } catch {
    return null
  }
}

export function linkedinEtiket(url: string): string {
  try {
    const u = new URL(url)
    const parca = u.pathname.replace(/^\/+|\/+$/g, '').split('/')
    return decodeURIComponent(parca[1] || parca[0] || 'LinkedIn')
  } catch {
    return 'LinkedIn'
  }
}

export function githubTemizle(girdi: string): string | null {
  const s = girdi.trim()
  if (!s) return ''
  if (!s.includes('.') && !s.includes('://')) {
    const slug = s.replace(/^@/, '').replace(/^\/+|\/+$/g, '')
    if (!/^[a-zA-Z0-9-]{1,39}$/.test(slug)) return null
    return `https://github.com/${slug}`
  }
  const tam = /^https?:\/\//i.test(s) ? s : `https://${s}`
  try {
    const u = new URL(tam)
    if (!/(^|\.)github\.com$/i.test(u.hostname)) return null
    const slug = u.pathname.replace(/^\/+|\/+$/g, '').split('/')[0]
    if (!slug || !/^[a-zA-Z0-9-]{1,39}$/.test(slug)) return null
    return `https://github.com/${slug}`
  } catch {
    return null
  }
}

export function githubEtiket(url: string): string {
  try {
    const u = new URL(url)
    return u.pathname.replace(/^\/+|\/+$/g, '').split('/')[0] || 'GitHub'
  } catch {
    return 'GitHub'
  }
}

export function webTemizle(girdi: string): string | null {
  const s = girdi.trim()
  if (!s) return ''
  const tam = /^https?:\/\//i.test(s) ? s : `https://${s}`
  try {
    const u = new URL(tam)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
    if (!u.hostname.includes('.')) return null
    return u.toString().replace(/\/$/, '')
  } catch {
    return null
  }
}

export function webEtiket(url: string): string {
  try {
    const u = new URL(url)
    return u.hostname.replace(/^www\./i, '')
  } catch {
    return url
  }
}

export interface BaglantiOge {
  tur: 'linkedin' | 'github' | 'web'
  ad: string
  etiket: string
  url: string
}

export function baglantiListesi(b?: UyeBaglanti): BaglantiOge[] {
  if (!b) return []
  const liste: BaglantiOge[] = []
  if (b.linkedin) liste.push({ tur: 'linkedin', ad: 'LinkedIn', etiket: linkedinEtiket(b.linkedin), url: b.linkedin })
  if (b.github) liste.push({ tur: 'github', ad: 'GitHub', etiket: githubEtiket(b.github), url: b.github })
  if (b.web) liste.push({ tur: 'web', ad: 'Web sitesi', etiket: webEtiket(b.web), url: b.web })
  return liste
}

export function LinkedInIkon({ s = 18 }: { s?: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0, display: 'block' }}>
      <rect width="24" height="24" rx="5" fill="#0A66C2" />
      <path
        fill="#fff"
        d="M7.5 18H4.9V9.7h2.6V18zM6.2 8.6a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM19.1 18h-2.6v-4c0-1 0-2.2-1.3-2.2s-1.5 1-1.5 2.1V18H11V9.7h2.5v1.1h.04c.35-.66 1.2-1.35 2.46-1.35 2.63 0 3.1 1.73 3.1 3.98V18z"
      />
    </svg>
  )
}

export function GitHubIkon({ s = 18 }: { s?: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0, display: 'block' }}>
      <rect width="24" height="24" rx="5" fill="#24292F" />
      <path
        fill="#fff"
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 4.5a7.5 7.5 0 0 0-2.37 14.62c.38.07.52-.16.52-.36v-1.28c-2.1.46-2.54-1.01-2.54-1.01-.34-.87-.84-1.1-.84-1.1-.68-.47.05-.46.05-.46.76.05 1.16.78 1.16.78.67 1.15 1.76.82 2.19.63.07-.49.26-.82.48-1.01-1.68-.19-3.44-.84-3.44-3.73 0-.82.3-1.5.78-2.03-.08-.19-.34-.96.07-2 0 0 .64-.2 2.09.78a7.2 7.2 0 0 1 3.8 0c1.45-.98 2.09-.78 2.09-.78.41 1.04.15 1.81.07 2 .49.53.78 1.21.78 2.03 0 2.9-1.77 3.54-3.45 3.72.27.24.51.7.51 1.41v2.09c0 .2.14.44.52.36A7.5 7.5 0 0 0 12 4.5z"
      />
    </svg>
  )
}
