// TTR ilerleyişi verisi: bölümler, sürümler ve puan ağırlıklı ilerleme. Veri DemoVeri.ttr içinde kalıcı tutulur.
import { aktifSezon, bugunStr, DEMO, sezonTeslimleri, type BirimId, type Sezon } from './demo'

export type TDurum = 'baslamadi' | 'taslak' | 'inceleme' | 'duzeltme' | 'bitti'
export interface Surum { no: number; yukleyen: string; zaman: string; dosya: string; sayfa: number; kelime: number; sekil: number; not?: string; notYazan?: string; boyut?: string; /** depo.ts referansı */ ref?: string }
export interface Bolum { id: string; ad: string; puan: number; birim: BirimId; sorumlu: string[]; son: string; durum: TDurum; surumler: Surum[]
  /** Durum geçişleri; ilerleme hızı bundan hesaplanır. Eski kayıtlarda yoktur, sürümlerden türetilir. */
  gecmis?: Gecis[]
  /** Kanıt olarak bağlanan Test Günlüğü kayıtları ve Dosya Arşivi dosyaları (id) */
  testler?: string[]; dosyalar?: string[] }
export interface Gecis { zaman: string; durum: TDurum }

export const TTR_DURUM: Record<TDurum, [string, string]> = {
  baslamadi: ['Başlamadı', '#8E8E93'], taslak: ['Taslak', '#E0A11B'], inceleme: ['İncelemede', '#3B82F6'],
  duzeltme: ['Düzeltme istendi', '#E0313B'], bitti: ['Bitti', '#2EB65E'],
}
export const ORAN: Record<TDurum, number> = { baslamadi: 0, taslak: 0.4, duzeltme: 0.6, inceleme: 0.8, bitti: 1 }

