import { useEffect, useRef, useState, type ReactNode } from 'react'
import { aktifSezon, ALT_SISTEMLER, birim, bugunStr, KURALLAR, mezunMu, type BirimId, type RolTanim, type Duyuru, type Ek, type Mesaj, type Uye } from '../data/demo'
import { duyuruGorur, kanalGorenleri, kanalGorur, kanalIzin, kanalListesi, yeniId } from '../hesap'
import KanalAyar from './KanalAyar'
import { useS } from '../store'
import { Av, basEmoji, birimSecenek, EkKart, I, Pencere, Rozet, Secici, useTarih, Ust } from '../ui'
import { rolAdi } from '../Shell'
import { UyeKarti } from './Ekip'
import { beniEtiketliyor, EtiketGirdi, EtiketliMetin } from '../etiket'
import { grupRolu, izinVar, isimRengi, roller } from '../roller'
import { etkinlikFiltre, ProfilPopover } from '../profil'
import { sessizMi, sessizYazi, useKanalTercih, type BildirimSecim } from '../kanalTercih'
import { AnketKart, ArtiMenu, MesajArac, MesajMenu, SeciciKatman, SesKart, SesKayit, simdiStr, Tepkiler, useMesajIslem } from '../mesaj'
import TaahhutnameImza from '../TaahhutnameImza'
import { KuralGuncellemeKarti, KuralKarsilastirmaModal } from '../KuralKarsilastirmaModal'
import { zetaPaylasimHatasi, zetaSor } from '../zeta'

export const yazarRenk = (u?: Uye) => isimRengi(u)

