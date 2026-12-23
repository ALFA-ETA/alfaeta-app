// Taahhütname A4 PDF üretici (Türkçe karakter, logo, el yazısı imza, zaman damgası, SHA-256 doğrulama kodu)
// ve kaptanlar için toplu indirme (UTF-8 ZIP) paketi — sıfır harici bağımlılık.

export interface TaahhutnameMaddeBlok {
  baslik: string
  maddeler: string[]
}

export interface TaahhutnamePdfGirdi {
  tamAd: string
  birimAd: string
  okulBilgi?: string
  ogrenciNo?: string
  sezonId: string
  kurallar: TaahhutnameMaddeBlok[]
  imzaDataUrl: string
  imzaTarihiIso: string
  /** Üç adımlı imza: metnin sürümü, ekler ve kod doğrulaması da belgeye yazılır */
  uc?: UcAdimBilgi
}

export interface UcAdimBilgi {
  surum: number
  /** Metnin sunucuda hesaplanan SHA-256'sı */
  ozet: string
  onaylayan: string
  onayTarihi: string
  /** Kodun gönderildiği adres */
  mail: string
  aydinlatma: TaahhutnameMaddeBlok[]
  aydinlatmaSurum: number
  rizaSurum: number
  rizalar: { metin: string; izin: boolean }[]
  /** Hiçbir izin verilmediyse yoktur */
  rizaImza?: string
}

/** Düz metni bölümlere ayırır: "5. GİZLİLİK" başlık, "5.1. ..." ve numarasız satırlar maddedir */
export function metniBol(metin: string): TaahhutnameMaddeBlok[] {
  const l: TaahhutnameMaddeBlok[] = []
  for (const s of metin.split('\n').map((x) => x.trim()).filter(Boolean)) {
    if (/^\d+\.\s/.test(s)) l.push({ baslik: s, maddeler: [] })
    else if (l.length) l[l.length - 1].maddeler.push(s)
    else l.push({ baslik: '', maddeler: [s] })
  }
  return l
}

export interface TaahhutnamePdfCikti {
  blob: Blob
  dosyaAdi: string
  belgeHash: string
  boyutBayt: number
}

/** Sezon kimliğini 4+4 haneli yıla çevirir: "2026-27" / "2026–27" → "2026-2027" */
export function sezonSenesiStr(sezonId: string): string {
  const m = sezonId.match(/(20\d{2})\s*[-–]\s*(\d{2,4})/)
  if (!m) return sezonId.replace(/[^0-9-]+/g, '') || `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`
  const bas = m[1]
  const son = m[2].length === 2 ? `${bas.slice(0, 2)}${m[2]}` : m[2]
  return `${bas}-${son}`
}

/** İstenen dosya adı formatı: kisinin_tam_ismi_AlfaETATaahütname_2026-2027.pdf */
export function taahhutnameDosyaAdi(tamAd: string, sezonId: string): string {
  const temizAd = tamAd
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[/\\:*?"<>|]+/g, '')
    || 'Uye'
  return `${temizAd}_AlfaETATaahütname_${sezonSenesiStr(sezonId)}.pdf`
}

export async function sha256Hex(girdi: string | Uint8Array): Promise<string> {
  const veri = typeof girdi === 'string' ? new TextEncoder().encode(girdi) : girdi
  const buf = await crypto.subtle.digest('SHA-256', veri as BufferSource)
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function resimYukle(src: string): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => ok(img)
    img.onerror = () => ok(null)
    img.src = src
  })
}

