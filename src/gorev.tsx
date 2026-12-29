// Görev akışı (22.12.2026): Yapılacak → Yapılıyor → Kontrolde → Bitti. Üye işi kontrole gönderir, kaptan ya da
// görevi veren kişi onaylar. Görevlerim ve Kaptan Paneli aynı ayrıntı ekranını (GorevDetay) kullanır.
// Yetki kuralı veritabanında gorev_koru() tetikleyicisinde de vardır.
import { useState, type ReactNode } from 'react'
import { birim, bugunStr, gorevAnahtar, gorevAsama, gorevTesti, malzemeDurum, type DemoVeri, type Gorev, type GorevAsama, type Uye } from './data/demo'
import { yeniId } from './hesap'
import { useS } from './store'
import { Av, I, Pencere, Rozet, useTarih } from './ui'

export const ASAMA_AD: Record<GorevAsama, string> = { bekliyor: 'Yapılacak', yapiliyor: 'Yapılıyor', kontrol: 'Kontrolde', bitti: 'Bitti' }
export const ASAMALAR: GorevAsama[] = ['bekliyor', 'yapiliyor', 'kontrol', 'bitti']
type S = ReturnType<typeof useS>

const simdi = () => new Date().toISOString()
/** Ortak görevde aynı işin bütün satırlarını birlikte değiştirir */
export const isiDegis = (v: DemoVeri, anahtar: string, f: (g: Gorev) => Gorev): DemoVeri => ({ ...v, gorevler: v.gorevler.map((g) => (gorevAnahtar(g) === anahtar ? f(g) : g)) })
/** Görevi "bitti" yapabilen kişi: görevi veren ya da (kendi işi değilse) bir kaptan */
export const onayYetkisi = (u: Uye, g: Gorev) => g.atayan === u.id || (u.rol !== 'uye' && !(g.ekip ?? [g.atanan]).includes(u.id))
/** Aynı işi tek satır yapar (ortak görevde kişi başına bir satır vardır) */
export function tekilGorevler(l: Gorev[]) {
  const gorulen = new Set<string>()
  return l.filter((g) => { const k = gorevAnahtar(g); if (gorulen.has(k)) return false; gorulen.add(k); return true })
}
/** Görevin beklediği, henüz bitmemiş iş */
export function beklenenIs(v: DemoVeri, g: Gorev) {
  const x = g.bekler ? v.gorevler.find((y) => gorevAnahtar(y) === g.bekler) : undefined
  return x && gorevAsama(v, x) !== 'bitti' ? x : undefined
}

export function asamaYap(s: S, g: Gorev, asama: GorevAsama, not?: string) {
  const ben = s.ben!, z = simdi()
  const geri = asama === 'yapiliyor' && gorevAsama(s.veri, g) === 'kontrol' && !(g.ekip ?? [g.atanan]).includes(ben.id)
  s.guncelle((v) => isiDegis(v, gorevAnahtar(g), (x) => ({
    ...x,
    durum: asama === 'bitti' ? 'bitti' : 'bekliyor',
    bitis: asama === 'bitti' ? bugunStr() : undefined,
    asama: asama === 'yapiliyor' || asama === 'kontrol' ? asama : undefined,
    asamaZaman: z,
    iade: geri ? { kisi: ben.id, zaman: z } : undefined,
    hatirlatma: asama === 'kontrol' || asama === 'bitti' ? undefined : x.hatirlatma,
    ...(not ? { yorumlar: [...(x.yorumlar ?? []), { id: `y${z}`, kisi: ben.id, zaman: z, metin: not }] } : {}),
  })))
  const ne = geri ? 'görevini geri gönderdi' : { bekliyor: 'görevini yapılacaklara aldı', yapiliyor: 'görevine başladı', kontrol: 'görevini kontrole gönderdi', bitti: 'görevini onayladı' }[asama]
  s.kaydet('gorev', `${g.baslik} ${ne}`, `Veren: ${s.uye(g.atayan)?.ad ?? '—'} · Son gün: ${g.son}`)
  s.tost(geri ? 'Görev geri gönderildi' : { bekliyor: 'Görev yapılacaklara alındı', yapiliyor: 'Görev yapılıyor olarak işaretlendi', kontrol: 'Görev kaptanın kontrolüne gönderildi', bitti: 'Görev tamamlandı' }[asama])
}
/** Kısa yol: yetkisi olan bitirir, olmayan kontrole gönderir */
export const isiTamamla = (s: S, g: Gorev) => asamaYap(s, g, onayYetkisi(s.ben!, g) ? 'bitti' : 'kontrol')

/** Son güne göre etiket: gecikti (kırmızı), 2 gün içinde (sarı), diğerleri gri */
export function SonGunRozet({ g }: { g: Gorev }) {
  const tr = useTarih()
  const b = bugunStr()
  const fark = Math.round((new Date(`${g.son}T12:00`).getTime() - new Date(`${b}T12:00`).getTime()) / 864e5)
  return fark < 0 ? <Rozet c="#D93838">{-fark} gün gecikti</Rozet> : <Rozet c={fark <= 2 ? '#E5A11B' : '#6B7280'}>{fark <= 1 ? tr.goreli(g.son) : tr.kisa(g.son)}</Rozet>
}

