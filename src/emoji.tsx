// Emoji: seçici (arama, kategoriler, son kullanılanlar, takım emojileri), metinde :takim_emojisi: gösterimi
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { TakimEmoji } from './data/demo'
import { DepoImg, I } from './ui'

type E = [string, string] // [emoji, türkçe anahtar kelimeler]
export const KATEGORI: [string, string, E[]][] = [
  ['yuz', 'Yüzler', [
    ['😀', 'gulen sirit mutlu'], ['😃', 'gulen mutlu'], ['😄', 'gulen goz'], ['😁', 'sirit'], ['😆', 'kahkaha'], ['😅', 'ter gulen oh be'], ['🤣', 'yerlere yatma kahkaha'], ['😂', 'aglayarak gulme kahkaha'],
    ['🙂', 'hafif gulumseme'], ['😉', 'goz kirpma'], ['😊', 'utangac mutlu'], ['😇', 'melek'], ['🥰', 'kalpli sevgi'], ['😍', 'kalp goz'], ['🤩', 'yildiz goz harika'], ['😘', 'opucuk'],
    ['😋', 'lezzetli'], ['😛', 'dil'], ['😜', 'dil goz kirp'], ['🤪', 'cilgin'], ['🤔', 'dusunen'], ['🤨', 'kaş supheli'], ['😐', 'ifadesiz'], ['😑', 'bos'],
    ['😶', 'agizsiz'], ['🙄', 'goz devirme'], ['😏', 'sinsi'], ['😬', 'gergin dis'], ['😮‍💨', 'oflama'], ['😌', 'rahat'], ['😔', 'uzgun dusunceli'], ['😪', 'uykulu'],
    ['😴', 'uyuyan'], ['😷', 'maske'], ['🤒', 'hasta ates'], ['🥵', 'sicak'], ['🥶', 'soguk'], ['🤯', 'kafa patladi sok'], ['🥳', 'parti kutlama'], ['😎', 'havali gozluk'],
    ['🤓', 'inek gozluk'], ['🧐', 'monokl inceleme'], ['😕', 'kafasi karisik'], ['😟', 'endiseli'], ['😮', 'sasirmis'], ['😲', 'saskin'], ['🥺', 'yalvaran'], ['😢', 'aglayan'],
    ['😭', 'hungur aglama'], ['😱', 'korku ciglik'], ['😤', 'sinirli buhar'], ['😡', 'kizgin'], ['🤬', 'kufur'], ['💀', 'kuru kafa oldum'], ['🤡', 'palyaco'], ['👻', 'hayalet'],
    ['🫡', 'selam asker'], ['🫠', 'eriyen'], ['🤗', 'sarilma'], ['🤫', 'sus'], ['🤭', 'kikirdama'], ['😈', 'seytan'], ['🤖', 'robot'], ['👀', 'gozler bakis'],
  ]],
  ['el', 'İnsanlar', [
    ['👍', 'begen tamam evet'], ['👎', 'begenme hayir'], ['👏', 'alkis'], ['🙌', 'eller yukari yasasin'], ['🙏', 'lutfen tesekkur'], ['🤝', 'tokalasma anlasma'], ['💪', 'guc kas'], ['👋', 'el sallama merhaba'],
    ['✌️', 'zafer baris'], ['🤞', 'sans dilek'], ['👌', 'tamam super'], ['🤌', 'italyan'], ['☝️', 'isaret bir'], ['👉', 'sag isaret'], ['👈', 'sol isaret'], ['✋', 'dur el'],
    ['🫶', 'kalp eller'], ['🤙', 'ara beni'], ['🧠', 'beyin akil'], ['👷', 'insaat iscisi'], ['🧑‍🔧', 'tamirci teknisyen'], ['🧑‍💻', 'yazilimci bilgisayar'], ['🧑‍🔬', 'bilim insani'], ['🏃', 'kosan acele'],
  ]],
  ['is', 'Atölye', [
    ['🔋', 'batarya pil'], ['🪫', 'bitmis pil'], ['⚡', 'elektrik yildirim enerji'], ['🔌', 'fis priz'], ['💡', 'ampul fikir'], ['🔧', 'anahtar tamir'], ['🔩', 'civata somun'], ['🛠️', 'aletler'],
    ['⚙️', 'disli ayar'], ['🪛', 'tornavida'], ['🔨', 'cekic'], ['🧰', 'alet cantasi'], ['📐', 'gonye cizim'], ['📏', 'cetvel olcum'], ['🧪', 'test tupu deney'], ['🔬', 'mikroskop'],
    ['💻', 'laptop bilgisayar'], ['🖥️', 'monitor'], ['📊', 'grafik'], ['📈', 'artis grafik'], ['📉', 'dusus'], ['📄', 'belge dosya'], ['📁', 'klasor'], ['📎', 'atac ek'],
    ['📅', 'takvim'], ['⏰', 'alarm saat'], ['⏳', 'kum saati bekleme'], ['📣', 'megafon duyuru'], ['📌', 'raptiye sabit'], ['✏️', 'kalem'], ['📝', 'not rapor'], ['🧯', 'yangin sondurucu'],
    ['🚗', 'araba'], ['🏎️', 'yaris arabasi'], ['🏁', 'damali bayrak yaris'], ['🛞', 'teker'], ['🪖', 'kask'], ['🏆', 'kupa odul'], ['🥇', 'altin madalya birinci'], ['🎯', 'hedef'],
    ['📸', 'kamera fotograf'], ['🎥', 'video kamera'], ['🎨', 'palet tasarim'], ['🔥', 'ates yaniyor harika'], ['💥', 'patlama'], ['💨', 'hiz duman'], ['🧯', 'sondurucu'], ['☕', 'kahve'],
  ]],
  ['sembol', 'Semboller', [
    ['❤️', 'kalp sevgi'], ['🧡', 'turuncu kalp'], ['💛', 'sari kalp'], ['💚', 'yesil kalp'], ['💙', 'mavi kalp'], ['💜', 'mor kalp'], ['🖤', 'siyah kalp'], ['💯', 'yuz tam'],
    ['✅', 'tamam onay tik'], ['☑️', 'isaretli'], ['❌', 'carpi hayir'], ['⚠️', 'uyari dikkat'], ['❗', 'unlem'], ['❓', 'soru'], ['➕', 'arti'], ['🆗', 'ok'],
    ['🎉', 'konfeti kutlama'], ['🎊', 'konfeti top'], ['🎂', 'pasta dogum gunu'], ['🎁', 'hediye'], ['✨', 'parilti'], ['⭐', 'yildiz'], ['🌟', 'parlayan yildiz'], ['🚀', 'roket'],
    ['🟢', 'yesil daire'], ['🟡', 'sari daire'], ['🔴', 'kirmizi daire'], ['🔵', 'mavi daire'], ['⬆️', 'yukari'], ['⬇️', 'asagi'], ['🔁', 'tekrar'], ['🇹🇷', 'turkiye bayrak'],
  ]],
]
export const TUM_EMOJI: E[] = KATEGORI.flatMap((k) => k[2])
export const HIZLI = ['👍', '❤️', '😂', '🔥', '🎉', '✅']

