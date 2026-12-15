import { useState } from 'react'
import { BIRIMLER, type Kanal, type KanalIzinler } from '../data/demo'
import { HERKES, KANAL_IZINLERI, kanalAltYazi, kanalGorenleri, kanalListesi, yeniId } from '../hesap'
import { roller } from '../roller'
import { useS } from '../store'
import { Anahtar, I, Pencere } from '../ui'

const IKONLAR = ['message-square', 'megaphone', 'scroll-text', 'crown', 'flag', 'users', 'zap', 'cog', 'layers', 'camera', 'wrench', 'car', 'star', 'shield', 'calendar', 'sparkles', 'headphones', 'globe']
const RENKLER = ['#8E6BD6', '#E0313B', '#E0782E', '#C9A227', '#2E9E5B', '#1E9AA8', '#3E7BE0', '#B54AC4', '#6B7280']
const BIRIM_IDLER = BIRIMLER.filter((b) => b.id !== 'genel').map((b) => b.id as string)
type Durum = 'evet' | 'hayir' | undefined

/** Eski "kimler görebilir" ayarını izinlere çevirir */
function ilkIzinler(k?: Kanal): KanalIzinler {
  if (k?.izinler) return JSON.parse(JSON.stringify(k.izinler))
  const g = k ? kanalGorenleri(k) : ['kaptanlar']
  if (!g) return {}
  const iz: KanalIzinler = { [HERKES]: { gor: 'hayir' } }
  const ac = (id: string) => { iz[id] = { ...(iz[id] ?? {}), gor: 'evet' } }
  for (const x of g) {
    if (x === 'kaptanlar') roller().filter((r) => r.oto?.rol === 'kaptan').forEach((r) => ac(r.id))
    else { ac(x); ac(`kaptan-${x}`) }
  }
  return iz
}