export default function Kanal() {
  const s = useS()
  const l = kanalListesi(s.veri)
  const k = l.find((x) => x.id === s.konum.kanal) ?? l.find((x) => x.id === 'genel') ?? l[0]
  useEffect(() => { s.kanalOku(k.id) }, [k.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (k.tur === 'kurallar') return <Kurallar />
  if (k.tur === 'duyuru') return <Duyurular />
  return <Sohbet kanalId={k.id} />
}

function KanalUst({ id, children }: { id: string; children?: ReactNode }) {
  const s = useS()
  const k = kanalListesi(s.veri).find((x) => x.id === id)!
  const [ayar, setAyar] = useState(false)
  return <Ust baslik={k.ad} alt={k.aciklama || undefined} ikon={<span className="kanal" style={{ width: 'auto', padding: 0 }}><span className="ik" style={{ ['--c' as string]: k.renk, width: 28, height: 28, borderRadius: 8 }}><I n={k.ikon} s={15} /></span></span>}>
    <div className="kanal-arac sag">
      {children}
      {kanalIzin(k, s.ben, 'yonet') && <button className="ikon-btn" data-ipucu="Kanalı düzenle" onClick={() => setAyar(true)}><I n="settings" s={18} /></button>}
    </div>
    {ayar && <KanalAyar kanal={k} kapat={() => setAyar(false)} />}
  </Ust>
}

function Kurallar() {
  const s = useS()
  const { veri } = s
  const sablonVar = Boolean(aktifSezon(veri).taahhutnameSablon)
  return (
    <>
      <KanalUst id="kurallar" />
      <div className="icerik">
        <div style={{ maxWidth: 780, margin: '0 auto' }}>
          <div className="kural-giris">
            <img src="/logo-k.png" alt="" />
            <h2>Alfa Eta Elektrikli Araç Takımı Taahhütnamesi</h2>
            <p>Dönem başı üyelik taahhütnamesini ve çalışma esaslarını oku, en altta dijital olarak imzala.</p>
          </div>
          {!sablonVar && (veri.kurallar ?? KURALLAR).map((b, i) => (
            <div key={i} className="blok" style={{ marginBottom: 10 }}>
              <h3><span style={{ width: 24, height: 24, borderRadius: 7, background: 'var(--ton)', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 12.5 }}>{i + 1}</span>{b.baslik}</h3>
              {b.maddeler.map((m, j) => <div key={j} style={{ display: 'flex', gap: 8, padding: '4px 0' }}><I n="check" s={15} c="var(--ton-yazi)" style={{ marginTop: 2, flexShrink: 0 }} />{m}</div>)}
            </div>
          ))}
          <TaahhutnameImza />
        </div>
      </div>
    </>
  )
}

function Duyurular() {
  const s = useS()
  const { veri } = s
  const yazabilir = izinVar(s.ben, 'duyuru')
  const tr = useTarih()
  const liste = veri.duyurular.filter((d) => duyuruGorur(d, s.ben!)).sort((a, b) => b.zaman.localeCompare(a.zaman))
  return (
    <>
      <KanalUst id="duyurular" />
      <div className="icerik">
        <div style={{ maxWidth: 760 }}>
          {yazabilir ? <DuyuruYaz /> : <div className="blok etk" style={{ marginBottom: 14, display: 'flex', gap: 8, alignItems: 'center' }}><I n="lock" s={14} /> Bu kanala sadece duyuru izni olanlar (kaptanlar) yazabilir. Sen okuyup “Gördüm” diyebilirsin.</div>}
          {liste.map((d) => <DuyuruKart key={d.id} d={d} tr={tr} />)}
        </div>
      </div>
    </>
  )
}

function DuyuruKart({ d, tr }: { d: Duyuru; tr: ReturnType<typeof useTarih> }) {
  const s = useS()
  const { ben } = s
  const y = s.uye(d.yazar)
  const c = yazarRenk(y)
  const gordu = d.gordum.includes(ben!.id) || d.yazar === ben!.id
  const gordum = () => { s.guncelle((v) => ({ ...v, duyurular: v.duyurular.map((x) => (x.id === d.id ? { ...x, gordum: [...x.gordum, ben!.id] } : x)) })) }
  return (
    <div className="blok" style={{ marginBottom: 12, borderLeft: `4px solid ${c}`, background: `color-mix(in srgb, ${c} 5%, var(--panel))` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <Av u={y} s={34} />
        <div style={{ minWidth: 0 }}><b>{y?.ad}</b> <Rozet c={c}>{y ? rolAdi(y) : ''}</Rozet><div className="etk">{tr.goreli(d.zaman)} · {d.zaman.slice(11, 16)}</div></div>
        <Rozet c={d.hedef === 'genel' ? '#6B7280' : birim(d.hedef).renk} style={{ marginLeft: 'auto' }}><I n="users" s={11} /> {d.hedef === 'genel' ? 'Tüm takım' : birim(d.hedef).kisa}</Rozet>
      </div>
      <div style={{ fontWeight: 650, fontSize: 15.5, marginBottom: 3 }}>{d.baslik}</div>
      <div className="secilebilir" style={{ lineHeight: 1.55 }}>{d.metin}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
        {gordu ? <span className="etk" style={{ color: '#2E9E5B' }}><I n="check" s={13} /> Gördün</span> : <button className="btn ince kucuk" onClick={gordum}><I n="eye" s={13} /> Gördüm</button>}
        <span className="etk sag"><I n="eye" s={12} /> {d.gordum.length} kişi gördü</span>
      </div>
    </div>
  )
}

export function DuyuruYaz({ bitti }: { bitti?: () => void }) {
  const s = useS()
  const { ben, ana, veri } = s
  const [baslik, setBaslik] = useState('')
  const [metin, setMetin] = useState('')
  const [ozetYukleniyor, setOzetYukleniyor] = useState(false)
  const hedefler: BirimId[] = ana ? ['genel', 'elektronik', 'mekanik', 'kompozit', 'sosyal'] : ['genel', ben!.birim]
  const [hedef, setHedef] = useState<BirimId>(ana ? 'genel' : ben!.birim)
  const c = yazarRenk(ben!)
  const zetaOzetHazirla = async () => {
    if (ozetYukleniyor) return
    setOzetYukleniyor(true)
    try {
      const kapsam = hedef === 'genel' ? 'tüm takım' : `${birim(hedef).ad} birimi`
      const r = await zetaSor(
        `${kapsam} için son haftalık raporları, açık/çözülen test-arıza kayıtlarını, yaklaşan takvimi ve bekleyen TTR maddelerini 5 kısa, net madde halinde haftalık duyuru taslağı olarak özetle.`,
        'genel',
        veri,
        hedef,
        [],
        ben?.id,
      )
      const sorun = zetaPaylasimHatasi(r)
      if (sorun) return s.tost(sorun)
      if (!baslik.trim()) setBaslik(`Haftalık Özet · ${bugunStr().split('-').reverse().join('.')}`)
      setMetin(r.cevap)
      s.tost('ZETA haftalık özet taslağını hazırladı, düzenleyip yayınlayabilirsin')
    } finally {
      setOzetYukleniyor(false)
    }
  }
  const gonder = () => {
    if (!baslik.trim() || !metin.trim()) return s.tost('Başlık ve metin yaz')
    const now = new Date(); const z = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}T${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    s.guncelle((v) => ({ ...v, duyurular: [{ id: yeniId('d'), yazar: ben!.id, zaman: z, baslik: baslik.trim(), metin: metin.trim(), hedef, gordum: [] }, ...v.duyurular] }))
    s.kaydet('duyuru', `${baslik.trim()} duyurusunu yaptı`, `Hedef: ${hedef === 'genel' ? 'Tüm takım' : birim(hedef).kisa}`); setBaslik(''); setMetin(''); s.tost('Duyuru yayınlandı, herkese bildirim gitti'); bitti?.()
  }
  return (
    <div className="blok" style={{ marginBottom: 16, borderLeft: `4px solid ${c}` }}>
      <div className="duyuru-bas" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <Av u={ben!} s={26} /><b>Yeni duyuru</b><Rozet c={c}>{rolAdi(ben!)} rengiyle görünür</Rozet>
        <Secici<BirimId> kucuk sagaYasla genislik={150} stil={{ marginLeft: 'auto' }} deger={hedef} degis={setHedef} secenekler={birimSecenek(hedefler)} />
      </div>
      <input className="alan" placeholder="Başlık" value={baslik} onChange={(e) => setBaslik(e.target.value)} style={{ marginBottom: 8 }} />
      <textarea className="alan" placeholder="Duyuru metni" value={metin} onChange={(e) => setMetin(e.target.value)} style={{ minHeight: 70 }} />
      <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center' }}>
        <button type="button" className="btn ince kucuk" disabled={ozetYukleniyor} onClick={() => void zetaOzetHazirla()}>
          <I n="sparkles" s={13} c="var(--ton)" /> {ozetYukleniyor ? 'ZETA hazırlıyor…' : 'ZETA ile haftalık özet'}
        </button>
        <button className="btn sag" onClick={gonder}><I n="megaphone" s={14} /> Yayınla</button>
      </div>
    </div>
  )
}

function Sohbet({ kanalId }: { kanalId: string }) {
  const s = useS()
  const { ben, veri } = s
  const tr = useTarih()
  const k = kanalListesi(veri).find((x) => x.id === kanalId)!
  const [metin, setMetin] = useState('')
  const [ek, setEk] = useState<Ek | undefined>()
  const [kart, setKart] = useState<Uye | null>(null)
  const [zetaAcik, setZetaAcik] = useState(false)
  const [kuralModal, setKuralModal] = useState<NonNullable<Mesaj['kuralGuncelleme']> | null>(null)
  const [duzenleId, setDuzenleId] = useState<string | null>(null)
  const [duzenleMetin, setDuzenleMetin] = useState('')
  const [yanit, setYanit] = useState<Mesaj | null>(null)
  const [vurguId, setVurguId] = useState<string | null>(null)
  const [zetaYaziyor, setZetaYaziyor] = useState<string[]>([])   // ZETA'nın yanıt hazırladığı kanallar
  const okunduAnahtar = `alfaeta-kanal-okundu:${ben!.id}:${kanalId}`
  const [ilkOkundu, setIlkOkundu] = useState<string>(() => {
    const bulut = s.okunanKanalZaman[kanalId] ?? ''
    let yerel = ''
    try { yerel = localStorage.getItem(`alfaeta-kanal-okundu:${ben!.id}:${kanalId}`) ?? '' } catch { /* */ }
    return bulut > yerel ? bulut : yerel
  })
  const kendiOkundu = useRef('')   // bu cihazın yazdığı son okundu zamanı
  const yeniRef = useRef<HTMLDivElement>(null)
  const duzenlenebilir = (m: Mesaj) => m.yazar === ben!.id && m.yazar !== 'alfaeta' && !m.hosGeldin && !m.dogumGunu && !m.kuralGuncelleme && !m.anket && !m.ses
  const yanitOzet = (m: Mesaj) => (m.metin || (m.anket ? `Anket: ${m.anket.soru}` : m.ses ? 'Sesli mesaj' : m.ek?.ad ?? '')).replace(/\s+/g, ' ').trim().slice(0, 110)
  const yanitBasla = (m: Mesaj) => { setYanit(m); setTimeout(() => girdi.current?.focus(), 20) }
  const mesajaGit = (id: string) => {
    const el = document.getElementById(`m-${id}`)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setVurguId(id)
    window.setTimeout(() => setVurguId((v) => (v === id ? null : v)), 1600)
  }
  const duzenleAc = (m: Mesaj) => { setDuzenleId(m.id); setDuzenleMetin(m.metin) }
  const duzenleKaydet = (m: Mesaj) => {
    const yeni = duzenleMetin.trim()
    if (!yeni && !m.ek) return
    if (yeni !== m.metin) {
      s.guncelle((v) => ({ ...v, mesajlar: v.mesajlar.map((x) => (x.id === m.id ? { ...x, metin: yeni, duzenlendi: true } : x)) }))
    }
    setDuzenleId(null)
  }
  const [menu, setMenu] = useState<{ m: Mesaj; x: number; y: number } | null>(null)
  const [secici, setSecici] = useState<{ id: string; x: number; y: number } | null>(null)
  const [kayit, setKayit] = useState(false)
  const girdi = useRef<HTMLInputElement>(null)
  const { tepki } = useMesajIslem()
  const emojiler = veri.emojiler ?? []
  const alt = useRef<HTMLDivElement>(null)
  const simdi = simdiStr()
  const mesajlar = veri.mesajlar.filter((m) => m.kanal === kanalId && (!m.zamanli || m.zamanli <= simdi || m.yazar === ben!.id)).sort((a, b) => a.zaman.localeCompare(b.zaman))
  const uyeler = veri.uyeler.filter((u) => !mezunMu(u) && kanalGorur(k, u)).map((u) => etkinlikFiltre(u, ben?.id, s.ayar))
  const [uyeAcik, setUyeAcik] = useState(() => {
    if (typeof window !== 'undefined' && window.innerWidth <= 900) return false
    try { return localStorage.getItem('alfaeta-uye-panel') === 'acik' } catch { return false }
  })
  const uyeDegis = () => setUyeAcik((a) => {
    if (typeof window === 'undefined' || window.innerWidth > 900) {
      try { localStorage.setItem('alfaeta-uye-panel', a ? 'kapali' : 'acik') } catch { /* */ }
    }
    return !a
  })
  useEffect(() => {
    setYanit(null)
    const bulut = s.okunanKanalZaman[kanalId] ?? ''
    let yerel = ''
    try { yerel = localStorage.getItem(okunduAnahtar) ?? '' } catch { /* */ }
    setIlkOkundu(bulut > yerel ? bulut : yerel)
  }, [okunduAnahtar]) // eslint-disable-line react-hooks/exhaustive-deps
  // Başka cihazda bu kanal okunursa YENİ çizgisi de güncellensin (bu cihazın kendi yazdığı değer çizgiyi hemen silmesin)
  const bulutOkundu = s.okunanKanalZaman[kanalId] ?? ''
  useEffect(() => {
    if (bulutOkundu && bulutOkundu > ilkOkundu && bulutOkundu !== kendiOkundu.current) setIlkOkundu(bulutOkundu)
  }, [bulutOkundu]) // eslint-disable-line react-hooks/exhaustive-deps
  const ilkYeniId = ilkOkundu ? mesajlar.find((m) => m.zaman > ilkOkundu && m.yazar !== ben!.id)?.id : undefined
  useEffect(() => {
    if (ilkYeniId && yeniRef.current) yeniRef.current.scrollIntoView({ block: 'center' })
    else alt.current?.scrollIntoView()
  }, [kanalId, mesajlar.length]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const son = mesajlar[mesajlar.length - 1]?.zaman
    if (!son) return
    const t = window.setTimeout(() => {
      try { localStorage.setItem(okunduAnahtar, son) } catch { /* */ }
      kendiOkundu.current = son
      s.kanalZamanOku(kanalId, son)
    }, 1200)
    return () => window.clearTimeout(t)
  }, [okunduAnahtar, kanalId, mesajlar.length]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!yanit) return
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') setYanit(null) }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [yanit])
  const ekle = (p: Partial<Mesaj>) => {
    const id = yeniId('m')
    s.guncelle((v) => ({ ...v, mesajlar: [...v.mesajlar, { id, kanal: kanalId, yazar: ben!.id, zaman: simdiStr(), metin: '', ...p }] }))
    return id
  }
  const gonder = () => {
    const temiz = metin.trim()
    if (!temiz && !ek) return
    if (!kanalIzin(k, ben, 'herkes') && (/@(herkes|everyone)\b/i.test(temiz) || roller().some((r) => temiz.includes(`@${r.ad}`)))) return s.tost('Bu kanalda @herkes ve rol etiketi kullanma iznin yok')
    const gonderilenId = ekle({
      metin: temiz,
      ek,
      ...(yanit ? { yanit: { id: yanit.id, yazar: yanit.yazar, metin: yanitOzet(yanit) } } : {}),
    })
    // Sohbete yüklenen dosya Dosya Arşivi'ne de düşer (birim kanalıysa o birimin, değilse genel klasöre).
    if (ek?.ref) {
      const g = kanalGorenleri(k); const kb = g?.length === 1 && g[0] !== 'kaptanlar' ? g[0] : 'genel'
      const e = ek
      const simdiN = new Date()
      const simdiSaat = `${String(simdiN.getHours()).padStart(2, '0')}:${String(simdiN.getMinutes()).padStart(2, '0')}`
      s.guncelle((v) => ({ ...v, dosyalar: [{ id: yeniId('f'), ad: e.ad, klasor: kb, tur: e.tur, boyut: e.boyut, ref: e.ref, yukleyen: ben!.id, yukleyenAd: ben!.ad, tarih: bugunStr(), saat: simdiSaat, sezon: aktifSezon(v).id }, ...v.dosyalar] }))
    }
    setMetin(''); setEk(undefined); setYanit(null)

    // Mesajda @ZETA geçiyorsa ZETA kanalın son bağlamıyla yanıt verip mesaja alıntı olarak cevap yazar
    if (/(^|\s)@zeta(?![\p{L}\d])/iu.test(temiz) && !zetaYaziyor.includes(kanalId)) {
      const soruMetni = temiz.replace(/(^|\s)@zeta(?![\p{L}\d])/giu, ' ').replace(/\s+/g, ' ').trim() || 'Kanaldaki son konuşmayı özetleyip yardımcı olur musun?'
      const kanalGecmis = mesajlar.slice(-6).filter((x) => x.metin).map((x) => ({
        rol: (x.yazar === 'alfaeta' ? 'assistant' : 'user') as 'user' | 'assistant',
        metin: x.yazar === 'alfaeta' ? x.metin : `${s.uye(x.yazar)?.ad ?? 'Üye'}: ${x.metin}`,
      }))
      setZetaYaziyor((l) => [...l, kanalId])
      void zetaSor(
        `(#${k.ad} kanalından ${ben!.ad} soruyor) ${soruMetni}`,
        'genel',
        veri,
        kBirim ?? ben?.birim,
        kanalGecmis,
        ben?.id,
      ).then((r) => {
        const sorun = zetaPaylasimHatasi(r)   // hata metni kanala yazılmaz, yalnız sorana gösterilir
        if (sorun) return s.tost(sorun)
        s.guncelle((v) => ({
          ...v,
          mesajlar: [
            ...v.mesajlar,
            {
              id: `zeta-${gonderilenId}`,   // sunucu kuralı: soru başına tek ZETA cevabı (0012)
              kanal: kanalId,
              yazar: 'alfaeta',
              zaman: simdiStr(),
              metin: r.cevap,
              yanit: { id: gonderilenId, yazar: ben!.id, metin: temiz.slice(0, 110) },
            },
          ],
        }))
      }).finally(() => setZetaYaziyor((l) => l.filter((x) => x !== kanalId)))
    }
  }
  const iptalEt = (m: Mesaj) => { s.guncelle((v) => ({ ...v, mesajlar: v.mesajlar.filter((x) => x.id !== m.id) })); s.tost('Zamanlanmış mesaj iptal edildi') }
  const hemenGonder = (m: Mesaj) => { s.guncelle((v) => ({ ...v, mesajlar: v.mesajlar.map((x) => (x.id === m.id ? { ...x, zaman: simdiStr(), zamanli: undefined } : x)) })); s.tost('Mesaj gönderildi') }
  let sonGun = ''
  const [pop, setPop] = useState<{ u: Uye; y: number } | null>(null)
  const ada = (l: Uye[]) => [...l].sort((a, b) => a.ad.localeCompare(b.ad, 'tr'))
  const acikUye = uyeler.filter((u) => u.durum !== 'off' && !u.donduruldu)
  // Birim kanalı: kaptanlar üstte, üyeler çalışma alanına göre. Genel kanallar: birim kaptanları tek grupta (renkleri birimi gösterir).
  const kBirim = kanalGorenleri(k)?.length === 1 && kanalGorenleri(k)![0] !== 'kaptanlar' ? (kanalGorenleri(k)![0] as BirimId) : undefined
  const alanlar = kBirim ? (veri.alanlar ?? ALT_SISTEMLER)[kBirim] ?? [] : []
  const SIRA_B: string[] = ['kompozit', 'mekanik', 'elektronik', 'sosyal']
  const rolGrup = (r: RolTanim) => ada(acikUye.filter((u) => grupRolu(u)?.id === r.id))
  const ayriRoller = roller().filter((r) => r.ayri)
  const kaptanRolu = (r: RolTanim) => r.oto?.rol === 'kaptan'
  const birimKaptanlari: [string, string, string | undefined, Uye[]] = ['Birim Kaptanları', '', undefined, acikUye.filter((u) => u.rol === 'kaptan').sort((a, b) => SIRA_B.indexOf(a.birim) - SIRA_B.indexOf(b.birim) || a.ad.localeCompare(b.ad, 'tr'))]
  const gruplar: [string, string, string | undefined, Uye[]][] = kBirim
    ? [
        ...ayriRoller.filter((r) => r.oto?.rol === 'ana').map((r): [string, string, string | undefined, Uye[]] => [r.ad, r.renk, r.emoji, rolGrup(r)]),
        birimKaptanlari,
        ...alanlar.map((a): [string, string, string | undefined, Uye[]] => [a, birim(kBirim).renk, undefined, ada(acikUye.filter((u) => u.rol === 'uye' && u.birim === kBirim && u.etiketler.find((e) => alanlar.includes(e)) === a))]),
        ['Diğer', '#8E8E93', undefined, ada(acikUye.filter((u) => u.rol === 'uye' && !(u.rol === 'uye' && u.birim === kBirim && u.etiketler.some((e) => alanlar.includes(e)))))],
      ]
    : [
        ...ayriRoller.filter((r) => !kaptanRolu(r) && r.oto?.rol !== 'uye').map((r): [string, string, string | undefined, Uye[]] => [r.ad, r.renk, r.emoji, rolGrup(r)]),
        birimKaptanlari,
        ...ayriRoller.filter((r) => r.oto?.rol === 'uye').map((r): [string, string, string | undefined, Uye[]] => [r.ad, r.renk, r.emoji, rolGrup(r)]),
        ['Çevrimiçi', '#2EB65E', undefined, ada(acikUye.filter((u) => !grupRolu(u)))],
      ]
  gruplar.push(

    ['Çevrim dışı', '#8E8E93', undefined, ada(uyeler.filter((u) => u.durum === 'off' || u.donduruldu))],
  )
  const grup = (b: string, renk: string, emoji: string | undefined, l: Uye[]) => { const [be, ba] = basEmoji(b); const em = emoji || be; return l.length > 0 && (
    <div key={b}>
      <div className="uye-grup">{em ? <span className="ug-emoji">{em}</span> : b !== 'Çevrim dışı' && renk && <i style={{ background: renk }} />}{em ? ba : b} — {l.length}</div>
      {l.map((u) => (
        <button key={u.id} className={`oge uye-satir ${pop?.u.id === u.id ? 'secili' : ''}`} style={{ opacity: u.durum === 'off' || u.donduruldu ? 0.42 : 1 }} onClick={(e) => {
          if (window.innerWidth <= 900) { setUyeAcik(false); setKart(u); return }
          setPop(pop?.u.id === u.id ? null : { u, y: e.currentTarget.getBoundingClientRect().top })
        }}>
          <Av u={u} s={32} durum kenar="var(--panel2)" /><div style={{ minWidth: 0 }}><div className="us-ad" style={{ color: yazarRenk(u) }}>{u.ad}</div>{u.donduruldu ? <div className="etk" style={{ fontSize: 11 }}>Hesap dondurulmuş</div> : u.uygulama && u.durum !== 'off' && <div className="etk us-alt">{u.uygulama}{u.proje ? ` · ${u.proje}` : ''}</div>}</div>
        </button>
      ))}
    </div>
  ) }
  return (
    <>
      <KanalUst id={kanalId}>
        <KanalAraclari kanalId={kanalId} kanalAd={k.ad} mesajlar={mesajlar} uyeAcik={uyeAcik} uyeDegis={uyeDegis} />
      </KanalUst>
      <div className="kanal-govde" style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <div className="icerik" style={{ paddingBottom: 8 }}>
            {mesajlar.length === 0 && <div className="bos">Henüz mesaj yok. İlk mesajı sen yaz.</div>}
            {mesajlar.map((m, index) => {
              const g = m.zaman.slice(0, 10); const ayr = g !== sonGun; sonGun = g
              const [gy, gm, gd] = g.split('-').map(Number)
              const gunEtiket = Number.isFinite(gy) && Number.isFinite(gm) && Number.isFinite(gd) ? `${gd} ${tr.ay(gm - 1)} ${gy}` : g
              const goreli = tr.goreli(g)
              const saat = m.zaman.slice(11, 16)
              const mesajZaman = goreli === 'bugün'
                ? `Bugün ${saat}`
                : goreli === 'dün'
                  ? `Dün ${saat}`
                  : goreli === 'today'
                    ? `Today ${saat}`
                    : goreli === 'yesterday'
                      ? `Yesterday ${saat}`
                      : Number.isFinite(gd) && Number.isFinite(gm) && Number.isFinite(gy)
                        ? `${gd}.${gm}.${gy} ${saat}`
                        : saat
              const onceki = mesajlar[index - 1]
              const oncekiMs = onceki ? Date.parse(onceki.zaman) : NaN
              const simdikiMs = Date.parse(m.zaman)
              const u = s.uye(m.yazar)
              const botMu = m.yazar === 'alfaeta' || !!m.hosGeldin
              const bekliyor = !!m.zamanli && m.zamanli > simdi
              const oncekiBekliyor = !!onceki?.zamanli && onceki.zamanli > simdi
              const oncekiBot = onceki?.yazar === 'alfaeta' || !!onceki?.hosGeldin
              const birlesik = !!onceki && !ayr && !m.yanit && (botMu ? oncekiBot : !oncekiBot && onceki.yazar === m.yazar) && !m.hosGeldin && !onceki.hosGeldin && !bekliyor && !oncekiBekliyor && Number.isFinite(oncekiMs) && Number.isFinite(simdikiMs) && simdikiMs >= oncekiMs && simdikiMs - oncekiMs <= 7 * 60_000
              const alintiUye = m.yanit ? (m.yanit.yazar === 'alfaeta' ? { ad: 'ZETA', renk: '#E0313B' } : { ad: s.uye(m.yanit.yazar)?.ad ?? 'Üye', renk: yazarRenk(s.uye(m.yanit.yazar)) }) : null
              return (
                <div key={m.id}>
                  {ayr && <div className="ayrac"><i />{gunEtiket}<i /></div>}
                  {ilkYeniId === m.id && <div ref={yeniRef} className="ayrac yeni"><i /><span>YENİ</span><i /></div>}
                  <div id={`m-${m.id}`} className={`mesaj ${birlesik ? 'mesaj-devam' : ''} ${beniEtiketliyor(m.metin, ben!) ? 'sana' : ''} ${bekliyor ? 'zamanli' : ''} ${vurguId === m.id ? 'vurgulu' : ''} ${menu?.m.id === m.id || secici?.id === m.id ? 'aktif' : ''}`} onContextMenu={(e) => { if (bekliyor) return; e.preventDefault(); setMenu({ m, x: e.clientX, y: e.clientY }) }}>
                    {birlesik ? <div className="mesaj-devam-bos"><span title={`${gunEtiket} ${saat}`}>{saat}</span></div> : botMu ? <button type="button" onClick={() => setZetaAcik(true)} aria-label="ZETA profilini aç"><BotAv /></button> : <button onClick={() => u && setKart(u)}><Av u={u} s={36} /></button>}
                    <div style={{ minWidth: 0, flex: 1 }}>
                      {m.yanit && alintiUye && (
                        <button type="button" className="mesaj-alinti" onClick={() => mesajaGit(m.yanit!.id)}>
                          <I n="reply" s={12} />
                          <b style={{ color: alintiUye.renk }}>{alintiUye.ad}</b>
                          <span>{m.yanit.metin || 'Ek / Mesaj'}</span>
                        </button>
                      )}
                      {!birlesik && (botMu
                        ? <div><button type="button" className="mesaj-yazar" style={{ color: '#E0313B' }} onClick={() => setZetaAcik(true)}>ZETA</button><span className="bot-rozet">AI</span><span className="etk" title={`${gunEtiket} ${saat}`}>{mesajZaman}</span></div>
                        : <div><button className="mesaj-yazar" style={{ color: u ? yazarRenk(u) : undefined }} onClick={() => u && setKart(u)}>{u?.ad}</button><span className="etk" title={`${gunEtiket} ${saat}`}>{mesajZaman}</span>{m.sabit && <span className="mesaj-sabit" data-ipucu="Sabitlenmiş mesaj"><I n="pin" s={11} /></span>}</div>)}
                      {birlesik && m.sabit && <span className="mesaj-sabit" data-ipucu="Sabitlenmiş mesaj"><I n="pin" s={11} /></span>}
                      {bekliyor && <div className="zaman-serit"><I n="clock-send" s={13} /> {tr.goreli(m.zamanli!.slice(0, 10))} {m.zamanli!.slice(11, 16)}'da gönderilecek · sadece sen görüyorsun<button onClick={() => hemenGonder(m)}>Şimdi gönder</button><button onClick={() => iptalEt(m)}>İptal et</button></div>}
                      {duzenleId === m.id ? (
                        <div className="mesaj-duzen">
                          <textarea
                            className="alan"
                            autoFocus
                            rows={Math.min(6, Math.max(1, duzenleMetin.split('\n').length))}
                            value={duzenleMetin}
                            onChange={(e) => setDuzenleMetin(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') { e.preventDefault(); setDuzenleId(null) }
                              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); duzenleKaydet(m) }
                            }}
                          />
                          <div className="mesaj-duzen-alt">
                            <span className="etk">Esc ile iptal · Enter ile kaydet</span>
                            <button type="button" className="btn ince kucuk" onClick={() => setDuzenleId(null)}>Vazgeç</button>
                            <button type="button" className="btn kucuk" disabled={!duzenleMetin.trim() && !m.ek} onClick={() => duzenleKaydet(m)}>Kaydet</button>
                          </div>
                        </div>
                      ) : m.hosGeldin ? <HosGeldinKarti id={m.hosGeldin} kisiTik={setKart} /> : m.kuralGuncelleme ? (
                        <KuralGuncellemeKarti ozet={m.kuralGuncelleme} karsilastirAc={() => setKuralModal(m.kuralGuncelleme!)} />
                      ) : m.metin && (
                        <div className="metin" translate="no">
                          <EtiketliMetin metin={m.metin} uyeler={veri.uyeler} kisiTik={setKart} emojiler={emojiler} />
                          {m.duzenlendi && <span className="mesaj-duzenlendi"> (düzenlendi)</span>}
                        </div>
                      )}
                      {m.ek && <div style={{ marginTop: 5 }}><EkKart e={m.ek} kimden={{ yukleyen: m.yazar, tarih: m.zaman.slice(0, 10), saat: m.zaman.slice(11, 16) }} /></div>}
                      {m.anket && <AnketKart m={m as Mesaj & { anket: NonNullable<Mesaj['anket']> }} />}
                      {m.ses && <SesKart sure={m.ses} veri={m.sesVeri} dalga={m.sesDalga} />}
                      {m.dogumGunu && <DogumKarti id={m.dogumGunu} tepki={m.tepki ?? 0} kisiTik={setKart} />}
                      {!m.dogumGunu && <Tepkiler m={m} emojiler={emojiler} ekle={(x, y) => setSecici({ id: m.id, x: x + 360, y })} />}
                    </div>
                    {!bekliyor && duzenleId !== m.id && <MesajArac m={m} emojiler={emojiler} secici={(x, y) => setSecici({ id: m.id, x, y })} menu={(x, y) => setMenu({ m, x, y })} duzenle={duzenlenebilir(m) ? () => duzenleAc(m) : undefined} yanitla={kanalIzin(k, ben, 'yaz') ? () => yanitBasla(m) : undefined} />}
                  </div>
                </div>
              )
            })}
            <div ref={alt} />
          </div>
          <div className="kanal-yazma-sar">
            {zetaYaziyor.includes(kanalId) && (
              <div className="yanit-cubuk" style={{ borderLeftColor: '#E0313B' }}>
                <span className="av bot-av" style={{ width: 18, height: 18 }}><img src="/zeta-logo.webp" alt="ZETA" /></span>
                <span><b>ZETA</b> #{k.ad} kanalı için yanıt hazırlıyor…</span>
              </div>
            )}
            {yanit && (
              <div className="yanit-cubuk">
                <I n="reply" s={13} c="var(--ton)" />
                <span><b>{yanit.yazar === 'alfaeta' ? 'ZETA' : (s.uye(yanit.yazar)?.ad ?? 'Üye')}</b> mesajına yanıt veriliyor: <em>{yanitOzet(yanit) || 'Mesaj'}</em></span>
                <button type="button" className="ikon-btn" style={{ width: 22, height: 22, marginLeft: 'auto' }} aria-label="Yanıtı iptal et" onClick={() => setYanit(null)}><I n="x" s={12} /></button>
              </div>
            )}
            {ek && <div style={{ marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}><EkKart e={ek} /><button className="ikon-btn" style={{ width: 22, height: 22 }} onClick={() => setEk(undefined)}><I n="x" s={12} /></button></div>}
            {!kanalIzin(k, ben, 'yaz') ? <div className="yazma kilitli"><I n="lock" s={15} /><span className="etk" style={{ flex: 1, padding: '9px 0' }}>Bu kanala mesaj gönderme iznin yok, sadece okuyabilirsin.</span></div> : <div className="yazma">
              {kayit ? <SesKayit iptal={() => setKayit(false)} bitti={(sure, sesVeri, sesDalga) => { ekle({ ses: sure, sesVeri, sesDalga }); setKayit(false) }} /> : <>
                <ArtiMenu kanalId={kanalId} metin={metin} setMetin={setMetin} setEk={setEk} sesBasla={() => setKayit(true)} />
                <EtiketGirdi deger={metin} degis={setMetin} gonder={gonder} uyeler={uyeler} emojiler={emojiler} girdiRef={girdi} yer={`#${k.ad} kanalına yaz · @ ile etiketle`} />
                <button className="ikon-btn" data-ipucu="Emoji" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setSecici({ id: 'yaz', x: r.right, y: r.top }) }}><I n="smile-plus" s={18} /></button>
                <button className="ikon-btn" data-ipucu="Gönder" onClick={gonder} style={{ color: metin.trim() || ek ? 'var(--ton-yazi)' : undefined }}><I n="send" s={17} /></button>
              </>}
            </div>}
          </div>
        </div>
        {uyeAcik && <div className="uye-ortu" onClick={() => setUyeAcik(false)} />}
        {uyeAcik && <div className="uye-panel">
          <div className="uye-panel-ust">
            <span>Üyeler ({uyeler.length})</span>
            <button type="button" className="ikon-btn" aria-label="Kapat" onClick={() => setUyeAcik(false)}><I n="x" s={16} /></button>
          </div>
          {gruplar.map(([b, r, e, l]) => grup(b, r, e, l))}
        </div>}
        {pop && uyeAcik && <ProfilPopover u={pop.u} y={pop.y} kapat={() => setPop(null)} tamKart={setKart} />}
      </div>
      {kart && <UyeKarti u={kart} kapat={() => setKart(null)} />}
      {zetaAcik && <ZetaKarti kapat={() => setZetaAcik(false)} />}
      {kuralModal && <KuralKarsilastirmaModal ozet={kuralModal} kapat={() => setKuralModal(null)} />}
      {menu && <MesajMenu m={menu.m} x={menu.x} y={menu.y} kapat={() => setMenu(null)} secici={() => setSecici({ id: menu.m.id, x: menu.x + 360, y: menu.y })} duzenle={duzenlenebilir(menu.m) ? () => duzenleAc(menu.m) : undefined} yanitla={kanalIzin(k, ben, 'yaz') ? () => yanitBasla(menu.m) : undefined} />}
      {secici && <SeciciKatman x={secici.x} y={secici.y} emojiler={emojiler} kapat={() => setSecici(null)} sec={(e) => {
        if (secici.id === 'yaz') { const ek2 = e.startsWith(':') ? `${e} ` : e; setMetin((x) => x + (x && !x.endsWith(' ') && e.startsWith(':') ? ' ' : '') + ek2); setTimeout(() => girdi.current?.focus(), 0) } else tepki(secici.id, e)
      }} />}
    </>
  )
}

function BotAv() {
  return <span className="av bot-av" style={{ width: 36, height: 36 }}><img src="/zeta-logo.webp" alt="ZETA" /></span>
}

function ZetaKarti({ kapat }: { kapat: () => void }) {
  const s = useS()
  const [fotoBuyuk, setFotoBuyuk] = useState(false)
  useEffect(() => {
    if (!fotoBuyuk) return
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setFotoBuyuk(false) } }
    addEventListener('keydown', f, true)
    return () => removeEventListener('keydown', f, true)
  }, [fotoBuyuk])
  return (
    <>
      <Pencere kapat={kapat} genislik={460} style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ height: 150, background: 'radial-gradient(circle at 22% 30%, #E0313B 0%, #6A1018 46%, #131317 100%)', position: 'relative' }}>
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 35%, rgba(0,0,0,.45) 100%)' }} />
        </div>
        <div style={{ padding: '0 22px 22px', marginTop: -34, position: 'relative' }}>
          <button
            type="button"
            title="Fotoğrafı büyüt"
            aria-label="ZETA logosunu büyüt"
            onClick={() => setFotoBuyuk(true)}
            style={{ border: '4px solid var(--panel)', borderRadius: '50%', display: 'inline-flex', padding: 0, background: '#141418', cursor: 'pointer', overflow: 'hidden', width: 72, height: 72 }}
          >
            <img src="/zeta-logo.webp" alt="ZETA" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0 2px' }}>
            <h2 style={{ margin: 0 }}>ZETA</h2>
            <span className="bot-rozet" style={{ marginLeft: 0 }}>AI</span>
          </div>
          <div className="etk" style={{ fontSize: 13, marginBottom: 12 }}>Alfa Eta Elektrikli Araç Takımı AI Asistanı</div>
          <div style={{ marginBottom: 14, fontSize: 13.5, lineHeight: 1.5 }}>
            Gebze Teknik Üniversitesi Alfa Eta Elektrikli Araç Takımı'nın yapay zeka asistanı. Yeni üyeleri karşılar, hatırlatmalar ve takım içi otomasyonlarda ekibe destek olur.
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
            <i style={{ width: 9, height: 9, borderRadius: 9, background: '#2E9E5B' }} />Çevrimiçi<span className="etk">· 7/24 atölyede</span>
            <button type="button" className="btn kucuk" style={{ marginLeft: 'auto' }} onClick={() => { kapat(); s.katmanAc('zeta') }}>
              <I n="message-square" s={13} /> ZETA'ya sor
            </button>
          </div>
        </div>
      </Pencere>
      {fotoBuyuk && (
        <div
          onClick={() => setFotoBuyuk(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 400, background: 'rgba(0,0,0,.82)', display: 'grid', placeItems: 'center', padding: 24, cursor: 'zoom-out' }}
        >
          <img
            src="/zeta-logo.webp"
            alt="ZETA"
            onClick={(e) => e.stopPropagation()}
            style={{ width: 'min(420px, 84vw)', height: 'min(420px, 84vw)', objectFit: 'contain', borderRadius: 16, boxShadow: '0 24px 80px rgba(0,0,0,.6)', cursor: 'default' }}
          />
        </div>
      )}
    </>
  )
}

