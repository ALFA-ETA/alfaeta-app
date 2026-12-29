import { useEffect, useRef, useState, type ReactNode } from 'react'
import { aktifSezon, aktifSezonGuncelle, ALT_SISTEMLER, birim, bugunStr, ETKINLIK_RENK, gorevAnahtar, gorevAsama, gun, sezonTeslimleri, TOPLANTI_RENK, VARSAYILAN_TAKVIM_NOT, VARSAYILAN_YARISMA, type BirimId, type Ek, type Etkinlik, type Gorev, type Test } from '../data/demo'
import { TTR_DURUM, ttrHiz, ttrListesi, ttrTeslim } from '../data/ttr'
import { duyuruGorur, etkinlikBenim, etkinlikGorur, siraliEtkinlik, yeniId } from '../hesap'
import { beniEtiketliyor } from '../etiket'
import { asamaYap, onayYetkisi, SonGunRozet, tekilGorevler } from '../gorev'
import { yanitBul, YanitDugmeleri, yanitVerilir } from '../yanit'
import { BildirimDaveti } from '../bildirim'
import { siparisAsama } from './MalzemeSiparis'
import HizliAriza from '../hizliAriza'
import { TestKayitFormu } from './TestGunlugu'
import { acikGonderim, acikYanit, sponsorAsama, sponsorBekleyen, sponsorYazilari } from '../sponsor'
import { useS } from '../store'
import { Av, ekleriYukle, EkKart, I, Pencere, Secici, Rozet, TarihSecici, useTarih, Ust, yerYazi } from '../ui'
import { OzelGunSerit } from '../ozelGun'

