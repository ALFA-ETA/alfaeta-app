// Pist günü (22.12.2026): Pit Duvarı'nın Pist modundaki gerçek telemetri, sürüş/tur ve not panelleri.
// Yalnız izleme: buradan araca hiçbir şey gönderilmez.
import { useEffect, useRef, useState } from 'react'
import { aktifSezon, bugunStr, type PistTur, type Surus, type Test } from '../data/demo'
import { yeniId } from '../hesap'
import { roller, rolUyesi } from '../roller'
import { useS } from '../store'
import { BAUD, KAYIT_MASAUSTU, SICAK_KESME, SICAK_UYARI, kaynakKapat, kayitOku, ornekBaslat, pistYetkisi, portlar, tazelik, turOzeti, useSaat, useTelemetri, usbBaglan, usbVar, type Paket, type SeriPort, type Tazelik } from '../telemetri'
import { Av, I, kisiSecenek, Pencere, Secici } from '../ui'
import { dosyaIndir } from '../xlsx'

export const TAZE: Record<Tazelik, [string, string]> = { canli: ['Canlı', '#2E9E5B'], gecikti: ['Gecikti', '#E5A11B'], kesildi: ['Kesildi', '#d93838'], yok: ['Paket bekleniyor', '#8E8E93'] }
export const once = (ms: number) => { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? `${s} sn önce` : s < 3600 ? `${Math.floor(s / 60)} dk önce` : `${Math.floor(s / 3600)} sa önce` }
export const ondalik = (x: number | null | undefined, n = 0) => (x === null || x === undefined ? '–' : x.toFixed(n).replace('.', ','))
const sure = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
const hataYaz = (e: unknown) => (e instanceof Error ? e.message : String(e))
const ad1 = (ad?: string) => ad?.split(' ')[0] ?? '?'

// ---------- Bağlantı şeridi ----------
export function TelemetriSeridi() {
  const s = useS()
  const d = useTelemetri()
  const simdi = useSaat()
  const [pencere, setPencere] = useState(false)
  const izin = pistYetkisi(s.ben!)
  const usb = d.kaynak === 'usb', ornek = d.kaynak === 'ornek', bagli = d.kaynak !== 'yok'
  const [yazi, renk] = bagli ? TAZE[tazelik(d.son, simdi)] : ['Telemetri bağlı değil', '#8E8E93']
  const baglan = async () => {
    if (KAYIT_MASAUSTU) { setPencere(true); return }
    // Tarayıcı kendi port penceresini açar; vazgeçmek hata sayılmaz
    try { await usbBaglan('', s.ben!.id) } catch (e) { if ((e as Error)?.name !== 'NotFoundError') s.tost(`Alıcıya bağlanılamadı: ${hataYaz(e)}`) }
  }
  const indir = async () => { try { await dosyaIndir(d.dosya, new Blob([await kayitOku(d.dosya)], { type: 'text/csv' })) } catch (e) { s.tost(`Kayıt indirilemedi: ${hataYaz(e)}`) } }
  return (
    <div className="pg-serit">
      <span className="pg-durum"><i style={{ background: ornek ? '#E0782E' : renk }} /><b>{ornek ? 'Örnek veri, araçtan gelmiyor' : yazi}</b></span>
      {bagli && !ornek && d.son && <span>Son paket {once(simdi - d.son.t)}</span>}
      {d.kaynak === 'yayin' && <span>Alıcı: <span translate="no">{ad1(s.uye(d.gonderen)?.ad)}</span></span>}
      {usb && s.online && <span>{d.yayin === 'acik' ? 'Takıma yayınlanıyor' : 'Takıma yayın kapalı, veri yalnız bu bilgisayarda'}</span>}
      {!bagli && d.hata && <span className="pg-kotu">Alıcı koptu: {d.hata}</span>}
      {d.kayitHata ? <span className="pg-kotu">CSV yazılamıyor: {d.kayitHata}</span>
        : d.dosya && <span className="pg-dosya">{KAYIT_MASAUSTU ? <>Kayıt: İndirilenler / Alfa Eta Telemetri / <span translate="no">{d.dosya}</span></> : <button className="pg-link" onClick={indir}>CSV kaydını indir</button>}</span>}
      <span className="pg-eylem">
        {izin && !usb && !ornek && (usbVar()
          ? <button className="btn ince kucuk" onClick={() => void baglan()}><I n="link" s={13} /> Alıcıyı bağla</button>
          : <span className="etk">Alıcı, bilgisayardaki uygulamadan ya da Chrome'dan bağlanır</span>)}
        {!s.online && !usb && !ornek && <button className="btn ince kucuk" onClick={() => void ornekBaslat()}>Örnek veriyle dene</button>}
        {(usb || ornek) && <button className="btn ince kucuk" onClick={() => void kaynakKapat()}>{usb ? 'Alıcıyı ayır' : 'Örnek veriyi kapat'}</button>}
      </span>
      {usb && d.bozuk > 0 && <div className="pg-bozuk">{d.bozuk} satır okunamadı. Son satır: <code translate="no">{d.bozukSatir}</code></div>}
      {pencere && <BaglaPencere kapat={() => setPencere(false)} />}
    </div>
  )
}

function BaglaPencere({ kapat }: { kapat: () => void }) {
  const s = useS()
  const [l, setL] = useState<SeriPort[] | null>(null)
  const [baud, setBaud] = useState(BAUD)
  const [hata, setHata] = useState('')
  const [mesgul, setMesgul] = useState('')
  const tara = () => { setHata(''); portlar().then(setL, (e) => { setL([]); setHata(hataYaz(e)) }) }
  useEffect(tara, [])
  const ac = async (p: string) => { setMesgul(p); setHata(''); try { await usbBaglan(p, s.ben!.id, baud); kapat() } catch (e) { setHata(hataYaz(e)); setMesgul('') } }
  return (
    <Pencere kapat={kapat} genislik={460}>
      <h2>Alıcıyı bağla</h2>
      <div className="etk" style={{ margin: '2px 0 14px', fontSize: 13 }}>LoRa alıcısını USB ile bu bilgisayara tak ve listeden seç. Aynı portu kullanan başka program açıksa önce onu kapat.</div>
      {l === null ? <div className="bos">Aranıyor…</div> : !l.length ? <div className="bos">USB seri cihaz bulunamadı</div>
        : l.map((p) => <div key={p.ad} className="pit-satir"><span className="pit-ad" translate="no">{p.ad}<div className="etk">{p.aciklama}</div></span><button className="btn kucuk" disabled={!!mesgul} onClick={() => void ac(p.ad)}>{mesgul === p.ad ? 'Bağlanıyor…' : 'Bağlan'}</button></div>)}
      {hata && <div className="pg-kotu" style={{ marginTop: 10, fontSize: 13 }}>{hata}</div>}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 16 }}>
        <span className="etk">Hat hızı</span>
        <Secici kucuk genislik={120} deger={baud} degis={setBaud} secenekler={[115200, 57600, 9600].map((b) => ({ id: b, ad: String(b) }))} />
        <button className="btn ince kucuk" style={{ marginLeft: 'auto' }} onClick={tara}><I n="rotate" s={13} /> Yeniden ara</button>
      </div>
    </Pencere>
  )
}