const s_ = (no: number, yukleyen: string, zaman: string, dosya: string, sayfa: number, kelime: number, sekil: number, not?: string, notYazan?: string): Surum => ({ no, yukleyen, zaman, dosya, sayfa, kelime, sekil, not, notYazan })
export const TTR_ORNEK: Bolum[] = [
  { id: 'arac', ad: 'Araç özellikleri tablosu', puan: 100, birim: 'genel', sorumlu: ['yusuf'], son: '2027-03-20', durum: 'bitti', surumler: [s_(1, 'yusuf', '2027-02-10 21:14', 'arac_tablosu_v1.docx', 2, 410, 1, 'Ölçüler STEP ile tutuyor, onaylandı.', 'yusuf')] },
  { id: 'motor', ad: 'Motor', puan: 300, birim: 'elektronik', sorumlu: ['omer'], son: '2027-03-25', durum: 'inceleme', surumler: [s_(1, 'omer', '2027-02-14 19:02', 'motor_v1.docx', 6, 1480, 4, 'Verim eğrisinin kaynağını ekle.', 'cengiz'), s_(2, 'omer', '2027-02-21 22:40', 'motor_v2.docx', 8, 2120, 6)] },
  { id: 'surucu', ad: 'Motor sürücü', puan: 400, birim: 'elektronik', sorumlu: ['omer', 'cengiz'], son: '2027-03-25', durum: 'taslak', surumler: [s_(1, 'omer', '2027-02-19 23:10', 'motor_surucu_v1.docx', 7, 1930, 5)] },
  { id: 'bys', ad: 'Batarya yönetim sistemi (BYS)', puan: 200, birim: 'elektronik', sorumlu: ['enes', 'muhammed'], son: '2027-03-25', durum: 'duzeltme', surumler: [s_(1, 'enes', '2027-02-12 20:30', 'bys_v1.docx', 6, 1650, 3, 'Balans akımı ölçüm sonucu eksik.', 'hatice'), s_(2, 'muhammed', '2027-02-18 18:45', 'bys_v2.docx', 9, 2410, 7, 'Şekil 7.3 dış kaynaklı, kendi ölçümünle değiştir.', 'cengiz')], testler: ['ts1'] },
  { id: 'batarya', ad: 'Batarya paketleme', puan: 100, birim: 'elektronik', sorumlu: ['bera'], son: '2027-03-25', durum: 'taslak', surumler: [s_(1, 'bera', '2027-02-20 17:05', 'batarya_paket_v1.docx', 4, 980, 3)] },
  { id: 'ysb', ad: 'Yerleşik şarj birimi', puan: 200, birim: 'elektronik', sorumlu: ['hamza'], son: '2027-03-25', durum: 'baslamadi', surumler: [] },
  { id: 'aks', ad: 'Araç kontrol sistemi (AKS)', puan: 300, birim: 'elektronik', sorumlu: ['cengiz', 'batuhan'], son: '2027-03-25', durum: 'inceleme', surumler: [s_(1, 'batuhan', '2027-02-11 21:00', 'aks_v1.docx', 9, 2300, 6, 'Durum makinesi şeması eklenmeli.', 'hatice'), s_(2, 'cengiz', '2027-02-17 23:30', 'aks_v2.docx', 12, 3150, 9, 'İyi, son okuma bekliyor.', 'hatice'), s_(3, 'batuhan', '2027-02-22 20:15', 'aks_v3.docx', 13, 3380, 10)] },
  { id: 'iic', ad: 'İzolasyon izleme cihazı', puan: 150, birim: 'elektronik', sorumlu: ['hatice'], son: '2027-03-25', durum: 'bitti', surumler: [s_(1, 'hatice', '2027-02-09 22:10', 'iic_v1.docx', 4, 1020, 3, 'Onaylandı.', 'cengiz')] },
  { id: 'direksiyon', ad: 'Direksiyon sistemi', puan: 200, birim: 'mekanik', sorumlu: ['talha'], son: '2027-03-25', durum: 'taslak', surumler: [s_(1, 'talha', '2027-02-21 16:40', 'direksiyon_v1.docx', 5, 1210, 4)] },
  { id: 'kapi', ad: 'Kapı mekanizması', puan: 150, birim: 'mekanik', sorumlu: ['ibrahim'], son: '2027-03-25', durum: 'baslamadi', surumler: [] },
  { id: 'fren', ad: 'Fren sistemi', puan: 250, birim: 'mekanik', sorumlu: ['oguzhan'], son: '2027-03-25', durum: 'inceleme', surumler: [s_(1, 'oguzhan', '2027-02-16 19:20', 'fren_v1.docx', 7, 1760, 6)] },
  { id: 'mekanik', ad: 'Mekanik detaylar (şasi, roll cage)', puan: 150, birim: 'mekanik', sorumlu: ['mustafa', 'ibrahim'], son: '2027-03-25', durum: 'bitti', surumler: [s_(1, 'mustafa', '2027-02-08 21:45', 'mekanik_v1.docx', 10, 2600, 11, 'Onaylandı.', 'yusuf')] },
  { id: 'koltuk', ad: 'Yolcu koltuğu', puan: 150, birim: 'kompozit', sorumlu: ['yusufb'], son: '2027-03-25', durum: 'taslak', surumler: [s_(1, 'yusufb', '2027-02-23 15:30', 'koltuk_v1.docx', 5, 1180, 5)] },
  { id: 'sema', ad: 'Elektrik şeması', puan: 50, birim: 'elektronik', sorumlu: ['cengiz'], son: '2027-03-25', durum: 'baslamadi', surumler: [] },
  { id: 'duzen', ad: 'Rapor düzeni', puan: 200, birim: 'genel', sorumlu: ['yusuf', 'zeynep'], son: '2027-04-20', durum: 'baslamadi', surumler: [] },
  { id: 'takim', ad: 'Takım bilgisi', puan: 100, birim: 'genel', sorumlu: ['zeynep'], son: '2027-03-20', durum: 'bitti', surumler: [s_(1, 'zeynep', '2027-02-05 14:00', 'takim_bilgisi_v1.docx', 3, 620, 2, 'Onaylandı.', 'yusuf')] },
]

/** Sıfırdan kurulumda: bölümler puanlarıyla gelir, sorumlu ve dosya yoktur. */
export const ttrBos = (): Bolum[] => TTR_ORNEK.map((b) => ({ ...b, sorumlu: [], durum: 'baslamadi', surumler: [], testler: undefined }))
export const ttrListesi = (v: { ttr?: Bolum[] }) => v.ttr ?? (DEMO ? TTR_ORNEK : ttrBos())
/** Puan ağırlıklı ilerleme, 0..1 */
export const ttrIlerleme = (l: Bolum[]) => { const t = l.reduce((a, b) => a + b.puan, 0); return t ? l.reduce((a, b) => a + b.puan * ORAN[b.durum], 0) / t : 0 }

export const SAYFA_SINIR = 200
/** Bölümün puanına düşen yaklaşık sayfa: 200 sayfalık sınır puanlara oranla bölünür. */
export const sayfaPayi = (l: Bolum[], b: Bolum) => { const t = l.reduce((a, x) => a + x.puan, 0); return t ? Math.max(1, Math.round((SAYFA_SINIR * b.puan) / t)) : 0 }

/** Raporun resmî teslim tarihi (Bugün sayfasındaki teslimlerden) */
export function ttrTeslim(v: { sezonlar: Sezon[] }) {
  const l = sezonTeslimleri(aktifSezon(v))
  return (l.find((x) => x.id === 'ttr' || x.ad.includes('TTR')) ?? l[0])?.tarih ?? '2027-05-12'
}

