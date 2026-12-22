// Test Günlüğü: herkes tüm birimlerin test ve arıza kayıtlarını görür. Filtreler: tür, birim, alt sistem, kişi, durum, arama.
// Kayıt formu bölümlere ayrılı, sadece başlık ve birim zorunlu.
import { useState, type ReactNode } from 'react'
import { ALT_SISTEMLER, bugunStr, type BirimId, type Ek, type Olcum, type Test } from '../data/demo'
import { ttrListesi } from '../data/ttr'
import { yeniId } from '../hesap'
import GorselGoruntuleyici from '../GorselGoruntuleyici'
import HizliAriza from '../hizliAriza'
import { useS } from '../store'
import { Av, BirimRozet, birimSecenek, DepoImg, ekleriYukle, EkKart, I, kisiSecenek, Pencere, Rozet, Secici, Sekme, useTarih, Ust } from '../ui'
import TelemetriAnalizModal from '../TelemetriAnalizModal'

export const SONUC: Record<Test['sonuc'], [string, string]> = {
  basarili: ['Başarılı', '#2E9E5B'], sorunlu: ['Sorunlu', '#E0782E'], acik: ['Açık arıza', '#D93838'], inceleniyor: ['İnceleniyor', '#E5A11B'], cozuldu: ['Çözüldü', '#3E7BE0'],
}
const ONEM: Record<NonNullable<Test['onem']>, [string, string]> = { dusuk: ['Düşük', '#8E8E93'], orta: ['Orta', '#E5A11B'], yuksek: ['Yüksek', '#E0782E'], kritik: ['Kritik · güvenlik', '#D93838'] }
const NEREDE: Record<NonNullable<Test['nerede']>, string> = { test: 'Test sırasında', surus: 'Sürüşte', atolye: 'Atölyede', yaris: 'Yarışta' }
const BIRIMLER_T: BirimId[] = ['elektronik', 'mekanik', 'kompozit']
const sayi = (x?: string) => { const m = x?.replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : null }
/** Ölçüm beklenen aralıkta mı: null = aralık girilmemiş */
export function olcumUygun(o: Olcum): boolean | null {
  const d = sayi(o.deger), mn = sayi(o.min), mx = sayi(o.max)
  if (d === null || (mn === null && mx === null)) return null
  return (mn === null || d >= mn) && (mx === null || d <= mx)
}
const simdi = () => { const n = new Date(); return `${bugunStr()}T${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}` }

/** Tarayıcıda gösterilebilen, depoda duran fotoğraf (HEIC gösterilemez, dosya olarak kalır) */
const fotoMu = (e: Ek) => !!e.ref && e.tur === 'gorsel' && !/\.heic$/i.test(e.ad)

const Bolum = ({ b, children }: { b: string; children: ReactNode }) => <><div className="tg-bas">{b}</div><div className="tg-icerik">{children}</div></>