// ---------- Telemetri ----------
const PENCERE_MS = 5 * 60_000, KOPUK_MS = 10_000
type Alan = 'hiz' | 'sicak' | 'gerilim' | 'enerji'
const ALANLAR: { a: Alan; ad: string; birim: string; hane: number; not?: string }[] = [
  { a: 'hiz', ad: 'Hız', birim: 'km/s', hane: 0 },
  { a: 'sicak', ad: 'En sıcak hücre', birim: '°C', hane: 1, not: `uyarı ${SICAK_UYARI}` },
  { a: 'gerilim', ad: 'Batarya gerilimi', birim: 'V', hane: 1 },
  { a: 'enerji', ad: 'Kalan enerji', birim: 'Wh', hane: 0 },
]

/** Son 5 dakikanın çizgisi. Paket gelmeyen aralık birleştirilmez, boş kalır. */
export function Cizgi({ l, alan, son, imlec, renk = 'var(--soluk)' }: { l: Paket[]; alan: Alan; son: number; imlec?: number; renk?: string }) {
  const G = 300, Y = 44
  const p = l.filter((x) => x[alan] !== null) as (Paket & Record<Alan, number>)[]
  if (p.length < 2) return <div className="pg-cizgi" />
  const d = p.map((x) => x[alan])
  let alt = Math.min(...d), ust = Math.max(...d)
  // Küçük oynamalar büyük sıçrama gibi görünmesin
  const enAz = alan === 'enerji' ? 20 : alan === 'gerilim' ? 2 : 10
  if (ust - alt < enAz) { const o = (ust + alt) / 2; alt = Math.max(0, o - enAz / 2); ust = alt + enAz }
  const X = (t: number) => G - ((son - t) / PENCERE_MS) * G, V = (v: number) => Y - 3 - ((v - alt) / (ust - alt)) * (Y - 6)
  const yol = p.map((x, i) => `${i && x.t - p[i - 1].t <= KOPUK_MS ? 'L' : 'M'}${X(x.t).toFixed(1)} ${V(x[alan]).toFixed(1)}`).join('')
  return (
    <svg className="pg-cizgi" viewBox={`0 0 ${G} ${Y}`} preserveAspectRatio="none" aria-hidden="true">
      {alan === 'sicak' && ust >= SICAK_UYARI && alt <= SICAK_UYARI && <line x1="0" x2={G} y1={V(SICAK_UYARI)} y2={V(SICAK_UYARI)} stroke="#d93838" strokeOpacity=".5" vectorEffect="non-scaling-stroke" />}
      <path d={yol} fill="none" stroke={renk} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {imlec !== undefined && <line x1={X(imlec)} x2={X(imlec)} y1="0" y2={Y} stroke="var(--yazi)" strokeOpacity=".6" vectorEffect="non-scaling-stroke" />}
    </svg>
  )
}