function satirKir(ctx: CanvasRenderingContext2D, metin: string, maksGenislik: number): string[] {
  const kelimeler = metin.split(/\s+/).filter(Boolean)
  const satirlar: string[] = []
  let aktif = ''
  for (const k of kelimeler) {
    const aday = aktif ? `${aktif} ${k}` : k
    if (ctx.measureText(aday).width <= maksGenislik) {
      aktif = aday
    } else {
      if (aktif) satirlar.push(aktif)
      aktif = k
    }
  }
  if (aktif) satirlar.push(aktif)
  return satirlar.length ? satirlar : ['']
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const b64 = dataUrl.split(',')[1] ?? ''
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

/** JPEG sayfaları PDF 1.4 belgesi olarak paketler. ptW/ptH: sayfa boyutu (punto), verilmezse A4 */
function jpegSayfalardanPdf(sayfalar: { bytes: Uint8Array; w: number; h: number; ptW?: number; ptH?: number }[]): Blob {
  const enc = new TextEncoder()
  const parcalar: Uint8Array[] = []
  let uzunluk = 0
  const yaz = (s: string) => { const b = enc.encode(s); parcalar.push(b); uzunluk += b.length }
  const yazBayt = (b: Uint8Array) => { parcalar.push(b); uzunluk += b.length }

  const n = sayfalar.length
  const totalObjs = 2 + n * 3
  const offsets: number[] = new Array(totalObjs + 1).fill(0)

  yaz('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n')

  // 1: Catalog
  offsets[1] = uzunluk
  yaz('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')

  // 2: Pages
  const kids = sayfalar.map((_, i) => `${3 + i * 3} 0 R`).join(' ')
  offsets[2] = uzunluk
  yaz(`2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${n} >>\nendobj\n`)

  // Her sayfa için 3 nesne: Page (3+i*3), Content (4+i*3), Image XObject (5+i*3)
  sayfalar.forEach((sf, i) => {
    const ptW = sf.ptW ?? 595.28, ptH = sf.ptH ?? 841.89
    const pageId = 3 + i * 3
    const contentId = 4 + i * 3
    const imgId = 5 + i * 3
    const imgName = `Im${i + 1}`

    offsets[pageId] = uzunluk
    yaz(
      `${pageId} 0 obj\n`
      + `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW.toFixed(2)} ${ptH.toFixed(2)}] `
      + `/Resources << /XObject << /${imgName} ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\n`
      + `endobj\n`,
    )

    const stream = `q\n${ptW.toFixed(2)} 0 0 ${ptH.toFixed(2)} 0 0 cm\n/${imgName} Do\nQ\n`
    offsets[contentId] = uzunluk
    yaz(`${contentId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`)

    offsets[imgId] = uzunluk
    yaz(
      `${imgId} 0 obj\n`
      + `<< /Type /XObject /Subtype /Image /Width ${sf.w} /Height ${sf.h} `
      + `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${sf.bytes.length} >>\nstream\n`,
    )
    yazBayt(sf.bytes)
    yaz('\nendstream\nendobj\n')
  })

  const xrefPos = uzunluk
  yaz(`xref\n0 ${totalObjs + 1}\n0000000000 65535 f \n`)
  for (let i = 1; i <= totalObjs; i++) {
    yaz(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`)
  }
  yaz(`trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`)

  const toplam = new Uint8Array(uzunluk)
  let pos = 0
  for (const p of parcalar) { toplam.set(p, pos); pos += p.length }
  return new Blob([toplam], { type: 'application/pdf' })
}

export async function taahhutnamePdfUret(g: TaahhutnamePdfGirdi): Promise<TaahhutnamePdfCikti> {
  const sezonStr = sezonSenesiStr(g.sezonId)
  const dosyaAdi = taahhutnameDosyaAdi(g.tamAd, g.sezonId)
  const tarihGoster = new Date(g.imzaTarihiIso).toLocaleString('tr-TR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })

  const hamMetin = [
    sezonStr, g.tamAd, g.birimAd, g.okulBilgi ?? '', g.ogrenciNo ?? '', g.imzaTarihiIso,
    ...g.kurallar.flatMap((b) => [b.baslik, ...b.maddeler]), g.imzaDataUrl, ...(g.uc ? [JSON.stringify(g.uc)] : []),
  ].join('|')
  const belgeHash = await sha256Hex(hamMetin)

  const [logoImg, imzaImg, rizaImg] = await Promise.all([
    resimYukle('/logo-k.png'),
    resimYukle(g.imzaDataUrl),
    g.uc?.rizaImza ? resimYukle(g.uc.rizaImza) : null,
  ])

  const W = 1240
  const H = 1754
  const M = 84
  const IcerikW = W - M * 2
  const AltSinir = H - 105

  const sayfalar: HTMLCanvasElement[] = []
  let cv!: HTMLCanvasElement
  let ctx!: CanvasRenderingContext2D
  let y = 0

  const yeniSayfa = (ilk: boolean) => {
    cv = document.createElement('canvas')
    cv.width = W
    cv.height = H
    ctx = cv.getContext('2d')!
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, W, H)

    // İnce üst kırmızı şerit
    ctx.fillStyle = '#B51C29'
    ctx.fillRect(0, 0, W, 12)

    if (ilk) {
      if (logoImg) ctx.drawImage(logoImg, M, 52, 74, 74)
      ctx.fillStyle = '#111827'
      ctx.font = '700 28px Inter, -apple-system, BlinkMacSystemFont, sans-serif'
      ctx.fillText('GTÜ ALFA ETA ELEKTRİKLİ ARAÇ TAKIMI', logoImg ? M + 92 : M, 84)
      ctx.fillStyle = '#B51C29'
      ctx.font = '700 22px Inter, -apple-system, BlinkMacSystemFont, sans-serif'
      ctx.fillText(`${sezonStr} SEZONU ÜYE TAAHHÜTNAMESİ VE TAKIM KURALLARI`, logoImg ? M + 92 : M, 118)

      ctx.strokeStyle = '#E5E7EB'
      ctx.lineWidth = 2
      ctx.beginPath(); ctx.moveTo(M, 146); ctx.lineTo(W - M, 146); ctx.stroke()

      // Üye bilgi kutusu
      ctx.fillStyle = '#F9FAFB'
      ctx.fillRect(M, 166, IcerikW, 108)
      ctx.strokeStyle = '#E5E7EB'
      ctx.strokeRect(M, 166, IcerikW, 108)

      ctx.fillStyle = '#374151'
      ctx.font = '600 18px Inter, -apple-system, BlinkMacSystemFont, sans-serif'
      ctx.fillText(`Ad Soyad: ${g.tamAd}`, M + 20, 200)
      ctx.fillText(`Birim: ${g.birimAd}`, M + 560, 200)
      ctx.font = '400 17px Inter, -apple-system, BlinkMacSystemFont, sans-serif'
      ctx.fillText(`Sezon: ${sezonStr}`, M + 20, 232)
      ctx.fillText(`Tarih: ${tarihGoster}`, M + 560, 232)
      if (g.okulBilgi || g.ogrenciNo) {
        ctx.fillText(
          [g.okulBilgi ? `Bölüm: ${g.okulBilgi}` : '', g.ogrenciNo ? `Öğrenci No: ${g.ogrenciNo}` : ''].filter(Boolean).join('   ·   '),
          M + 20,
          260,
        )
      }
      y = 310
    } else {
      ctx.fillStyle = '#6B7280'
      ctx.font = '600 15px Inter, -apple-system, BlinkMacSystemFont, sans-serif'
      ctx.fillText(`GTÜ Alfa Eta — ${sezonStr} Taahhütname (${g.tamAd})`, M, 58)
      ctx.strokeStyle = '#E5E7EB'
      ctx.lineWidth = 1.5
      ctx.beginPath(); ctx.moveTo(M, 74); ctx.lineTo(W - M, 74); ctx.stroke()
      y = 110
    }

    sayfalar.push(cv)
  }

  const yerKontrol = (gerekli: number) => {
    if (y + gerekli > AltSinir) yeniSayfa(false)
  }

  yeniSayfa(true)

  // Taahhütname metni
  const bloklar = g.kurallar.length
    ? g.kurallar
    : [{
      baslik: 'Genel Taahhüt',
      maddeler: [
        'GTÜ Alfa Eta Elektrikli Araç Takımı çalışma kurallarına, atölye iş güvenliği talimatlarına ve ekip içi gizlilik ilkelerine eksiksiz uyacağımı beyan ve taahhüt ederim.',
      ],
    }]

  // Üç adımlı metinde bölüm ve madde numaraları metnin kendisinde yazar
  const bloklariYaz = (liste: TaahhutnameMaddeBlok[], numarali: boolean) => liste.forEach((b, bi) => {
    yerKontrol(68)
    ctx.fillStyle = '#111827'
    ctx.font = '700 21px Inter, -apple-system, BlinkMacSystemFont, sans-serif'
    if (b.baslik) for (const s of satirKir(ctx, numarali ? `${bi + 1}. ${b.baslik}` : b.baslik, IcerikW)) { ctx.fillText(s, M, y); y += 30 }

    ctx.fillStyle = '#1F2937'
    ctx.font = '400 18px Inter, -apple-system, BlinkMacSystemFont, sans-serif'
    for (const madde of b.maddeler) {
      const satirlar = satirKir(ctx, numarali ? `• ${madde}` : madde, IcerikW - 14)
      yerKontrol(satirlar.length * 26 + 10)
      // Yeni sayfa başlığı yazı tipini değiştirir
      ctx.fillStyle = '#1F2937'
      ctx.font = '400 18px Inter, -apple-system, BlinkMacSystemFont, sans-serif'
      for (const s of satirlar) {
        ctx.fillText(s, M + 12, y)
        y += 26
      }
      y += 6
    }
    y += 14
  })
  const imzaKutusu = (img: HTMLImageElement | null, x: number, ust: number) => {
    ctx.fillStyle = '#FAFAFA'
    ctx.fillRect(x, ust, 380, 148)
    ctx.strokeStyle = '#D1D5DB'
    ctx.strokeRect(x, ust, 380, 148)
    if (img) {
      const oran = Math.min(340 / img.width, 108 / img.height)
      const iw = img.width * oran
      const ih = img.height * oran
      ctx.drawImage(img, x + (380 - iw) / 2, ust + (116 - ih) / 2, iw, ih)
    }
    ctx.fillStyle = '#374151'
    ctx.font = '600 15px Inter, -apple-system, BlinkMacSystemFont, sans-serif'
    ctx.fillText(g.tamAd, x + 14, ust + 136)
  }
  bloklariYaz(bloklar, !g.uc)

  // Beyan ve İmza Alanı
  yerKontrol(g.uc ? 330 : 270)
  ctx.strokeStyle = '#D1D5DB'
  ctx.lineWidth = 1.5
  ctx.beginPath(); ctx.moveTo(M, y); ctx.lineTo(W - M, y); ctx.stroke()
  y += 32

  ctx.fillStyle = '#111827'
  ctx.font = '600 18px Inter, -apple-system, BlinkMacSystemFont, sans-serif'
  const beyan = satirKir(
    ctx,
    g.uc ? `Yukarıdaki taahhütnameyi (sürüm ${g.uc.surum}) okudum, anladım ve kabul ediyorum.` : `Yukarıda yer alan ${sezonStr} sezonu GTÜ Alfa Eta Elektrikli Araç Takımı kurallarını ve taahhütname maddelerini okuduğumu, anladığımı ve kabul ettiğimi beyan ederim.`,
    IcerikW,
  )
  for (const s of beyan) {
    ctx.fillText(s, M, y)
    y += 26
  }
  y += 18

  // İmza kutusu
  const kutuX = W - M - 380
  const kutuY = y
  imzaKutusu(imzaImg, kutuX, kutuY)

  // Sol tarafta doğrulama bilgileri
  ctx.fillStyle = '#374151'
  ctx.font = '600 16px Inter, -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.fillText('Dijital İmza Kaydı', M, kutuY + 26)
  ctx.fillStyle = '#4B5563'
  ctx.font = '400 15px Inter, -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.fillText(`İmzalayan: ${g.tamAd}`, M, kutuY + 54)
  ctx.fillText(`Tarih / Saat: ${tarihGoster}`, M, kutuY + 80)
  ctx.fillText(g.uc ? 'İçerik kodu:' : `Belge SHA-256:`, M, kutuY + 108)
  ctx.font = '500 13px ui-monospace, SFMono-Regular, Menlo, monospace'
  ctx.fillText(belgeHash.slice(0, 32), M, kutuY + 130)
  ctx.fillText(belgeHash.slice(32), M, kutuY + 148)

  if (g.uc) {
    const uc = g.uc
    const onay = new Date(uc.onayTarihi).toLocaleDateString('tr-TR')
    const bilgi = [`Kimlik: ${uc.mail} adresine gelen kodla doğrulandı`, `Metin: sürüm ${uc.surum}, ${onay} tarihinde takım kaptanı ${uc.onaylayan} onayladı`, `Metnin SHA-256 özeti: ${uc.ozet}`]
    ctx.font = '400 15px Inter, -apple-system, BlinkMacSystemFont, sans-serif'
    bilgi.forEach((b, i) => ctx.fillText(b, M, kutuY + 184 + i * 24))

    const ekBaslik = (ad: string, alt: string, yeni: boolean) => {
      if (yeni || y + 460 > AltSinir) yeniSayfa(false)
      y += 20
      ctx.fillStyle = '#B51C29'
      ctx.font = '700 24px Inter, -apple-system, BlinkMacSystemFont, sans-serif'
      ctx.fillText(ad, M, y)
      y += 32
      ctx.fillStyle = '#4B5563'
      ctx.font = '400 17px Inter, -apple-system, BlinkMacSystemFont, sans-serif'
      for (const s of satirKir(ctx, alt, IcerikW)) { ctx.fillText(s, M, y); y += 25 }
      y += 22
    }
    ekBaslik('EK 1: KVKK AYDINLATMA METNİ', `Sürüm ${uc.aydinlatmaSurum}. Bilgilendirmedir, onay istenmez. Üye ${tarihGoster} itibarıyla okuduğunu belirtti.`, true)
    bloklariYaz(uc.aydinlatma, false)

    ekBaslik('EK 2: AÇIK RIZA', `Sürüm ${uc.rizaSurum}. Her seçim ayrıdır ve üyeliği etkilemez. Üye iznini istediği zaman geri alabilir.`, false)
    for (const r of uc.rizalar) {
      ctx.strokeStyle = '#374151'
      ctx.lineWidth = 2
      ctx.strokeRect(M, y - 18, 22, 22)
      if (r.izin) { ctx.beginPath(); ctx.moveTo(M + 4, y - 7); ctx.lineTo(M + 9, y - 1); ctx.lineTo(M + 18, y - 14); ctx.stroke() }
      ctx.fillStyle = '#1F2937'
      ctx.font = '400 19px Inter, -apple-system, BlinkMacSystemFont, sans-serif'
      for (const s of satirKir(ctx, `${r.metin} (${r.izin ? 'İzin verdi' : 'İzin vermedi'})`, IcerikW - 40)) { ctx.fillText(s, M + 38, y); y += 28 }
      y += 14
    }
    if (rizaImg) { y += 16; imzaKutusu(rizaImg, kutuX, y); y += 170 }
  }

  // Sayfa alt bilgisi (numara + hash özeti)
  sayfalar.forEach((sf, idx) => {
    const c = sf.getContext('2d')!
    c.strokeStyle = '#E5E7EB'
    c.lineWidth = 1
    c.beginPath(); c.moveTo(M, H - 64); c.lineTo(W - M, H - 64); c.stroke()
    c.fillStyle = '#9CA3AF'
    c.font = '400 13px Inter, -apple-system, BlinkMacSystemFont, sans-serif'
    c.fillText(`Alfa Eta Takım Uygulaması · ${g.uc ? 'İçerik kodu' : 'Doğrulama'}: ${belgeHash.slice(0, 16)}`, M, H - 38)
    const sfYazi = `Sayfa ${idx + 1} / ${sayfalar.length}`
    c.fillText(sfYazi, W - M - c.measureText(sfYazi).width, H - 38)
  })

  const jpegSayfalar = sayfalar.map((sf) => ({
    bytes: dataUrlToBytes(sf.toDataURL('image/jpeg', 0.9)),
    w: sf.width,
    h: sf.height,
  }))
  const blob = jpegSayfalardanPdf(jpegSayfalar)
  return { blob, dosyaAdi, belgeHash, boyutBayt: blob.size }
}

/**
 * Kaptanların yüklediği resmi sezon taahhütname PDF şablonunun son sayfasına
 * üyenin Adı Soyadı ve el yazısı imzasını doğrudan işler, yeni PDF üretir.
 * konum: son sayfa üzerinde normalize (0..1) koordinatlar (varsayılan: ÜYE BİLGİLERİ sol alt alanı).
 */
export async function sablondanTaahhutnamePdfUret(p: {
  sablonBayt: Uint8Array
  tamAd: string
  sezonId: string
  imzaDataUrl: string
  imzaTarihiIso: string
  konum?: { adX: number; adY: number; imzaX: number; imzaY: number }
}): Promise<TaahhutnamePdfCikti> {
  const [pdfjsLib, workerMod] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default

  const dosyaAdi = taahhutnameDosyaAdi(p.tamAd, p.sezonId)
  const tarihGoster = new Date(p.imzaTarihiIso).toLocaleString('tr-TR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
  // Doğrulama kodu şablonun içeriğini ve imzayı da kapsar: ikisinden biri değişirse kod tutmaz
  const belgeHash = await sha256Hex([sezonSenesiStr(p.sezonId), p.tamAd, p.imzaTarihiIso, await sha256Hex(p.sablonBayt), p.imzaDataUrl].join('|'))
  const imzaImg = await resimYukle(p.imzaDataUrl)

  const yukleme = pdfjsLib.getDocument({ data: p.sablonBayt.slice() })
  const pdfDoc = await yukleme.promise
  const sayfaSay = pdfDoc.numPages
  const konum = p.konum ?? { adX: 0.21, adY: 0.815, imzaX: 0.13, imzaY: 0.835 }
  const jpegSayfalar: { bytes: Uint8Array; w: number; h: number; ptW?: number; ptH?: number }[] = []

  for (let i = 1; i <= sayfaSay; i++) {
    const sayfa = await pdfDoc.getPage(i)
    const vp = sayfa.getViewport({ scale: 2 })
    const cv = document.createElement('canvas')
    cv.width = Math.round(vp.width)
    cv.height = Math.round(vp.height)
    const ctx = cv.getContext('2d')!
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, cv.width, cv.height)
    await sayfa.render({ canvasContext: ctx, viewport: vp, canvas: cv }).promise

    if (i === sayfaSay) {
      // Adı Soyadı
      ctx.fillStyle = '#111827'
      const punto = Math.max(16, Math.round(cv.width * 0.0175))
      ctx.font = `500 ${punto}px Inter, -apple-system, BlinkMacSystemFont, sans-serif`
      ctx.fillText(p.tamAd, cv.width * konum.adX, cv.height * konum.adY)

      // El yazısı imza
      if (imzaImg) {
        const maksW = cv.width * 0.23
        const maksH = cv.height * 0.065
        const oran = Math.min(maksW / imzaImg.width, maksH / imzaImg.height)
        const iw = imzaImg.width * oran
        const ih = imzaImg.height * oran
        ctx.drawImage(imzaImg, cv.width * konum.imzaX, cv.height * konum.imzaY, iw, ih)
      }

      // Alt doğrulama şeridi
      ctx.fillStyle = '#9CA3AF'
      ctx.font = `400 ${Math.max(11, Math.round(cv.width * 0.01))}px Inter, -apple-system, BlinkMacSystemFont, sans-serif`
      ctx.fillText(
        `Alfa Eta Dijital İmza · ${p.tamAd} · ${tarihGoster} · SHA-256: ${belgeHash.slice(0, 16)}`,
        cv.width * 0.08,
        cv.height - 24,
      )
    }

    jpegSayfalar.push({
      bytes: dataUrlToBytes(cv.toDataURL('image/jpeg', 0.9)),
      w: cv.width,
      h: cv.height,
      ptW: vp.width / 2,
      ptH: vp.height / 2,
    })
  }
  void yukleme.destroy()

  const blob = jpegSayfalardanPdf(jpegSayfalar)
  return { blob, dosyaAdi, belgeHash, boyutBayt: blob.size }
}

// ---- Saf TypeScript UTF-8 ZIP (STORE) üretici — toplu PDF indirme için ----

const CRC_TABLO = (() => {
  const t = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1)
    t[i] = c >>> 0
  }
  return t
})()

function crc32(veri: Uint8Array): number {
  let c = 0xFFFFFFFF
  for (let i = 0; i < veri.length; i++) c = CRC_TABLO[(c ^ veri[i]) & 0xFF] ^ (c >>> 8)
  return (c ^ 0xFFFFFFFF) >>> 0
}

export function zipOlustur(dosyalar: { ad: string; veri: Uint8Array }[]): Blob {
  const enc = new TextEncoder()
  const yerelParcalar: Uint8Array[] = []
  const merkezParcalar: Uint8Array[] = []
  let offset = 0
  const n = new Date()
  const saat = (n.getHours() << 11) | (n.getMinutes() << 5) | (n.getSeconds() >> 1)
  const tarih = ((n.getFullYear() - 1980) << 9) | ((n.getMonth() + 1) << 5) | n.getDate()
  // Aynı adlı iki üye: ikinci dosya birincinin üstüne açılmasın
  const adSay = new Map<string, number>()
  const tekAd = (ad: string) => {
    const kac = (adSay.get(ad) ?? 0) + 1
    adSay.set(ad, kac)
    return kac === 1 ? ad : ad.replace(/(\.[^.]+)?$/, (uz) => ` (${kac})${uz}`)
  }

  for (const d of dosyalar) {
    const adBayt = enc.encode(tekAd(d.ad))
    const crc = crc32(d.veri)
    const boyut = d.veri.length

    // Local File Header (30 bayt + dosya adı)
    const lh = new Uint8Array(30 + adBayt.length)
    const lv = new DataView(lh.buffer)
    lv.setUint32(0, 0x04034B50, true)
    lv.setUint16(4, 20, true)
    lv.setUint16(6, 0x0800, true) // UTF-8 dosya adı bayrağı
    lv.setUint16(8, 0, true) // STORE (PDF zaten sıkıştırılmış)
    lv.setUint16(10, saat, true)
    lv.setUint16(12, tarih, true)
    lv.setUint32(14, crc, true)
    lv.setUint32(18, boyut, true)
    lv.setUint32(22, boyut, true)
    lv.setUint16(26, adBayt.length, true)
    lh.set(adBayt, 30)

    yerelParcalar.push(lh, d.veri)

    // Central Directory Header (46 bayt + dosya adı)
    const ch = new Uint8Array(46 + adBayt.length)
    const cv = new DataView(ch.buffer)
    cv.setUint32(0, 0x02014B50, true)
    cv.setUint16(4, 20, true)
    cv.setUint16(6, 20, true)
    cv.setUint16(8, 0x0800, true)
    cv.setUint16(10, 0, true)
    cv.setUint16(12, saat, true)
    cv.setUint16(14, tarih, true)
    cv.setUint32(16, crc, true)
    cv.setUint32(20, boyut, true)
    cv.setUint32(24, boyut, true)
    cv.setUint16(28, adBayt.length, true)
    cv.setUint32(42, offset, true)
    ch.set(adBayt, 46)

    merkezParcalar.push(ch)
    offset += lh.length + boyut
  }

  const merkezBoyut = merkezParcalar.reduce((a, b) => a + b.length, 0)
  const eocd = new Uint8Array(22)
  const ev = new DataView(eocd.buffer)
  ev.setUint32(0, 0x06054B50, true)
  ev.setUint16(8, dosyalar.length, true)
  ev.setUint16(10, dosyalar.length, true)
  ev.setUint32(12, merkezBoyut, true)
  ev.setUint32(16, offset, true)

  const tumParcalar = [...yerelParcalar, ...merkezParcalar, eocd]
  const toplam = new Uint8Array(offset + merkezBoyut + 22)
  let p = 0
  for (const parca of tumParcalar) { toplam.set(parca, p); p += parca.length }
  return new Blob([toplam], { type: 'application/zip' })
}