const SON_ANAHTAR = 'alfaeta-son-emoji'
export const sonEmojiler = (): string[] => { try { return JSON.parse(localStorage.getItem(SON_ANAHTAR) || '[]') } catch { return [] } }
export const sonaEkle = (e: string) => { try { localStorage.setItem(SON_ANAHTAR, JSON.stringify([e, ...sonEmojiler().filter((x) => x !== e)].slice(0, 16))) } catch { /* */ } }

/** Tek bir emojiyi gösterir: ":ad:" ise takım emojisi resmi, değilse metin */
export function Emj({ e, emojiler, s = 18 }: { e: string; emojiler: TakimEmoji[]; s?: number }) {
  const m = /^:([\p{L}\d_]+):$/u.exec(e)
  const t = m && emojiler.find((x) => x.ad === m[1])
  if (t) return <DepoImg className="emj" src={t.resim} alt={e} title={e} style={{ width: s, height: s }} />
  return <span className="emj-t" style={{ fontSize: s * 0.9 }}>{e}</span>
}
/** Metindeki :takim_emojisi: kalıplarını resme çevirir */
export function emojiliMetin(metin: string, emojiler: TakimEmoji[], anahtar = 0): ReactNode[] {
  if (!emojiler.length || !metin.includes(':')) return [metin]
  const out: ReactNode[] = []
  const re = /:([\p{L}\d_]+):/gu
  let son = 0, m: RegExpExecArray | null
  while ((m = re.exec(metin))) {
    const t = emojiler.find((x) => x.ad === m![1])
    if (!t) continue
    if (m.index > son) out.push(metin.slice(son, m.index))
    out.push(<DepoImg key={`${anahtar}-${m.index}`} className="emj" src={t.resim} alt={m[0]} title={m[0]} />)
    son = m.index + m[0].length
  }
  if (son < metin.length) out.push(metin.slice(son))
  return out
}
/** ":" yazınca öneriler */
export function emojiAra(q: string, emojiler: TakimEmoji[]) {
  const k = q.toLocaleLowerCase('tr')
  const ascii = k.replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
  return [
    ...emojiler.filter((e) => e.ad.includes(k)).map((e) => ({ ek: `:${e.ad}:`, ad: e.ad, takim: e })),
    ...TUM_EMOJI.filter(([, a]) => a.split(' ').some((w) => w.startsWith(ascii))).map(([e, a]) => ({ ek: e, ad: a.split(' ')[0], takim: undefined as TakimEmoji | undefined })),
  ].slice(0, 8)
}