const Satir = ({ ad, children }: { ad: string; children: ReactNode }) => <div className="gd-satir"><span className="etk">{ad}</span><div>{children}</div></div>

export function GorevDetay({ g, testGir, ac, ust }: { g: Gorev; testGir?: () => void; /** Bağlı başka göreve geç */ ac?: (g: Gorev) => void; ust?: ReactNode }) {
  const s = useS()
  const { veri, ben } = s
  const tr = useTarih()
  const [yorum, setYorum] = useState('')
  const [geri, setGeri] = useState<string | null>(null)
  const asama = gorevAsama(veri, g)
  const ekip = g.ekip?.length ? g.ekip : [g.atanan]
  const benimMi = ekip.includes(ben!.id)
  const onaylar = onayYetkisi(ben!, g)
  const yazar = benimMi || onaylar || ben!.rol !== 'uye'
  const anahtar = gorevAnahtar(g)
  const test = gorevTesti(veri, g)
  const once = g.bekler ? veri.gorevler.find((x) => gorevAnahtar(x) === g.bekler) : undefined
  const sonra = tekilGorevler(veri.gorevler.filter((x) => x.bekler === anahtar))
  const malzeme = (g.gerekli ?? []).map((id) => veri.malzemeler?.find((m) => m.id === id && !m.arsiv)).filter((m) => m !== undefined)
  const adimlar = g.adimlar ?? []
  const biten = adimlar.filter((a) => a.tamam).length
  const secilebilir = (a: GorevAsama) => yazar && asama !== 'bitti' && a !== asama && (a === 'bitti' ? onaylar && !g.test : a === 'kontrol' ? !g.test : true)
  const adimDegis = (id: string) => s.guncelle((v) => isiDegis(v, anahtar, (x) => ({ ...x, adimlar: x.adimlar?.map((a) => (a.id === id ? { ...a, tamam: !a.tamam } : a)) })))
  const yorumEkle = () => {
    const metin = yorum.trim()
    if (!metin) return
    const y = { id: yeniId('y'), kisi: ben!.id, zaman: simdi(), metin }
    s.guncelle((v) => isiDegis(v, anahtar, (x) => ({ ...x, yorumlar: [...(x.yorumlar ?? []), y] })))
    setYorum('')
  }
  const isBag = (x: Gorev) => ac && (x.atanan === ben!.id || ben!.rol !== 'uye')
    ? <button type="button" className="gd-bag" translate="no" onClick={() => ac(x)}>{x.baslik}</button> : <b translate="no">{x.baslik}</b>
  const yorumZaman = (z: string) => { const d = new Date(z); return `${tr.kisa(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }
  return (
    <section className="gd">
      {ust}
      <div className="gd-bas">
        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
          <h2 translate="no">{g.baslik}</h2>
          {g.aciklama && <p translate="no" className="secilebilir">{g.aciklama}</p>}
        </div>
        <div className="gd-dugmeler">
          {asama === 'bitti'
            ? (test ? <button type="button" className="btn ince" onClick={() => s.git({ sayfa: 'test', sekme: test.id })}><I n="flask" s={14} /> Test kaydını gör</button>
              : onaylar && <button type="button" className="btn ince" onClick={() => asamaYap(s, g, 'yapiliyor')}>Yeniden aç</button>)
            : asama === 'kontrol'
              ? (onaylar ? <><button type="button" className="btn ince" onClick={() => setGeri('')}>Geri gönder</button><button type="button" className="btn" onClick={() => asamaYap(s, g, 'bitti')}><I n="check" s={14} /> Onayla</button></>
                : benimMi && <span className="etk">Kaptanın onayını bekliyor</span>)
              : g.test ? testGir && benimMi && <button type="button" className="btn" onClick={testGir}><I n="flask" s={14} /> Test kaydını gir</button>
                : onaylar ? <button type="button" className={`btn ${benimMi ? '' : 'ince'}`} onClick={() => asamaYap(s, g, 'bitti')}><I n="check" s={14} /> Bitti</button>
                  : benimMi && <button type="button" className="btn" onClick={() => asamaYap(s, g, 'kontrol')}><I n="check" s={14} /> Kontrole gönder</button>}
        </div>
      </div>
      {geri !== null && (
        <form className="gd-geri" onSubmit={(e) => { e.preventDefault(); if (geri.trim()) { asamaYap(s, g, 'yapiliyor', geri.trim()); setGeri(null) } }}>
          <textarea className="alan" autoFocus maxLength={500} style={{ minHeight: 60 }} aria-label="Ne düzeltilmeli" placeholder="Ne düzeltilmeli? Yorumlara eklenir." value={geri} onChange={(e) => setGeri(e.target.value)} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button type="button" className="btn ince" onClick={() => setGeri(null)}>Vazgeç</button><button type="submit" className="btn" disabled={!geri.trim()}>Geri gönder</button></div>
        </form>
      )}
      <Satir ad="Durum">
        <div className="gd-asama" role="group" aria-label="Durum">
          {ASAMALAR.map((a) => <button key={a} type="button" className={a === asama ? 'secili' : ''} aria-pressed={a === asama} disabled={a !== asama && !secilebilir(a)} onClick={() => { if (a !== asama) asamaYap(s, g, a) }}>{ASAMA_AD[a]}</button>)}
        </div>
        {g.test && asama !== 'bitti' && <div className="etk" style={{ marginTop: 6 }}>Test Günlüğü'ne kayıt girilince görev otomatik tamamlanır.</div>}
      </Satir>
      <Satir ad="Son gün"><b>{tr.uzun(g.son)}</b> {asama !== 'bitti' && g.son < bugunStr() && <SonGunRozet g={g} />}</Satir>
      <Satir ad="Veren"><span translate="no">{s.uye(g.atayan)?.ad ?? '—'}</span></Satir>
      {(!benimMi || ekip.length > 1) && <Satir ad={ekip.length > 1 ? 'Ekip' : 'Yapan'}><div className="etiket-satir">{ekip.map((id) => <span key={id} className="ttr-kisi"><Av u={s.uye(id)} s={18} />{s.uye(id)?.ad ?? 'Üye'}</span>)}</div></Satir>}
      {g.test && <Satir ad="Test alanı">{birim(g.test.birim).kisa}{g.test.altSistem ? ` · ${g.test.altSistem}` : ''}</Satir>}
      {once && <Satir ad="Beklediği iş">{isBag(once)} <span className="etk">{ASAMA_AD[gorevAsama(veri, once)]}</span></Satir>}
      {sonra.length > 0 && <Satir ad="Bunu bekleyen">{sonra.map((x) => <div key={x.id}>{isBag(x)} <span className="etk" translate="no">{s.uye(x.atanan)?.ad}</span></div>)}</Satir>}
      {malzeme.length > 0 && (
        <Satir ad="Malzeme">{malzeme.map((m) => (
          <div key={m.id} className="gd-malzeme"><b translate="no">{m.ad}</b><span className="etk">{m.miktar.toLocaleString('tr-TR')} {m.olcu} var</span>{m.siparis ? <Rozet c="#3E7BE0">Yolda</Rozet> : malzemeDurum(m) !== 'yeterli' && <Rozet c={m.miktar <= 0 ? '#D93838' : '#E5A11B'}>{m.miktar <= 0 ? 'Bitti' : 'Az kaldı'}</Rozet>}</div>
        ))}</Satir>
      )}
      {adimlar.length > 0 && (
        <div className="gd-bolum">
          <h3>Adımlar <span className="a">{biten}/{adimlar.length}</span></h3>
          {adimlar.map((a) => (
            <label key={a.id} className={`gd-adim ${a.tamam ? 'tamam' : ''}`}><input type="checkbox" checked={!!a.tamam} disabled={!yazar || asama === 'bitti'} onChange={() => adimDegis(a.id)} /><span translate="no">{a.ad}</span></label>
          ))}
        </div>
      )}
      <div className="gd-bolum">
        <h3>Yorumlar {(g.yorumlar?.length ?? 0) > 0 && <span className="a">{g.yorumlar!.length}</span>}</h3>
        {g.yorumlar?.map((y) => (
          <div key={y.id} className="gd-yorum"><Av u={s.uye(y.kisi)} s={28} /><div style={{ minWidth: 0 }}><b translate="no">{s.uye(y.kisi)?.ad ?? 'Üye'}</b> <span className="etk">{yorumZaman(y.zaman)}</span><div className="secilebilir" translate="no">{y.metin}</div></div></div>
        ))}
        {yazar && (
          <form className="gd-yaz" onSubmit={(e) => { e.preventDefault(); yorumEkle() }}>
            <input className="alan" maxLength={500} aria-label="Yorum yaz" placeholder="Yorum yaz" value={yorum} onChange={(e) => setYorum(e.target.value)} />
            <button type="submit" className="btn ince" disabled={!yorum.trim()}><I n="send" s={14} /> Gönder</button>
          </form>
        )}
      </div>
    </section>
  )
}

export function GorevPencere({ g, kapat, ac, duzenle, sil }: { g: Gorev; kapat: () => void; ac: (g: Gorev) => void; duzenle: () => void; sil: () => void }) {
  const { ben } = useS()
  return (
    <Pencere kapat={kapat} genislik={640}>
      <GorevDetay key={gorevAnahtar(g)} g={g} ac={ac} />
      {(ben!.rol !== 'uye' || g.atayan === ben!.id) && <div className="gd-alt"><button type="button" className="btn ince" onClick={duzenle}><I n="pencil" s={14} /> Düzenle</button><button type="button" className="btn kirmizi-cizgi" onClick={sil}><I n="trash" s={14} /> Sil</button></div>}
    </Pencere>
  )
}
