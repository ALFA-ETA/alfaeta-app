// Roller: varsayılan roller otomatik gelir (rol + birimden), takım kaptanı düzenler.
// Sıra = üye listesindeki grup sırası; kişinin en üstteki rolünün rengi isminde görünür.
import { ALT_SISTEMLER, birim, type BirimId, type RolTanim, type Uye } from './data/demo'

export const IZINLER: [string, string, string][] = [
  ['duyuru', 'Duyuru yapabilir', '#duyurular kanalına yazabilir'],
  ['yoklama', 'Yoklama alabilir', 'Kendi biriminin çalışmalarında yoklama alır'],
  ['gorev', 'Görev verebilir', 'Birimindeki kişilere görev atar'],
  ['takvim', 'Takvime ekleyebilir', 'Çalışma ve toplantı ekler'],
  ['rapor', 'Raporları görebilir', 'Birimindeki herkesin raporlarını okur'],
  ['sabitle', 'Mesaj sabitleyebilir', 'Kanallarda mesaj sabitler ve kaldırır'],
  ['emoji', 'Emoji yönetebilir', 'Takıma özel emoji ekler ve siler'],
  ['galeri', 'Galeriyi yönetebilir', 'Başkasının eklediği fotoğrafı düzenler ve siler'],
  ['kanal', 'Kanalları yönetebilir', 'Kanal ekler, düzenler, siler'],
  ['uye', 'Üyeleri yönetebilir', 'Davet kodu oluşturur, rolleri değiştirir'],
]
const KAPTAN_IZIN = ['duyuru', 'yoklama', 'gorev', 'takvim', 'rapor', 'sabitle', 'emoji', 'galeri']
const SIRA: BirimId[] = ['kompozit', 'mekanik', 'elektronik', 'sosyal']

const slug = (x: string) => x.toLocaleLowerCase('tr').replace(/[^a-zçğıöşü0-9]+/g, '-')
/** Her birimin çalışma alanları (BMS, Fren Sistemi…) birer rol olur */
export const alanRolleri = (alanlar: Record<string, string[]> = ALT_SISTEMLER): RolTanim[] =>
  SIRA.flatMap((b) => (alanlar[b] ?? []).map((a): RolTanim => ({ id: `alan-${b}-${slug(a)}`, ad: a, renk: birim(b).renk, ayri: false, izinler: [], alan: b })))
export function varsayilanRoller(alanlar?: Record<string, string[]>): RolTanim[] {
  return [
    { id: 'takim-kaptani', ad: 'Takım Kaptanı', renk: '#E0313B', ayri: true, kilitli: true, izinler: IZINLER.map((x) => x[0]), oto: { rol: 'ana' } },
    ...SIRA.map((b): RolTanim => ({ id: `kaptan-${b}`, ad: `${birim(b).kisa} Kaptanı`, renk: birim(b).renk, ayri: true, izinler: [...KAPTAN_IZIN], oto: { rol: 'kaptan', birim: b } })),
    ...SIRA.map((b): RolTanim => ({ id: b, ad: birim(b).kisa, renk: birim(b).renk, ayri: true, izinler: [], oto: { rol: 'uye', birim: b } })),
    ...alanRolleri(alanlar),
    { id: 'pilot', ad: 'Pilot', renk: '#1E9AA8', emoji: '🏁', ayri: false, izinler: [], uyeler: ['mustafa'] },
  ]
}

// Uygulama içinde tek kaynak: store her veri değişiminde günceller
let AKTIF: RolTanim[] = varsayilanRoller()
/** Kayıtlı roller + birimlerin alan listesiyle eşitlenmiş çalışma alanı rolleri */
export function rollerAyarla(l?: RolTanim[], alanlar: Record<string, string[]> = ALT_SISTEMLER) {
  if (!l) { AKTIF = varsayilanRoller(alanlar); return }
  const kalan = l.filter((r) => !r.alan || (alanlar[r.alan] ?? []).includes(r.ad))
  const eksik = alanRolleri(alanlar).filter((g) => !kalan.some((r) => r.alan === g.alan && r.ad === g.ad))
  AKTIF = [...kalan, ...eksik]
}
export const roller = () => AKTIF

export function rolUyesi(r: RolTanim, u: Uye) {
  if (r.alan) return u.birim === r.alan && u.etiketler.includes(r.ad)
  if (r.oto) return u.rol === r.oto.rol && (!r.oto.birim || u.birim === r.oto.birim)
  return !!r.uyeler?.includes(u.id)
}
export const uyeRolleri = (u: Uye) => AKTIF.filter((r) => rolUyesi(r, u))
/** İsim rengi: kişinin en üstteki rolü */
export const isimRengi = (u?: Uye) => (u ? uyeRolleri(u)[0]?.renk ?? '#8E8E93' : '#6B7280')
/** Üye listesinde hangi grupta görünür: "ayrı göster" açık olan en üst rol */
export const grupRolu = (u: Uye) => uyeRolleri(u).find((r) => r.ayri)
export const rolUyeSayisi = (r: RolTanim, uyeler: Uye[]) => uyeler.filter((u) => rolUyesi(r, u)).length
/** Bu izin kişide var mı (herhangi bir rolünden) */
/** Kaptan Paneli'ni açtıran izinler; duyuru ve takvimin panel dışında da ekranı var */
export const panelGorur = (u: Uye | null | undefined) => !!u && (u.rol !== 'uye' || ['yoklama', 'gorev', 'rapor', 'emoji', 'uye'].some((i) => izinVar(u, i)))
export const izinVar = (u: Uye | null | undefined, izin: string) => !!u && (u.rol !== 'uye' || uyeRolleri(u).some((r) => r.izinler.includes(izin)))
