// Sesli mesaj kayıtları IndexedDB'de tutulur (localStorage'ın ~5 MB sınırına takılmasın diye).
// Mesajda sadece "idb:<id>" referansı durur. Eski kayıtlarda data: URL de olabilir.
const DB = 'alfaeta-ses', DEPO = 'kayitlar'
function ac(): Promise<IDBDatabase> {
  return new Promise((ok, hata) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(DEPO)
    r.onsuccess = () => ok(r.result); r.onerror = () => hata(r.error)
  })
}
export async function sesKaydet(blob: Blob): Promise<string> {
  const id = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`
  const db = await ac()
  await new Promise<void>((ok, hata) => { const t = db.transaction(DEPO, 'readwrite'); t.objectStore(DEPO).put(blob, id); t.oncomplete = () => ok(); t.onerror = () => hata(t.error) })
  db.close()
  return `idb:${id}`
}
const urller = new Map<string, string>()
/** Oynatılabilir adres: data: URL olduğu gibi, idb: referansı blob adresine çevrilir */
export async function sesAdresi(ref: string): Promise<string | null> {
  if (!ref.startsWith('idb:')) return ref
  const v = urller.get(ref); if (v) return v
  const db = await ac()
  const blob = await new Promise<Blob | undefined>((ok, hata) => { const r = db.transaction(DEPO).objectStore(DEPO).get(ref.slice(4)); r.onsuccess = () => ok(r.result as Blob | undefined); r.onerror = () => hata(r.error) })
  db.close()
  if (!blob) return null
  const url = URL.createObjectURL(blob); urller.set(ref, url); return url
}
