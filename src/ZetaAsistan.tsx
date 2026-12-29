// ZETA Takım AI Asistanı — Ana sayfayı daraltarak yanına oturan, sürüklenerek yeniden boyutlandırılabilen panel.
import { useEffect, useRef, useState } from 'react'
import { useS } from './store'
import { ONLINE, sb } from './online'
import { disAc, I } from './ui'
import { yeniId } from './hesap'
import { zetaOyla, zetaPrAc, zetaSor, zetaSoruAl, type ZetaEk, type ZetaKaynak, type ZetaMesaj, type ZetaMod, type ZetaNeden, type ZetaOy, type ZetaSeviye } from './zeta'
import ZetaKayitKart, { gorevKonum, kayitTurleri } from './ZetaKayit'
import { dosyaMetinCikar, ekMetniSec, fotoDosyasi, fotoKucult, otoBoyut, zetaDosyaFiltrele, ZetaDusunuyor, ZetaKopyalaBtn, ZetaMetin } from './ZetaMetin'
import { siraliSohbetler, ZetaSohbetListe, type ZetaSohbetKayit } from './ZetaSohbetListe'

const KOMUTLAR: { ad: string; soru: string; mod: ZetaMod }[] = [
  { ad: 'Eksik ve alınacak malzemeler', soru: 'Eksik, biten veya alınacak malzemeler hangileri?', mod: 'malzeme' },
  { ad: 'Bu haftaki çalışmalar ve görevlerim', soru: 'Yaklaşan takım çalışmalarını ve bekleyen görevlerimi özetle', mod: 'genel' },
  { ad: 'Açık arızaları ve testleri özetle', soru: 'Açık arıza kayıtlarını ve son testleri özetle', mod: 'genel' },
  { ad: 'TTR ilerleyişini kontrol et', soru: 'TTR\'de geciken veya bekleyen bölümler hangileri?', mod: 'genel' },
  { ad: 'Bu haftaki raporları özetle', soru: 'Son haftalık raporları kısaca özetle', mod: 'genel' },
]

const NEDENLER: [ZetaNeden, string][] = [['yanlis', 'Yanlış bilgi'], ['eksik', 'Eksik cevap'], ['bulamadi', 'Kaydı bulamadı'], ['anlamadi', 'Soruyu anlamadı']]
const KAYNAK_IKON: Record<ZetaKaynak['tur'], string> = { test: 'flask', ttr: 'file-check', rapor: 'file-text', gorev: 'list-checks', etkinlik: 'calendar', duyuru: 'megaphone', dosya: 'folder', malzeme: 'package', kural: 'scroll-text', repo: 'git-branch' }

const OTURUM_ONEK = 'alfaeta-zeta-gecmis'
const GENISLIK_ANAHTAR = 'alfaeta-zeta-genislik'
const SEVIYE_ANAHTAR = 'alfaeta-zeta-seviye'
const KOTA_ANAHTAR = 'alfaeta-zeta-kota'
const VARSAYILAN_GENISLIK = 400
const MIN_GENISLIK = 310

const SEVIYELER: { id: ZetaSeviye; ad: string; aciklama: string }[] = [
  { id: 'hizli', ad: 'Hızlı', aciklama: 'Flash-Lite · Günlük hızlı sorular' },
  { id: 'dengeli', ad: 'Dengeli', aciklama: 'Flash · Teknik analiz ve kod' },
  { id: 'pro', ad: 'Derin', aciklama: 'En güçlü ücretsiz Flash · Uzun düşünür' },
]

function modelEtiket(m?: string | null): string {
  if (!m) return 'Gemini Flash-Lite'
  const g = m.match(/gemini-(\d+(?:\.\d+)?)-(flash-lite|flash|pro)/i)
  if (g) return `Gemini ${g[1]} ${g[2].toLowerCase() === 'flash-lite' ? 'Flash-Lite' : g[2].toLowerCase() === 'flash' ? 'Flash' : 'Pro'}`
  if (/llama-3\.3-70b/i.test(m)) return 'Llama 3.3 70B'
  return m
}

function bugunAnahtar(): string {
  return new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10)
}

function kotaOku(): { kalan?: number; limit?: number; model?: string } {
  try {
    const ham = localStorage.getItem(KOTA_ANAHTAR)
    if (!ham) return {}
    const d = JSON.parse(ham) as { gun?: string; kalan?: number; limit?: number; model?: string }
    if (d.gun !== bugunAnahtar()) return {}
    return { kalan: d.kalan, limit: d.limit, model: d.model }
  } catch { return {} }
}

/** Sunucuda olduğu bilinen sohbetler: yereldeki bir sohbet burada olup sunucudan gelmiyorsa başka cihazda silinmiştir */
const buluttaAnahtar = (anahtar: string) => `${anahtar}:bulutta`
function buluttakiler(anahtar: string): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(buluttaAnahtar(anahtar)) || '[]') as string[]) } catch { return new Set() }
}
function buluttaYaz(anahtar: string, idler: Set<string>) {
  try { localStorage.setItem(buluttaAnahtar(anahtar), JSON.stringify([...idler].slice(-200))) } catch { /* */ }
}

function sohbetleriOku(anahtar: string): ZetaSohbetKayit[] {
  try {
    const ham = localStorage.getItem(anahtar)
    if (!ham) return []
    const d = JSON.parse(ham) as ZetaSohbetKayit[]
    return Array.isArray(d) ? d : []
  } catch { return [] }
}