// ZETA'nın yeni üye karşılama kartı (#genel kanalında)
function HosGeldinKarti({ id, kisiTik }: { id: string; kisiTik: (u: Uye) => void }) {
  const s = useS()
  const u = s.uye(id)
  if (!u) return <div className="metin">🏎️💨 Yeni bir takım arkadaşımız atölyeye giriş yaptı! Alfa Eta&apos;ya hoş geldin! ⚡</div>
  const b = u.birim === 'genel' ? null : birim(u.birim)
  return (
    <div className="zeta-hg-kart">
      <button type="button" className="zeta-hg-av" onClick={() => kisiTik(u)}><Av u={u} s={44} /></button>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontSize: 14, lineHeight: 1.45 }}>
          <span style={{ marginRight: 6 }}>🏎️💨</span>
          <button type="button" className="mesaj-yazar" style={{ color: yazarRenk(u), marginRight: 4 }} onClick={() => kisiTik(u)}>{u.ad}</button>
          atölyeye giriş yaptı! Alfa Eta&apos;ya hoş geldin! ⚡
        </div>
        {b && <div style={{ marginTop: 4 }}><Rozet c={b.renk}><I n={b.ikon} s={11} /> {b.kisa}</Rozet></div>}
      </div>
    </div>
  )
}

