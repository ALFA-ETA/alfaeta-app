import { useRef, useState } from 'react'
import { birim, bugunStr, gun, sezonTeslimleri, TOPLANTI_RENK, VARSAYILAN_TAKVIM_NOT, VARSAYILAN_YARISMA, type BirimId, type Ek } from '../data/demo'
import { ttrListesi } from '../data/ttr'
import { duyuruGorur, etkinlikGorur, katilim, takimEnerjisi, siraliEtkinlik, yeniId } from '../hesap'
import { beniEtiketliyor } from '../etiket'
import { useS } from '../store'
import { Av, boyutYaz, dosyaTuru, EkKart, HucreCubuk, I, Pil, Rozet, Secici, useTarih, Ust, yerYazi } from '../ui'

export default function Bugun() {
  const s = useS()
  const { ben, veri, t } = s
  const tr = useTarih()
  const [bildirimAcik, setBildirimAcik] = useState(false)
  const gorevler = veri.gorevler.filter((g) => g.atanan === ben!.id && g.durum === 'bekliyor').sort((a, b) => a.son.localeCompare(b.son))
  const b = bugunStr()
  const hafta = siraliEtkinlik(veri.etkinlikler.filter((e) => e.tarih >= b && e.tarih <= gun(7) && etkinlikGorur(e, ben!))).slice(0, 5)
  const k = katilim(veri, ben!)
  const sonDuyuru = veri.duyurular.filter((d) => duyuruGorur(d, ben!)).sort((a, c) => c.zaman.localeCompare(a.zaman))[0]
  const [okunan, setOkunan] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(`alfaeta-bildirim-${ben!.id}`) || '[]') } catch { return [] } })
  const okundu = (ids: string[]) => { const y = [...new Set([...okunan, ...ids])]; setOkunan(y); try { localStorage.setItem(`alfaeta-bildirim-${ben!.id}`, JSON.stringify(y)) } catch { /* */ } }
  const bt = s.ayar.bildirim
  const tumBildirim = [
    ...veri.mesajlar.filter((m) => m.yazar !== ben!.id && beniEtiketliyor(m.metin, ben!) && s.kanalGorunur(m.kanal)).map((m) => ({ id: `m-${m.id}`, ik: 'message-square', u: s.uye(m.yazar), baslik: `${m.yazar === 'alfaeta' ? 'AlfaEta' : s.uye(m.yazar)?.ad} seni etiketledi`, alt: `#${m.kanal} · ${m.metin.replace(/@herkes |@[^\s]+ /g, '').slice(0, 60)}`, zaman: m.zaman, git: () => s.git({ sayfa: 'kanal', kanal: m.kanal }) })),
    ...veri.duyurular.filter((d) => bt.duyuru && d.yazar !== ben!.id && duyuruGorur(d, ben!)).slice(0, 3).map((d) => ({ id: `d-${d.id}`, ik: 'megaphone', u: s.uye(d.yazar), baslik: `Duyuru: ${d.baslik}`, alt: s.uye(d.yazar)?.ad ?? '', zaman: d.zaman, git: () => s.git({ sayfa: 'kanal', kanal: 'duyurular' }) })),
    ...(bt.gorev ? gorevler.slice(0, 2) : []).map((g) => ({ id: `g-${g.id}`, ik: 'list-checks', u: s.uye(g.atayan), baslik: `Yeni görev: ${g.baslik}`, alt: `${s.uye(g.atayan)?.ad} verdi · son gün ${tr.kisa(g.son)}`, zaman: `${g.son}T00:00`, git: () => s.git({ sayfa: 'gorevler' }) })),
    ...veri.etkinlikler.filter((e) => bt.toplanti && e.hatirlat?.simdi !== false && e.toplanti && e.tarih >= b && etkinlikGorur(e, ben!)).slice(0, 1).map((e) => ({ id: `t-${e.id}`, ik: 'users', u: s.uye(e.duzenleyen), baslik: `Toplantı: ${e.baslik}`, alt: `${tr.kisa(e.tarih)} ${e.saat} · ${yerYazi(e)}`, zaman: `${e.tarih}T${e.saat}`, git: () => s.git({ sayfa: 'takvim', sekme: e.id }) })),
  ]
  const gecTTR = ttrListesi(veri).filter((x) => x.durum !== 'bitti' && x.son < b && (x.sorumlu.includes(ben!.id) || ben!.rol === 'ana' || (ben!.rol === 'kaptan' && ben!.birim === x.birim)))
  tumBildirim.push(...gecTTR.map((x) => ({ id: `ttr-${x.id}-${x.son}`, ik: 'alert', u: undefined, baslik: `TTR: ${x.ad} bölümü gecikti`, alt: `Son gün ${tr.kisa(x.son)} · ${x.sorumlu.map((id) => s.uye(id)?.ad.split(' ')[0]).join(', ') || 'sorumlu yok'}`, zaman: `${x.son}T00:00`, git: () => s.git({ sayfa: 'ttr', sekme: x.id }) })))
  const bildirimler = tumBildirim.filter((x) => !okunan.includes(x.id))
  const bitir = (id: string) => {
    s.guncelle((v) => ({ ...v, gorevler: v.gorevler.map((g) => (g.id === id ? { ...g, durum: 'bitti', bitis: bugunStr() } : g)) }))
    s.kaydet('gorev', `${veri.gorevler.find((g) => g.id === id)?.baslik} görevini bitirdi`)
    s.tost('Görev tamamlandı, kaptanın görecek')
  }

  return (
    <>
      <Ust baslik={t('Bugün')} alt={tr.uzun(b)}>
        <div className="sag" style={{ position: 'relative' }}>
          <button className={`ikon-btn ${bildirimAcik ? 'secili' : ''}`} onClick={() => setBildirimAcik(!bildirimAcik)} data-ipucu={bildirimAcik ? undefined : t('Bildirimler')}>
            <I n="bell" s={19} />{bildirimler.length > 0 && <span className="zil-sayi">{bildirimler.length}</span>}
          </button>
          {bildirimAcik && (
            <>
              <div style={{ position: 'fixed', inset: 0, zIndex: 80 }} onClick={() => setBildirimAcik(false)} />
              <div className="acilir bildirim-pop">
                <div className="arac-baslik"><I n="bell" s={14} /> {t('Bildirimler')}{bildirimler.length > 0 && <span className="etk" style={{ marginLeft: 'auto', fontWeight: 500 }}>{bildirimler.length} okunmamış</span>}</div>
                {bildirimler.map((x) => (
                  <div key={x.id} className="bildirim" onClick={() => { okundu([x.id]); x.git(); setBildirimAcik(false) }}>
                    <span className="bl-av">{x.u ? <Av u={x.u} s={36} /> : <span className="bot-av av" style={{ width: 36, height: 36 }}><img src="/logo-k.png" alt="" /></span>}<span className="bl-ik"><I n={x.ik} s={10} w={2.4} /></span></span>
                    <div style={{ minWidth: 0, flex: 1 }}><div className="bl-baslik">{x.baslik}</div><div className="etk bl-alt">{x.alt}</div><div className="etk" style={{ fontSize: 11 }}>{tr.goreli(x.zaman.slice(0, 10))}{x.zaman.slice(11, 16) !== '00:00' ? ` ${x.zaman.slice(11, 16)}` : ''}</div></div>
                    <button className="bl-tik" data-ipucu="Okundu" onClick={(e) => { e.stopPropagation(); okundu([x.id]) }}><I n="check" s={15} /></button>
                  </div>
                ))}
                {bildirimler.length === 0 && <div className="bos" style={{ padding: '30px 10px' }}><I n="circle-check" s={28} c="#2E9E5B" /><div style={{ marginTop: 8, fontWeight: 600, color: 'var(--yazi)' }}>Yeni bildirimin yok</div><div>Hepsini okudun.</div></div>}
                {bildirimler.length > 0 && <button className="bl-hepsi" onClick={() => okundu(bildirimler.map((x) => x.id))}><I n="check-check" s={15} /> Tümünü okundu olarak işaretle</button>}
              </div>
            </>
          )}
        </div>
      </Ust>
      <div className="icerik">
        <PitDuvari />
        <div className="izgara" style={{ gridTemplateColumns: '1.35fr 1fr' }}>
          <div className="izgara">
            <div className="blok">
              <h3>{t('Sana verilen görevler')} <button className="a" onClick={() => s.git({ sayfa: 'gorevler' })}>{t('Tümü')}</button></h3>
              {gorevler.length === 0 && <div className="bos">Bekleyen görevin yok.</div>}
              {gorevler.map((g) => {
                const gec = g.son < b
                return (
                  <div className="satir" key={g.id}>
                    <div style={{ minWidth: 0 }}><b>{g.baslik}</b><div className="etk" style={gec ? { color: '#D93838' } : undefined}>{s.uye(g.atayan)?.ad.split(' ')[0]} verdi · {gec ? 'süresi geçti' : tr.goreli(g.son)} ({tr.kisa(g.son)})</div></div>
                    <button className="sag btn ince" onClick={() => bitir(g.id)}><I n="check" s={14} /> {t('Bitti')}</button>
                  </div>
                )
              })}
            </div>
            <RaporFormu />
          </div>
          <div className="izgara">
            <div className="blok" data-tur="takvim-ozet">
              <h3>{t('Bu hafta')} <button className="a" onClick={() => s.git({ sayfa: 'takvim' })}>{t('Takvim')}</button></h3>
              {hafta.map((e) => (
                <button key={e.id} className="gun" style={{ width: '100%', textAlign: 'left' }} onClick={() => s.git({ sayfa: 'takvim', sekme: e.id })}>
                  <div className="tarih">{tr.kisaGun(e.tarih)}<b>{tr.gunNo(e.tarih)}</b></div>
                  <div style={{ minWidth: 0 }}><b>{e.baslik}</b><div className="etk">{e.saat} · {yerYazi(e)}</div></div>
                  <span className="sag">{e.toplanti ? <Rozet c={TOPLANTI_RENK}><I n="users" s={11} /> Toplantı</Rozet> : <Rozet c={birim(e.birim).renk}>{birim(e.birim).kisa}</Rozet>}</span>
                </button>
              ))}
            </div>
            <div className="blok">
              <h3>{t('Şarjın')} <span className="a">katılımın · son 5 hafta</span></h3>
              <div style={{ display: 'flex' }}>Genel<b className="sag">%{k.genel.yuzde}</b></div>
              <HucreCubuk yuzde={k.genel.yuzde} renk="#E0313B" />
              {ben!.birim !== 'genel' && (
                <>
                  <div style={{ display: 'flex' }}>{birim(ben!.birim).kisa}<b className="sag">%{k.birim.yuzde}</b></div>
                  <HucreCubuk yuzde={k.birim.yuzde} renk={birim(ben!.birim).renk} />
                </>
              )}
              <div className="etk">{k.genel.geldi + k.birim.geldi} / {k.genel.toplam + k.birim.toplam} çalışmaya katıldın</div>
            </div>
            {sonDuyuru && (
              <button className="blok" style={{ textAlign: 'left' }} onClick={() => s.git({ sayfa: 'kanal', kanal: 'duyurular' })}>
                <h3>{t('Son duyuru')}</h3>
                <div style={{ display: 'flex', gap: 10 }}><Av u={s.uye(sonDuyuru.yazar)} s={30} /><div><b>{s.uye(sonDuyuru.yazar)?.ad}</b> <span className="etk">{tr.goreli(sonDuyuru.zaman)}</span><div style={{ fontWeight: 600, marginTop: 2 }}>{sonDuyuru.baslik}</div><div className="etk" style={{ fontSize: 13 }}>{sonDuyuru.metin}</div></div></div>
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

export function RaporFormu({ kapat }: { kapat?: () => void }) {
  const s = useS()
  const { ben, veri, t } = s
  const tr = useTarih()
  const b = bugunStr()
  const calismalar = veri.etkinlikler.filter((e) => e.tarih <= b && e.tarih >= gun(-14) && !e.toplanti && (e.birim === 'genel' || e.birim === ben!.birim)).sort((a, c) => c.tarih.localeCompare(a.tarih))
  const [calisma, setCalisma] = useState(calismalar[0]?.id ?? '')
  const [metin, setMetin] = useState('')
  const [ekler, setEkler] = useState<Ek[]>([])
  const dosyaRef = useRef<HTMLInputElement>(null)
  const gonder = () => {
    if (!metin.trim()) return s.tost('Önce ne yaptığını yaz')
    const id = yeniId('r')
    const e = veri.etkinlikler.find((x) => x.id === calisma)
    s.guncelle((v) => ({
      ...v,
      raporlar: [{ id, uye: ben!.id, tarih: b, calisma: calisma || undefined, metin: metin.trim(), ekler }, ...v.raporlar],
      dosyalar: [...ekler.map((x, i) => ({ id: `${id}f${i}`, ad: x.ad, klasor: 'rapor', tur: x.tur, boyut: x.boyut, yukleyen: ben!.id, tarih: b, rapor: id })), ...v.dosyalar],
    }))
    setMetin(''); setEkler([])
    s.kaydet('rapor', 'Haftalık rapor yazdı', `${metin.trim().slice(0, 80)}${ekler.length ? `, ${ekler.length} ek` : ''}`)
    s.tost(ekler.length ? `Rapor gönderildi, ${ekler.length} dosya Dosya Arşivi'ne eklendi` : 'Rapor gönderildi')
    void e
    kapat?.()
  }
  return (
    <div className="blok" data-tur="rapor">
      <h3>{t('Haftalık rapor')}</h3>
      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <Secici<string> genislik="100%" deger={calisma} degis={setCalisma} secenekler={[...calismalar.map((e) => ({ id: e.id, ad: e.baslik, alt: `${tr.kisaGun(e.tarih)} ${tr.kisa(e.tarih)}`, ikon: <i className="secici-nokta" style={{ background: e.birim === 'genel' ? '#E8474F' : birim(e.birim as BirimId).renk }} /> })), { id: '', ad: 'Çalışma dışı', alt: 'Evde, kendi başıma', ikon: <I n="laptop" s={14} /> }]} />
      </div>
      <textarea className="alan" placeholder="Bu hafta ne yaptın, ne kaldı? Bir iki cümle yeter." value={metin} onChange={(e) => setMetin(e.target.value)} />
      {ekler.length > 0 && <div className="etiket-satir" style={{ marginTop: 8 }}>{ekler.map((x, i) => <span key={i} style={{ display: 'inline-flex', alignItems: 'center' }}><EkKart e={x} /><button className="ikon-btn" style={{ width: 22, height: 22 }} onClick={() => setEkler(ekler.filter((_, j) => j !== i))}><I n="x" s={12} /></button></span>)}</div>}
      <div style={{ display: 'flex', gap: 8, marginTop: 10, alignItems: 'center' }}>
        <button className="btn ince" onClick={() => dosyaRef.current?.click()} title={t('Dosya ekle')}><I n="plus" s={15} /> {t('Dosya ekle')}</button>
        <input ref={dosyaRef} type="file" multiple hidden onChange={(e) => { const f = [...(e.target.files ?? [])].map((x) => ({ ad: x.name, tur: dosyaTuru(x.name), boyut: boyutYaz(x.size) })); setEkler([...ekler, ...f]); e.target.value = '' }} />
        <span className="etk">Fotoğraflar küçültülerek saklanır</span>
        <button className="sag btn" onClick={gonder}><I n="send" s={14} /> {t('Gönder')}</button>
      </div>
    </div>
  )
}

function PitDuvari() {
  const { veri } = useS()
  const kalan = (t: string) => Math.ceil((new Date(t + 'T00:00').getTime() - new Date(bugunStr() + 'T00:00').getTime()) / 864e5)
  const en = takimEnerjisi(veri)
  const enerji = en.toplam
  const sezon = veri.sezonlar.find((z) => z.aktif)
  const teslimler = [...sezonTeslimleri(sezon)].sort((x, y) => x.tarih.localeCompare(y.tarih))
  const yarisT = teslimler.find((x) => x.yaris) ?? teslimler[teslimler.length - 1]
  const yaris = yarisT ? Math.max(0, kalan(yarisT.tarih)) : 0
  const sonraki = teslimler.filter((x) => kalan(x.tarih) >= 0).slice(0, 4)
  const ay = yarisT ? new Date(yarisT.tarih + 'T00:00').toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' }) : ''
  return (
    <div className="pit">
      <div className="blok">
        <div className="pit-etiket"><I n="battery" s={15} /> Takım enerjisi</div>
        <Pil yuzde={enerji} genislik={190} />
        <div className="enerji-parca">{en.parcalar.map((p) => <span key={p.ad} data-ipucu={`${p.ad}: %${p.yuzde} · enerjiye katkısı ${Math.round(p.yuzde * p.agirlik)} puan (ağırlık %${p.agirlik * 100})`}><i style={{ background: p.renk }} />{p.ad} <b>%{p.yuzde}</b></span>)}</div>
      </div>
      <div className="blok">
        <div className="pit-etiket"><I n="flag" s={15} /> Yarış haftasına</div>
        <div><span className="pit-sayi">{yaris}</span> <span style={{ fontWeight: 650 }}>gün</span></div>
        <div className="etk" style={{ fontSize: 12 }}>{sezon?.yarisma ?? VARSAYILAN_YARISMA}{ay && ` · ${ay}`}{sezon?.arac && ` · ${sezon.arac}`}</div>
      </div>
      <div className="blok">
        <div className="pit-etiket"><I n="calendar" s={15} /> Teslim tarihleri</div>
        <div>{sonraki.map((x) => <div key={x.id} className="teslim"><i style={{ background: x.renk }} />{x.ad}<b>{kalan(x.tarih)} gün</b></div>)}</div>
        <div className="etk" style={{ fontSize: 11.5 }}>{sezon?.takvimNot ?? VARSAYILAN_TAKVIM_NOT}</div>
      </div>
    </div>
  )
}
