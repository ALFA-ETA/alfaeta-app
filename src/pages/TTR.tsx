// TTR ilerleyişi: herkes kendi bölümünü kendisi yazıp yükler, sistem yüklemelerden ilerlemeyi hesaplar.
// Durum elle girilmez: dosya yok = Başlamadı, yükleme = Taslak, "İncelemeye gönder" = İncelemede, kaptan onayı = Bitti.
import { useRef, useState } from 'react'
import { dosyaBilgi } from '../dosyaOku'
import { birim, bugunStr, type BirimId } from '../data/demo'
import { BOLUM_ALT, durumaGec, gunFarki, ORAN, SAYFA_SINIR, sayfaPayi, TTR_DURUM as DURUM, ttrHiz, ttrIlerleme, ttrListesi, ttrTeslim, type Bolum, type Surum, type TDurum } from '../data/ttr'
import { useS } from '../store'
import { Av, EkKart, I, kisiSecenek, Pencere, Rozet as Etiket, Secici, Sekme, TarihSecici, useTarih, Ust, type SecOge } from '../ui'
import { DOSYA_SINIR, dosyaIndirRef, dosyaYukle } from '../depo'
import { SONUC } from './TestGunlugu'

const KURALLAR: [string, (t: { sayfa: number; sekil: number }) => boolean | null][] = [
  ['En fazla 200 sayfa', (t) => t.sayfa <= SAYFA_SINIR], ['Arial 12, kenar 2,5 cm, satır 1,15', () => null], ['Dış kaynaklı şekil en fazla %5', () => null],
  ['Benzerlik en fazla %20, kopya metin en fazla 1 sayfa', () => null], ['Kaynakça IEEE, Arial 10', () => null], ['Word + PDF, en fazla 50 MB', () => null],
]