// ZETA'nın doğum günü kartı (genel kanalda, o gün sabah 09.00'da)
function DogumKarti({ id, tepki, kisiTik }: { id: string; tepki: number; kisiTik: (u: Uye) => void }) {
  const s = useS()
  const u = s.uye(id)
  const [kutladim, setKutladim] = useState(false)
  if (!u) return null
  const ilk = u.ad.split(' ')[0]
  const alt = [u.birim === 'genel' ? 'Genel' : birim(u.birim).kisa, ...u.etiketler.slice(0, 1)].join(' · ')
  return (
    <div className="dogum-kart">
      <div className="dogum-gorsel"><img src="/dogumgunu.webp" alt="" /></div>
      <div className="dogum-alt">
        <button className="dogum-av" onClick={() => kisiTik(u)}><Av u={u} s={58} /></button>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="dogum-baslik">İyi ki doğdun, {ilk}! 🎉</div>
          <div className="etk">{alt}</div>
        </div>
        <button className={`btn ${kutladim ? '' : 'ince'}`} onClick={() => { setKutladim(!kutladim); if (!kutladim) s.tost(`${ilk} için doğum günü kutlaması gönderildi`) }}>
          <I n="party-popper" s={14} /> Kutla <span style={{ opacity: 0.75 }}>{tepki + (kutladim ? 1 : 0)}</span>
        </button>
      </div>
    </div>
  )
}