/** Eşik aşıldıysa 'uyari' ya da 'kesme' */
export const sicakDurum = (c: number | null | undefined) => (c === null || c === undefined || c < SICAK_UYARI ? null : c >= SICAK_KESME ? 'kesme' : 'uyari')

export function TelemetriPanel() {
  const s = useS()
  const d = useTelemetri()
  const simdi = useSaat()
  const [imlec, setImlec] = useState<number | null>(null)
  if (!d.son) return <div className="bos">{d.kaynak === 'usb' ? 'Alıcı bağlı, araçtan paket bekleniyor' : 'Alıcı bağlanınca hız, sıcaklık, gerilim ve kalan enerji burada görünür'}</div>
  const son = d.son.t
  const l = d.gecmis.filter((x) => son - x.t <= PENCERE_MS)
  const o = imlec === null ? d.son : l.reduce((a, b) => (Math.abs(b.t - imlec) < Math.abs(a.t - imlec) ? b : a), d.son)
  const eski = imlec === null && (d.kaynak === 'yok' || tazelik(d.son, simdi) !== 'canli')
  const asim = sicakDurum(d.son.sicak)
  const acik = s.veri.testler.some((t) => t.tur === 'ariza' && t.sonuc !== 'cozuldu' && t.tarih === bugunStr() && t.baslik.startsWith('Batarya sıcaklığı '))
  const gez = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setImlec(son - PENCERE_MS * (1 - Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))))
  }
  const arizaAc = () => {
    const p = d.son!, c = ondalik(p.sicak, 1)
    const t: Test = {
      id: yeniId('ts'), tarih: bugunStr(), saat: new Date().toTimeString().slice(0, 5), baslik: `Batarya sıcaklığı ${c} °C`, altSistem: 'Batarya', birim: 'elektronik', tur: 'ariza', sonuc: 'acik', yapanlar: [s.ben!.id],
      amac: `Pist sürüşünde telemetriden okunan en sıcak hücre ${asim === 'kesme' ? SICAK_KESME : SICAK_UYARI} °C sınırına ulaştı.`,
      olcumler: [{ ad: 'En sıcak hücre', deger: c, birim: '°C', max: String(SICAK_UYARI) }, { ad: 'Hız', deger: ondalik(p.hiz), birim: 'km/s' }, { ad: 'Batarya gerilimi', deger: ondalik(p.gerilim, 1), birim: 'V' }, { ad: 'Kalan enerji', deger: ondalik(p.enerji), birim: 'Wh' }],
      ekler: [], nerede: 'surus', onem: asim === 'kesme' ? 'kritik' : 'yuksek', sorumlu: s.ben!.id,
    }
    s.guncelle((v) => ({ ...v, testler: [t, ...v.testler] })); s.kaydet('test', `Telemetriden arıza kaydı açtı: ${t.baslik}`); s.tost('Arıza kaydı açıldı')
  }
  return (
    <div className={`pg-kap ${eski ? 'pg-eski' : ''}`}>
      <div className="pg-olcumler">
        {ALANLAR.map(({ a, ad, birim, hane, not }) => {
          const v = o[a], c = a === 'sicak' ? sicakDurum(v) : null
          return (
            <div key={a} className={`pg-olcum ${c ? 'asim' : ''}`}>
              <div className="pg-olcum-ust"><span>{ad}</span>{c ? <em><I n="alert" s={12} /> {c === 'kesme' ? 'Kesme sınırı' : 'Uyarı sınırı'}</em> : not && <small>{not}</small>}</div>
              {v === null ? <b className="pg-yok">Veri yok</b> : <b>{ondalik(v, hane)}<small> {birim}</small></b>}
              <div onPointerMove={gez} onPointerDown={gez} onPointerLeave={() => setImlec(null)} onPointerCancel={() => setImlec(null)}><Cizgi l={l} alan={a} son={son} imlec={imlec === null ? undefined : o.t} /></div>
            </div>
          )
        })}
      </div>
      <div className="pg-alt">
        <span className="etk">{imlec !== null ? `${new Date(o.t).toTimeString().slice(0, 8)} anındaki değerler` : eski ? `Değerler güncel değil, ${once(simdi - son)} geldi` : 'Son 5 dakika. Çizginin üstünde gezinerek geçmişe bak.'}</span>
        {asim && d.kaynak !== 'ornek' && (acik ? <span className="etk">Arıza kaydı açık</span> : <button className="btn kirmizi kucuk" onClick={arizaAc}><I n="alert" s={13} /> Arıza kaydı aç</button>)}
      </div>
    </div>
  )
}

