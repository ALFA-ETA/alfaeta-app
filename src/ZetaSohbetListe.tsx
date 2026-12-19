// ZETA sohbet (thread) listesi — sabitleme, satır içi yeniden adlandırma, renk etiketi, yukarı taşıma ve silme menüsü.
import { useState } from 'react'
import { I, MenuAyrac, MenuOge, SagMenu } from './ui'
import type { ZetaMesaj } from './zeta'

export interface ZetaSohbetKayit {
  id: string
  baslik: string
  tarih: string
  mesajlar: ZetaMesaj[]
  sabit?: boolean
  renk?: string
}

const RENKLER = ['', '#E0313B', '#2E9E5B', '#3E7BE0', '#E07B39', '#A65CE0']

export function siraliSohbetler<T extends { sabit?: boolean }>(liste: T[]): T[] {
  return [...liste.filter((x) => x.sabit), ...liste.filter((x) => !x.sabit)]
}

export function ZetaSohbetListe({
  liste,
  aktifId,
  sec,
  guncelle,
  sil,
  bosMetin = 'Henüz sohbet yok.',
}: {
  liste: ZetaSohbetKayit[]
  aktifId: string | null
  sec: (id: string) => void
  guncelle: (yeniListe: ZetaSohbetKayit[]) => void
  sil: (id: string) => void
  bosMetin?: string
}) {
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null)
  const [adId, setAdId] = useState<string | null>(null)
  const [adMetin, setAdMetin] = useState('')

  const sirali = siraliSohbetler(liste)
  const menuOge = menu ? liste.find((x) => x.id === menu.id) : null

  const adKaydet = () => {
    const temiz = adMetin.trim()
    if (adId && temiz) {
      guncelle(liste.map((x) => (x.id === adId ? { ...x, baslik: temiz } : x)))
    }
    setAdId(null)
  }

  const sabitleToggle = (id: string) => {
    guncelle(liste.map((x) => (x.id === id ? { ...x, sabit: !x.sabit } : x)))
    setMenu(null)
  }

  const renkVer = (id: string, renk: string) => {
    guncelle(liste.map((x) => (x.id === id ? { ...x, renk: renk || undefined } : x)))
    setMenu(null)
  }

  const yukariTasi = (id: string) => {
    const idx = liste.findIndex((x) => x.id === id)
    if (idx <= 0) { setMenu(null); return }
    const kopya = [...liste]
    const [oge] = kopya.splice(idx, 1)
    kopya.splice(idx - 1, 0, oge)
    guncelle(kopya)
    setMenu(null)
  }

  const menuAc = (e: React.MouseEvent, id: string) => {
    e.preventDefault()
    e.stopPropagation()
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    setMenu({ id, x: e.type === 'contextmenu' ? e.clientX : r.right + 4, y: e.type === 'contextmenu' ? e.clientY : r.top })
  }

  return (
    <>
      <div className="zeta-thread-liste">
        {sirali.length === 0 && (
          <div className="etk" style={{ fontSize: 12, padding: '8px 6px' }}>{bosMetin}</div>
        )}
        {sirali.map((t) => (
          <div
            key={t.id}
            className={`zeta-thread ${t.id === aktifId ? 'aktif' : ''}`}
            onContextMenu={(e) => menuAc(e, t.id)}
          >
            {adId === t.id ? (
              <input
                className="zeta-thread-girdi"
                autoFocus
                value={adMetin}
                onChange={(e) => setAdMetin(e.target.value)}
                onBlur={adKaydet}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); adKaydet() }
                  if (e.key === 'Escape') { e.preventDefault(); setAdId(null) }
                }}
              />
            ) : (
              <>
                <button type="button" className="zeta-thread-btn" onClick={() => sec(t.id)}>
                  <b style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {t.renk && <i className="zeta-thread-nokta" style={{ background: t.renk }} />}
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.baslik}</span>
                    {t.sabit && <I n="pin" s={11} c="var(--soluk)" style={{ flexShrink: 0, marginLeft: 'auto' }} />}
                  </b>
                  <span>{t.tarih} · {t.mesajlar.length} mesaj</span>
                </button>
                <button
                  type="button"
                  className="zeta-thread-sil"
                  title="Seçenekler"
                  aria-label="Sohbet seçenekleri"
                  onClick={(e) => menuAc(e, t.id)}
                >
                  <I n="more" s={14} />
                </button>
              </>
            )}
          </div>
        ))}
      </div>

      {menu && menuOge && (
        <SagMenu x={menu.x} y={menu.y} kapat={() => setMenu(null)} genislik={210}>
          <MenuOge
            ikon={menuOge.sabit ? 'pin-off' : 'pin'}
            ad={menuOge.sabit ? 'Sabitlemeyi kaldır' : 'Sabitle'}
            onClick={() => sabitleToggle(menuOge.id)}
          />
          <MenuOge
            ikon="pencil"
            ad="Yeniden adlandır"
            onClick={() => { setAdId(menuOge.id); setAdMetin(menuOge.baslik); setMenu(null) }}
          />
          <MenuOge
            ikon="chevron-up"
            ad="Yukarı taşı"
            onClick={() => yukariTasi(menuOge.id)}
          />
          <MenuAyrac />
          <div className="zeta-menu-renkler" onMouseDown={(e) => e.stopPropagation()}>
            <span className="etk" style={{ fontSize: 11 }}>Renk</span>
            <div style={{ display: 'flex', gap: 5, marginLeft: 'auto' }}>
              {RENKLER.map((r) => (
                <button
                  key={r || 'yok'}
                  type="button"
                  title={r ? 'Renk seç' : 'Rengi kaldır'}
                  className={`zeta-renk-sec ${(menuOge.renk ?? '') === r ? 'aktif' : ''}`}
                  style={{ background: r || 'var(--dolgu)' }}
                  onClick={() => renkVer(menuOge.id, r)}
                />
              ))}
            </div>
          </div>
          <MenuAyrac />
          <MenuOge
            ikon="trash"
            ad="Sil"
            tehlike
            onClick={() => { sil(menuOge.id); setMenu(null) }}
          />
        </SagMenu>
      )}
    </>
  )
}