// Kanal başlığındaki araçlar (Discord gibi): bildirim ayarı, sabitlenmiş mesajlar, üye listesi, kanalda ara
export function mesajaGit(id: string) {
  const el = document.getElementById(`m-${id}`)
  if (!el) return
  el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  el.classList.remove('parla'); void el.offsetWidth; el.classList.add('parla')
}
function KanalAraclari({ kanalId, kanalAd, mesajlar, uyeAcik, uyeDegis }: { kanalId: string; kanalAd: string; mesajlar: Mesaj[]; uyeAcik: boolean; uyeDegis: () => void }) {
  const s = useS()
  const [acik, setAcik] = useState<'' | 'bildirim' | 'sabit' | 'ara'>('')
  const kt = useKanalTercih()
  const [q, setQ] = useState('')
  const kutu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!acik) return
    const f = (e: MouseEvent) => { if (!kutu.current?.contains(e.target as Node)) setAcik('') }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAcik('') }
    document.addEventListener('mousedown', f); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', esc) }
  }, [acik])
  const ayar = kt.tercih(kanalId)
  const sessiz = sessizMi(ayar)
  const sabitler = mesajlar.filter((m) => m.sabit).reverse()
  const sonuc = q.trim().length < 2 ? [] : mesajlar.filter((m) => m.metin.toLocaleLowerCase('tr').includes(q.trim().toLocaleLowerCase('tr'))).reverse()
  const sabitKaldir = (id: string) => s.guncelle((v) => ({ ...v, mesajlar: v.mesajlar.map((m) => (m.id === id ? { ...m, sabit: false } : m)) }))
  const vurgula = (t: string) => {
    const a = q.trim()
    if (acik !== 'ara' || a.length < 2) return t
    const i = t.toLocaleLowerCase('tr').indexOf(a.toLocaleLowerCase('tr'))
    return i < 0 ? t : <>{t.slice(0, i)}<mark className="arac-mark">{t.slice(i, i + a.length)}</mark>{t.slice(i + a.length)}</>
  }
  const satir = (m: Mesaj, sag?: ReactNode) => {
    const u = s.uye(m.yazar)
    return (
      <div key={m.id} className="arac-mesaj" onClick={() => { setAcik(''); mesajaGit(m.id) }}>
        {m.yazar === 'alfaeta' || m.hosGeldin ? <BotAv /> : <Av u={u} s={30} />}
        <div style={{ minWidth: 0, flex: 1 }}>
          <div><b style={{ color: m.yazar === 'alfaeta' || m.hosGeldin ? '#E0313B' : yazarRenk(u), fontSize: 13 }}>{m.yazar === 'alfaeta' || m.hosGeldin ? 'ZETA' : u?.ad}</b><span className="etk" style={{ marginLeft: 6, fontSize: 11.5 }}>{m.zaman.slice(8, 10)}.{m.zaman.slice(5, 7)} {m.zaman.slice(11, 16)}</span></div>
          <div className="arac-metin">{m.metin ? vurgula(m.metin) : m.ek ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><I n="paperclip" s={12} /> {m.ek.ad}</span> : ''}</div>
        </div>
        {sag}
      </div>
    )
  }
  const BIL: [BildirimSecim, string, string][] = [
    ['hepsi', 'Tüm mesajlar', 'Kanala yazılan her mesajda bildirim gelir'],
    ['etiket', 'Sadece @etiketler', 'Seni, rolünü ya da @herkes\'i etiketleyince'],
    ['hic', 'Hiçbiri', 'Bu kanaldan bildirim gelmez'],
  ]
  return (
    <div ref={kutu} className="kanal-arac">
      <button className="ikon-btn" data-ipucu="ZETA'ya sor" aria-label="ZETA AI Asistanı" onClick={() => s.katmanAc('zeta')}>
        <img src="/zeta-logo.webp" alt="ZETA" style={{ width: 20, height: 20, borderRadius: '50%', display: 'block' }} />
      </button>
      <div style={{ position: 'relative' }}>
        <button className={`ikon-btn ${acik === 'bildirim' ? 'secili' : ''}`} data-ipucu={acik ? undefined : 'Bildirim ayarları'} onClick={() => setAcik(acik === 'bildirim' ? '' : 'bildirim')}>
          <I n={sessiz || ayar.secim === 'hic' ? 'bell-off' : 'bell'} s={19} />
        </button>
        {acik === 'bildirim' && (
          <div className="acilir arac-pop" style={{ width: 290 }}>
            <div className="arac-baslik">#{kanalAd} bildirimleri</div>
            <button className="oge" onClick={() => kt.ayarla(kanalId, { sessizBitis: sessiz ? undefined : -1 })}>
              <I n="bell-off" s={16} /><div style={{ flex: 1, textAlign: 'left' }}><div>Kanalı sessize al</div><div className="etk" style={{ fontSize: 11.5 }}>{sessiz ? sessizYazi(ayar) : 'Okunmamış işareti de görünmez'}</div></div>
              <span className={`anahtar ${sessiz ? 'acik' : ''}`}><i /></span>
            </button>
            <div className="arac-ayrac" />
            {BIL.map(([id, ad, acik2]) => (
              <button key={id} className="oge" style={{ opacity: sessiz ? 0.45 : 1 }} disabled={sessiz} onClick={() => kt.ayarla(kanalId, { secim: id })}>
                <span className={`radyo ${ayar.secim === id ? 'secili' : ''}`} />
                <div style={{ flex: 1, textAlign: 'left' }}><div>{ad}</div><div className="etk" style={{ fontSize: 11.5 }}>{acik2}</div></div>
              </button>
            ))}
          </div>
        )}
      </div>
      <div style={{ position: 'relative' }}>
        <button className={`ikon-btn ${acik === 'sabit' ? 'secili' : ''}`} data-ipucu={acik ? undefined : 'Sabitlenmiş mesajlar'} onClick={() => setAcik(acik === 'sabit' ? '' : 'sabit')}>
          <I n="pin" s={19} />{sabitler.length > 0 && <span className="arac-nokta" />}
        </button>
        {acik === 'sabit' && (
          <div className="acilir arac-pop" style={{ width: 380 }}>
            <div className="arac-baslik"><I n="pin" s={14} /> Sabitlenmiş mesajlar <span className="etk" style={{ marginLeft: 'auto', fontWeight: 500 }}>{sabitler.length}</span></div>
            {sabitler.length === 0
              ? <div className="bos" style={{ padding: '22px 10px' }}>Bu kanalda sabitlenmiş mesaj yok.<br />Kaptanlar mesaja sağ tıklayıp sabitleyebilir.</div>
              : sabitler.map((m) => satir(m, s.kaptan && <button className="ikon-btn" style={{ width: 26, height: 26 }} title="Sabitlemeyi kaldır" onClick={(e) => { e.stopPropagation(); sabitKaldir(m.id); s.tost('Sabitleme kaldırıldı') }}><I n="x" s={13} /></button>))}
          </div>
        )}
      </div>
      <button className={`ikon-btn ${uyeAcik ? 'aktif' : ''}`} data-ipucu={uyeAcik ? 'Üye listesini gizle' : 'Üye listesini göster'} onClick={uyeDegis}><I n="users" s={19} /></button>
      <div style={{ position: 'relative' }}>
        <div className={`arac-ara ${q ? 'dolu' : ''}`}>
          <input value={q} placeholder={`#${kanalAd} içinde ara`} onChange={(e) => { setQ(e.target.value); setAcik('ara') }} onFocus={() => q && setAcik('ara')} />
          {q ? <button onClick={() => { setQ(''); setAcik('') }}><I n="x" s={14} /></button> : <I n="search" s={15} />}
        </div>
        {acik === 'ara' && q.trim().length >= 2 && (
          <div className="acilir arac-pop" style={{ width: 380, right: 0 }}>
            <div className="arac-baslik">{sonuc.length ? `${sonuc.length} sonuç` : 'Sonuç yok'}</div>
            {sonuc.slice(0, 8).map((m) => satir(m))}
          </div>
        )}
      </div>
    </div>
  )
}
