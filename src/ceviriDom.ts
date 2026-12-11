// İngilizce arayüz (Enes 11.12.2026: "her şey yüzde yüz çevrilmiyor"). Bileşenlerdeki t() çağrıları kalır;
// t() ile sarılmamış her arayüz metni ekrana geldiğinde burada sözlükten (ceviriEn.ts) çevrilir: yazılar ve
// placeholder/title/aria-label/data-ipucu öznitelikleri. Kullanıcı içeriği (mesaj, rapor, görev adı, kişi adı)
// sözlükte olmadığı için çevrilmez; ayrıca translate="no" işaretli alanlara ve yazı kutularına hiç dokunulmaz.
import { EN_EK, KALIPLAR } from './ceviriEn'
import { en } from './i18n'

const OZ = ['placeholder', 'title', 'aria-label', 'data-ipucu']
const bizim = new WeakMap<Node, string>() // son yazdığımız değer: kendi değişikliğimizi tekrar çevirmeyelim

export function cevirMetin(t: string): string | null {
  const k = t.trim().replace(/\s+/g, ' ')
  if (k.length < 2 || !/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(k)) return null
  let v: string | undefined = EN_EK[k] ?? en[k]
  if (v === undefined) for (const [re, f] of KALIPLAR) {
    const m = k.match(re)
    if (m) { v = typeof f === 'string' ? k.replace(re, f) : f(m, (x) => cevirMetin(x) ?? x); break }
  }
  if (v === undefined) return null
  const bas = t.match(/^\s*/)![0], son = t.match(/\s*$/)![0]
  return bas + v + son
}

const atla = (n: Node) => { const e = n.nodeType === 1 ? (n as Element) : n.parentElement; return !e || !!e.closest('[translate="no"], textarea, [contenteditable="true"], script, style, kbd, code') }

function metinDugumu(n: Text) {
  if (bizim.get(n) === n.nodeValue || atla(n)) return
  const v = cevirMetin(n.nodeValue ?? '')
  if (v !== null && v !== n.nodeValue) { n.nodeValue = v; bizim.set(n, v) }
}
function oznitelik(e: Element, a: string) {
  const d = e.getAttribute(a); if (!d || e.closest('[translate="no"]')) return
  const k = `${a}:`; if ((e as unknown as Record<string, string>)[k] === d) return
  const v = cevirMetin(d); if (v !== null && v !== d) { e.setAttribute(a, v); (e as unknown as Record<string, string>)[k] = v }
}
function agac(kok: Node) {
  if (kok.nodeType === 3) { metinDugumu(kok as Text); return }
  if (kok.nodeType !== 1) return
  const el = kok as Element
  for (const a of OZ) if (el.hasAttribute(a)) oznitelik(el, a)
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  let n: Node | null
  while ((n = w.nextNode())) {
    if (n.nodeType === 3) metinDugumu(n as Text)
    else for (const a of OZ) if ((n as Element).hasAttribute(a)) oznitelik(n as Element, a)
  }
}

let gozcu: MutationObserver | null = null
export function domCeviriBaslat() {
  if (gozcu) return
  agac(document.body)
  gozcu = new MutationObserver((l) => {
    for (const m of l) {
      if (m.type === 'characterData') metinDugumu(m.target as Text)
      else if (m.type === 'attributes') oznitelik(m.target as Element, m.attributeName!)
      else m.addedNodes.forEach(agac)
    }
  })
  gozcu.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: OZ })
}
/** Türkçeye dönerken çevrilmiş düğümleri geri almak yerine sayfa yenilenir (veri kayıtlı, hiçbir şey kaybolmaz). */
export function domCeviriDurdur() { if (gozcu) { gozcu.disconnect(); gozcu = null; location.reload() } }