/** Bölümün durum geçişleri. Geçmişi tutulmamış eski kayıtta sürüm yüklemeleri taslak sayılır, bugünkü durum son yüklemeye yazılır. */
export function gecisler(b: Bolum): Gecis[] {
  const l: Gecis[] = b.gecmis?.length ? b.gecmis : b.surumler.map((v) => ({ zaman: v.zaman, durum: 'taslak' }))
  const son = l[l.length - 1]
  return son && son.durum !== b.durum ? [...l, { zaman: son.zaman, durum: b.durum }] : l
}
/** Durumu değiştirir ve geçişi kaydeder */
export const durumaGec = (b: Bolum, durum: TDurum, zaman: string): Bolum => ({ ...b, durum, gecmis: [...gecisler(b), { zaman, durum }] })

const PENCERE = 28 // hız son 4 haftadan ölçülür
const EN_AZ = 14   // ilk yüklemeden sonra bu kadar gün geçmeden hız söylenmez
const gunNo = (t: string) => { const [y, a, g] = t.slice(0, 10).split('-').map(Number); return Math.round(Date.UTC(y, a - 1, g) / 864e5) }
const gunStr = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10)

export interface TtrHiz {
  /** baslamadi: hiç dosya yok, teslime daha çok var · erken: hız ölçmek için az veri var · gecti: teslim günü geçti */
  sonuc: 'bitti' | 'gecti' | 'baslamadi' | 'erken' | 'yetisir' | 'yetismez'
  /** Teslime yetişmek için haftalık ilerleme, 0..1 */
  gerekli: number
  /** Son `pencere` günde kazanılan ilerleme, 0..1 */
  kazanc: number; pencere: number
  /** Bu hızla biteceği gün; hız sıfırsa yok */
  bitis?: string
}
/** "Bu hızla yetişir mi": son 4 haftanın puan ağırlıklı ilerlemesi teslim gününe uzatılır. */
export function ttrHiz(l: Bolum[], teslim: string, bugun = bugunStr()): TtrHiz {
  const b = gunNo(bugun), kalanGun = gunNo(teslim) - b
  const toplam = l.reduce((a, x) => a + x.puan, 0), kalan = 1 - ttrIlerleme(l)
  const bos: TtrHiz = { sonuc: 'bitti', gerekli: kalanGun > 0 ? Math.min(kalan, (kalan / kalanGun) * 7) : kalan, kazanc: 0, pencere: 0 }
  if (!toplam || l.every((x) => x.durum === 'bitti')) return bos
  if (kalanGun < 0) return { ...bos, sonuc: 'gecti' }
  const gecis = l.map((x) => ({ x, g: gecisler(x).map((y) => ({ gun: gunNo(y.zaman), oran: ORAN[y.durum] })) }))
  const gunler = gecis.flatMap((y) => y.g.map((z) => z.gun))
  // Hiç başlanmamışsa son 8 haftaya kadar yalnız gereken hız gösterilir, sonrasında uyarı verilir
  if (!gunler.length) return { ...bos, sonuc: kalanGun <= PENCERE * 2 ? 'yetismez' : 'baslamadi' }
  const gecen = b - Math.min(...gunler)
  if (gecen < EN_AZ) return { ...bos, sonuc: 'erken' }
  const pencere = Math.min(PENCERE, gecen), basi = b - pencere
  // Düzeltmeden sonra yeni taslak yüklemek geriye gidiş sayılmaz
  const kazanc = gecis.reduce((a, { x, g }) => a + x.puan * Math.max(0, ORAN[x.durum] - (g.filter((z) => z.gun < basi).at(-1)?.oran ?? 0)), 0) / toplam
  if (!kazanc) return { ...bos, sonuc: 'yetismez', pencere }
  const bitis = b + Math.ceil((kalan / kazanc) * pencere)
  return { ...bos, sonuc: bitis > gunNo(teslim) ? 'yetismez' : 'yetisir', kazanc, pencere, bitis: gunStr(bitis) }
}
export const gunFarki = (a: string, b: string) => gunNo(b) - gunNo(a)

/** Bölümün konusuna uyan alt sistemler: kanıt seçerken bu alt sistemlerin kayıtları önce gelir. */
export const BOLUM_ALT: Record<string, string[]> = {
  motor: ['Motor Sürücü'], surucu: ['Motor Sürücü'], bys: ['BMS'], batarya: ['Batarya', 'Batarya Kutusu'], ysb: ['Yerleşik Şarj Birimi'], aks: ['AKS'],
  iic: ['İzolasyon İzleme Cihazı'], direksiyon: ['Direksiyon Sistemi'], kapi: ['Kapı Paneli'], fren: ['Fren Sistemi'], mekanik: ['Şasi/Rollcage Sistemi', 'Süspansiyon Sistemi'], koltuk: ['Yolcu Koltuğu'],
}