// ---------- Sürüş: pilot ve turlar ----------
export const acikSurus = (l?: Surus[]) => l?.find((x) => !x.bitis)

export function SurusPanel() {
  const s = useS()
  const d = useTelemetri()
  const simdi = useSaat()
  const izin = pistYetkisi(s.ben!)
  const pilotRol = roller().find((r) => r.id === 'pilot')
  const kadro = new Set((aktifSezon(s.veri).kadro ?? []).filter((k) => k.rol === 'pilot' && k.uye).map((k) => k.uye))
  const uyeler = s.veri.uyeler.filter((u) => !u.ayrildi && !u.mezun)
  const pilotMu = (id: string) => { const u = s.uye(id); return !!u && (kadro.has(id) || (!!pilotRol && rolUyesi(pilotRol, u))) }
  const [secim, setSecim] = useState<string>()
  const suruslar = s.veri.surusler
  if (!suruslar) return <div className="bos">Sürüş kaydı için veritabanı güncellemesi bekleniyor</div>
  const a = acikSurus(suruslar), g = a ?? suruslar.find((x) => x.tarih === bugunStr())
  const secenek = [...kisiSecenek(uyeler.filter((u) => pilotMu(u.id))).map((x) => ({ ...x, grup: 'Pilotlar', grupRenk: undefined })), ...kisiSecenek(uyeler.filter((u) => !pilotMu(u.id)))]
  const pilot = secim ?? uyeler.find((u) => pilotMu(u.id))?.id
  const deg = (id: string, f: (x: Surus) => Surus) => s.guncelle((v) => ({ ...v, surusler: v.surusler?.map((x) => (x.id === id ? f(x) : x)) }))
  const baslat = () => {
    const z = new Date().toISOString()
    const y: Surus = { id: yeniId('sr'), tarih: bugunStr(), baslangic: z, turBas: z, pilot: pilot!, baslatan: s.ben!.id, turlar: [] }
    s.guncelle((v) => ({ ...v, surusler: [y, ...(v.surusler ?? [])] })); s.kaydet('arac', `Pist sürüşünü başlattı, pilot ${s.uye(pilot!)?.ad}`)
  }
  const turBitir = () => {
    const t = Date.now()
    deg(a!.id, (x) => {
      const bas = Date.parse(x.turBas)
      const tur: PistTur = { no: x.turlar.length + 1, pilot: x.pilot, bitis: new Date(t).toISOString(), sure: t - bas, ...(d.kaynak === 'ornek' ? { ornek: true } : {}), ...turOzeti(d.gecmis, bas, t) }
      return { ...x, turBas: tur.bitis, turlar: [...x.turlar, tur] }
    })
  }
  // Yanlış basılan tur, süren tura geri eklenir
  const turGeri = () => deg(a!.id, (x) => ({ ...x, turlar: x.turlar.slice(0, -1), turBas: x.turlar[x.turlar.length - 2]?.bitis ?? x.baslangic }))
  return (
    <>
      {a ? (
        <>
          <div className="pg-surus">
            <div><span className="etk">Tur {a.turlar.length + 1}</span><b className="pg-sayac">{sure(simdi - Date.parse(a.turBas))}</b></div>
            {izin && <button className="btn pg-tur" onClick={turBitir}><I n="flag" s={15} /> Turu bitir</button>}
          </div>
          <div className="pit-satir"><span className="etk">Pilot</span>{izin
            ? <Secici kucuk ara deger={a.pilot} degis={(p) => deg(a.id, (x) => ({ ...x, pilot: p }))} secenekler={secenek} stil={{ flex: 1 }} />
            : <><Av u={s.uye(a.pilot)} s={22} /><span className="pit-ad" translate="no">{s.uye(a.pilot)?.ad ?? '?'}</span></>}</div>
        </>
      ) : izin ? (
        <div className="pg-basla">
          <Secici ara deger={pilot} degis={setSecim} secenekler={secenek} yer="Pilotu seç" stil={{ flex: 1, minWidth: 0 }} />
          <button className="btn" disabled={!pilot} onClick={baslat}><I n="play" s={14} /> Sürüşü başlat</button>
        </div>
      ) : !g && <div className="bos">Şu an sürüş yok</div>}
      {g && (g.turlar.length > 0 || !a) && (
        <>
          {!a && <div className="etk" style={{ margin: '10px 0 2px' }}>Bugünün son sürüşü: <span translate="no">{s.uye(g.pilot)?.ad ?? '?'}</span>, {g.turlar.length} tur</div>}
          {g.turlar.length > 0 && <div className="pg-kaydir"><table className="pg-turlar">
            <thead><tr><th>Tur</th><th>Süre</th><th>Ort. hız</th><th>En sıcak</th><th>Harcanan</th></tr></thead>
            <tbody>{[...g.turlar].reverse().map((t) => <tr key={t.no} title={s.uye(t.pilot)?.ad}><td>{t.no}{t.ornek && <span className="etk"> örnek</span>}</td><td><b>{sure(t.sure)}</b></td><td>{ondalik(t.ortHiz, 1)}</td><td>{ondalik(t.maxSicak, 1)}</td><td>{ondalik(t.enerji)}</td></tr>)}</tbody>
          </table><div className="etk">Hız km/s, sıcaklık °C, enerji Wh</div></div>}
        </>
      )}
      {izin && g && <div className="pg-alt">
        {a ? <>{a.turlar.length > 0 && <button className="pit-alt" onClick={turGeri}>Son turu geri al</button>}<button className="pit-alt" onClick={() => { deg(a.id, (x) => ({ ...x, bitis: new Date().toISOString() })); s.tost('Sürüş bitti') }}>Sürüşü bitir</button></>
          : <button className="pit-alt" onClick={() => deg(g.id, (x) => ({ ...x, bitis: undefined }))}>Son sürüşe devam et</button>}
      </div>}
    </>
  )
}