/** Ana kaptana özel: kanal ekleme / düzenleme / silme ve kanal izinleri (Discord'daki gibi) */
export default function KanalAyar({ kanal, kapat }: { kanal?: Kanal; kapat: () => void }) {
  const s = useS()
  const yeni = !kanal
  const sabit = kanal && kanal.tur !== 'sohbet'
  const [bolum, setBolum] = useState<'genel' | 'izin' | 'sil'>('genel')
  const [ad, setAd] = useState(kanal?.ad ?? '')
  const [ikon, setIkon] = useState(kanal?.ikon ?? 'message-square')
  const [renk, setRenk] = useState(kanal?.renk ?? '#8E6BD6')
  const [aciklama, setAciklama] = useState(kanal?.aciklama ?? '')
  const [iz, setIz] = useState<KanalIzinler>(() => ilkIzinler(kanal))
  const [secRol, setSecRol] = useState(HERKES)
  const [ara, setAra] = useState('')
  const [gelismis, setGelismis] = useState(true)
  const RL = roller()
  const rolListe = [{ id: HERKES, ad: '@herkes', renk: '#9AA0A6', kilitli: false }, ...RL.map((r) => ({ id: r.id, ad: r.ad, renk: r.renk, kilitli: !!r.kilitli }))]
  const ozel = iz[HERKES]?.gor === 'hayir'
  const erisen = RL.filter((r) => iz[r.id]?.gor === 'evet')
  const temizAd = ad.trim().toLocaleLowerCase('tr').replace(/\s+/g, '-').replace(/[^a-zçğıöşü0-9-]/g, '')

  const ayarla = (rol: string, izin: string, d: Durum) => setIz((x) => {
    const r = { ...(x[rol] ?? {}) }
    if (d) r[izin] = d; else delete r[izin]
    const y = { ...x, [rol]: r }
    if (!Object.keys(r).length) delete y[rol]
    return y
  })

  const kaydet = () => {
    if (!temizAd) { setBolum('genel'); return s.tost('Kanal adı yaz') }
    const l = kanalListesi(s.veri)
    if (l.some((k) => k.ad === temizAd && k.id !== kanal?.id)) return s.tost('Bu adda bir kanal zaten var')
    // Üye listesi gruplaması için eski "görenler" alanı izinlerden türetilir
    let gorenler: Kanal['gorenler']
    if (ozel) {
      const b = BIRIM_IDLER.filter((x) => iz[x]?.gor === 'evet') as Kanal['gorenler']
      gorenler = b!.length ? b : erisen.length ? ['kaptanlar'] : undefined
    }
    const k: Kanal = { ...(kanal ?? { id: yeniId('kn'), tur: 'sohbet', ozel: true }), ad: temizAd, aciklama: aciklama.trim() || undefined, ikon, renk, izinler: Object.keys(iz).length ? iz : undefined, gorenler: sabit ? undefined : gorenler, birim: sabit ? kanal!.birim : undefined }
    s.guncelle((v) => ({ ...v, kanallar: yeni ? [...l, k] : l.map((x) => (x.id === k.id ? k : x)) }))
    s.kaydet('kanal', yeni ? `#${temizAd} kanalını oluşturdu` : `#${temizAd} kanalını düzenledi`, [kanal && kanal.ad !== temizAd && `Ad: #${kanal.ad} → #${temizAd}`, kanalAltYazi(k)].filter(Boolean).join('\n'))
    s.tost(yeni ? `#${temizAd} kanalı eklendi` : 'Kanal güncellendi')
    if (yeni) s.git({ sayfa: 'kanal', kanal: k.id })
    kapat()
  }
  const sil = () => {
    s.guncelle((v) => ({ ...v, kanallar: kanalListesi(v).filter((x) => x.id !== kanal!.id) }))
    s.kaydet('kanal', `#${kanal!.ad} kanalını sildi`); s.tost(`#${kanal!.ad} kanalı silindi`); s.git({ sayfa: 'kanal', kanal: 'genel' }); kapat()
  }

  const rol = rolListe.find((r) => r.id === secRol)!
  const q = ara.trim().toLocaleLowerCase('tr')
  const varsayilan = (izin: string) => izin === 'yaz' ? kanal?.tur !== 'duyuru' && kanal?.tur !== 'kurallar' : !['yonet', 'izin', 'sabitle', 'mesajYonet'].includes(izin)
  const uc = (izin: string) => {
    const d = iz[secRol]?.[izin]
    const kilit = rol.kilitli
    return (
      <div className={`ka-uc ${kilit ? 'kilit' : ''}`}>
        <button className={d === 'hayir' ? 'hayir' : ''} data-ipucu="Yasakla" disabled={kilit} onClick={() => ayarla(secRol, izin, 'hayir')}><I n="x" s={15} w={2.4} /></button>
        <button className={!d && !kilit ? 'orta' : ''} data-ipucu="Varsayılan" disabled={kilit} onClick={() => ayarla(secRol, izin, undefined)}><span>/</span></button>
        <button className={d === 'evet' || kilit ? 'evet' : ''} data-ipucu="İzin ver" disabled={kilit} onClick={() => ayarla(secRol, izin, 'evet')}><I n="check" s={15} w={2.4} /></button>
      </div>
    )
  }

  return (
    <Pencere kapat={kapat} genislik={920} style={{ padding: 0, overflow: 'hidden' }}>
      <div className="ka">
        <nav className="ka-nav">
          <div className="ka-kanal"><span style={{ color: renk }}><I n={ikon} s={13} /></span>{temizAd || 'yeni-kanal'}</div>
          <button className={bolum === 'genel' ? 'secili' : ''} onClick={() => setBolum('genel')}><I n="info" s={16} />Genel görünüm</button>
          <button className={bolum === 'izin' ? 'secili' : ''} onClick={() => setBolum('izin')}><I n="lock" s={16} />İzinler</button>
          {!yeni && !sabit && <><hr /><button className={`tehlike ${bolum === 'sil' ? 'secili' : ''}`} onClick={() => setBolum('sil')}><I n="trash" s={16} />Kanalı sil</button></>}
        </nav>

        <div className="ka-govde">
          {bolum === 'genel' && <>
            <h2>{yeni ? 'Kanal ekle' : 'Genel görünüm'}</h2>
            <div className="etk" style={{ marginBottom: 16 }}>Kanalları sadece ana kaptan yönetir.</div>
            <div className="form-satir"><label>Kanal adı</label>
              <div className="yazma" style={{ padding: '4px 10px' }}>
                <span style={{ width: 26, height: 26, borderRadius: 7, display: 'grid', placeItems: 'center', background: `color-mix(in srgb, ${renk} 16%, var(--panel))`, color: renk }}><I n={ikon} s={14} /></span>
                <input autoFocus value={ad} onChange={(e) => setAd(e.target.value)} placeholder="örn. kaptanlar" />
              </div>
              {ad && temizAd !== ad && <span className="etk">Görünecek ad: #{temizAd}</span>}
            </div>
            <div className="form-satir"><label>Açıklama <span className="etk">(isteğe bağlı)</span></label>
              <input className="alan" maxLength={80} value={aciklama} onChange={(e) => setAciklama(e.target.value)} placeholder="Kanal adının yanında görünür, boş bırakılırsa hiçbir şey yazmaz" />
            </div>
            <div className="form-satir"><label>İkon</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {IKONLAR.map((x) => <button key={x} className="ikon-btn" style={{ background: ikon === x ? `color-mix(in srgb, ${renk} 18%, var(--panel))` : 'var(--dolgu)', color: ikon === x ? renk : undefined }} onClick={() => setIkon(x)}><I n={x} s={16} /></button>)}
              </div>
            </div>
            <div className="form-satir"><label>Renk</label>
              <div style={{ display: 'flex', gap: 8 }}>{RENKLER.map((c) => <button key={c} className="renk-nokta" style={{ width: 26, height: 26, background: c, boxShadow: renk === c ? `0 0 0 2px var(--panel), 0 0 0 4px ${c}` : undefined }} onClick={() => setRenk(c)}>{renk === c && <I n="check" s={12} c="#fff" />}</button>)}</div>
            </div>
          </>}

          {bolum === 'izin' && <>
            <h2>Kanal izinleri</h2>
            <div className="etk" style={{ marginBottom: 16 }}>Bu kanalda kimin ne yapabileceğini izinlerle ayarla.</div>
            <div className="ka-kart">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <I n="lock" s={18} /><b style={{ flex: 1, fontSize: 15 }}>Özel kanal</b>
                <Anahtar acik={ozel} degis={(v) => ayarla(HERKES, 'gor', v ? 'hayir' : undefined)} />
              </div>
              <div className="etk" style={{ marginTop: 6 }}>Özel kanalı sadece seçtiğin roller görür. Takım Kaptanı her kanalı görür.</div>
              {ozel && <div className="ka-erisen">
                <div className="form-baslik" style={{ marginBottom: 8 }}>Erişebilen roller</div>
                <div className="etiket-satir">
                  {erisen.map((r) => <span key={r.id} className="rozet" style={{ ['--c' as string]: r.renk, padding: '5px 8px 5px 11px', fontSize: 12.5 }}>{r.emoji && `${r.emoji} `}{r.ad}<button onClick={() => ayarla(r.id, 'gor', undefined)} aria-label="Kaldır"><I n="x" s={11} /></button></span>)}
                  <select className="ka-ekle" value="" onChange={(e) => e.target.value && ayarla(e.target.value, 'gor', 'evet')}>
                    <option value="">+ Rol ekle</option>
                    {RL.filter((r) => !r.kilitli && iz[r.id]?.gor !== 'evet').map((r) => <option key={r.id} value={r.id}>{r.ad}</option>)}
                  </select>
                </div>
                {!erisen.length && <div className="etk" style={{ marginTop: 8 }}>Henüz rol eklenmedi: kanalı sadece Takım Kaptanı görür.</div>}
              </div>}
            </div>

            <button className="ka-gelismis" onClick={() => setGelismis(!gelismis)}>Gelişmiş izinler <I n={gelismis ? 'chevron-up' : 'chevron-down'} s={16} /></button>
            {gelismis && <div className="ka-izin">
              <div className="ka-roller">
                <div className="etk ka-kucuk">Roller</div>
                {rolListe.map((r) => {
                  const n = Object.keys(iz[r.id] ?? {}).length
                  return <button key={r.id} className={secRol === r.id ? 'secili' : ''} onClick={() => setSecRol(r.id)}>
                    {r.id !== HERKES && <i style={{ background: r.renk }} />}<span>{r.ad}</span>{n > 0 && <em>{n}</em>}{r.kilitli && <I n="lock" s={12} />}
                  </button>
                })}
                <div className="etk" style={{ fontSize: 12, marginTop: 10, lineHeight: 1.45 }}><b>/</b> varsayılan demek: kişi rolünün genel izinlerine göre davranır. Bir rol izin verirse yasak olan @herkes ayarını geçer.</div>
              </div>
              <div className="ka-liste">
                <div className="yazma" style={{ padding: '2px 12px', marginBottom: 6 }}><I n="search" s={15} /><input value={ara} onChange={(e) => setAra(e.target.value)} placeholder="İzinleri ara" /></div>
                {rol.kilitli && <div className="ka-not"><I n="crown" s={14} /> Takım Kaptanı her kanalda her şeyi yapabilir, kısıtlanamaz.</div>}
                {KANAL_IZINLERI.map((g) => {
                  const l = g.liste.filter(([, a, d]) => !q || a.toLocaleLowerCase('tr').includes(q) || d.toLocaleLowerCase('tr').includes(q))
                  if (!l.length) return null
                  return <div key={g.baslik}>
                    <h3 className="ka-grup">{g.baslik}</h3>
                    {l.map(([id, a, d]) => (
                      <div key={id} className="ka-satir">
                        <div style={{ flex: 1 }}>
                          <b>{a}</b>
                          <div className="etk">{d}{secRol === HERKES && !iz[HERKES]?.[id] && <span className="ka-vars"> Varsayılan: {varsayilan(id) ? 'açık' : 'kapalı'}.</span>}</div>
                        </div>
                        {uc(id)}
                      </div>
                    ))}
                  </div>
                })}
              </div>
            </div>}
          </>}

          {bolum === 'sil' && <>
            <h2>Kanalı sil</h2>
            <div className="etk" style={{ margin: '6px 0 16px' }}>#{kanal!.ad} kanalı ve içindeki mesajlar herkesten gizlenecek.</div>
            <button className="btn kirmizi" onClick={sil}><I n="trash" s={14} /> Evet, #{kanal!.ad} kanalını sil</button>
          </>}
        </div>
      </div>
      {bolum !== 'sil' && <div className="ka-alt">
        <span className="etk">{yeni ? 'Yeni kanal' : 'Değişiklikler kaydedince uygulanır'}</span>
        <button className="btn ince" onClick={kapat}>Vazgeç</button>
        <button className="btn" onClick={kaydet}>{yeni ? 'Kanalı ekle' : 'Kaydet'}</button>
      </div>}
    </Pencere>
  )
}