const tarihY = (t: string) => new Date(t + 'T12:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })
const yuzde = (x: number) => `%${(x * 100).toLocaleString('tr', { maximumFractionDigits: x < 0.1 ? 1 : 0 })}`
const simdi = () => { const n = new Date(); return `${bugunStr()} ${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}` }

export default function TTR() {
  const s = useS()
  const tr = useTarih()
  const bolumler = ttrListesi(s.veri)
  const setBolumler = (f: (l: Bolum[]) => Bolum[]) => s.guncelle((v) => ({ ...v, ttr: f(ttrListesi(v)) }))
  const dosyaGir = useRef<HTMLInputElement>(null)
  const [yukleniyor, setYukleniyor] = useState(false)
  const [sec, setSec] = useState<string | null>(s.konum.sayfa === 'ttr' ? s.konum.sekme ?? null : null)
  const [filtre, setFiltre] = useState<'hepsi' | 'benim'>('hepsi')
  const [birimFiltre, setBirimFiltre] = useState<'hepsi' | BirimId>('hepsi')
  const [not, setNot] = useState('')
  const ben = s.ben!
  // Bölümü kaptanlar yönetir; kişi kendi yazdığı bölümü onaylayamaz
  const yetkili = (_x: Bolum) => ben.rol !== 'uye'
  const [onizle, setOnizle] = useState<{ b: Bolum; v: Surum } | null>(null)
  const [sayfaNo, setSayfaNo] = useState(1)
  const ilerleme = ttrIlerleme(bolumler)
  const son = (b: Bolum) => b.surumler[b.surumler.length - 1]
  const sayfa = bolumler.reduce((a, b) => a + (son(b)?.sayfa ?? 0), 0)
  const sekil = bolumler.reduce((a, b) => a + (son(b)?.sekil ?? 0), 0)
  const TESLIM = ttrTeslim(s.veri)
  const kalanGun = Math.ceil((new Date(TESLIM + 'T00:00').getTime() - Date.now()) / 864e5)
  const hiz = ttrHiz(bolumler, TESLIM)
  const hizYazi = hiz.sonuc === 'yetisir' && hiz.bitis ? `Bu hızla ${tr.kisa(hiz.bitis)} tarihinde biter` : hiz.sonuc === 'baslamadi' || hiz.sonuc === 'erken' ? `Yetişmesi için haftada ${yuzde(hiz.gerekli)} ilerleme gerekiyor` : ''
  // Önce son günü en yakın, sonra en çok puanı bekleyen bölümler
  const oncelik = hiz.sonuc === 'yetismez' ? bolumler.filter((b) => b.durum !== 'bitti').sort((x, y) => x.son.localeCompare(y.son) || y.puan * (1 - ORAN[y.durum]) - x.puan * (1 - ORAN[x.durum])).slice(0, 4) : []
  const birimler = (['elektronik', 'mekanik', 'kompozit', 'genel'] as BirimId[]).map((bi) => {
    const l = bolumler.filter((b) => b.birim === bi); const p = l.reduce((a, b) => a + b.puan, 0)
    return { bi, p, y: p ? l.reduce((a, b) => a + b.puan * ORAN[b.durum], 0) / p : 0 }
  })
  const liste = bolumler.filter((b) => filtre === 'hepsi' || b.sorumlu.includes(ben.id))
  const gorunenListe = liste.filter((b) => birimFiltre === 'hepsi' || b.birim === birimFiltre)
  const b = bolumler.find((x) => x.id === sec)
  const sorumluYap = (id: string, l: string[]) => {
    setBolumler((x) => x.map((y) => (y.id === id ? { ...y, sorumlu: l } : y)))
    const bo = bolumler.find((y) => y.id === id)!
    s.kaydet('ttr', `TTR: ${bo.ad} bölümünün sorumlularını değiştirdi`, l.map((u) => s.uye(u)?.ad).join(', ') || 'Sorumlu yok')
  }
  // Kanıt: test/arıza kaydı ya da arşiv dosyası. "t:" kayıt, "d:" dosya
  const kanitYap = (x: Bolum, k: string, ekle: boolean) => {
    const alan = k.startsWith('t:') ? 'testler' : 'dosyalar', id = k.slice(2)
    const ad = alan === 'testler' ? s.veri.testler.find((y) => y.id === id)?.baslik : s.veri.dosyalar.find((y) => y.id === id)?.ad
    setBolumler((l) => l.map((y) => (y.id === x.id ? { ...y, [alan]: ekle ? [...new Set([...(y[alan] ?? []), id])] : (y[alan] ?? []).filter((z) => z !== id) } : y)))
    s.kaydet('ttr', ekle ? `TTR: ${x.ad} bölümüne kanıt bağladı` : `TTR: ${x.ad} bölümünden kanıt çıkardı`, ad)
  }
  const kanitSecenek = (x: Bolum): SecOge<string>[] => {
    const alt = BOLUM_ALT[x.id] ?? []
    const kayitlar = s.veri.testler.filter((y) => !x.testler?.includes(y.id)).sort((a, c) => c.tarih.localeCompare(a.tarih))
      .map((y) => ({ oneri: alt.includes(y.altSistem), o: { id: `t:${y.id}`, ad: y.baslik, alt: `${tr.kisa(y.tarih)} · ${y.altSistem}` } }))
    return [
      ...kayitlar.filter((y) => y.oneri).map((y) => ({ ...y.o, grup: 'Bu bölümün kayıtları' })),
      ...kayitlar.filter((y) => !y.oneri).map((y) => ({ ...y.o, grup: 'Diğer test ve arızalar' })),
      ...s.veri.dosyalar.filter((y) => y.klasor !== 'ttr' && (!y.sezon || y.sezon === s.aktifSezonId) && !x.dosyalar?.includes(y.id)).map((y) => ({ id: `d:${y.id}`, ad: y.ad, alt: tr.kisa(y.tarih), grup: 'Dosya Arşivi' })),
    ]
  }
  const durumYap = (id: string, d: TDurum, notMetni?: string) => {
    setBolumler((l) => l.map((x) => (x.id === id ? { ...durumaGec(x, d, simdi()), surumler: notMetni ? x.surumler.map((v, i) => (i === x.surumler.length - 1 ? { ...v, not: notMetni, notYazan: ben.id } : v)) : x.surumler } : x)))
    setNot('')
    const bo = bolumler.find((y) => y.id === id)!
    s.kaydet('ttr', `TTR: ${bo.ad} bölümünü ${d === 'bitti' ? 'onayladı' : d === 'duzeltme' ? 'düzeltmeye gönderdi' : 'incelemeye gönderdi'}`, notMetni)
    s.tost(d === 'bitti' ? 'Bölüm onaylandı' : d === 'duzeltme' ? 'Düzeltme istendi' : 'İncelemeye gönderildi')
  }
  const yukle = async (x: Bolum, f: File) => {
    if (!/\.(docx|pdf)$/i.test(f.name)) return s.tost('Sadece Word (.docx) ya da PDF yüklenebilir')
    if (f.size > DOSYA_SINIR) return s.tost(`Dosya ${DOSYA_SINIR / 1048576} MB sınırını aşıyor`)
    setYukleniyor(true)
    const bi = await dosyaBilgi(f)
    let ref: string
    try { ref = await dosyaYukle(f, f.name, `ttr/${x.id}`) } catch (e) { setYukleniyor(false); return s.tost(e instanceof Error ? e.message : String(e)) }
    setYukleniyor(false)
    const no = (son(x)?.no ?? 0) + 1
    const z = simdi()
    const v: Surum = { no, yukleyen: ben.id, zaman: z, dosya: f.name, sayfa: bi.sayfa, kelime: bi.kelime, sekil: bi.sekil, boyut: bi.boyut, ref }
    setBolumler((l) => l.map((y) => (y.id === x.id ? { ...durumaGec(y, 'taslak', z), surumler: [...y.surumler, v] } : y)))
    s.guncelle((w) => ({ ...w, dosyalar: [{ id: `ttr-${x.id}-${no}`, ad: f.name, klasor: 'ttr', tur: /\.pdf$/i.test(f.name) ? 'pdf' : 'belge', boyut: bi.boyut, ref, yukleyen: ben.id, tarih: bugunStr() }, ...w.dosyalar] }))
    s.kaydet('ttr', `TTR: ${x.ad} bölümüne v${no} yükledi`, f.name)
    s.tost(`v${no} yüklendi · ${bi.sayfa} sayfa, ${bi.kelime.toLocaleString('tr')} kelime, ${bi.sekil} şekil`)
  }
  const Rozet = ({ d }: { d: TDurum }) => <span className="rozet ttr-durum" style={{ ['--c' as string]: DURUM[d][1] }}>{DURUM[d][0]}</span>

  return (
    <>
      <Ust baslik={s.t('TTR İlerleyişi')} alt={`Teknik Tasarım Raporu · ${s.veri.sezonlar.find((z) => z.aktif)?.ad ?? '2026–27'}`}>
        <div className="sag"><Sekme secenek={[['hepsi', 'Tüm bölümler'], ['benim', 'Benim bölümlerim']]} deger={filtre} degis={setFiltre} /></div>
      </Ust>
      <div className="icerik">
        {hiz.sonuc === 'yetismez' && (
          <div className="ttr-hiz" role="status">
            <I n="alert" s={18} />
            <div>
              <b>{hiz.pencere ? 'Bu hızla yetişmez' : 'Rapora henüz başlanmadı'}</b>
              <p>{!hiz.pencere ? `Teslime ${kalanGun} gün kaldı ve hiçbir bölüme dosya yüklenmedi.` : hiz.bitis ? `Son ${hiz.pencere} günde ${yuzde(hiz.kazanc)} ilerlendi. Böyle giderse rapor teslimden ${gunFarki(TESLIM, hiz.bitis)} gün sonra biter.` : `Son ${hiz.pencere} günde ilerleme olmadı.`} <span>{`Yetişmesi için haftada ${yuzde(hiz.gerekli)} ilerleme gerekiyor.`}</span></p>
              <div className="ttr-hiz-once"><span className="etk">Önce bunlar:</span>{oncelik.map((x) => <button key={x.id} type="button" className="btn ince kucuk" onClick={() => setSec(x.id)}>{x.ad}</button>)}</div>
            </div>
          </div>
        )}
        <div className="ttr-ust">
          <div className="blok ttr-ozet">
            <div className="ttr-halka" style={{ background: `conic-gradient(var(--ton) ${ilerleme * 360}deg, var(--dolgu) 0)` }}><div><b>%{Math.round(ilerleme * 100)}</b><span className="etk">puana göre</span></div></div>
            <div style={{ display: 'grid', gap: 6 }}>
              <div><b style={{ fontSize: 22 }}>{kalanGun} gün</b> <span className="etk">son teslim tarihine · {tarihY(TESLIM)}</span></div>
              {hizYazi && <div style={{ fontSize: 13 }}>{hizYazi}</div>}
              <div className="etk">{bolumler.filter((x) => x.durum === 'bitti').length}/{bolumler.length} bölüm onaylandı · toplam {sayfa} sayfa, {sekil} şekil</div>
              <div className="ttr-cubuk ince"><i style={{ width: `${(sayfa / SAYFA_SINIR) * 100}%` }} /></div>
              <div className="etk" style={{ fontSize: 11 }}>Sayfa sınırı: 200</div>
            </div>
          </div>
          <div className="blok">
            <h3>Birimlere göre</h3>
            {birimler.map(({ bi, p, y }) => (
              <div key={bi} className="ttr-birim"><span>{birim(bi).kisa}</span><div className="ttr-cubuk"><i style={{ width: `${y * 100}%`, background: birim(bi).renk }} /></div><span className="etk">%{Math.round(y * 100)} · {p} p</span></div>
            ))}
          </div>
          <div className="blok">
            <details className="ttr-sartname">
              <summary><b>Şartname ve yazım kuralları</b><span className="etk">Kontrol listesi</span></summary>
              <div className="ttr-sartname-icerik">
                {KURALLAR.map(([k, f]) => { const r = f({ sayfa, sekil }); return <div key={k} className="ttr-kural"><I n={r === true ? 'circle-check' : 'circle'} s={14} />{k}</div> })}
                <div className="etk" style={{ fontSize: 11.5, marginTop: 4 }}>Sayfa sınırı yüklenen dosyalardan otomatik kontrol edilir, diğerleri son okumada kaptan işaretler.</div>
                <div className="ttr-uyari"><I n="alert" s={13} /> Yapay zekâyla yazılmış metin diskalifiye sebebi. Her bölümü sorumlusu kendisi yazar.</div>
              </div>
            </details>
          </div>
        </div>

        <div className="blok" style={{ padding: 0, marginTop: 14 }}>
          <div className="ttr-liste-bas"><div><h3 style={{ margin: 0 }}>Rapor bölümleri</h3><span className="etk">Detay ve dosyalar için bir bölüm seç</span></div><div className="ttr-liste-arac"><span className="etk">{gorunenListe.length} bölüm</span><Secici<'hepsi' | BirimId> kucuk genislik={190} yer="Tüm birimler" deger={birimFiltre} degis={(v) => { setBirimFiltre(v); setSec(null) }} secenekler={[{ id: 'hepsi', ad: 'Tüm birimler' }, ...(['genel', 'elektronik', 'mekanik', 'kompozit'] as BirimId[]).map((bi) => ({ id: bi, ad: birim(bi).ad }))]} /></div></div>
          <div className="ttr-satir ttr-bas etk"><span>Bölüm</span><span>Puan</span><span>Sorumlu</span><span>Son sürüm</span><span>Durum</span></div>
          {gorunenListe.map((x) => {
            const o = son(x)
            return (
              <button key={x.id} className={`ttr-satir ${sec === x.id ? 'secili' : ''}`} onClick={() => setSec(x.id)}>
                <span className="ttr-bolum-ad"><i className="ttr-nokta" style={{ background: birim(x.birim).renk }} /><span><b>{x.ad}</b><small>{birim(x.birim).kisa} · son gün {tarihY(x.son)}{x.durum !== 'bitti' && x.son < bugunStr() && <b className="ttr-gec"> · gecikti</b>}</small></span></span>
                <span className="mono">{x.puan}</span>
                <span className="ttr-kisiler">{x.sorumlu.map((id) => <Av key={id} u={s.uye(id)} s={22} />)}<span className="etk">{x.sorumlu.map((id) => s.uye(id)?.ad.split(' ')[0]).join(', ') || 'Atanmadı'}</span></span>
                <span className="etk">{o ? `v${o.no} · ${o.sayfa} s · ${o.kelime.toLocaleString('tr')} kelime` : 'Henüz dosya yok'}</span>
                <span><Rozet d={x.durum} /></span>
              </button>
            )
          })}
        </div>
      </div>

      {b && (
        <div className="ttr-panel">
          <div className="ttr-panel-ust">
            <div><div className="etk">{birim(b.birim).ad} · {b.puan} puan · son gün {tarihY(b.son)}{b.durum !== 'bitti' && b.son < bugunStr() && <b style={{ color: '#E0313B' }}> · gecikti</b>}</div><h2 style={{ margin: '2px 0 6px' }}>{b.ad}</h2><Rozet d={b.durum} /></div>
            <button className="ikon-btn" onClick={() => setSec(null)}><I n="x" s={16} /></button>
          </div>
          <div className="ttr-sorumlu">
            <div className="etk" style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Sorumlular {yetkili(b) && <span style={{ fontWeight: 400 }}>· kaptan değiştirebilir</span>}</div>
            <div className="etiket-satir" style={{ alignItems: 'center' }}>
              {b.sorumlu.map((id) => { const u = s.uye(id); return (
                <span key={id} className="ttr-kisi"><Av u={u} s={20} />{u?.ad}{yetkili(b) && <button aria-label="Çıkar" onClick={() => sorumluYap(b.id, b.sorumlu.filter((x) => x !== id))}><I n="x" s={11} /></button>}</span>) })}
              {!b.sorumlu.length && <span className="etk">Henüz sorumlu yok</span>}
              {yetkili(b) && <Secici kucuk ara genislik={300} yer="+ Sorumlu ekle" deger={undefined} degis={(id: string) => sorumluYap(b.id, [...b.sorumlu, id])}
                secenekler={kisiSecenek(s.veri.uyeler.filter((u) => !b.sorumlu.includes(u.id)))} />}
            </div>
          </div>
          {yetkili(b) && <div className="ttr-son"><span className="etk">Son gün</span><TarihSecici deger={b.son} genislik={200} degis={(t) => { setBolumler((l) => l.map((y) => (y.id === b.id ? { ...y, son: t } : y))); s.kaydet('ttr', `TTR: ${b.ad} bölümünün son gününü ${t} yaptı`) }} /></div>}
          {b.sorumlu.includes(ben.id) && <div className="ttr-yukle">
            <I n="upload" s={18} /><div><b>Yeni sürüm yükle</b><div className="etk">Word veya PDF. Sayfa, kelime ve şekil sayısı dosyadan okunur.</div></div>
            <button className="btn kucuk" disabled={yukleniyor} onClick={() => dosyaGir.current?.click()}>{yukleniyor ? 'Okunuyor…' : 'Dosya seç'}</button>
            <input ref={dosyaGir} type="file" hidden accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void yukle(b, f) }} />
          </div>}
          {b.sorumlu.includes(ben.id) && (b.durum === 'taslak' || b.durum === 'duzeltme') && <button className="btn ince" style={{ width: '100%', marginBottom: 12 }} onClick={() => durumYap(b.id, 'inceleme')}><I n="send" s={14} /> İncelemeye gönder</button>}
          {yetkili(b) && !b.sorumlu.includes(ben.id) && b.durum === 'inceleme' && (
            <div className="ttr-inceleme">
              <b>Kaptan incelemesi</b>
              <textarea className="alan" rows={2} placeholder="Not yaz (isteğe bağlı)" value={not} onChange={(e) => setNot(e.target.value)} />
              <div style={{ display: 'flex', gap: 8 }}><button className="btn kucuk" onClick={() => durumYap(b.id, 'bitti', not || 'Onaylandı.')}><I n="check" s={13} /> Onayla</button><button className="btn ince kucuk" onClick={() => durumYap(b.id, 'duzeltme', not || 'Düzeltme istendi.')}>Düzeltme iste</button></div>
            </div>
          )}
          {(() => {
            const testler = s.veri.testler.filter((x) => b.testler?.includes(x.id)), dosyalar = s.veri.dosyalar.filter((x) => b.dosyalar?.includes(x.id))
            const degistirir = yetkili(b) || b.sorumlu.includes(ben.id)
            return <div className="ttr-kanit">
              <div className="ttr-kanit-bas"><h3>Kanıtlar</h3>{degistirir && <Secici kucuk ara sagaYasla genislik={170} yer="+ Kayıt ya da dosya" deger={undefined} degis={(k: string) => kanitYap(b, k, true)} secenekler={kanitSecenek(b)} />}</div>
              {!testler.length && !dosyalar.length && <div className="etk">{degistirir ? 'Bu bölümü destekleyen testleri, fotoğrafları ve çizimleri buraya bağla. Yazarken hepsi elinin altında olur.' : 'Henüz kanıt bağlanmadı.'}</div>}
              {testler.map((x) => (
                <div key={x.id} className="ttr-kanit-satir">
                  <button type="button" className="ttr-kanit-ac" onClick={() => s.git({ sayfa: 'test', sekme: x.id })}><I n={x.tur === 'ariza' ? 'alert' : 'flask'} s={15} /><span><b>{x.baslik}</b><small>{tr.kisa(x.tarih)} · {x.altSistem}{x.olcumler.length > 0 && <> · <span>{`${x.olcumler.length} ölçüm`}</span></>}{x.ekler.length > 0 && <> · <span>{`${x.ekler.length} ek`}</span></>}</small></span></button>
                  <Etiket c={SONUC[x.sonuc][1]}>{SONUC[x.sonuc][0]}</Etiket>
                  {degistirir && <button type="button" className="ikon-btn" aria-label="Bağlantıyı kaldır" onClick={() => kanitYap(b, `t:${x.id}`, false)}><I n="x" s={13} /></button>}
                </div>
              ))}
              {dosyalar.map((x) => (
                <div key={x.id} className="ttr-kanit-satir"><div className="ttr-kanit-ac"><EkKart e={x} /></div>{degistirir && <button type="button" className="ikon-btn" aria-label="Bağlantıyı kaldır" onClick={() => kanitYap(b, `d:${x.id}`, false)}><I n="x" s={13} /></button>}</div>
              ))}
            </div>
          })()}
          <h3 style={{ marginTop: 6 }}>Sürümler</h3>
          {(() => { const pay = sayfaPayi(bolumler, b), sonSayfa = son(b)?.sayfa ?? 0; return <div className="etk" style={{ marginBottom: 8, color: sonSayfa > pay ? 'color-mix(in srgb, #E0782E 58%, var(--yazi))' : undefined }}>{sonSayfa > pay ? `Son sürüm ${sonSayfa} sayfa, puanına düşen yaklaşık ${pay} sayfayı aşıyor` : `Puanına düşen yaklaşık ${pay} sayfa`}</div> })()}
          {b.surumler.length === 0 && <div className="bos" style={{ padding: 20 }}>Henüz dosya yüklenmedi.</div>}
          {[...b.surumler].reverse().map((v) => (
            <div key={v.no} className="ttr-surum">
              <div className="ttr-dosya" role="button" title="Dosyayı aç" onClick={() => { setOnizle({ b, v }); setSayfaNo(1) }}><I n="file-text" s={16} /><div style={{ flex: 1, minWidth: 0 }}><b>v{v.no} · {v.dosya}</b><div className="etk">{s.uye(v.yukleyen)?.ad} · {v.zaman.slice(8, 10)}.{v.zaman.slice(5, 7)} {v.zaman.slice(11)}</div></div><span className="etk mono">{v.sayfa} s · {v.sekil} şekil</span></div>
              {v.not && <div className="ttr-not"><Av u={s.uye(v.notYazan!)} s={20} /><div><b>{s.uye(v.notYazan!)?.ad}</b> {v.not}</div></div>}
            </div>
          ))}
        </div>
      )}
      {onizle && (
        <Pencere kapat={() => setOnizle(null)} genislik={760}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, paddingRight: 36 }}>
            <I n="file-text" s={18} /><div style={{ flex: 1, minWidth: 0 }}><b>{onizle.v.dosya}</b><div className="etk">v{onizle.v.no} · {s.uye(onizle.v.yukleyen)?.ad} · {onizle.v.sayfa} sayfa · {onizle.v.kelime.toLocaleString('tr')} kelime · {onizle.v.sekil} şekil</div></div>
            <button className="btn ince kucuk" onClick={async () => { const r = await dosyaIndirRef(onizle.v.ref, onizle.v.dosya); s.tost(r === 'yok' ? `${onizle.v.dosya} örnek kayıt, dosyası yok` : r === 'tamam' ? `${onizle.v.dosya} indirildi` : `Kaydedildi: İndirilenler/${r.split(/[\\/]/).pop()}`) }}><I n="download" s={13} /> İndir</button>
          </div>
          <div className="ttr-sayfa">
            <div className="ttr-sayfa-ic">
              {sayfaNo === 1 && <><div className="ttr-s-bas">{onizle.b.ad.toLocaleUpperCase('tr')}</div><div className="ttr-s-alt">Alfa Eta Elektrikli Araç Takımı · Teknik Tasarım Raporu 2027</div></>}
              {Array.from({ length: 4 }, (_, i) => <div key={i}><div className="ttr-s-baslik">{sayfaNo}.{i + 1} {['Genel bakış', 'Tasarım gereksinimleri', 'Uygulama', 'Test ve doğrulama'][i]}</div><p>{onizle.b.ad} bölümünün bu kısmında sistemin amacı, şartnamedeki ilgili maddeler ve takımın bu sezon yaptığı seçimler anlatılır. Ölçüm sonuçları tablolarla, karar gerekçeleri kaynaklarıyla birlikte verilir.</p>{i === 1 && <div className="ttr-s-sekil">Şekil {sayfaNo}.{i + 1}</div>}</div>)}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
            <span className="etk" style={{ flex: 1, fontSize: 12 }}>Şimdilik örnek önizleme gösteriliyor. Yüklenen Word ya da PDF dosyasının kendisi sonraki sürümde açılacak.</span>
            <button className="ikon-btn" disabled={sayfaNo <= 1} onClick={() => setSayfaNo(sayfaNo - 1)}><I n="chevron-left" s={16} /></button>
            <span className="etk mono">{sayfaNo} / {onizle.v.sayfa}</span>
            <button className="ikon-btn" disabled={sayfaNo >= onizle.v.sayfa} onClick={() => setSayfaNo(sayfaNo + 1)}><I n="chevron-right" s={16} /></button>
          </div>
        </Pencere>
      )}
    </>
  )
}