// ---------- Pist notları ----------
const NOT_SINIR = 500
export function PistNotPanel() {
  const s = useS()
  const [m, setM] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const l = (s.veri.pistNotlari ?? []).filter((n) => n.tarih === bugunStr())
  useEffect(() => { ref.current?.scrollTo(0, ref.current.scrollHeight) }, [l.length])
  if (!s.veri.pistNotlari) return <div className="bos">Pist notları için veritabanı güncellemesi bekleniyor</div>
  const a = acikSurus(s.veri.surusler)
  const ekle = () => {
    const metin = m.trim(); if (!metin) return
    s.guncelle((v) => ({ ...v, pistNotlari: [...(v.pistNotlari ?? []), { id: yeniId('pn'), tarih: bugunStr(), kisi: s.ben!.id, zaman: new Date().toISOString(), metin, ...(a ? { surus: a.id, tur: a.turlar.length + 1 } : {}) }] }))
    setM('')
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div ref={ref} className="pit-mesajlar">
        {!l.length && <div className="bos">Bugün not yok. Pilotun söylediğini ya da yapılan ayarı yaz.</div>}
        {l.map((n) => (
          <div key={n.id} className="pit-mesaj pg-not"><Av u={s.uye(n.kisi)} s={22} />
            <div style={{ flex: 1, minWidth: 0 }}><b translate="no">{ad1(s.uye(n.kisi)?.ad)}</b> <span className="etk">{new Date(n.zaman).toTimeString().slice(0, 5)}{n.tur ? ` · Tur ${n.tur}` : ''}</span><div translate="no" style={{ overflowWrap: 'anywhere' }}>{n.metin}</div></div>
            {(n.kisi === s.ben!.id || s.kaptan) && <button className="ikon-btn" aria-label="Notu kaldır" data-ipucu="Notu kaldır" onClick={() => s.guncelle((v) => ({ ...v, pistNotlari: v.pistNotlari?.filter((x) => x.id !== n.id) }))}><I n="x" s={13} /></button>}
          </div>
        ))}
      </div>
      <input className="alan" style={{ marginTop: 8 }} maxLength={NOT_SINIR} placeholder="Not yaz" value={m} onChange={(e) => setM(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) ekle() }} />
    </div>
  )
}