export default function TestGunlugu() {
  const s = useS()
  const { ben, veri, t, kaptan } = s
  const tr = useTarih()
  const [tur, setTur] = useState<'hepsi' | 'test' | 'ariza'>('hepsi')
  const [bf, setBf] = useState<BirimId | 'hepsi'>('hepsi')
  const [af, setAf] = useState('hepsi')
  const [kf, setKf] = useState('hepsi')
  const [df, setDf] = useState<Test['sonuc'] | 'hepsi'>('hepsi')
  const [ara, setAra] = useState('')
  const [sec, setSec] = useState<string | null>(s.konum.sayfa === 'test' && s.konum.sekme !== 'yeni' ? s.konum.sekme ?? null : null)
  const [yeni, setYeni] = useState<{ ilk: Partial<Test>; duzenle?: Test } | null>(s.konum.sekme === 'yeni' ? { ilk: {} } : null)
  const [logAnalizAcik, setLogAnalizAcik] = useState(false)
  const [hizli, setHizli] = useState(false)
  const [foto, setFoto] = useState<Ek | null>(null)
  const [silOnay, setSilOnay] = useState<Test | null>(null)
  const [yorum, setYorum] = useState('')
  const q = ara.trim().toLocaleLowerCase('tr')
  const liste = veri.testler.filter((x) => (tur === 'hepsi' || x.tur === tur) && (bf === 'hepsi' || x.birim === bf) && (af === 'hepsi' || x.altSistem === af) && (kf === 'hepsi' || x.yapanlar.includes(kf) || x.sorumlu === kf) && (df === 'hepsi' || x.sonuc === df)
    && (!q || [x.baslik, x.amac, x.sorun, x.cozum, x.belirtiler, x.olasiNeden, x.altSistem].some((y) => y?.toLocaleLowerCase('tr').includes(q)))).sort((a, b) => b.tarih.localeCompare(a.tarih))
  const secili = veri.testler.find((x) => x.id === sec) ?? liste[0]
  const acikAriza = veri.testler.filter((x) => x.tur === 'ariza' && x.sonuc !== 'cozuldu').length
  const altlar = bf === 'hepsi' ? BIRIMLER_T.flatMap((b) => (veri.alanlar ?? ALT_SISTEMLER)[b] ?? []) : (veri.alanlar ?? ALT_SISTEMLER)[bf] ?? []
  const filtreVar = bf !== 'hepsi' || af !== 'hepsi' || kf !== 'hepsi' || df !== 'hepsi' || !!q
  const guncelle = (id: string, p: Partial<Test>, metin: string) => {
    s.guncelle((v) => ({ ...v, testler: v.testler.map((x) => (x.id === id ? { ...x, ...p, gecmis: [...(x.gecmis ?? []), { zaman: simdi(), kisi: ben!.id, metin, durum: p.sonuc }] } : x)) }))
  }
  const durumDegis = (x: Test, sonuc: Test['sonuc']) => { guncelle(x.id, { sonuc }, `durumu "${SONUC[sonuc][0]}" yaptı`); s.kaydet('test', `${x.baslik} kaydının durumunu ${SONUC[sonuc][0]} yaptı`); s.tost(`Durum: ${SONUC[sonuc][0]}`) }
  const duzenleyebilir = (x: Test) => kaptan || x.birim === ben!.birim || x.yapanlar.includes(ben!.id)
  const sil = (x: Test) => {
    s.guncelle((v) => ({ ...v, testler: v.testler.filter((y) => y.id !== x.id) }))
    s.kaydet('test', `${x.tur === 'ariza' ? 'Arıza' : 'Test'} kaydını sildi: ${x.baslik}`)
    s.tost('Kayıt silindi')
    if (sec === x.id) setSec(null)
    setSilOnay(null)
  }

  return (
    <>
      <Ust baslik={t('Test Günlüğü')} alt={`${veri.testler.filter((x) => x.tur === 'test').length} test · ${acikAriza ? `${acikAriza} açık arıza` : 'açık arıza yok'}`}>
        <div className="sag" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <Sekme secenek={[['hepsi', t('Tümü')], ['test', t('Testler')], ['ariza', t('Arızalar')]]} deger={tur} degis={setTur} />
          <button type="button" className="btn ince" onClick={() => setLogAnalizAcik(true)}><I n="activity" s={15} /> CSV Analiz</button>
          <button type="button" className="btn ince" onClick={() => setHizli(true)}><I n="camera" s={15} /> Arıza bildir</button>
          <button className="btn" onClick={() => setYeni({ ilk: {} })}><I n="plus" s={15} /> {t('Yeni kayıt')}</button>
        </div>
      </Ust>
      <div className="icerik">
        <div className="tg-filtre">
          <div className="yazma" style={{ padding: '3px 10px', width: 220 }}><I n="search" s={14} c="var(--soluk)" /><input placeholder="Kayıtlarda ara" value={ara} onChange={(e) => setAra(e.target.value)} /></div>
          <Secici<string> kucuk genislik={150} deger={bf} degis={(v) => { setBf(v as BirimId | 'hepsi'); setAf('hepsi') }} secenekler={[{ id: 'hepsi', ad: 'Tüm birimler' }, ...birimSecenek(BIRIMLER_T)]} />
          <Secici<string> kucuk ara genislik={190} deger={af} degis={setAf} secenekler={[{ id: 'hepsi', ad: 'Tüm alt sistemler' }, ...altlar.map((a) => ({ id: a, ad: a }))]} />
          <Secici<string> kucuk ara genislik={180} deger={kf} degis={setKf} secenekler={[{ id: 'hepsi', ad: 'Herkes' }, ...kisiSecenek(veri.uyeler)]} />
          <Secici<string> kucuk genislik={150} deger={df} degis={(v) => setDf(v as Test['sonuc'] | 'hepsi')} secenekler={[{ id: 'hepsi', ad: 'Tüm durumlar' }, ...(Object.keys(SONUC) as Test['sonuc'][]).map((k) => ({ id: k, ad: SONUC[k][0] }))]} />
          {filtreVar && <button className="etk giris-link" onClick={() => { setBf('hepsi'); setAf('hepsi'); setKf('hepsi'); setDf('hepsi'); setAra('') }}>Filtreleri temizle</button>}
          <span className="etk" style={{ marginLeft: 'auto' }}>{liste.length} kayıt</span>
        </div>
        <div className="izgara" style={{ gridTemplateColumns: 'minmax(300px, 1fr) 1.4fr' }}>
          <div className="blok" style={{ padding: 8, alignSelf: 'start' }}>
            {liste.length === 0 && <div className="bos">Bu filtrede kayıt yok.</div>}
            {liste.map((x) => (
              <button key={x.id} onClick={() => setSec(x.id)} className="agac-kart" style={{ ['--c' as string]: SONUC[x.sonuc][1], border: 0, borderRadius: 9, background: secili?.id === x.id ? 'var(--dolgu)' : undefined, marginBottom: 2, alignItems: 'flex-start' }}>
                <span style={{ width: 30, height: 30, borderRadius: 8, flexShrink: 0, display: 'grid', placeItems: 'center', background: `color-mix(in srgb, ${SONUC[x.sonuc][1]} 15%, var(--panel))`, color: SONUC[x.sonuc][1] }}><I n={x.tur === 'ariza' ? 'alert' : 'flask'} s={15} /></span>
                <div style={{ minWidth: 0, flex: 1 }}><b>{x.baslik}</b><div className="etk">{tr.kisa(x.tarih)} · {x.altSistem || 'Alt sistem yazılmadı'} · {x.yapanlar.map((id) => s.uye(id)?.ad.split(' ')[0]).join(', ')}</div></div>
                <div style={{ display: 'grid', gap: 4, justifyItems: 'end' }}><Rozet c={SONUC[x.sonuc][1]}>{SONUC[x.sonuc][0]}</Rozet>{x.onem === 'kritik' && x.sonuc !== 'cozuldu' && <Rozet c="#D93838">Kritik</Rozet>}{x.eksik && <Rozet c="#6B7280">Ayrıntı eksik</Rozet>}</div>
              </button>
            ))}
          </div>
          {secili && (
            <div className="blok">
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6, flexWrap: 'wrap' }}>
                <Rozet c={SONUC[secili.sonuc][1]}>{SONUC[secili.sonuc][0]}</Rozet><BirimRozet b={secili.birim} />
                {secili.onem && <Rozet c={ONEM[secili.onem][1]}>{ONEM[secili.onem][0]}</Rozet>}
                <span className="etk">{secili.tur === 'ariza' ? 'Arıza kaydı' : 'Test kaydı'} · {tr.uzun(secili.tarih)}{secili.saat ? ` · ${secili.saat}` : ''}{secili.nerede ? ` · ${NEREDE[secili.nerede]}` : ''}</span>
                {duzenleyebilir(secili) && (
                  <span style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
                    <button className="btn ince kucuk" onClick={() => setYeni({ ilk: secili, duzenle: secili })}><I n="pencil" s={13} /> Düzenle</button>
                    <button className="btn kirmizi-cizgi kucuk" onClick={() => setSilOnay(secili)}><I n="trash" s={13} /> Sil</button>
                  </span>
                )}
              </div>
              <h2 style={{ margin: '4px 0 10px', fontSize: 18 }}>{secili.baslik}</h2>
              {secili.eksik && (
                <div className="tg-eksik"><span>Hızlı kayıt, ayrıntıları henüz yazılmadı.</span>
                  {duzenleyebilir(secili) && <button type="button" className="btn ince kucuk" onClick={() => setYeni({ ilk: secili, duzenle: secili })}>Ayrıntıları tamamla</button>}
                </div>
              )}
              <div className="etk" style={{ fontWeight: 600, marginBottom: 4 }}>ALT SİSTEM · {secili.tur === 'ariza' ? 'BİLDİREN' : 'YAPANLAR'}</div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 14, flexWrap: 'wrap' }}>
                <b>{secili.altSistem || 'Yazılmadı'}</b><span className="etk">·</span>
                {secili.yapanlar.map((id) => <span key={id} style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}><Av u={s.uye(id)} s={20} />{s.uye(id)?.ad}</span>)}
                {secili.sorumlu && <><span className="etk">· sorumlu</span><span style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}><Av u={s.uye(secili.sorumlu)} s={20} />{s.uye(secili.sorumlu)?.ad}</span></>}
              </div>
              <Bolum b={secili.tur === 'ariza' ? 'NE OLDU' : 'AMAÇ'}><div className="secilebilir">{secili.amac || (secili.eksik && secili.baslik) || <span className="etk">Yazılmamış</span>}</div></Bolum>
              {secili.belirtiler && <Bolum b="BELİRTİLER">{secili.belirtiler}</Bolum>}
              {secili.cihazlar && <Bolum b="KULLANILAN CİHAZLAR">{secili.cihazlar}</Bolum>}
              {secili.kosullar && <Bolum b="TEST KOŞULLARI">{secili.kosullar}</Bolum>}
              {!!secili.adimlar?.length && <Bolum b="ADIMLAR"><ol className="tg-adim">{secili.adimlar.map((a, i) => <li key={i}>{a}</li>)}</ol></Bolum>}
              {secili.olcumler.length > 0 && (
                <Bolum b="ÖLÇÜMLER">
                  <table className="tablo"><thead><tr><th>Ölçüm</th><th>Değer</th><th>Beklenen</th><th></th></tr></thead>
                    <tbody>{secili.olcumler.map((o, i) => { const u = olcumUygun(o); return (
                      <tr key={i}><td>{o.ad}{o.not && <div className="etk" style={{ fontSize: 12 }}>{o.not}</div>}</td><td><b>{o.deger}</b>{o.birim ? ` ${o.birim}` : ''}</td><td className="etk">{o.min || o.max ? `${o.min || '…'} – ${o.max || '…'}${o.birim ? ` ${o.birim}` : ''}` : ''}</td>
                        <td>{u !== null && <span className="tg-uygun" style={{ color: `color-mix(in srgb, ${u ? '#2E9E5B' : '#D93838'} 58%, var(--yazi))` }}><I n={u ? 'circle-check' : 'alert'} s={13} /> {u ? 'Uygun' : 'Uygun değil'}</span>}</td></tr>) })}</tbody></table>
                </Bolum>
              )}
              {secili.olasiNeden && <Bolum b="OLASI NEDEN">{secili.olasiNeden}</Bolum>}
              {secili.geciciOnlem && <Bolum b="GEÇİCİ ÖNLEM">{secili.geciciOnlem}</Bolum>}
              {secili.sorun && <div style={{ background: 'color-mix(in srgb, #E0782E 12%, var(--panel))', borderRadius: 10, padding: '9px 12px', marginBottom: 10 }}><b>{secili.tur === 'test' ? 'Gözlem / sorun: ' : 'Sorun: '}</b>{secili.sorun}</div>}
              {secili.cozum && <div style={{ background: 'color-mix(in srgb, #2E9E5B 12%, var(--panel))', borderRadius: 10, padding: '9px 12px', marginBottom: 10 }}><b>{secili.tur === 'ariza' ? 'Kalıcı çözüm: ' : 'Çözüm: '}</b>{secili.cozum}</div>}
              {secili.sonrakiAdim && <Bolum b="SONRAKİ ADIM">{secili.sonrakiAdim}</Bolum>}
              {secili.iliskili && veri.testler.some((x) => x.id === secili.iliskili) && <Bolum b="İLİŞKİLİ KAYIT"><button className="giris-link" onClick={() => setSec(secili.iliskili!)}>{veri.testler.find((x) => x.id === secili.iliskili)!.baslik}</button></Bolum>}
              {secili.ekler.some(fotoMu) && <div className="tg-fotolar">{secili.ekler.filter(fotoMu).map((x) => <button key={x.ref} type="button" aria-label="Fotoğrafı büyüt" onClick={() => setFoto(x)}><DepoImg src={x.ref} alt={x.ad} /></button>)}</div>}
              {secili.ekler.some((x) => !fotoMu(x)) && <div className="etiket-satir" style={{ marginBottom: 12 }}>{secili.ekler.filter((x) => !fotoMu(x)).map((x, i) => <EkKart key={i} e={x} />)}</div>}
              {(() => { const l = ttrListesi(veri).filter((x) => x.testler?.includes(secili.id)); return l.length > 0 && <Bolum b="TTR BÖLÜMÜ"><div className="etiket-satir">{l.map((x) => <button key={x.id} type="button" className="giris-link" onClick={() => s.git({ sayfa: 'ttr', sekme: x.id })}>{x.ad}</button>)}</div></Bolum> })()}
              {duzenleyebilir(secili) && (
                <div className="cizgi-ust" style={{ paddingTop: 12, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span className="etk">Durumu güncelle:</span>
                  <Secici<Test['sonuc']> kucuk deger={secili.sonuc} degis={(v) => durumDegis(secili, v)} secenekler={((secili.tur === 'ariza' ? ['acik', 'inceleniyor', 'cozuldu'] : ['basarili', 'sorunlu']) as Test['sonuc'][]).map((k) => ({ id: k, ad: SONUC[k][0] }))} />
                  {secili.tur === 'test' && secili.sonuc === 'sorunlu' && !veri.testler.some((x) => x.iliskili === secili.id) && (
                    <button className="btn ince kucuk" style={{ marginLeft: 'auto' }} onClick={() => setYeni({ ilk: { tur: 'ariza', birim: secili.birim, altSistem: secili.altSistem, baslik: secili.baslik, amac: secili.sorun ?? '', iliskili: secili.id } })}><I n="alert" s={13} /> Bu testten arıza aç</button>
                  )}
                </div>
              )}
              {(secili.gecmis?.length ?? 0) > 0 && (
                <div style={{ marginTop: 14 }}>
                  <div className="etk" style={{ fontWeight: 600, marginBottom: 6 }}>GÜNCELLEMELER</div>
                  {secili.gecmis!.map((g, i) => (
                    <div key={i} className="tg-gecmis"><Av u={s.uye(g.kisi)} s={20} /><div><b>{s.uye(g.kisi)?.ad.split(' ')[0]}</b> {g.metin} <span className="etk">· {tr.kisa(g.zaman.slice(0, 10))} {g.zaman.slice(11, 16)}</span></div></div>
                  ))}
                </div>
              )}
              <div className="tg-yorum">
                <input className="alan" placeholder="Güncelleme ya da not yaz (ör. sigorta değiştirildi, tekrar denenecek)" value={yorum} onChange={(e) => setYorum(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && yorum.trim()) { guncelle(secili.id, {}, `: ${yorum.trim()}`); setYorum('') } }} />
                <button className="btn ince kucuk" disabled={!yorum.trim()} onClick={() => { guncelle(secili.id, {}, `: ${yorum.trim()}`); setYorum('') }}>Ekle</button>
              </div>
            </div>
          )}
        </div>
      </div>
      {yeni && <TestKayitFormu ilk={yeni.ilk} duzenle={yeni.duzenle} kapat={() => setYeni(null)} sec={setSec} />}
      {hizli && <HizliAriza kapat={() => setHizli(false)} kaydedildi={setSec} />}
      {foto && <Pencere kapat={() => setFoto(null)} sinif="onizleme" genislik={1020} style={{ width: undefined }}><div><EkKart e={foto} /></div><div className="onizleme-kutu"><GorselGoruntuleyici>{(stil) => <DepoImg src={foto.ref} alt={foto.ad} draggable={false} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', ...stil }} />}</GorselGoruntuleyici></div></Pencere>}
      {logAnalizAcik && <TelemetriAnalizModal kapat={() => setLogAnalizAcik(false)} testeAktar={(ilk) => setYeni({ ilk })} />}
      {silOnay && (
        <Pencere kapat={() => setSilOnay(null)} genislik={420}>
          <h2>Kaydı sil</h2>
          <p style={{ margin: '8px 0 16px', fontSize: 13.5, lineHeight: 1.5 }}><b>{silOnay.baslik}</b> kaydını listeden kaldırmak istediğine emin misin?</p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button className="btn ince" onClick={() => setSilOnay(null)}>Vazgeç</button>
            <button className="btn kirmizi" onClick={() => sil(silOnay)}><I n="trash" s={14} /> Sil</button>
          </div>
        </Pencere>
      )}
    </>
  )
}

