// TTR ilerleyişi: herkes kendi bölümünü kendisi yazıp yükler, sistem yüklemelerden ilerlemeyi hesaplar.
// Durum elle girilmez: dosya yok = Başlamadı, yükleme = Taslak, "İncelemeye gönder" = İncelemede, kaptan onayı = Bitti.
import { useRef, useState } from 'react'
import { dosyaBilgi } from '../dosyaOku'
import { aktifSezon, birim, bugunStr, sezonTeslimleri, type BirimId } from '../data/demo'
import { ORAN, TTR_DURUM as DURUM, ttrIlerleme, ttrListesi, type Bolum, type Surum, type TDurum } from '../data/ttr'
import { useS } from '../store'
import { Av, I, kisiSecenek, Pencere, Secici, Sekme, TarihSecici, Ust } from '../ui'
import { DOSYA_SINIR, dosyaIndirRef, dosyaYukle } from '../depo'

const KURALLAR: [string, (t: { sayfa: number; sekil: number }) => boolean | null][] = [
  ['En fazla 200 sayfa', (t) => t.sayfa <= 200], ['Arial 12, kenar 2,5 cm, satır 1,15', () => null], ['Dış kaynaklı şekil en fazla %5', () => null],
  ['Benzerlik en fazla %20, kopya metin en fazla 1 sayfa', () => null], ['Kaynakça IEEE, Arial 10', () => null], ['Word + PDF, en fazla 50 MB', () => null],
]

const tarihY = (t: string) => new Date(t + 'T12:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })

export default function TTR() {
  const s = useS()
  const bolumler = ttrListesi(s.veri)
  const setBolumler = (f: (l: Bolum[]) => Bolum[]) => s.guncelle((v) => ({ ...v, ttr: f(ttrListesi(v)) }))
  const dosyaGir = useRef<HTMLInputElement>(null)
  const [yukleniyor, setYukleniyor] = useState(false)
  const [sec, setSec] = useState<string | null>(s.konum.sayfa === 'ttr' ? s.konum.sekme ?? null : null)
  const [filtre, setFiltre] = useState<'hepsi' | 'benim'>('hepsi')
  const [birimFiltre, setBirimFiltre] = useState<'hepsi' | BirimId>('hepsi')
  const [not, setNot] = useState('')
  const ben = s.ben!
  // Bölümü sadece takım kaptanı ya da o birimin kaptanı yönetir; kişi kendi yazdığı bölümü onaylayamaz
  const yetkili = (x: Bolum) => ben.rol === 'ana' || (ben.rol === 'kaptan' && ben.birim === x.birim)
  const [onizle, setOnizle] = useState<{ b: Bolum; v: Surum } | null>(null)
  const [sayfaNo, setSayfaNo] = useState(1)
  const ilerleme = ttrIlerleme(bolumler)
  const son = (b: Bolum) => b.surumler[b.surumler.length - 1]
  const sayfa = bolumler.reduce((a, b) => a + (son(b)?.sayfa ?? 0), 0)
  const sekil = bolumler.reduce((a, b) => a + (son(b)?.sekil ?? 0), 0)
  const tl = sezonTeslimleri(aktifSezon(s.veri)); const TESLIM = (tl.find((x) => x.id === 'ttr' || x.ad.includes('TTR')) ?? tl[0])?.tarih ?? '2027-05-12'
  const kalanGun = Math.ceil((new Date(TESLIM + 'T00:00').getTime() - Date.now()) / 864e5)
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
  const durumYap = (id: string, d: TDurum, notMetni?: string) => {
    setBolumler((l) => l.map((x) => (x.id === id ? { ...x, durum: d, surumler: notMetni ? x.surumler.map((v, i) => (i === x.surumler.length - 1 ? { ...v, not: notMetni, notYazan: ben.id } : v)) : x.surumler } : x)))
    setNot('')
    const bo = bolumler.find((y) => y.id === id)!
    s.kaydet('ttr', `TTR: ${bo.ad} bölümünü ${d === 'bitti' ? 'onayladı' : d === 'duzeltme' ? 'düzeltmeye gönderdi' : 'incelemeye gönderdi'}`, notMetni)
    s.tost(d === 'bitti' ? 'Bölüm onaylandı' : d === 'duzeltme' ? 'Düzeltme istendi, sorumlulara bildirim gitti' : 'İncelemeye gönderildi, kaptanlara bildirim gitti')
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
    const n = new Date(); const z = `${bugunStr()} ${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`
    const v: Surum = { no, yukleyen: ben.id, zaman: z, dosya: f.name, sayfa: bi.sayfa, kelime: bi.kelime, sekil: bi.sekil, boyut: bi.boyut, ref }
    setBolumler((l) => l.map((y) => (y.id === x.id ? { ...y, durum: 'taslak', surumler: [...y.surumler, v] } : y)))
    s.guncelle((w) => ({ ...w, dosyalar: [{ id: `ttr-${x.id}-${no}`, ad: f.name, klasor: 'ttr', tur: /\.pdf$/i.test(f.name) ? 'pdf' : 'belge', boyut: bi.boyut, ref, yukleyen: ben.id, tarih: bugunStr() }, ...w.dosyalar] }))
    s.kaydet('ttr', `TTR: ${x.ad} bölümüne v${no} yükledi`, f.name)
    s.tost(`v${no} yüklendi · ${bi.sayfa} sayfa, ${bi.kelime.toLocaleString('tr')} kelime, ${bi.sekil} şekil`)
  }
  const Rozet = ({ d }: { d: TDurum }) => <span className="ttr-durum" style={{ color: DURUM[d][1], background: `${DURUM[d][1]}1F` }}>{DURUM[d][0]}</span>

  return (
    <>
      <Ust baslik="TTR İlerleyişi" alt="Teknik Tasarım Raporu 2027">
        <div className="sag"><Sekme secenek={[['hepsi', 'Tüm bölümler'], ['benim', 'Benim bölümlerim']]} deger={filtre} degis={setFiltre} /></div>
      </Ust>
      <div className="icerik">
        <div className="ttr-ust">
          <div className="blok ttr-ozet">
            <div className="ttr-halka" style={{ background: `conic-gradient(var(--ton) ${ilerleme * 360}deg, var(--dolgu) 0)` }}><div><b>%{Math.round(ilerleme * 100)}</b><span className="etk">puana göre</span></div></div>
            <div style={{ display: 'grid', gap: 6 }}>
              <div><b style={{ fontSize: 22 }}>{kalanGun} gün</b> <span className="etk">son teslim tarihine · {tarihY(TESLIM)}</span></div>
              <div className="etk">{bolumler.filter((x) => x.durum === 'bitti').length}/{bolumler.length} bölüm onaylandı · toplam {sayfa} sayfa, {sekil} şekil</div>
              <div className="ttr-cubuk ince"><i style={{ width: `${(sayfa / 200) * 100}%` }} /></div>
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
                <span className="ttr-bolum-ad"><i className="ttr-nokta" style={{ background: birim(x.birim).renk }} /><span><b>{x.ad}</b><small>{birim(x.birim).kisa} · son gün {tarihY(x.son)}</small></span></span>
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
          <h3 style={{ marginTop: 6 }}>Sürümler</h3>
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