export default function ZetaAsistan({ kapat, zoom = 1 }: { kapat: () => void; zoom?: number }) {
  const s = useS()
  const { veri, ben, ayar } = s
  const oturumAnahtar = `${OTURUM_ONEK}:${ben?.id ?? 'demo'}`
  const [soru, setSoru] = useState('')
  useEffect(() => {
    const al = () => { const q = zetaSoruAl(); if (q) setSoru(q) }
    al()
    window.addEventListener('alfaeta-zeta-soru', al)
    return () => window.removeEventListener('alfaeta-zeta-soru', al)
  }, [])
  /** Cevabı beklenen sohbetin kimliği (kişi beklerken başka sohbete geçebilir) */
  const [bekleyenId, setBekleyenId] = useState<string | null>(null)
  const yukleniyor = bekleyenId !== null
  const [prYukleniyor, setPrYukleniyor] = useState<number | null>(null)
  const basKota = kotaOku()
  const [kalan, setKalan] = useState<number | undefined>(basKota.kalan)
  const [limit, setLimit] = useState<number | undefined>(basKota.limit ?? 20)
  const [aktifModel, setAktifModel] = useState<string | undefined>(basKota.model)
  const [seviye, setSeviye] = useState<ZetaSeviye>(() => {
    const k = localStorage.getItem(SEVIYE_ANAHTAR)
    return k === 'pro' || k === 'dengeli' ? k : 'hizli'
  })
  useEffect(() => {
    const dinle = () => {
      const k = localStorage.getItem(SEVIYE_ANAHTAR)
      setSeviye(k === 'pro' || k === 'dengeli' ? k : 'hizli')
    }
    window.addEventListener('alfaeta-zeta-seviye-esitle', dinle)
    return () => window.removeEventListener('alfaeta-zeta-seviye-esitle', dinle)
  }, [])
  const [modelMenuAcik, setModelMenuAcik] = useState(false)
  const [kotaAcik, setKotaAcik] = useState(false)
  const [kaynak, setKaynak] = useState<'ai' | 'yerel' | null>(null)
  const [surukle, setSurukle] = useState(false)
  const [gecmisAcik, setGecmisAcik] = useState(false)
  const [atacAcik, setAtacAcik] = useState(false)
  const [ekler, setEkler] = useState<{ id: string; ad: string; metin: string; okunuyor: boolean; resim?: string; foto?: boolean }[]>([])
  const [genislik, setGenislik] = useState<number>(() => {
    const kayitli = Number(localStorage.getItem(GENISLIK_ANAHTAR))
    return Number.isFinite(kayitli) && kayitli >= MIN_GENISLIK ? kayitli : VARSAYILAN_GENISLIK
  })
  const [sohbetler, setSohbetler] = useState<ZetaSohbetKayit[]>(() => sohbetleriOku(oturumAnahtar))
  const [aktifId, setAktifId] = useState<string | null>(() => siraliSohbetler(sohbetleriOku(oturumAnahtar))[0]?.id ?? null)
  const [bulutAktif, setBulutAktif] = useState(false)
  const bulutRef = useRef(false)
  // Cevap beklerken yapılan değişiklikler kaybolmasın: her yazma en güncel liste üzerinden yapılır
  const sohbetlerRef = useRef(sohbetler)
  const degisenler = useRef(new Set<string>())   // sunucuya henüz yazılmamış sohbetler
  const sonIstek = useRef<{ sohbet: string; mod: ZetaMod; ekler: ZetaEk[] } | null>(null)
  const mesajlar = sohbetler.find((x) => x.id === aktifId)?.mesajlar ?? []
  const [enAltta, setEnAltta] = useState(true)
  const istekNo = useRef(0)
  const govdeRef = useRef<HTMLDivElement>(null)
  const altRef = useRef<HTMLDivElement>(null)
  const girdiRef = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { otoBoyut(girdiRef.current) }, [soru])   // hazır soruyla açılınca kutu büyüsün
  const dosyaRef = useRef<HTMLInputElement>(null)
  const klasorRef = useRef<HTMLInputElement>(null)
  const atacRef = useRef<HTMLDivElement>(null)
  const modelRef = useRef<HTMLDivElement>(null)
  const kotaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      const bekleyen = sessionStorage.getItem('alfaeta-zeta-ilk-soru')
      if (bekleyen) {
        sessionStorage.removeItem('alfaeta-zeta-ilk-soru')
        setSoru(bekleyen)
        setTimeout(() => girdiRef.current?.focus(), 60)
      }
    } catch { /* */ }
    const dinle = (e: Event) => {
      const metin = (e as CustomEvent<string>).detail
      if (typeof metin === 'string' && metin.trim()) {
        try { sessionStorage.removeItem('alfaeta-zeta-ilk-soru') } catch { /* */ }
        setSoru(metin)
        setTimeout(() => girdiRef.current?.focus(), 60)
      }
    }
    window.addEventListener('alfaeta-zeta-soru', dinle)
    return () => window.removeEventListener('alfaeta-zeta-soru', dinle)
  }, [])

  useEffect(() => {
    if (!atacAcik && !modelMenuAcik && !kotaAcik) return
    const f = (e: MouseEvent) => {
      const t = e.target as Node
      if (atacAcik && atacRef.current && !atacRef.current.contains(t)) setAtacAcik(false)
      if (modelMenuAcik && modelRef.current && !modelRef.current.contains(t)) setModelMenuAcik(false)
      if (kotaAcik && kotaRef.current && !kotaRef.current.contains(t)) setKotaAcik(false)
    }
    addEventListener('mousedown', f)
    return () => removeEventListener('mousedown', f)
  }, [atacAcik, modelMenuAcik, kotaAcik])

  const kotaGuncelle = (k?: number, l?: number, m?: string) => {
    if (k !== undefined) setKalan(k)
    if (l !== undefined) setLimit(l)
    if (m) setAktifModel(m)
    try {
      const sonK = k ?? kalan
      const sonL = l ?? limit ?? 20
      const sonM = m ?? aktifModel
      localStorage.setItem(KOTA_ANAHTAR, JSON.stringify({ gun: bugunAnahtar(), kalan: sonK, limit: sonL, model: sonM }))
    } catch { /* */ }
  }

  const maksGenislik = () => Math.max(MIN_GENISLIK, Math.min(720, Math.floor((window.innerWidth / zoom) * 0.58)))

  useEffect(() => {
    const pencereDegisti = () => setGenislik((g) => Math.max(MIN_GENISLIK, Math.min(maksGenislik(), g)))
    pencereDegisti()
    addEventListener('resize', pencereDegisti)
    return () => removeEventListener('resize', pencereDegisti)
  }, [zoom]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ONLINE || !sb || !ben?.id) return
    let iptal = false
    void sb.from('zeta_kullanim').select('sayi, son_model').eq('uye_id', ben.id).eq('gun', bugunAnahtar()).maybeSingle().then(({ data, error }) => {
      if (iptal || error || !data) return
      const kullanilan = Number(data.sayi ?? 0)
      const ust = limit ?? 20
      kotaGuncelle(Math.max(0, ust - kullanilan), ust, typeof data.son_model === 'string' && data.son_model.includes('gemini') ? data.son_model : undefined)
    })
    return () => { iptal = true }
  }, [ben?.id, kotaAcik]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ONLINE || !sb || !ben?.id) return
    let iptal = false
    void sb.from('zeta_sohbetler').select('id, veri').order('guncelleme', { ascending: false }).limit(30).then(({ data, error }) => {
      if (iptal || error || !data) return
      bulutRef.current = true
      setBulutAktif(true)
      const bulut = data.map((r) => r.veri as ZetaSohbetKayit).filter((x) => x && x.id)
      const bulutId = new Set(bulut.map((x) => x.id)), bilinen = buluttakiler(oturumAnahtar)
      const yerel = sohbetlerRef.current
      // Bu cihazda henüz gönderilmemiş sohbetler korunur ve buluta aktarılır; başka cihazda silinenler düşer
      const yalnizYerel = yerel.filter((x) => !bulutId.has(x.id) && (degisenler.current.has(x.id) || !bilinen.has(x.id)))
      const birlesik = [...yalnizYerel, ...bulut.map((x) => (degisenler.current.has(x.id) ? yerel.find((y) => y.id === x.id) ?? x : x))]
      yalnizYerel.forEach((x) => degisenler.current.add(x.id))
      buluttaYaz(oturumAnahtar, new Set([...bilinen, ...bulutId]))
      yerelYaz(birlesik)
      setAktifId((mevcut) => (!mevcut || birlesik.some((x) => x.id === mevcut) ? mevcut ?? siraliSohbetler(birlesik)[0]?.id ?? null : null))
      void bulutaGonder()
    })
    return () => { iptal = true }
  }, [ben?.id, oturumAnahtar]) // eslint-disable-line react-hooks/exhaustive-deps

  const yerelYaz = (liste: ZetaSohbetKayit[]) => {
    sohbetlerRef.current = liste
    setSohbetler(liste)
    try { localStorage.setItem(oturumAnahtar, JSON.stringify(siraliSohbetler(liste).slice(0, 20))) } catch { /* */ }
  }
  /** Değişen sohbetleri sunucuya yazar; başarısız olanlar işaretli kalır ve bir sonraki değişiklikte yeniden denenir */
  const bulutaGonder = async () => {
    if (!sb || !ben?.id || !bulutRef.current || !degisenler.current.size) return
    const gidecek = sohbetlerRef.current.filter((x) => degisenler.current.has(x.id))
    degisenler.current.clear()
    if (!gidecek.length) return
    const simdi = new Date().toISOString()
    const { error } = await sb.from('zeta_sohbetler').upsert(gidecek.map((x) => ({ id: x.id, uye_id: ben.id, veri: x, guncelleme: simdi })))
    if (error) { gidecek.forEach((x) => degisenler.current.add(x.id)); return }
    buluttaYaz(oturumAnahtar, new Set([...buluttakiler(oturumAnahtar), ...gidecek.map((x) => x.id)]))
  }
  const sohbetDegistir = (f: (liste: ZetaSohbetKayit[]) => ZetaSohbetKayit[]) => {
    const once = new Map(sohbetlerRef.current.map((x) => [x.id, x]))
    const yeni = f(sohbetlerRef.current)
    yeni.forEach((x) => { if (once.get(x.id) !== x) degisenler.current.add(x.id) })
    yerelYaz(yeni)
    void bulutaGonder()
  }
  const mesajlariDegistir = (id: string, f: (m: ZetaMesaj[]) => ZetaMesaj[]) =>
    sohbetDegistir((l) => l.map((x) => (x.id === id ? { ...x, mesajlar: f(x.mesajlar) } : x)))

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('.ortu')) kapat()
    }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [kapat])

  const boyutSurukle = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    const basX = e.clientX
    const basG = genislik
    const ters = ayar.yan === 'sag'
    let son = basG
    setSurukle(true)
    const oncekiImlec = document.body.style.cursor
    const oncekiSecim = document.body.style.userSelect
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    const hareket = (ev: PointerEvent) => {
      const fark = (ters ? ev.clientX - basX : basX - ev.clientX) / zoom
      son = Math.round(Math.max(MIN_GENISLIK, Math.min(maksGenislik(), basG + fark)))
      setGenislik(son)
    }
    const bitir = () => {
      setSurukle(false)
      document.body.style.cursor = oncekiImlec
      document.body.style.userSelect = oncekiSecim
      try { localStorage.setItem(GENISLIK_ANAHTAR, String(son)) } catch { /* */ }
      removeEventListener('pointermove', hareket)
      removeEventListener('pointerup', bitir)
      removeEventListener('pointercancel', bitir)
    }
    addEventListener('pointermove', hareket)
    addEventListener('pointerup', bitir)
    addEventListener('pointercancel', bitir)
  }

  useEffect(() => {
    altRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [aktifId, mesajlar.length, yukleniyor])

  const durdur = () => {
    istekNo.current += 1
    setBekleyenId(null)
  }

  const dosyaSecildi = async (fl: FileList | null) => {
    const { secilen, atlanan } = zetaDosyaFiltrele(fl, 3 - ekler.length)
    if (!secilen.length) { if (atlanan) s.tost('Uygun okunabilir dosya bulunamadı'); return }
    // Fotoğraf hakkı ayrı ve sınırlıdır: soru başına en çok 2
    let yer = 2 - ekler.filter((e) => e.foto).length
    const alinan = secilen.filter((f) => !fotoDosyasi(f) || yer-- > 0)
    const disarida = atlanan + secilen.length - alinan.length
    if (disarida > 0) s.tost(`${disarida} dosya eklenmedi (soru başına en çok 3 dosya, 2 fotoğraf)`)
    const taslak = alinan.map((f, i) => ({ id: `${Date.now()}-${i}`, ad: f.webkitRelativePath || f.name, metin: '', okunuyor: true, foto: fotoDosyasi(f) }))
    setEkler((once) => [...once, ...taslak])
    for (let i = 0; i < alinan.length; i++) {
      const id = taslak[i].id
      if (taslak[i].foto) {
        const resim = await fotoKucult(alinan[i])
        if (!resim) s.tost(`${alinan[i].name} açılamadı. JPG ya da PNG dene.`)
        setEkler((once) => (resim ? once.map((x) => (x.id === id ? { ...x, resim, okunuyor: false } : x)) : once.filter((x) => x.id !== id)))
      } else {
        const metin = await dosyaMetinCikar(alinan[i])
        setEkler((once) => once.map((x) => (x.id === id ? { ...x, metin, okunuyor: false } : x)))
      }
    }
  }

  const gonder = async (metin?: string, ozelMod?: ZetaMod) => {
    const q = (metin ?? soru).trim()
    if ((!q && !ekler.length) || yukleniyor || ekler.some((e) => e.okunuyor)) return
    const sorMetin = q || (ekler.every((e) => e.foto) ? 'Fotoğrafta ne görüyorsun? Bir sorun varsa söyle.' : `Eklediğim ${ekler.map((e) => e.ad).join(', ')} dosyasını incele ve özetle.`)
    const secMod = ozelMod ?? 'genel'
    const simdi = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
    const gonderEkler: ZetaEk[] = ekler.map((e) => (e.resim ? { ad: e.ad, icerik: '', resim: e.resim } : { ad: e.ad, icerik: ekMetniSec(e.metin, sorMetin) }))
    const kullaniciM: ZetaMesaj = {
      rol: 'user',
      metin: sorMetin,
      ...(gonderEkler.length ? { ekAdlar: gonderEkler.map((e) => e.ad) } : {}),
    }
    const mevcut = sohbetlerRef.current.find((x) => x.id === aktifId)
    const hedefId = mevcut?.id ?? `zs-${Date.now().toString(36)}`
    const onceki = mevcut?.mesajlar ?? []
    if (mevcut) {
      sohbetDegistir((l) => l.map((x) => (x.id === hedefId ? { ...x, tarih: simdi, mesajlar: [...x.mesajlar, kullaniciM] } : x)))
    } else {
      const ad = q || ekler.map((e) => e.ad).join(', ')
      sohbetDegistir((l) => [{ id: hedefId, baslik: ad.slice(0, 40) + (ad.length > 40 ? '…' : ''), tarih: simdi, mesajlar: [kullaniciM] }, ...l])
      setAktifId(hedefId)
    }
    setSoru('')
    setEkler([])
    if (girdiRef.current) girdiRef.current.style.height = 'auto'
    await cevapAl(hedefId, sorMetin, secMod, onceki, gonderEkler)
  }

  /** Soruyu ZETA'ya iletir ve cevabı ilgili sohbetin sonuna ekler (sohbet bu arada silindiyse hiçbir şey yazılmaz) */
  const cevapAl = async (sohbetId: string, metin: string, mod: ZetaMod, onceki: ZetaMesaj[], istekEkler: ZetaEk[]) => {
    const no = ++istekNo.current
    sonIstek.current = { sohbet: sohbetId, mod, ekler: istekEkler }
    setBekleyenId(sohbetId)
    try {
      const r = await zetaSor(metin, mod, veri, ben?.birim, onceki, ben?.id, istekEkler, seviye, kayitTurleri(ben))
      if (istekNo.current !== no) return
      setKaynak(r.kaynak)
      if (r.kaynak === 'ai') kotaGuncelle(r.kalan, r.limit, r.model)
      const asistanM: ZetaMesaj = { rol: 'assistant', metin: r.cevap, ...(r.hata ? { hata: true } : {}), ...(r.prOneri ? { prOneri: r.prOneri } : {}), ...(r.kaynaklar?.length ? { kaynaklar: r.kaynaklar } : {}), ...(r.kayitlar?.length ? { kayitlar: r.kayitlar } : {}), ...(r.model ? { model: r.model } : {}), ...(r.yedekModel ? { yedekModel: true } : {}) }
      mesajlariDegistir(sohbetId, (l) => [...l, asistanM])
    } finally {
      if (istekNo.current === no) {
        setBekleyenId(null)
        setTimeout(() => girdiRef.current?.focus(), 40)
      }
    }
  }

  const yenidenUret = async () => {
    if (!aktifId || yukleniyor || mesajlar.length < 2) return
    const sonKullanici = [...mesajlar].reverse().find((m) => m.rol === 'user')
    if (!sonKullanici) return
    const kesilmis = mesajlar[mesajlar.length - 1]?.rol === 'assistant' ? mesajlar.slice(0, -1) : mesajlar
    // Eklerin içeriği kaydedilmez, yalnız bu oturumda hatırlanır
    const istek = sonIstek.current?.sohbet === aktifId ? sonIstek.current : null
    if (sonKullanici.ekAdlar?.length && !istek?.ekler.length) return s.tost('Ekli dosyanın içeriği saklanmaz. Dosyayı yeniden ekleyip sor.')
    mesajlariDegistir(aktifId, () => kesilmis)
    await cevapAl(aktifId, sonKullanici.metin, istek?.mod ?? 'genel', kesilmis.slice(0, -1), istek?.ekler ?? [])
  }

  const prGonder = async (index: number) => {
    const m = mesajlar[index]
    if (!m?.prOneri || !aktifId || prYukleniyor !== null) return
    const sohbetId = aktifId
    setPrYukleniyor(index)
    try {
      const r = await zetaPrAc(m.prOneri)
      if (!r.ok) {
        s.tost(r.hata)
        return
      }
      mesajlariDegistir(sohbetId, (l) => l.map((z) => (z.prOneri === m.prOneri ? { ...z, prSonuc: r.pr } : z)))
      s.tost(`PR #${r.pr.no} açıldı`)
    } finally {
      setPrYukleniyor(null)
    }
  }

  const mesajDegistir = (i: number, p: Partial<ZetaMesaj>) => { if (aktifId) mesajlariDegistir(aktifId, (l) => l.map((z, j) => (j === i ? { ...z, ...p } : z))) }

  const oyla = async (i: number, oy: ZetaOy['oy'], neden?: ZetaNeden) => {
    const m = mesajlar[i], sohbetId = aktifId
    if (!m || !sohbetId) return
    const eski = m.oy, yeni: ZetaOy = { id: eski?.id ?? yeniId('zo'), oy, neden }
    const yaz = (o?: ZetaOy) => mesajlariDegistir(sohbetId, (l) => l.map((z, j) => (j === i ? { ...z, oy: o } : z)))
    yaz(yeni)
    if (!(await zetaOyla(yeni, m.model, m.kaynaklar))) { yaz(eski); s.tost('Değerlendirme kaydedilemedi') }
  }

  /** Telefonda panel ekranı kaplar; açılan kayıt görünsün diye kapanır */
  const kayitAcildi = () => { if (window.innerWidth <= 760) kapat() }

  const kaynakAc = (k: ZetaKaynak) => {
    if (k.url) return void disAc(k.url)
    if (!k.id) return
    kayitAcildi()
    if (k.tur === 'malzeme') { window.location.hash = `malzeme=${k.id}`; return }
    if (k.tur === 'test') s.git({ sayfa: 'test', sekme: k.id })
    else if (k.tur === 'ttr') s.git({ sayfa: 'ttr', sekme: k.id })
    else if (k.tur === 'gorev') s.git(gorevKonum(veri, k.id, ben!, s.kaptan))
    else if (k.tur === 'etkinlik') s.git({ sayfa: 'takvim', sekme: k.id })
    else if (k.tur === 'duyuru') s.git({ sayfa: 'kanal', kanal: 'duyurular' })
    else s.git({ sayfa: k.tur === 'rapor' ? 'raporlar' : 'arsiv' })
  }

  const yeniSohbet = () => {
    setAktifId(null)
    setGecmisAcik(false)
    setSoru('')
    setEkler([])
    girdiRef.current?.focus()
  }

  const sohbetSil = (id: string) => {
    if (bekleyenId === id) durdur()
    const silinen = sohbetlerRef.current.find((x) => x.id === id)
    sohbetDegistir((l) => l.filter((x) => x.id !== id))
    if (aktifId === id) setAktifId(siraliSohbetler(sohbetlerRef.current)[0]?.id ?? null)
    if (ONLINE && sb && ben?.id && bulutRef.current) {
      void sb.from('zeta_sohbetler').delete().eq('id', id).then(({ error }) => {
        if (!error || !silinen) return
        yerelYaz([silinen, ...sohbetlerRef.current])
        s.tost('Sohbet silinemedi, bağlantını kontrol et')
      })
    }
  }

  return (
    <>
      <div
        className={`zeta-ayirici ${surukle ? 'surukleniyor' : ''}`}
        role="separator"
        aria-orientation="vertical"
        aria-label="ZETA panel genişliğini ayarla"
        title="Genişliği ayarlamak için sürükle · sıfırlamak için çift tıkla"
        onPointerDown={boyutSurukle}
        onDoubleClick={() => {
          setGenislik(VARSAYILAN_GENISLIK)
          try { localStorage.setItem(GENISLIK_ANAHTAR, String(VARSAYILAN_GENISLIK)) } catch { /* */ }
        }}
      >
        <span />
      </div>
      <aside className={`zeta-cekmece ${surukle ? 'surukleniyor' : ''}`} style={{ width: genislik }} aria-label="ZETA AI Asistanı">
      <header className="zeta-ust">
        <button
          type="button"
          className={`ikon-btn zeta-ust-btn ${gecmisAcik ? 'aktif' : ''}`}
          data-ipucu="Sohbet geçmişi"
          aria-label="Sohbet geçmişi"
          onClick={() => setGecmisAcik((v) => !v)}
        >
          <I n="menu" s={16} />
        </button>
        <span className="av bot-av" style={{ width: 22, height: 22 }}><img src="/zeta-logo.webp" alt="ZETA" /></span>
        <b style={{ fontSize: 13.5 }}>ZETA</b>
        <span className="bot-rozet" style={{ marginLeft: 0 }}>AI</span>
        <span style={{ flex: 1 }} />
        <button type="button" className="ikon-btn zeta-ust-btn" data-ipucu="Yeni sohbet" aria-label="Yeni sohbet" onClick={yeniSohbet}>
          <I n="square-pen" s={16} />
        </button>
        <button type="button" className="ikon-btn zeta-ust-btn" data-ipucu="Kapat" aria-label="Kapat" onClick={kapat}>
          <I n="x" s={17} />
        </button>
      </header>

      <div className="zeta-orta">
        {gecmisAcik && (
          <div className="zeta-gecmis-katman">
            <div className="zeta-gecmis-bas">
              <b>Sohbet geçmişin</b>
              <span className="etk" style={{ fontSize: 11 }}>{bulutAktif ? 'Sana özel · cihazlar arası' : 'Yalnızca bu cihazda'}</span>
            </div>
            <ZetaSohbetListe
              liste={sohbetler}
              aktifId={aktifId}
              sec={(id) => { setAktifId(id); setGecmisAcik(false) }}
              guncelle={sohbetDegistir}
              sil={sohbetSil}
              bosMetin="Henüz kaydedilmiş sohbet yok."
            />
          </div>
        )}
        <div
          ref={govdeRef}
          className="zeta-govde"
          onScroll={(e) => {
            const el = e.currentTarget
            setEnAltta(el.scrollHeight - el.scrollTop - el.clientHeight < 60)
          }}
        >
        {mesajlar.length === 0 ? (
          <div className="zeta-bos">
            {ben?.ad && <div className="zeta-selam">Merhaba {ben.ad.trim().split(/\s+/).length > 1 ? ben.ad.trim().split(/\s+/).slice(0, -1).join(' ') : ben.ad}!</div>}
            <h3>Sana nasıl yardımcı olabilirim?</h3>
            <div className="zeta-komutlar">
              {KOMUTLAR.map((k) => (
                <button key={k.ad} type="button" className="zeta-komut" onClick={() => void gonder(k.soru, k.mod)}>
                  <span>{k.ad}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="zeta-akis">
            {mesajlar.map((m, i) => (
              <div key={i} className={`zeta-balon ${m.rol}`}>
                {m.rol === 'assistant' && <span className="av bot-av" style={{ width: 22, height: 22, marginTop: 2 }}><img src="/zeta-logo.webp" alt="" /></span>}
                <div className="zeta-balon-ic">
                  {m.ekAdlar && m.ekAdlar.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 6 }}>
                      {m.ekAdlar.map((ad) => (
                        <span key={ad} className="zeta-ek-rozet"><I n="paperclip" s={11} /> {ad}</span>
                      ))}
                    </div>
                  )}
                  {m.rol === 'assistant' ? <ZetaMetin metin={m.metin} /> : m.metin}
                  {m.prOneri && (
                    <div className="zeta-pr-kart">
                      <div className="zeta-pr-ust">
                        <I n="git-pull-request" s={14} c="var(--ton)" />
                        <b>{m.prOneri.dosya}</b>
                      </div>
                      <div style={{ fontSize: 12.5, fontWeight: 600 }}>{m.prOneri.baslik}</div>
                      {m.prOneri.ozet && <div className="etk" style={{ fontSize: 12 }}>{m.prOneri.ozet}</div>}
                      <details className="zeta-pr-detay">
                        <summary>Dosya içeriğini önizle</summary>
                        <pre>{m.prOneri.icerik}</pre>
                      </details>
                      {m.prSonuc ? (
                        <a className="btn kucuk" href={m.prSonuc.url} target="_blank" rel="noreferrer" style={{ alignSelf: 'flex-start', textDecoration: 'none' }}>
                          <I n="external-link" s={12} /> PR #{m.prSonuc.no} açıldı · GitHub'da incele
                        </a>
                      ) : (
                        <button
                          type="button"
                          className="btn kucuk"
                          disabled={prYukleniyor === i}
                          style={{ alignSelf: 'flex-start' }}
                          onClick={() => void prGonder(i)}
                        >
                          <I n="git-pull-request" s={12} /> {prYukleniyor === i ? 'PR açılıyor…' : 'PR Oluştur'}
                        </button>
                      )}
                    </div>
                  )}
                  {m.kayitlar?.map((k, ki) => (
                    <ZetaKayitKart key={`${aktifId}-${i}-${ki}`} k={k} acildi={kayitAcildi} bitti={(sonuc) => mesajDegistir(i, { kayitlar: m.kayitlar!.map((x, xi) => (xi === ki ? { ...x, sonuc } : x)) })} />
                  ))}
                  {!!m.kaynaklar?.length && (
                    <div className="zeta-kaynaklar">
                      <span className="etk">Kaynak</span>
                      {m.kaynaklar.map((k, ki) => <button key={ki} type="button" className="zeta-kaynak" title={k.ad} onClick={() => kaynakAc(k)}><I n={KAYNAK_IKON[k.tur]} s={12} /><span>{k.ad}</span></button>)}
                    </div>
                  )}
                  {m.yedekModel && <div className="etk zeta-model-not">Seçtiğin model şu an dolu, {modelEtiket(m.model)} cevapladı.</div>}
                  {m.rol === 'assistant' && (
                    <div className="zeta-aksiyonlar">
                      <ZetaKopyalaBtn metin={m.metin} />
                      {!m.hata && m.model && (
                        <>
                          <button type="button" className={`zeta-aksiyon-btn ${m.oy?.oy === 'iyi' ? 'secili' : ''}`} aria-label="İyi cevap" aria-pressed={m.oy?.oy === 'iyi'} title="İyi cevap" onClick={() => void oyla(i, 'iyi')}><I n="thumbs-up" s={13} /></button>
                          <button type="button" className={`zeta-aksiyon-btn ${m.oy?.oy === 'kotu' ? 'secili' : ''}`} aria-label="Kötü cevap" aria-pressed={m.oy?.oy === 'kotu'} title="Kötü cevap" onClick={() => void oyla(i, 'kotu')}><I n="thumbs-down" s={13} /></button>
                        </>
                      )}
                      {i === mesajlar.length - 1 && !yukleniyor && (
                        <button type="button" className="zeta-aksiyon-btn" onClick={() => void yenidenUret()}>
                          <I n="rotate" s={12} /> Yeniden üret
                        </button>
                      )}
                    </div>
                  )}
                  {m.oy?.oy === 'kotu' && !m.oy.neden && (
                    <div className="zeta-kaynaklar">
                      <span className="etk">Sorun neydi?</span>
                      {NEDENLER.map(([id, ad]) => <button key={id} type="button" className="zeta-kaynak" onClick={() => void oyla(i, 'kotu', id)}>{ad}</button>)}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {bekleyenId === aktifId && yukleniyor && <ZetaDusunuyor />}
            <div ref={altRef} />
          </div>
        )}
        </div>
      </div>

      <form
        className="zeta-alt"
        style={{ position: 'relative' }}
        onSubmit={(e) => { e.preventDefault(); void gonder() }}
      >
        {!enAltta && !gecmisAcik && mesajlar.length > 0 && (
          <button
            type="button"
            className="zeta-alta-in"
            aria-label="En alta in"
            onClick={() => altRef.current?.scrollIntoView({ behavior: 'smooth' })}
          >
            <I n="chevron-down" s={16} />
          </button>
        )}
        {ekler.length > 0 && (
          <div className="zeta-ekler">
            {ekler.map((ek) => (
              <div key={ek.id} className="zeta-ek-kart">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  {ek.resim ? <img className="zeta-ek-foto" src={ek.resim} alt="" /> : <I n={ek.foto ? 'image' : 'file-text'} s={13} c="var(--ton)" />}
                  <b style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ek.ad}</b>
                  {ek.okunuyor && <span className="etk" style={{ fontSize: 11 }}>Okunuyor…</span>}
                  <button type="button" className="ikon-btn" style={{ width: 20, height: 20, marginLeft: 'auto' }} aria-label="Kaldır" onClick={() => setEkler((o) => o.filter((x) => x.id !== ek.id))}>
                    <I n="x" s={11} />
                  </button>
                </div>
                <div className="etk" style={{ fontSize: 11 }}>{ek.foto ? 'Kaydedilmez. İnsan yüzü görünen fotoğraf ekleme.' : 'Yalnızca bu soru için okunur, Dosya Arşivine kaydedilmez.'}</div>
              </div>
            ))}
          </div>
        )}
        <div className="zeta-kutu">
          <textarea
            ref={girdiRef}
            autoFocus
            rows={1}
            disabled={yukleniyor}
            placeholder="ZETA'ya sor… (malzeme, rapor, test, TTR)"
            value={soru}
            onChange={(e) => { setSoru(e.target.value); otoBoyut(e.currentTarget) }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void gonder() }
            }}
          />
          <div className="zeta-kutu-alt">
            <div ref={atacRef} className="zeta-atac-sar">
              <button
                type="button"
                className="ikon-btn zeta-atac-btn"
                disabled={ekler.length >= 3 || yukleniyor}
                title="Dosya veya klasör ekle (arşive kaydedilmez)"
                aria-label="Dosya veya klasör ekle"
                onClick={() => setAtacAcik((v) => !v)}
              >
                <I n="paperclip" s={16} />
              </button>
              {atacAcik && (
                <div className="zeta-atac-menu" role="menu">
                  <button type="button" role="menuitem" onClick={() => { setAtacAcik(false); dosyaRef.current?.click() }}>
                    <I n="file-text" s={14} /> Dosya…
                  </button>
                  <button type="button" role="menuitem" onClick={() => { setAtacAcik(false); klasorRef.current?.click() }}>
                    <I n="folder" s={14} /> Klasör…
                  </button>
                </div>
              )}
            </div>
            <input
              ref={dosyaRef}
              type="file"
              multiple
              hidden
              accept=".pdf,.kicad_sch,.kicad_pcb,.kicad_pro,.kicad_sym,.md,.txt,.csv,.yaml,.yml,.json,.c,.h,.cpp,.hpp,.py,.ino,.ts,.tsx,.js,.heic,image/*"
              onChange={(e) => { void dosyaSecildi(e.target.files); e.target.value = '' }}
            />
            <input
              ref={klasorRef}
              type="file"
              multiple
              hidden
              {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
              onChange={(e) => { void dosyaSecildi(e.target.files); e.target.value = '' }}
            />
            <div ref={modelRef} className="zeta-atac-sar">
              <button
                type="button"
                className="zeta-model-btn"
                disabled={yukleniyor}
                aria-label="ZETA model seviyesi"
                onClick={() => { setModelMenuAcik((v) => !v); setAtacAcik(false); setKotaAcik(false) }}
              >
                <span>{SEVIYELER.find((x) => x.id === seviye)?.ad ?? 'Hızlı'}</span>
                <I n="chevron-down" s={12} />
              </button>
              {modelMenuAcik && (
                <div className="zeta-model-menu" role="menu">
                  {SEVIYELER.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitem"
                      className={seviye === opt.id ? 'aktif' : ''}
                      onClick={() => {
                        setSeviye(opt.id)
                        try { localStorage.setItem(SEVIYE_ANAHTAR, opt.id) } catch { /* */ }
                        window.dispatchEvent(new Event('alfaeta-tercih-degisti'))
                        setModelMenuAcik(false)
                      }}
                    >
                      <div className="zeta-model-ad">
                        <b>{opt.ad}</b>
                        {seviye === opt.id && <I n="check" s={13} c="var(--ton)" />}
                      </div>
                      <span>{opt.aciklama}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <span style={{ flex: 1 }} />
            {kaynak === 'yerel' ? (
              <span className="etk" style={{ fontSize: 11 }}>Yerel arama</span>
            ) : (() => {
              const ust = limit ?? 20
              const kullanilan = kalan !== undefined ? Math.max(0, ust - kalan) : 0
              const yuzde = Math.min(100, Math.round((kullanilan / Math.max(1, ust)) * 100))
              const renk = yuzde >= 90 ? '#E5484D' : yuzde >= 70 ? '#E07B39' : '#2E9E5B'
              const cevre = 2 * Math.PI * 7
              const bosluk = cevre * (1 - yuzde / 100)
              return (
                <div ref={kotaRef} className="zeta-atac-sar">
                  <button
                    type="button"
                    className="ikon-btn zeta-kota-btn"
                    title={`Günlük kullanım: %${yuzde} (${kullanilan}/${ust})`}
                    aria-label="ZETA kullanım limitleri"
                    onClick={() => { setKotaAcik((v) => !v); setAtacAcik(false); setModelMenuAcik(false) }}
                  >
                    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                      <circle cx="9" cy="9" r="7" fill="none" stroke="var(--cizgi)" strokeWidth="2.2" />
                      <circle
                        cx="9"
                        cy="9"
                        r="7"
                        fill="none"
                        stroke={renk}
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeDasharray={cevre}
                        strokeDashoffset={bosluk}
                        transform="rotate(-90 9 9)"
                      />
                    </svg>
                  </button>
                  {kotaAcik && (
                    <div className="zeta-kota-kart" role="dialog" aria-label="Kullanım limitleri">
                      <div className="zeta-kota-ust">
                        <b>Kullanım limitleri</b>
                        <span>{modelEtiket(aktifModel)}</span>
                      </div>
                      <div className="zeta-kota-satir">
                        <div className="zeta-kota-meta">
                          <span>Günlük limit</span>
                          <span>00:00&apos;da yenilenir</span>
                          <b>%{yuzde}</b>
                        </div>
                        <div className="zeta-kota-bar">
                          <div style={{ width: `${yuzde}%`, background: renk }} />
                        </div>
                        <div className="zeta-kota-alt-not">
                          {kalan !== undefined ? `${kullanilan} / ${ust} soru kullanıldı · ${kalan} hak kaldı` : `Günlük ${ust} soru hakkın var`}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )
            })()}
            {yukleniyor ? (
              <button type="button" className="zeta-gonder durdur" onClick={durdur} title="Yanıtı durdur" aria-label="Durdur">
                <I n="square" s={11} />
              </button>
            ) : (
              <button
                type="submit"
                className="zeta-gonder"
                disabled={ekler.some((e) => e.okunuyor) || (!soru.trim() && !ekler.length)}
                aria-label="Gönder"
              >
                <I n="send" s={13} />
              </button>
            )}
          </div>
        </div>
        <div className="zeta-dipnot">ZETA hata yapabilir. Sorular Google'a gider, kişisel bilgi yazma.</div>
      </form>
      </aside>
    </>
  )
}