export function TestKayitFormu({ ilk, duzenle, kapat, sec, gorevKilit }: { ilk: Partial<Test>; duzenle?: Test; kapat: () => void; sec: (id: string) => void; gorevKilit?: boolean }) {
  const s = useS()
  const { ben, veri } = s
  const ALAN = veri.alanlar ?? ALT_SISTEMLER
  const bir: BirimId = ilk.birim ?? (ben!.birim === 'genel' || ben!.birim === 'sosyal' ? 'elektronik' : ben!.birim)
  const n = new Date()
  const [f, setF] = useState<Partial<Test>>({ tur: 'test', birim: bir, altSistem: ALAN[bir]?.[0] ?? '', tarih: bugunStr(), saat: `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`, yapanlar: [ben!.id], baslik: '', amac: '', ...ilk })
  const [olcum, setOlcum] = useState<Olcum[]>(() => (duzenle?.olcumler.length ? duzenle.olcumler.map((o) => ({ ...o })) : ilk.olcumler?.length ? ilk.olcumler.map((o) => ({ ...o })) : [{ ad: '', deger: '' }]))
  const [adimlar, setAdimlar] = useState<string[]>(() => (duzenle?.adimlar?.length ? [...duzenle.adimlar] : ['']))
  const [ekler, setEkler] = useState<Ek[]>(() => (duzenle?.ekler ? [...duzenle.ekler] : []))
  const ariza = f.tur === 'ariza'
  const set = (p: Partial<Test>) => setF((x) => ({ ...x, ...p }))
  const kaydet = () => {
    if (!f.baslik?.trim()) return s.tost('Başlık yaz')
    const id = duzenle?.id ?? yeniId('ts')
    const sonuc: Test['sonuc'] = duzenle
      ? (ariza ? (['acik', 'inceleniyor', 'cozuldu'].includes(f.sonuc ?? '') ? f.sonuc! : 'acik') : (['basarili', 'sorunlu'].includes(f.sonuc ?? '') ? f.sonuc! : 'basarili'))
      : (ariza ? 'acik' : f.sonuc ?? 'basarili')
    const t: Test = {
      id, tarih: f.tarih ?? bugunStr(), saat: f.saat, baslik: f.baslik.trim(), altSistem: f.altSistem ?? '', birim: f.birim ?? bir, tur: ariza ? 'ariza' : 'test',
      sonuc, yapanlar: f.yapanlar?.length ? f.yapanlar : [ben!.id], amac: f.amac?.trim() ?? '', olcumler: olcum.filter((o) => o.ad.trim() && o.deger.trim()), ekler,
      sorun: f.sorun?.trim() || undefined, cozum: f.cozum?.trim() || undefined, cihazlar: f.cihazlar?.trim() || undefined, kosullar: f.kosullar?.trim() || undefined, adimlar: adimlar.map((a) => a.trim()).filter(Boolean),
      sonrakiAdim: f.sonrakiAdim?.trim() || undefined, iliskili: f.iliskili, nerede: ariza ? f.nerede ?? 'test' : undefined, onem: ariza ? f.onem ?? 'orta' : undefined,
      belirtiler: f.belirtiler?.trim() || undefined, olasiNeden: f.olasiNeden?.trim() || undefined, geciciOnlem: f.geciciOnlem?.trim() || undefined, sorumlu: f.sorumlu,
      gorevGrup: f.gorevGrup ?? duzenle?.gorevGrup,
      eksik: (duzenle?.eksik && !f.altSistem) || undefined,   // alt sistemi seçilince hızlı kayıt tamamlanmış sayılır
      gecmis: duzenle
        ? [...(duzenle.gecmis ?? []), { zaman: simdi(), kisi: ben!.id, metin: duzenle.eksik && f.altSistem ? 'ayrıntıları tamamladı' : 'kaydı düzenledi' }]
        : [{ zaman: simdi(), kisi: ben!.id, metin: ariza ? 'arızayı bildirdi' : 'testi kaydetti', durum: sonuc }],
    }
    if (duzenle) {
      s.guncelle((v) => ({ ...v, testler: v.testler.map((x) => (x.id === duzenle.id ? t : x)) }))
      s.kaydet('test', `${ariza ? 'Arıza' : 'Test'} kaydını düzenledi: ${t.baslik}`)
      s.tost(t.eksik ? 'Kaydedildi. Tamamlamak için alt sistemi de seç.' : 'Kayıt güncellendi')
    } else {
      s.guncelle((v) => ({ ...v, testler: [t, ...v.testler] }))
      s.kaydet('test', `${ariza ? 'Arıza bildirdi' : 'Test kaydetti'}: ${t.baslik}`, `${t.altSistem}${t.onem ? ` · ${ONEM[t.onem][0]}` : ''}`)
      s.tost(ariza && t.onem === 'kritik' ? 'Kritik arıza kaydedildi' : 'Kayıt eklendi')
    }
    sec(id); kapat()
  }
  const metin = (k: keyof Test, a: string, yer: string, uzun?: boolean) => (
    <div className="form-satir"><label>{a}</label>{uzun ? <textarea className="alan" style={{ minHeight: 58 }} placeholder={yer} value={(f[k] as string) ?? ''} onChange={(e) => set({ [k]: e.target.value })} /> : <input className="alan" placeholder={yer} value={(f[k] as string) ?? ''} onChange={(e) => set({ [k]: e.target.value })} />}</div>
  )
  return (
    <Pencere kapat={kapat} genislik={640}>
      <h2>{duzenle ? (ariza ? 'Arıza kaydını düzenle' : 'Test kaydını düzenle') : (ariza ? 'Arıza kaydı' : 'Test kaydı')}</h2>
      <div className="etk" style={{ marginBottom: 12 }}>Sadece başlık ve birim zorunlu, gerisini bildiğin kadar doldur. Kayıt herkese açık, ekip aynı hatayı tekrar yaşamasın.</div>
      {!gorevKilit && <div className="form-satir"><Sekme secenek={[['test', 'Test'], ['ariza', 'Arıza']]} deger={f.tur ?? 'test'} degis={(v) => set({ tur: v })} /></div>}
      <div className="tg-form-bas">Genel</div>
      <div className="form-satir"><label>Başlık *</label><input className="alan" value={f.baslik ?? ''} onChange={(e) => set({ baslik: e.target.value })} placeholder={ariza ? 'Ör. Ön şarj direnci ısınıyor' : 'Ör. BMS hücre dengeleme testi'} autoFocus /></div>
      <div className="yan-yana">
        <div className="form-satir"><label>Birim *</label><Secici<BirimId> deger={f.birim} degis={(x) => set({ birim: x, altSistem: ALAN[x]?.[0] ?? '' })} secenekler={birimSecenek(BIRIMLER_T)} /></div>
        <div className="form-satir"><label>Alt sistem</label><Secici<string> ara deger={f.altSistem} degis={(x) => set({ altSistem: x })} secenekler={(ALAN[f.birim ?? bir] ?? []).map((x) => ({ id: x, ad: x }))} /></div>
      </div>
      <div className="yan-yana">
        <div className="form-satir"><label>Tarih</label><input className="alan" type="date" value={f.tarih} onChange={(e) => set({ tarih: e.target.value })} /></div>
        <div className="form-satir"><label>Saat</label><input className="alan" type="time" value={f.saat} onChange={(e) => set({ saat: e.target.value })} /></div>
      </div>
      <div className="form-satir"><label>{ariza ? 'Bildiren / görenler' : 'Testi yapanlar'}</label>
        <div className="etiket-satir" style={{ alignItems: 'center' }}>
          {(f.yapanlar ?? []).map((id) => <span key={id} className="ttr-kisi"><Av u={s.uye(id)} s={20} />{s.uye(id)?.ad}<button aria-label="Çıkar" onClick={() => set({ yapanlar: f.yapanlar!.filter((x) => x !== id) })}><I n="x" s={11} /></button></span>)}
          <Secici kucuk ara genislik={260} yer="+ Kişi ekle" deger={undefined} degis={(id: string) => set({ yapanlar: [...(f.yapanlar ?? []), id] })} secenekler={kisiSecenek(veri.uyeler.filter((u) => !(f.yapanlar ?? []).includes(u.id)))} />
        </div>
      </div>
      {ariza ? <>
        <div className="tg-form-bas">Arıza</div>
        <div className="yan-yana">
          <div className="form-satir"><label>Nerede oldu?</label><Secici<NonNullable<Test['nerede']>> deger={f.nerede ?? 'test'} degis={(x) => set({ nerede: x })} secenekler={(Object.keys(NEREDE) as NonNullable<Test['nerede']>[]).map((k) => ({ id: k, ad: NEREDE[k] }))} /></div>
          <div className="form-satir"><label>Önem</label><Secici<NonNullable<Test['onem']>> deger={f.onem ?? 'orta'} degis={(x) => set({ onem: x })} secenekler={(Object.keys(ONEM) as NonNullable<Test['onem']>[]).map((k) => ({ id: k, ad: ONEM[k][0], renk: ONEM[k][1] }))} /></div>
        </div>
        {metin('amac', 'Ne oldu?', 'Kısaca ne yaşandığını anlat', true)}
        {metin('belirtiler', 'Belirtiler', 'Ör. 15 dk sonra 78 °C, sürücü güç kesti')}
        {metin('olasiNeden', 'Olası neden', 'Ör. soğutucu yetersiz')}
        {metin('geciciOnlem', 'Geçici önlem', 'Ör. akım sınırı 80 A’e düşürüldü')}
        {metin('cozum', 'Kalıcı çözüm', 'Biliniyorsa')}
        <div className="form-satir"><label>Sorumlu kişi</label><Secici ara genislik="100%" yer="Seç (isteğe bağlı)" deger={f.sorumlu} degis={(id: string) => set({ sorumlu: id })} secenekler={kisiSecenek(veri.uyeler)} /></div>
      </> : <>
        <div className="tg-form-bas">Hazırlık</div>
        {metin('amac', 'Amaç', 'Bu testle neyi doğrulamak istiyorsun?', true)}
        {metin('cihazlar', 'Kullanılan cihazlar', 'Ör. multimetre, osiloskop, elektronik yük')}
        {metin('kosullar', 'Test koşulları', 'Ör. ortam 22 °C, besleme 72 V, akım sınırı 50 A')}
        <div className="form-satir"><label>Adımlar</label>
          {adimlar.map((a, i) => <div key={i} className="tg-adim-satir"><span className="etk">{i + 1}.</span><input className="alan" value={a} placeholder="Adım" onChange={(e) => setAdimlar(adimlar.map((x, j) => (j === i ? e.target.value : x)))} /></div>)}
          <button className="etk" style={{ textAlign: 'left' }} onClick={() => setAdimlar([...adimlar, ''])}>+ adım ekle</button>
        </div>
      </>}
      <div className="tg-form-bas">Ölçümler</div>
      <div className="form-satir">
        <div className="tg-olcum etk" style={{ fontSize: 11.5 }}><span>Ölçüm</span><span>Değer</span><span>Birim</span><span>Beklenen min</span><span>max</span></div>
        {olcum.map((o, i) => { const u = olcumUygun(o); return (
          <div key={i} className="tg-olcum">
            {(['ad', 'deger', 'birim', 'min', 'max'] as const).map((k) => <input key={k} className="alan" style={k === 'deger' && u !== null ? { borderColor: u ? '#2E9E5B' : '#D93838' } : undefined} placeholder={{ ad: 'Ör. Hücre farkı', deger: '40', birim: 'mV', min: '', max: '50' }[k]} value={o[k] ?? ''} onChange={(e) => setOlcum(olcum.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} />)}
          </div>) })}
        <button className="etk" style={{ textAlign: 'left' }} onClick={() => setOlcum([...olcum, { ad: '', deger: '' }])}>+ ölçüm ekle</button>
        <div className="etk" style={{ fontSize: 11.5 }}>Beklenen aralığı girersen değer otomatik "uygun / uygun değil" diye işaretlenir.</div>
      </div>
      {!ariza && <>
        <div className="tg-form-bas">Sonuç</div>
        <div className="form-satir"><Sekme secenek={[['basarili', 'Başarılı'], ['sorunlu', 'Sorunlu']]} deger={(f.sonuc as 'basarili' | 'sorunlu') ?? 'basarili'} degis={(v) => set({ sonuc: v })} /></div>
        {metin('sorun', 'Gözlem / sorun', 'Ne gördün? Beklenmeyen bir şey oldu mu?', true)}
        {metin('sonrakiAdim', 'Sonraki adım', 'Ör. 3 hücreyle tekrar dene')}
      </>}
      <div className="form-satir"><label>Dosya ve fotoğraf</label>
        <div className="etiket-satir">{ekler.map((x, i) => <EkKart key={i} e={x} />)}
          <label className="btn ince kucuk"><I n="paperclip" s={13} /> Ekle<input type="file" multiple hidden onChange={async (e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; const l = await ekleriYukle(f, 'test', s.tost); setEkler((x) => [...x, ...l]) }} /></label>
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}><button className="btn ince" onClick={kapat}>Vazgeç</button><button className="btn" onClick={kaydet}>Kaydet</button></div>
    </Pencere>
  )
}