export function EmojiSecici({ sec, kapat, emojiler, stil }: { sec: (e: string) => void; kapat: () => void; emojiler: TakimEmoji[]; stil?: React.CSSProperties }) {
  const [q, setQ] = useState('')
  const [onizle, setOnizle] = useState<[string, string] | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const govde = useRef<HTMLDivElement>(null)
  const son = useMemo(sonEmojiler, [])
  useEffect(() => {
    const f = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) kapat() }
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); kapat() } }
    const t = setTimeout(() => document.addEventListener('mousedown', f))
    document.addEventListener('keydown', k, true)
    return () => { clearTimeout(t); document.removeEventListener('mousedown', f); document.removeEventListener('keydown', k, true) }
  }, [kapat])
  const sec2 = (e: string) => { sonaEkle(e); sec(e) }
  const [aktif, setAktif] = useState(son.length ? 'son' : 'takim')
  const git = (id: string) => { const g = govde.current; const el = g?.querySelector<HTMLElement>(`[data-kat="${id}"]`); if (g && el) { tikla.current = Date.now(); g.scrollTop = el.offsetTop; setAktif(id) } }
  const tikla = useRef(0)
  const kaydir = () => {
    const g = govde.current; if (!g || Date.now() - tikla.current < 300) return
    let son = ''
    const l = [...g.querySelectorAll<HTMLElement>('[data-kat]')]
    l.forEach((el) => { if (el.offsetTop <= g.scrollTop + 8) son = el.dataset.kat! })
    if (g.scrollTop + g.clientHeight >= g.scrollHeight - 2) son = l[l.length - 1]?.dataset.kat ?? son
    setAktif(son)
  }
  const ara = q.trim()
  const sonuc = ara ? emojiAra(ara, emojiler) : []
  const kutu = (e: string, ad: string, takim?: TakimEmoji) => (
    <button key={e} className="es-oge" onMouseEnter={() => setOnizle([e, ad])} onClick={() => sec2(e)}>
      {takim ? <DepoImg src={takim.resim} alt={e} /> : e}
    </button>
  )
  return (
    <div ref={ref} className="emoji-secici" style={stil} onMouseDown={(e) => e.stopPropagation()}>
      <div className="es-ust"><I n="search" s={15} /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Emoji ara (ör. pil, ateş, kupa)" /></div>
      <div className="es-orta">
        <div className="es-sekmeler">
          {!ara && <>
            {son.length > 0 && <button className={aktif === 'son' ? 'secili' : ''} title="Son kullanılanlar" onClick={() => git('son')}><I n="clock" s={17} /></button>}
            <button className={aktif === 'takim' ? 'secili' : ''} title="Alfa Eta" onClick={() => git('takim')}><img src="/logo-k.png" alt="" /></button>
            {KATEGORI.map(([id, ad, l]) => <button key={id} className={aktif === id ? 'secili' : ''} title={ad} onClick={() => git(id)}>{l[0][0]}</button>)}
          </>}
        </div>
        <div ref={govde} className="es-govde" onScroll={kaydir}>
          {ara ? (
            <>
              <div className="es-baslik">Sonuçlar</div>
              <div className="es-izgara">{sonuc.map((x) => kutu(x.ek, x.takim ? `:${x.ad}:` : x.ad, x.takim))}</div>
              {!sonuc.length && <div className="etk" style={{ padding: 12 }}>Bulunamadı</div>}
            </>
          ) : (
            <>
              {son.length > 0 && <div data-kat="son"><div className="es-baslik">Son kullanılanlar</div><div className="es-izgara">{son.map((e) => { const t = emojiler.find((x) => `:${x.ad}:` === e); return kutu(e, t ? e : TUM_EMOJI.find((x) => x[0] === e)?.[1].split(' ')[0] ?? e, t) })}</div></div>}
              <div data-kat="takim"><div className="es-baslik"><img src="/logo-k.png" alt="" /> Alfa Eta</div>
              <div className="es-izgara">{emojiler.map((t) => kutu(`:${t.ad}:`, `:${t.ad}:`, t))}</div>
              {!emojiler.length && <div className="etk" style={{ padding: '0 10px 8px' }}>Henüz takım emojisi yok.</div>}</div>
              {KATEGORI.map(([id, ad, l]) => (
                <div key={id} data-kat={id}><div className="es-baslik">{ad}</div><div className="es-izgara">{l.map(([e, a]) => kutu(e, a.split(' ')[0]))}</div></div>
              ))}
            </>
          )}
        </div>
      </div>
      <div className="es-alt">{onizle ? <><span className="es-buyuk">{onizle[0].startsWith(':') ? <Emj e={onizle[0]} emojiler={emojiler} s={28} /> : onizle[0]}</span><b>{onizle[1].startsWith(':') ? onizle[1] : `:${onizle[1]}:`}</b></> : <span className="etk">Bir emojinin üstüne gel</span>}</div>
    </div>
  )
}
