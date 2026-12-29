// Gerçek bildirimler (22.12.2026). Kime ne gideceğine sunucu karar verir (migration 0015); burada yalnız cihaz tarafı var:
//   Telefon ve tarayıcı: Web Push aboneliği. Bildirimi public/sw.js gösterir, uygulama kapalıyken de gelir.
//   Masaüstü uygulaması: bildirimler tablosunu canlı dinler ve sistem bildirimi gösterir (uygulama açıkken).
import { useCallback, useEffect, useState } from 'react'
import { buCihazId, cihazKaydet } from './cihaz'
import { ONLINE, sb } from './online'
import { useS, type Konum, type SayfaId } from './store'
import { Anahtar, I } from './ui'

const MASAUSTU = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
const KAPALI = 'alfaeta-bildirim-kapali'     // kişi bu cihazda bildirimi kapattı
const DAVET = 'alfaeta-bildirim-davet'       // Bugün'deki öneri kapatıldı
const OLAY = 'alfaeta-bildirim-durum'
const oku = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const yaz = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v) } catch { /* depolama kapalı */ } }

/** ana-ekran: iPhone/iPad'de bildirim yalnız Ana Ekrana eklenmiş uygulamada çalışır */
type Durum = 'yukleniyor' | 'desteksiz' | 'ana-ekran' | 'engelli' | 'kapali' | 'acik'

const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const kurulu = () => matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
const pushVar = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

async function durumOku(): Promise<Durum> {
  if (MASAUSTU) return oku(KAPALI) ? 'kapali' : 'acik'
  if (!pushVar()) return apple() && !kurulu() ? 'ana-ekran' : 'desteksiz'
  if (Notification.permission === 'denied') return 'engelli'
  if (Notification.permission !== 'granted' || oku(KAPALI)) return 'kapali'
  const kayit = await navigator.serviceWorker.getRegistration()
  return (await kayit?.pushManager.getSubscription()) ? 'acik' : 'kapali'
}

const baytlar = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const ayniAnahtar = (a: ArrayBuffer | null, b: Uint8Array) => { const x = a && new Uint8Array(a); return !!x && x.length === b.length && x.every((y, i) => y === b[i]) }

/** Bu tarayıcıyı sunucuya abone yapar. Her açılışta da çağrılır: tarayıcı push adresini zamanla değiştirebilir. */
async function aboneOl(uyeId: string) {
  const { data: acik, error } = await sb!.rpc('bildirim_acik_anahtar')
  if (error || !acik) throw new Error('Bildirim sunucusu henüz hazır değil, biraz sonra tekrar dene')
  const kayit = await navigator.serviceWorker.ready
  const anahtar = baytlar(acik as string)
  let abone = await kayit.pushManager.getSubscription()
  if (abone && !ayniAnahtar(abone.options.applicationServerKey, anahtar)) { await abone.unsubscribe(); abone = null }
  abone ??= await kayit.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: anahtar })
  const j = abone.toJSON()
  const kaydet = () => sb!.rpc('bildirim_abone', { p_cihaz: `${uyeId}:${buCihazId()}`, p_uc: j.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth })
  let r = await kaydet()
  if (r.error?.message.includes('cihaz_yok')) { await cihazKaydet(uyeId); r = await kaydet() }
  if (r.error) throw new Error(r.error.message)
}

/** İzin sorusu yalnız dokunuşla açılabilir: önce izin istenir, sonra sunucuya gidilir */
async function ac(uyeId: string) {
  if (!MASAUSTU) {
    if (await Notification.requestPermission() !== 'granted') return
    await aboneOl(uyeId)
  }
  yaz(KAPALI, null)
}
async function kapat(uyeId: string) {
  yaz(KAPALI, '1')
  if (MASAUSTU) return
  const { error } = await sb!.rpc('bildirim_abonelik_birak', { p_cihaz: `${uyeId}:${buCihazId()}` })
  const abone = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()
  await abone?.unsubscribe()
  if (error && !abone) throw new Error(error.message)
}

function useBildirimDurumu() {
  const s = useS()
  const [durum, setDurum] = useState<Durum>('yukleniyor')
  const [mesgul, setMesgul] = useState(false)
  const tazele = useCallback(() => { void durumOku().then(setDurum, () => setDurum('desteksiz')) }, [])
  useEffect(() => {
    tazele()
    addEventListener(OLAY, tazele); document.addEventListener('visibilitychange', tazele)
    return () => { removeEventListener(OLAY, tazele); document.removeEventListener('visibilitychange', tazele) }
  }, [tazele])
  const degis = async (acik: boolean) => {
    if (mesgul) return
    setMesgul(true)
    try {
      await (acik ? ac(s.ben!.id) : kapat(s.ben!.id))
      if (acik && await durumOku() === 'acik') s.tost('Bu cihazda bildirimler açıldı')
    } catch (e) { s.tost(e instanceof Error ? e.message : 'Bildirimler açılamadı') } finally { setMesgul(false); dispatchEvent(new Event(OLAY)) }
  }
  return { durum, mesgul, degis }
}