export default function Bugun() {
  const s = useS()
  const { ben, veri, t } = s
  const tr = useTarih()
  const [bildirimAcik, setBildirimAcik] = useState(s.konum.sekme === 'bildirim')
  useEffect(() => { if (s.konum.sekme === 'bildirim') setBildirimAcik(true) }, [s.konum.sekme])
  const bildirimKapat = () => { setBildirimAcik(false); if (s.konum.sekme === 'bildirim') s.git({ sayfa: 'bugun' }) }
  const [hepsi, setHepsi] = useState(false)
  const [arizaAcik, setArizaAcik] = useState(false)
  const [tamamla, setTamamla] = useState<Test | null>(null)
  const [raporAcik, setRaporAcik] = useState(false)
  const benim = veri.gorevler.filter((g) => g.atanan === ben!.id)
  // Kontrole gönderilen işte sıra kaptandadır, üyeden bir şey beklenmez
  const gorevler = benim.filter((g) => ['bekliyor', 'yapiliyor'].includes(gorevAsama(veri, g))).sort((a, b) => a.son.localeCompare(b.son))
  const onaylar = tekilGorevler(veri.gorevler.filter((g) => gorevAsama(veri, g) === 'kontrol' && onayYetkisi(ben!, g) && (g.atayan === ben!.id || s.uye(g.atanan)?.birim === ben!.birim)))
  const b = bugunStr()
  const yanitlanacak = siraliEtkinlik(veri.etkinlikler.filter((e) => e.tarih <= gun(7) && yanitVerilir(veri, e, ben!) && !yanitBul(veri, e.id, ben!.id)))
  const sonDuyuru = veri.duyurular.filter((d) => duyuruGorur(d, ben!)).sort((a, c) => c.zaman.localeCompare(a.zaman))[0]
  const gorevAc = (g: Gorev) => s.git(g.atanan === ben!.id || !s.kaptan ? { sayfa: 'gorevler', sekme: g.id } : { sayfa: 'kaptan', sekme: 'gorevler', kayit: g.id })
  const okunan = s.okunanBildirim
  const okundu = s.bildirimOku
  const bt = s.ayar.bildirim
  const tumBildirim = [
    ...veri.mesajlar.filter((m) => m.yazar !== ben!.id && beniEtiketliyor(m.metin, ben!) && s.kanalGorunur(m.kanal)).map((m) => ({ id: `m-${m.id}`, ik: 'message-square', u: s.uye(m.yazar), baslik: `${m.yazar === 'alfaeta' || m.hosGeldin ? 'ZETA' : s.uye(m.yazar)?.ad} seni etiketledi`, alt: `#${m.kanal} · ${m.metin.replace(/@herkes |@[^\s]+ /g, '').slice(0, 60)}`, zaman: m.zaman, git: () => s.git({ sayfa: 'kanal', kanal: m.kanal }) })),
    ...veri.duyurular.filter((d) => bt.duyuru && d.yazar !== ben!.id && duyuruGorur(d, ben!)).slice(0, 3).map((d) => ({ id: `d-${d.id}`, ik: 'megaphone', u: s.uye(d.yazar), baslik: `Duyuru: ${d.baslik}`, alt: s.uye(d.yazar)?.ad ?? '', zaman: d.zaman, git: () => s.git({ sayfa: 'kanal', kanal: 'duyurular' }) })),
    ...(bt.gorev ? gorevler.slice(0, 2) : []).map((g) => ({ id: `g-${g.id}`, ik: 'list-checks', u: s.uye(g.atayan), baslik: `Yeni görev: ${g.baslik}`, alt: `${s.uye(g.atayan)?.ad} verdi · son gün ${tr.kisa(g.son)}`, zaman: `${g.son}T00:00`, git: () => s.git({ sayfa: 'gorevler' }) })),
    ...(bt.gorev ? benim : []).filter((g) => gorevAsama(veri, g) !== 'bitti').flatMap((g) => [
      ...(g.iade ? [{ id: `iade-${g.id}-${g.iade.zaman}`, ik: 'reply', u: s.uye(g.iade.kisi), baslik: `Geri gönderildi: ${g.baslik}`, alt: g.yorumlar?.filter((y) => y.kisi === g.iade!.kisi).at(-1)?.metin ?? '', zaman: yerelZaman(g.iade.zaman), git: () => s.git({ sayfa: 'gorevler', sekme: g.id }) }] : []),
      ...(g.hatirlatma ? [{ id: `hat-${g.id}-${g.hatirlatma.zaman}`, ik: 'clock', u: s.uye(g.hatirlatma.kisi), baslik: `Hatırlatma: ${g.baslik}`, alt: `Son gün ${tr.kisa(g.son)}`, zaman: yerelZaman(g.hatirlatma.zaman), git: () => s.git({ sayfa: 'gorevler', sekme: g.id }) }] : []),
    ]),
    ...(bt.gorev ? tekilGorevler(veri.gorevler.filter((g) => g.atayan === ben!.id || g.atanan === ben!.id)) : []).flatMap((g) => (g.yorumlar ?? []).filter((y) => y.kisi !== ben!.id && y.zaman >= gun(-7) && y.zaman !== g.iade?.zaman).slice(-1).map((y) => ({ id: `yor-${y.id}`, ik: 'message-square', u: s.uye(y.kisi), baslik: `Yorum: ${g.baslik}`, alt: y.metin, zaman: yerelZaman(y.zaman), git: () => gorevAc(g) }))),
    ...(bt.gorev ? onaylar : []).map((g) => ({ id: `kon-${gorevAnahtar(g)}-${g.asamaZaman ?? ''}`, ik: 'check', u: s.uye(g.atanan), baslik: `Onayını bekliyor: ${g.baslik}`, alt: s.uye(g.atanan)?.ad ?? '', zaman: yerelZaman(g.asamaZaman ?? `${b}T00:00`), git: () => gorevAc(g) })),
    // Kritik arıza: arızanın birimi ve bütün kaptanlar (sunucudaki ariza_bildirim ile aynı kural)
    ...veri.testler.filter((x) => x.tur === 'ariza' && x.onem === 'kritik' && x.sonuc !== 'cozuldu' && x.gecmis?.[0]?.kisi !== ben!.id && (s.kaptan || x.birim === 'genel' || x.birim === ben!.birim)).map((x) => ({ id: `a-${x.id}`, ik: 'alert', u: s.uye(x.gecmis?.[0]?.kisi ?? ''), baslik: `Kritik arıza: ${x.baslik}`, alt: [birim(x.birim).kisa, x.altSistem].filter(Boolean).join(' · '), zaman: `${x.tarih}T${x.saat || '00:00'}`, git: () => s.git({ sayfa: 'test', sekme: x.id }) })),
    ...sponsorBekleyen(veri, ben!).map((a) => {
      const yz = sponsorYazilari(veri, a, ben!), x = sponsorAsama(a, yz, acikGonderim(veri, a)), yanit = acikYanit(yz), gonderim = acikGonderim(veri, a)
      const iade = yanit ? yanit.iade : a.mail?.iade, kisi = x === 'onay' ? yanit?.kisi ?? a.mail!.yazan : x === 'duzelt' ? iade!.kisi : a.sorumlu, gelen = yz.filter((y) => y.tur === 'gelen').at(-1)
      return { id: `sp-${a.id}-${x}-${x === 'cevapla' ? gelen?.id : x === 'gitmedi' ? gonderim!.id : iade?.zaman ?? yanit?.id ?? a.gonderimler?.length ?? 0}`, ik: 'handshake', u: s.uye(kisi), baslik: x === 'gitmedi' ? `Sponsor maili gönderilemedi: ${a.firma}` : x === 'onay' ? `Sponsor maili onayını bekliyor: ${a.firma}` : x === 'duzelt' ? `Sponsor maili geri geldi: ${a.firma}` : x === 'cevapla' ? `Sponsordan cevap geldi: ${a.firma}` : `Hatırlatma maili zamanı: ${a.firma}`, alt: x === 'cevapla' ? 'Cevabı oku ve yanıtını yaz' : x === 'gitmedi' ? gonderim!.hata ?? '' : iade?.metin ?? s.uye(kisi)?.ad ?? '', zaman: x === 'cevapla' && gelen ? yerelZaman(gelen.zaman) : iade ? yerelZaman(iade.zaman) : `${b}T00:00`, git: () => s.git({ sayfa: 'sponsor', sekme: a.id }) }
    }),
    // Gelemeyenler nedeniyle düşer: genel çalışmada bütün kaptanlara, birim çalışmasında o birimin kaptanına ve takım kaptanına (0028, yanit_bildirim)
    ...(s.kaptan ? veri.yanitlar ?? [] : []).filter((y) => y.yanit === 'gelmez' && y.uye !== ben!.id).flatMap((y) => {
      const e = veri.etkinlikler.find((x) => x.id === y.etkinlik), u = s.uye(y.uye)
      return e && u && e.tarih >= b && (ben!.rol === 'ana' || etkinlikBenim(e, ben!)) ? [{ id: `yan-${y.id}-${y.zaman}`, ik: 'calendar', u, baslik: `${u.ad} gelemiyor: ${e.baslik}`, alt: `${tr.kisa(e.tarih)} · ${y.neden ?? ''}`, zaman: yerelZaman(y.zaman), git: () => s.git({ sayfa: 'takvim', sekme: e.id }) }] : []
    }),
    // Serinin sonraki toplantılarında "simdi" kapalıdır, onlar bir hafta kala görünür. En yakın iki toplantı ve iki çalışma: haftalık kayıtlar diğerlerini gizlemesin
    ...[true, false].flatMap((top) => siraliEtkinlik(veri.etkinlikler.filter((e) => bt.toplanti && (e.hatirlat?.simdi !== false || (e.seri && e.tarih <= gun(7))) && !e.etkinlik && !!e.toplanti === top && (top || e.duzenleyen !== ben!.id) && e.tarih >= b && etkinlikBenim(e, ben!))).slice(0, 2).map((e) => ({ id: `${top ? 't' : 'c'}-${e.id}`, ik: top ? 'users' : 'calendar', u: s.uye(e.duzenleyen), baslik: `${top ? 'Toplantı' : 'Çalışma'}: ${e.baslik}`, alt: `${tr.kisa(e.tarih)} ${e.saat} · ${yerYazi(e)}`, zaman: `${e.tarih}T${e.saat}`, git: () => s.git({ sayfa: 'takvim', sekme: e.id }) }))),
  ]
  const gecTTR = ttrListesi(veri).filter((x) => x.durum !== 'bitti' && x.son < b && (x.sorumlu.includes(ben!.id) || ben!.rol !== 'uye'))
  tumBildirim.push(...gecTTR.map((x) => ({ id: `ttr-${x.id}-${x.son}`, ik: 'alert', u: undefined, baslik: `TTR: ${x.ad} bölümü gecikti`, alt: `Son gün ${tr.kisa(x.son)} · ${x.sorumlu.map((id) => s.uye(id)?.ad.split(' ')[0]).join(', ') || 'sorumlu yok'}`, zaman: `${x.son}T00:00`, git: () => s.git({ sayfa: 'ttr', sekme: x.id }) })))
  // Rapor bu hızla yetişmeyecekse kaptanlara haftada bir düşer
  if (s.kaptan && ttrHiz(ttrListesi(veri), ttrTeslim(veri)).sonuc === 'yetismez') {
    tumBildirim.push({ id: `ttr-hiz-${b.slice(0, 7)}-${Math.ceil(Number(b.slice(8, 10)) / 7)}`, ik: 'alert', u: undefined, baslik: 'TTR bu hızla yetişmez', alt: `Son teslim ${tr.kisa(ttrTeslim(veri))}`, zaman: `${b}T00:00`, git: () => s.git({ sayfa: 'ttr' }) })
  }
  const sonRaporum = veri.raporlar.filter((r) => r.uye === ben!.id).sort((a, c) => c.tarih.localeCompare(a.tarih))[0]
  const raporBekliyor = !sonRaporum || sonRaporum.tarih < gun(-6)
  if (raporBekliyor) {
    tumBildirim.push({
      id: `rapor-hatirlat-${b.slice(0, 7)}-${Math.ceil(Number(b.slice(8, 10)) / 7)}`,
      ik: 'file-text',
      u: undefined,
      baslik: 'Bu haftaki raporunu henüz girmedin',
      alt: sonRaporum ? `Son raporun: ${tr.kisa(sonRaporum.tarih)}` : 'İlk haftalık raporunu yazabilirsin',
      zaman: `${b}T00:00`,
      git: () => { document.querySelector('[data-tur="rapor"] textarea')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) },
    })
  }
  const bildirimler = tumBildirim.filter((x) => !okunan.includes(x.id))
  const benimTtr = ttrListesi(veri).filter((x) => x.sorumlu.includes(ben!.id) && (x.durum === 'duzeltme' || (['baslamadi', 'taslak'].includes(x.durum) && x.son <= gun(14))))
  const sonDeg = (son: string) => (son < b ? '#D93838' : '#E5A11B')
  type Is = { id: string; tarih: string; baslik: string; rozet: ReactNode; alt: string; eylem: ReactNode }
  const isler: Is[] = [
    ...gorevler.map((g): Is => ({ id: g.id, tarih: g.son, baslik: g.baslik, rozet: <SonGunRozet g={g} />, alt: `${s.uye(g.atayan)?.ad ?? 'Kaptan'} verdi${g.adimlar?.length ? ` · ${g.adimlar.filter((a) => a.tamam).length}/${g.adimlar.length} adım bitti` : ''}`, eylem: <button type="button" className="btn ince" onClick={() => gorevAc(g)}>Aç</button> })),
    ...benimTtr.map((x): Is => ({ id: `ttr-${x.id}`, tarih: x.durum === 'duzeltme' ? b : x.son, baslik: x.ad, rozet: <Rozet c={x.durum === 'duzeltme' ? '#E5A11B' : sonDeg(x.son)}>{x.durum === 'duzeltme' ? TTR_DURUM.duzeltme[0] : tr.kisa(x.son)}</Rozet>, alt: `TTR · son gün ${tr.kisa(x.son)}`, eylem: <button type="button" className="btn ince" onClick={() => s.git({ sayfa: 'ttr', sekme: x.id })}>Aç</button> })),
    ...onaylar.map((g): Is => ({ id: `onay-${g.id}`, tarih: b, baslik: g.baslik, rozet: <Rozet c="#3E7BE0">Onayını bekliyor</Rozet>, alt: `${s.uye(g.atanan)?.ad ?? 'Üye'} kontrole gönderdi`, eylem: <div className="bk-ikili"><button type="button" className="btn ince" onClick={() => gorevAc(g)}>Aç</button><button type="button" className="btn ince" onClick={() => asamaYap(s, g, 'bitti')}>Onayla</button></div> })),
    ...(s.kaptan ? veri.malzemeler ?? [] : []).filter((m) => ben!.rol === 'kaptan' && m.birim === ben!.birim && siparisAsama(m) === 'onay').map((m): Is => ({ id: `mal-${m.id}`, tarih: m.talep!.gerek ?? gun(7), baslik: m.ad, rozet: <Rozet c="#E5A11B">Sipariş onayı</Rozet>, alt: `${s.uye(m.talep!.kisi)?.ad ?? 'Üye'} istedi`, eylem: <button type="button" className="btn ince" onClick={() => s.git({ sayfa: 'malzeme', sekme: 'siparis' })}>Aç</button> })),
    ...veri.testler.filter((x) => x.eksik && x.sonuc !== 'cozuldu' && x.yapanlar.includes(ben!.id)).map((x): Is => ({ id: `ariza-${x.id}`, tarih: b, baslik: x.baslik, rozet: <Rozet c="#6B7280">Ayrıntı eksik</Rozet>, alt: `Arıza kaydı · ${tr.kisa(x.tarih)}`, eylem: <button type="button" className="btn ince" onClick={() => setTamamla(x)}>Tamamla</button> })),
    ...yanitlanacak.map((e): Is => ({ id: `yanit-${e.id}`, tarih: e.tarih, baslik: e.baslik, rozet: <Rozet c="#6B7280">Yanıt bekliyor</Rozet>, alt: `${tr.uzun(e.tarih)} ${e.saat}${yerYazi(e) ? ` · ${yerYazi(e)}` : ''}`, eylem: <YanitDugmeleri e={e} /> })),
  ].sort((x, y) => x.tarih.localeCompare(y.tarih))
  const gorunen = hepsi ? isler : isler.slice(0, 6)

  return (
    <>
      <Ust baslik={t('Bugün')} alt={tr.uzun(b)}>
        <div className="sag" style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" className="btn ince ha-ac" onClick={() => setArizaAcik(true)}><I n="camera" s={15} /> Arıza bildir</button>
          <button className={`ikon-btn ${bildirimAcik ? 'secili' : ''}`} onClick={() => bildirimAcik ? bildirimKapat() : setBildirimAcik(true)} data-ipucu={bildirimAcik ? undefined : t('Bildirimler')}>
            <I n="bell" s={19} />{bildirimler.length > 0 && <span className="zil-sayi">{bildirimler.length}</span>}
          </button>
          {bildirimAcik && (
            <>
              <div style={{ position: 'fixed', inset: 0, zIndex: 80 }} onClick={bildirimKapat} />
              <div className="acilir bildirim-pop">
                <div className="arac-baslik"><I n="bell" s={14} /> {t('Bildirimler')}{bildirimler.length > 0 && <span className="etk" style={{ marginLeft: 'auto', fontWeight: 500 }}>{bildirimler.length} okunmamış</span>}</div>
                {bildirimler.map((x) => (
                  <div key={x.id} className="bildirim" onClick={() => { okundu([x.id]); setBildirimAcik(false); x.git() }}>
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
      {arizaAcik && <HizliAriza kapat={() => setArizaAcik(false)} />}
      {tamamla && <TestKayitFormu ilk={tamamla} duzenle={tamamla} kapat={() => setTamamla(null)} sec={() => {}} />}
      <div className="icerik">
        <OzelGunSerit />
        <BildirimDaveti />
        <div className="bugun-akis">
          <div className="blok" data-tur="beklenenler">
            <h3>Senden beklenenler {isler.length > 0 && <span className="a">{isler.length} iş</span>}</h3>
            {isler.length === 0 && <div className="bos">Şu an senden beklenen bir şey yok.</div>}
            {gorunen.map((x) => (
              <div key={x.id} className="bk-satir">
                <div className="bk-yazi"><div className="bk-ad"><b translate="no">{x.baslik}</b>{x.rozet}</div><div className="etk">{x.alt}</div></div>
                {x.eylem}
              </div>
            ))}
            {isler.length > gorunen.length && <button type="button" className="btn ince kucuk" style={{ marginTop: 8 }} onClick={() => setHepsi(true)}>Hepsini göster</button>}
          </div>
          <HaftaSeridi />
          <div className="bugun-alt">
            {raporBekliyor || raporAcik ? <RaporFormu kapat={() => setRaporAcik(false)} /> : (
              <div className="blok" data-tur="rapor">
                <h3>{t('Haftalık rapor')}<span className="rapor-durum-pil ok">Bu hafta gönderildi</span></h3>
                <div className="etk" style={{ fontSize: 13, marginBottom: 12 }}>Son raporun: {tr.uzun(sonRaporum.tarih)}</div>
                <button type="button" className="btn ince" onClick={() => setRaporAcik(true)}><I n="plus" s={14} /> Yeni rapor yaz</button>
              </div>
            )}
            <div className="bugun-yan">
              {sonDuyuru && (
                <button className="blok bugun-duyuru" style={{ textAlign: 'left' }} onClick={() => s.git({ sayfa: 'kanal', kanal: 'duyurular' })}>
                  <h3>{t('Son duyuru')}</h3>
                  <div style={{ display: 'flex', gap: 10 }}><Av u={s.uye(sonDuyuru.yazar)} s={30} /><div style={{ minWidth: 0 }}><b>{s.uye(sonDuyuru.yazar)?.ad}</b> <span className="etk">{tr.goreli(sonDuyuru.zaman)}</span><div style={{ fontWeight: 600, marginTop: 2 }}>{sonDuyuru.baslik}</div><div className="etk" style={{ fontSize: 13 }}>{sonDuyuru.metin}</div></div></div>
                </button>
              )}
              <Teslimler />
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

/** ISO (UTC) zamanı, bildirimlerin kullandığı yerel "YYYY-AA-GGTSS:DD" biçimine çevirir */
const iki = (n: number) => String(n).padStart(2, '0')
const yerelTarih = (d: Date) => `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`
const yerelZaman = (z: string) => { const d = new Date(z); return `${yerelTarih(d)}T${iki(d.getHours())}:${iki(d.getMinutes())}` }

/** Bu haftanın günleri (pazartesi-pazar). Dar ekranda günler düğme olur, altında seçilen günün işleri yazar. */
function HaftaSeridi() {
  const s = useS()
  const tr = useTarih()
  const b = bugunStr()
  const [sec, setSec] = useState(b)
  const bugun = new Date(`${b}T12:00`)
  const gunler = Array.from({ length: 7 }, (_, i) => yerelTarih(new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate() - ((bugun.getDay() + 6) % 7) + i, 12)))
  const olaylar = siraliEtkinlik(s.veri.etkinlikler.filter((e) => e.tarih >= gunler[0] && e.tarih <= gunler[6] && etkinlikGorur(e, s.ben!)))
  const renk = (e: Etkinlik) => (e.toplanti ? TOPLANTI_RENK : e.etkinlik ? ETKINLIK_RENK : birim(e.birim).renk)
  const ac = (e: Etkinlik) => s.git({ sayfa: 'takvim', sekme: e.id })
  const secilen = olaylar.filter((e) => e.tarih === sec)
  return (
    <div className="blok" data-tur="takvim-ozet">
      <h3>{s.t('Bu hafta')} <button className="a" onClick={() => s.git({ sayfa: 'takvim' })}>{s.t('Takvim')}</button></h3>
      <div className="hs">
        {gunler.map((g) => (
          <div key={g} className={`hs-gun ${g === b ? 'bugun' : ''}`}>
            <div className="hs-bas">{tr.kisaGun(g)} {tr.gunNo(g)}{g === b && <span> · Bugün</span>}</div>
            {olaylar.filter((e) => e.tarih === g).map((e) => <button key={e.id} type="button" onClick={() => ac(e)} title={`${e.saat} · ${yerYazi(e)}`}><i style={{ background: renk(e) }} /><span translate="no">{e.baslik}</span></button>)}
          </div>
        ))}
      </div>
      <div className="hs-dar">
        <div className="hs-secim">
          {gunler.map((g) => { const l = olaylar.filter((e) => e.tarih === g); return (
            <button key={g} type="button" className={g === sec ? 'secili' : ''} aria-pressed={g === sec} aria-label={`${tr.uzun(g)}, ${l.length} kayıt`} onClick={() => setSec(g)}><span>{tr.kisaGun(g)}</span><b>{tr.gunNo(g)}</b><span className="hs-noktalar">{l.slice(0, 3).map((e) => <i key={e.id} style={{ background: renk(e) }} />)}</span></button>
          ) })}
        </div>
        {secilen.map((e) => <button key={e.id} type="button" className="hs-olay" onClick={() => ac(e)}><span className="etk">{e.saat}</span><b translate="no">{e.baslik}</b><span className="etk">{yerYazi(e)}</span></button>)}
        {secilen.length === 0 && <div className="etk" style={{ padding: '12px 2px 2px' }}>Bu gün için kayıt yok.</div>}
      </div>
    </div>
  )
}

const RAPOR_AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
const RAPOR_GUNLER = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz']

function RaporTakvimPencere({
  seciliTarih,
  seciliCalisma,
  tumCalismalar,
  bugun,
  sec,
  kapat,
}: {
  seciliTarih: string
  seciliCalisma: string
  tumCalismalar: Etkinlik[]
  bugun: string
  sec: (tarih: string, calismaId: string) => void
  kapat: () => void
}) {
  const tr = useTarih()
  const d0 = new Date(`${seciliTarih || bugun}T12:00`)
  const [ay, setAy] = useState(() => new Date(d0.getFullYear(), d0.getMonth(), 1))
  const [gunSec, setGunSec] = useState(seciliTarih || bugun)

  const yil = ay.getFullYear()
  const ayNo = ay.getMonth()
  const bas = (ay.getDay() + 6) % 7
  const gunSay = new Date(yil, ayNo + 1, 0).getDate()
  const hucreler = Array.from({ length: Math.ceil((bas + gunSay) / 7) * 7 }, (_, i) => i - bas + 1)
  const isoGun = (g: number) => `${yil}-${String(ayNo + 1).padStart(2, '0')}-${String(g).padStart(2, '0')}`
  const gunEtkinlikleri = (iso: string) => tumCalismalar.filter((e) => e.tarih === iso)
  const seciliGunCalismalari = gunEtkinlikleri(gunSec)
  // Güne tıklamak yeter: tek çalışma (ya da hiç) varsa hemen seçilir, birden çoksa aşağıdan sorulur
  const gunTikla = (iso: string) => {
    const l = gunEtkinlikleri(iso)
    if (l.length > 1) return setGunSec(iso)
    sec(iso, l[0]?.id ?? ''); kapat()
  }

  return (
    <Pencere kapat={kapat} genislik={600}>
      <div className="rt-ust" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <h2 style={{ margin: 0, fontSize: 17 }}>Tarih ve çalışma seç</h2>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4, marginRight: 28 }}>
          <button type="button" className="ikon-btn" aria-label="Önceki ay" onClick={() => setAy(new Date(yil, ayNo - 1, 1))}><I n="chevron-left" s={16} /></button>
          <b style={{ minWidth: 118, textAlign: 'center', fontSize: 13.5 }}>{RAPOR_AYLAR[ayNo]} {yil}</b>
          <button type="button" className="ikon-btn" aria-label="Sonraki ay" onClick={() => setAy(new Date(yil, ayNo + 1, 1))}><I n="chevron-right" s={16} /></button>
          <button type="button" className="btn ince kucuk" onClick={() => { const simdi = new Date(`${bugun}T12:00`); setAy(new Date(simdi.getFullYear(), simdi.getMonth(), 1)); gunTikla(bugun) }}>Bugün</button>
        </div>
      </div>

      <div className="rapor-takvim">
        {RAPOR_GUNLER.map((g) => <div key={g} className="rt-bas">{g}</div>)}
        {hucreler.map((g, i) => {
          if (g < 1 || g > gunSay) return <div key={i} className="rt-hucre bos" />
          const iso = isoGun(g)
          const gelecek = iso > bugun
          const liste = gunEtkinlikleri(iso)
          const secili = iso === gunSec
          const bugunMu = iso === bugun
          return (
            <div
              key={i}
              role="button"
              tabIndex={gelecek ? -1 : 0}
              className={`rt-hucre ${secili ? 'secili' : ''} ${bugunMu ? 'bugun' : ''} ${gelecek ? 'pasif' : ''}`}
              onClick={() => { if (!gelecek) gunTikla(iso) }}
              onKeyDown={(e) => { if (!gelecek && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); gunTikla(iso) } }}
            >
              <span className="rt-no">{g}</span>
              {liste.slice(0, 2).map((ev) => {
                const c = ev.birim === 'genel' ? '#B51C29' : birim(ev.birim as BirimId).renk
                return (
                  <button
                    key={ev.id}
                    type="button"
                    className={`rt-olay ${seciliCalisma === ev.id && seciliTarih === iso ? 'aktif' : ''}`}
                    style={{ ['--c' as string]: c }}
                    title={`${ev.baslik} (${ev.saat})`}
                    onClick={(e) => { e.stopPropagation(); if (!gelecek) { sec(iso, ev.id); kapat() } }}
                  >
                    {ev.baslik}
                  </button>
                )
              })}
              {liste.length > 2 && <span className="etk" style={{ fontSize: 10 }}>+{liste.length - 2}</span>}
            </div>
          )
        })}
      </div>

      {seciliGunCalismalari.length > 1 && <div className="rt-alt">
        <div className="etk" style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>
          {tr.kisaGun(gunSec)} {tr.kisa(gunSec)} · Çalışma seç
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {seciliGunCalismalari.map((ev) => {
            const c = ev.birim === 'genel' ? '#B51C29' : birim(ev.birim as BirimId).renk
            const aktif = seciliTarih === gunSec && seciliCalisma === ev.id
            return (
              <button
                key={ev.id}
                type="button"
                className={`rt-secenek ${aktif ? 'secili' : ''}`}
                onClick={() => { sec(gunSec, ev.id); kapat() }}
              >
                <i className="secici-nokta" style={{ background: c }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b>{ev.baslik}</b>
                  <div className="etk" style={{ fontSize: 11.5 }}>{ev.saat}{yerYazi(ev) ? ` · ${yerYazi(ev)}` : ''}</div>
                </div>
                {aktif && <I n="check" s={15} c="var(--ton-yazi)" />}
              </button>
            )
          })}
          <button
            type="button"
            className={`rt-secenek ${seciliTarih === gunSec && !seciliCalisma ? 'secili' : ''}`}
            onClick={() => { sec(gunSec, ''); kapat() }}
          >
            <I n="laptop" s={15} style={{ opacity: 0.7 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <b>Çalışma dışı</b>
              <div className="etk" style={{ fontSize: 11.5 }}>{tr.kisaGun(gunSec)} {tr.kisa(gunSec)} · Evde, kendi başıma</div>
            </div>
            {seciliTarih === gunSec && !seciliCalisma && <I n="check" s={15} c="var(--ton-yazi)" />}
          </button>
        </div>
      </div>}
    </Pencere>
  )
}

export function RaporFormu({ kapat }: { kapat?: () => void }) {
  const s = useS()
  const { ben, veri, t } = s
  const tr = useTarih()
  const b = bugunStr()
  const tumCalismalar = veri.etkinlikler
    .filter((e) => e.tarih <= b && !e.toplanti && !e.etkinlik && (e.birim === 'genel' || e.birim === ben!.birim))
    .sort((a, c) => c.tarih.localeCompare(a.tarih))
  const sonCalismalar = tumCalismalar.filter((e) => e.tarih >= gun(-14))
  const alanlar = ben!.birim === 'genel' ? [] : ((veri.alanlar ?? ALT_SISTEMLER)[ben!.birim] ?? [])
  const [calisma, setCalisma] = useState(sonCalismalar[0]?.id ?? '')
  const [tarih, setTarih] = useState(sonCalismalar[0]?.tarih ?? b)
  const [takvimAcik, setTakvimAcik] = useState(false)
  const [alan, setAlan] = useState(() => ben!.etiketler.find((x) => alanlar.includes(x)) ?? '')
  const [metin, setMetin] = useState('')
  const [ekler, setEkler] = useState<Ek[]>([])
  const [yukleniyor, setYukleniyor] = useState(false)
  const dosyaRef = useRef<HTMLInputElement>(null)

  const seciliEv = calisma ? tumCalismalar.find((x) => x.id === calisma) : undefined
  const listeCalismalar = seciliEv && !sonCalismalar.some((x) => x.id === seciliEv.id) ? [seciliEv, ...sonCalismalar] : sonCalismalar

  const calismaDegis = (id: string) => {
    setCalisma(id)
    const ev = tumCalismalar.find((x) => x.id === id)
    if (ev) setTarih(ev.tarih)
  }

  const alanGerekli = ekler.length > 0 && alanlar.length > 0 && !alan

  const gonder = () => {
    if (!metin.trim()) return s.tost('Önce ne yaptığını yaz')
    if (yukleniyor) return s.tost('Dosyalar yükleniyor, birazdan tekrar dene')
    if (alanGerekli) return s.tost('Eklenen dosyaların doğru klasöre gitmesi için alt sistem seç')
    const id = yeniId('r')
    const kayitTarih = tarih || b
    const simdiN = new Date()
    const kayitSaat = `${String(simdiN.getHours()).padStart(2, '0')}:${String(simdiN.getMinutes()).padStart(2, '0')}`
    s.guncelle((v) => ({
      ...v,
      raporlar: [{ id, uye: ben!.id, tarih: kayitTarih, calisma: calisma || undefined, metin: metin.trim(), ekler }, ...v.raporlar],
      dosyalar: [...ekler.map((x, i) => ({ id: `${id}f${i}`, ad: x.ad, klasor: 'rapor', tur: x.tur, boyut: x.boyut, ref: x.ref, kucuk: x.kucuk, yukleyen: ben!.id, yukleyenAd: ben!.ad, tarih: kayitTarih, saat: kayitSaat, rapor: id, sezon: aktifSezon(v).id, ...(alan ? { alan } : {}) })), ...v.dosyalar],
    }))
    setMetin(''); setEkler([])
    s.kaydet('rapor', 'Haftalık rapor yazdı', `${metin.trim().slice(0, 80)}${ekler.length ? `, ${ekler.length} ek` : ''}`)
    s.tost(ekler.length ? `Rapor gönderildi, ${ekler.length} dosya Dosya Arşivi'ne${alan ? ` (${alan})` : ''} eklendi` : 'Rapor gönderildi')
    kapat?.()
  }
  const buHaftaRaporVar = veri.raporlar.some((r) => r.uye === ben!.id && r.tarih >= gun(-6))
  return (
    <div className="blok" data-tur="rapor">
      <h3>
        {t('Haftalık rapor')}
        <span className={`rapor-durum-pil ${buHaftaRaporVar ? 'ok' : 'bekle'}`}>
          {buHaftaRaporVar ? 'Bu hafta gönderildi' : 'Bu hafta bekleniyor'}
        </span>
      </h3>
      <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
        <div style={{ flex: 1.4, minWidth: 180 }}>
          <Secici<string> genislik="100%" deger={calisma} degis={calismaDegis} secenekler={[...listeCalismalar.map((e) => ({ id: e.id, ad: e.baslik, alt: `${tr.kisaGun(e.tarih)} ${tr.kisa(e.tarih)}`, ikon: <i className="secici-nokta" style={{ background: e.birim === 'genel' ? '#B51C29' : birim(e.birim as BirimId).renk }} /> })), { id: '', ad: 'Çalışma dışı', alt: 'Evde, kendi başıma', ikon: <I n="laptop" s={14} /> }]} />
        </div>
        <button
          type="button"
          className="secici-btn rapor-tarih-btn"
          title="Takvimden tarih ve çalışma seç"
          onClick={() => setTakvimAcik(true)}
        >
          <I n="calendar" s={15} style={{ opacity: 0.7, flexShrink: 0 }} />
          <span>{tr.kisaGun(tarih)} {tr.kisa(tarih)}</span>
        </button>
        {alanlar.length > 0 && (
          <div style={{ flex: 1, minWidth: 150, ...(alanGerekli ? { outline: '1.5px solid #D93838', borderRadius: 10 } : {}) }}>
            <Secici<string>
              genislik="100%"
              deger={alan}
              degis={setAlan}
              secenekler={[
                { id: '', ad: alanGerekli ? 'Alt sistem seç (zorunlu)' : 'Alt sistem seç…', alt: alanGerekli ? 'Dosya arşivi klasörü için gerekli' : 'Genel birim klasörü' },
                ...alanlar.map((a) => ({ id: a, ad: a, alt: `${birim(ben!.birim).kisa} › ${a}`, ikon: <I n="folder" s={13} /> })),
              ]}
            />
          </div>
        )}
      </div>
      {takvimAcik && (
        <RaporTakvimPencere
          seciliTarih={tarih}
          seciliCalisma={calisma}
          tumCalismalar={tumCalismalar}
          bugun={b}
          sec={(yeniTarih, yeniCalisma) => { setTarih(yeniTarih); setCalisma(yeniCalisma) }}
          kapat={() => setTakvimAcik(false)}
        />
      )}
      <textarea className="alan" placeholder="Bu hafta ne yaptın, ne kaldı? Bir iki cümle yeter." value={metin} onChange={(e) => setMetin(e.target.value)} />
      {ekler.length > 0 && <div className="etiket-satir" style={{ marginTop: 8 }}>{ekler.map((x, i) => <span key={i} style={{ display: 'inline-flex', alignItems: 'center' }}><EkKart e={x} liste={ekler} /><button className="ikon-btn" style={{ width: 22, height: 22 }} onClick={() => setEkler(ekler.filter((_, j) => j !== i))}><I n="x" s={12} /></button></span>)}</div>}
      <div className="rapor-alt" style={{ display: 'flex', gap: 8, marginTop: 10, alignItems: 'center' }}>
        <button className="btn ince" onClick={() => dosyaRef.current?.click()} title={t('Dosya ekle')}><I n="plus" s={15} /> {yukleniyor ? 'Yükleniyor…' : t('Dosya ekle')}</button>
        <input ref={dosyaRef} type="file" multiple hidden onChange={async (e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; setYukleniyor(true); const l = await ekleriYukle(f, `rapor/${ben!.id}`, s.tost, ben!.id); setYukleniyor(false); setEkler((x) => [...x, ...l]) }} />
        <span className="etk">Fotoğraflar küçültülerek saklanır</span>
        <button className="sag btn" onClick={gonder}><I n="send" s={14} /> {t('Gönder')}</button>
      </div>
    </div>
  )
}

function Teslimler() {
  const s = useS()
  const { veri, ana, katmanAc } = s
  const [yarisAcik, setYarisAcik] = useState(false)
  const [yarisTarih, setYarisTarih] = useState('')
  const kalan = (t: string) => Math.ceil((new Date(t + 'T00:00').getTime() - new Date(bugunStr() + 'T00:00').getTime()) / 864e5)
  const sezon = aktifSezon(veri)
  const teslimler = [...sezonTeslimleri(sezon)].sort((x, y) => x.tarih.localeCompare(y.tarih))
  const yarisT = teslimler.find((x) => x.yaris) ?? teslimler[teslimler.length - 1]
  const yaris = yarisT ? Math.max(0, kalan(yarisT.tarih)) : 0
  const sonraki = teslimler.filter((x) => kalan(x.tarih) >= 0 && x !== yarisT).slice(0, 4)
  const ay = yarisT ? new Date(yarisT.tarih + 'T00:00').toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' }) : ''
  const ac = () => { setYarisTarih(yarisT?.tarih ?? bugunStr()); setYarisAcik(true) }
  const kaydet = () => {
    if (!yarisTarih) return
    const liste = sezonTeslimleri(sezon).map((x) => ({ ...x }))
    const mevcut = liste.find((x) => x.yaris)
    const yeniListe = (mevcut
      ? liste.map((x) => (x.yaris ? { ...x, tarih: yarisTarih } : x))
      : [...liste, { id: 'yaris', ad: 'Yarış haftası', tarih: yarisTarih, renk: '#2E9E5B', yaris: true }]
    ).sort((a, b) => a.tarih.localeCompare(b.tarih))
    s.guncelle((v) => ({ ...v, sezonlar: aktifSezonGuncelle(v.sezonlar, (x) => ({ ...x, teslimler: yeniListe })) }))
    s.kaydet('sezon', `Yarış haftası tarihini güncelledi: ${yarisTarih}`)
    s.tost('Yarış haftası tarihi güncellendi')
    setYarisAcik(false)
  }
  return (
    <div className="blok" data-tur="teslimler">
      <h3>Yaklaşan teslimler {ana && <button className="ikon-btn sag" style={{ width: 26, height: 26 }} title="Teslim tarihlerini düzenle" aria-label="Teslim tarihlerini düzenle" onClick={() => katmanAc('sezon-ayar:arac')}><I n="pencil" s={13} /></button>}</h3>
      {sonraki.map((x) => <div key={x.id} className="ts-satir"><span>{x.ad}</span><b>{kalan(x.tarih) === 0 ? 'bugün' : `${kalan(x.tarih)} gün`}</b></div>)}
      <div className="ts-satir"><span>Yarış haftası{ana && <button className="ikon-btn" style={{ width: 24, height: 24, marginLeft: 4 }} title="Yarış tarihini düzenle" aria-label="Yarış tarihini düzenle" onClick={ac}><I n="pencil" s={12} /></button>}</span><b>{yaris} gün</b></div>
      <div className="etk" style={{ marginTop: 8 }}>{sezon?.yarisma ?? VARSAYILAN_YARISMA}{ay && ` · ${ay}`}{sezon?.arac && ` · ${sezon.arac}`}</div>
      <div className="etk">{sezon?.takvimNot ?? VARSAYILAN_TAKVIM_NOT}</div>
      {yarisAcik && (
        <Pencere kapat={() => setYarisAcik(false)} genislik={380}>
          <h2>Yarış haftası tarihi</h2>
          <div className="etk" style={{ margin: '4px 0 14px' }}>Seçtiğin tarihe göre kalan gün sayısı otomatik hesaplanır.</div>
          <div className="form-satir">
            <label>Tarih</label>
            <TarihSecici deger={yarisTarih} degis={setYarisTarih} genislik="100%" />
          </div>
          {yarisTarih && <div className="etk" style={{ fontSize: 13, marginBottom: 14 }}>Kalan süre: <b>{Math.max(0, kalan(yarisTarih))} gün</b></div>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button className="btn ince" onClick={() => setYarisAcik(false)}>Vazgeç</button>
            <button className="btn" onClick={kaydet}><I n="check" s={14} /> Kaydet</button>
          </div>
        </Pencere>
      )}
    </div>
  )
}