/** Ayarlar > Bildirimler'in üstü: bu cihazda aç/kapat ve deneme */
export function BildirimCihaz() {
  const s = useS()
  const { durum, degis } = useBildirimDurumu()
  if (!ONLINE) return <div className="etk" style={{ marginBottom: 12 }}>Bildirimler çevrimiçi sürümde gelir.</div>
  const alt: Record<Durum, string> = {
    yukleniyor: '',
    desteksiz: 'Bu tarayıcı bildirim desteklemiyor. Chrome, Edge ya da Safari ile aç.',
    'ana-ekran': "Önce uygulamayı Ana Ekrana ekle: Safari'de Paylaş, sonra Ana Ekrana Ekle. Ardından oradan açıp bildirimi aç.",
    engelli: 'Bildirim izni kapalı. Cihazının ya da tarayıcının ayarlarından Alfa Eta için bildirimlere izin ver.',
    kapali: MASAUSTU ? 'Bu bilgisayarda bildirim gösterilmiyor' : 'Uygulama kapalıyken de haber verir',
    acik: MASAUSTU ? 'Uygulama açıkken bilgisayarın bildirimlerinde görünür' : 'Uygulama kapalıyken de gelir',
  }
  const dene = async () => {
    const { error } = await sb!.rpc('bildirim_dene')
    s.tost(error ? `Gönderilemedi: ${error.message}` : 'Deneme bildirimi gönderildi, birkaç saniye içinde gelir')
  }
  return (
    <>
      <div className="satir">
        <div style={{ flex: 1 }}><b style={{ fontWeight: 550 }}>Bu cihazda bildirimler</b><div className="etk">{alt[durum]}</div></div>
        {(durum === 'acik' || durum === 'kapali') && <Anahtar acik={durum === 'acik'} degis={(v) => void degis(v)} />}
      </div>
      {durum === 'acik' && <button type="button" className="btn ince" style={{ margin: '4px 0 12px' }} onClick={() => void dene()}>Deneme bildirimi gönder</button>}
    </>
  )
}

/** Bugün sayfasında bir kez çıkan öneri: bildirimi açık olmayan telefon ve tarayıcıda */
export function BildirimDaveti() {
  const { durum, mesgul, degis } = useBildirimDurumu()
  const [gizli, setGizli] = useState(() => !!oku(DAVET))
  if (!ONLINE || MASAUSTU || gizli || oku(KAPALI) || (durum !== 'kapali' && durum !== 'ana-ekran')) return null
  return (
    <div className="blok bildirim-davet">
      <I n="bell" s={18} />
      <div><b>Bildirimleri aç</b><div className="etk">{durum === 'kapali' ? 'Görev, toplantı ve etiketler uygulama kapalıyken de sana gelsin.' : "Bildirim için uygulamayı Ana Ekrana ekle: Safari'de Paylaş, sonra Ana Ekrana Ekle. Ardından oradan aç."}</div></div>
      <div className="bildirim-davet-dugme">
        <button type="button" className="btn ince" onClick={() => { yaz(DAVET, '1'); setGizli(true) }}>{durum === 'kapali' ? 'Şimdi değil' : 'Tamam'}</button>
        {durum === 'kapali' && <button type="button" className="btn" disabled={mesgul} onClick={() => void degis(true)}>Aç</button>}
      </div>
    </div>
  )
}

const SAYFALAR: SayfaId[] = ['bugun', 'gorevler', 'raporlar', 'takvim', 'test', 'kanal', 'kaptan']
interface Gelen { anahtar?: string; baslik?: string; metin?: string; hedef?: Partial<Konum>; sessiz?: boolean }

/** Uygulama açıkken: aboneliği tazeler, masaüstünde bildirimi gösterir, tıklanan bildirimin sayfasını açar */
export function BildirimDinle() {
  const s = useS()
  const uyeId = s.ben!.id
  const ac = useCallback((g: Gelen) => {
    const h = g.hedef
    if (!h?.sayfa || !SAYFALAR.includes(h.sayfa)) return
    s.katmanAc(null)
    s.sezonSec(s.aktifSezonId)   // geçmiş sezona bakıyorsa bugünkü sezona döner
    s.git({ sayfa: h.sayfa, kanal: h.kanal, sekme: h.sekme, kayit: h.kayit })
    if (g.anahtar) s.bildirimOku([g.anahtar])
  }, [s])
  const [acilacak, setAcilacak] = useState<Gelen | null>(null)
  useEffect(() => { if (acilacak) { setAcilacak(null); ac(acilacak) } }, [acilacak, ac])

  useEffect(() => {
    if (!ONLINE || MASAUSTU || !pushVar()) return
    if (Notification.permission === 'granted' && !oku(KAPALI)) void aboneOl(uyeId).then(() => dispatchEvent(new Event(OLAY)), () => { /* sonraki açılışta yeniden */ })
    const mesaj = (e: MessageEvent) => { if (e.data?.tur === 'bildirim-ac') setAcilacak(e.data.bildirim as Gelen) }
    navigator.serviceWorker.addEventListener('message', mesaj)
    // Uygulama kapalıyken tıklanan bildirim, sayfayı #bildirim=... ile açar
    const m = /^#bildirim=(.+)$/.exec(location.hash)
    if (m) {
      history.replaceState(null, '', location.pathname)
      try { setAcilacak(JSON.parse(decodeURIComponent(m[1])) as Gelen) } catch { /* bozuk adres */ }
    }
    return () => navigator.serviceWorker.removeEventListener('message', mesaj)
  }, [uyeId])

  useEffect(() => {
    if (!sb || !MASAUSTU) return
    const istemci = sb
    const kanal = istemci.channel(`alfaeta-bildirim-${uyeId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'bildirimler', filter: `uye_id=eq.${uyeId}` }, (p) => { void goster(p.new as Gelen) })
      .subscribe()
    return () => { void istemci.removeChannel(kanal) }
  }, [uyeId])
  return null
}

async function goster(g: Gelen) {
  if (oku(KAPALI) || !g.baslik) return
  try {
    const { isPermissionGranted, requestPermission, sendNotification } = await import('@tauri-apps/plugin-notification')
    if (!(await isPermissionGranted()) && (await requestPermission()) !== 'granted') return
    sendNotification({ title: g.baslik, body: g.metin, ...(g.sessiz ? {} : { sound: 'default' }) })
  } catch { /* sistem bildirimi yok: uygulama içi bildirimler sürer */ }
}
