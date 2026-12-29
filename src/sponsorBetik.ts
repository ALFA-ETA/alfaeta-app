// Takımın sponsor Gmail'inde çalışan Google Apps Script. Kaptan kodu Sponsorlar > Gönderim'den kopyalar; anahtar o anda üretilip içine yazılır, repoda durmaz.
// Karşı taraf: sponsor_posta() (supabase/migrations/0026_sponsor_gonderim.sql).
export const sponsorBetigi = (adres: string, anon: string, anahtar: string) => `// Alfa Eta: sponsor maillerini gönderir, cevapları uygulamaya aktarır.
// Kurulum: üstteki listeden "kur" seçili olsun, Çalıştır'a bas ve izin ver. Bu kodu kimseyle paylaşma, içinde anahtar var.
var ADRES = ${JSON.stringify(adres)}
var ANON = ${JSON.stringify(anon)}
var ANAHTAR = ${JSON.stringify(anahtar)}
var AD = 'GTÜ Alfa Eta Elektrikli Araç Takımı'
var ETIKET = 'alfa-eta-sponsor'

function kur() {
  cagir('merhaba')
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t) })
  ScriptApp.newTrigger('calis').timeBased().everyMinutes(5).create()
  calis()
  console.log('Kuruldu. Uygulamada Sponsorlar > Gönderim sayfasında "Bağlı" yazmalı.')
}

function calis() {
  var kilit = LockService.getScriptLock()
  if (!kilit.tryLock(1000)) return
  try { gonder() } finally { try { gelenler() } finally { kilit.releaseLock() } }
}

function cagir(islem, veri) {
  var c = UrlFetchApp.fetch(ADRES + '/rest/v1/rpc/sponsor_posta', {
    method: 'post', contentType: 'application/json', headers: { apikey: ANON }, muteHttpExceptions: true,
    payload: JSON.stringify({ p_anahtar: ANAHTAR, p_islem: islem, p_veri: veri || {} }),
  })
  if (c.getResponseCode() !== 200) throw new Error('Sunucu: ' + c.getContentText().slice(0, 200))
  return JSON.parse(c.getContentText())
}

function ben() { return Session.getEffectiveUser().getEmail().toLowerCase() }
function bizden(m) { return m.getFrom().toLowerCase().indexOf(ben()) >= 0 }

function gitti(id, m) {
  var dizi = m.getThread()
  cagir('gonderildi', { id: id, dizi: dizi.getId(), mesaj: m.getId() })
  dizi.addLabel(GmailApp.getUserLabelByName(ETIKET) || GmailApp.createLabel(ETIKET))
}

function ekAl(e) {
  var c = UrlFetchApp.fetch(ADRES + '/storage/v1/object/sign/dosyalar/' + e.ref.replace(/^sb:/, '') + '?token=' + e.imza, { muteHttpExceptions: true })
  if (c.getResponseCode() !== 200) throw new Error('Tanıtım dosyası alınamadı, maili yeniden onayla')
  return c.getBlob().setName(e.ad)
}

function gonder() {
  var is = cagir('al', { kota: MailApp.getRemainingDailyQuota() })
  // Yarıda kalanlar: gönderilenlerde varsa gitmiştir, yoksa gitmemiştir. İkisinde de kendiliğinden yeniden gönderilmez.
  is.takili.forEach(function (t) {
    var m = bul(t)
    if (m) gitti(t.id, m)
    else cagir('hata', { id: t.id, kesin: true })
  })
  is.yeni.forEach(function (t) {
    var m
    try {
      if (t.dizi) {
        var gelen = GmailApp.getThreadById(t.dizi).getMessages().filter(function (x) { return !bizden(x) })
        if (!gelen.length) throw new Error('Yanıtlanacak mail Gmail\\'de bulunamadı')
        m = gelen[gelen.length - 1].createDraftReply(t.metin, { name: AD }).send()
      } else m = GmailApp.createDraft(t.kime, t.konu, t.metin, t.ek ? { name: AD, attachments: [ekAl(t.ek)] } : { name: AD }).send()
    } catch (e) { return cagir('hata', { id: t.id, hata: String(e.message || e) }) }
    gitti(t.id, m)
  })
}

function bul(t) {
  var once = new Date(t.alindi).getTime() - 60000
  var diziler = t.dizi ? [GmailApp.getThreadById(t.dizi)] : GmailApp.search('in:sent to:' + t.kime + ' after:' + Math.floor(once / 1000), 0, 10)
  for (var i = 0; i < diziler.length; i++) {
    var l = diziler[i] ? diziler[i].getMessages() : []
    for (var j = l.length - 1; j >= 0; j--) {
      if (!l[j].isDraft() && bizden(l[j]) && l[j].getDate().getTime() >= once && (t.dizi || l[j].getSubject() === t.konu)) return l[j]
    }
  }
  return null
}

function gelenler() {
  var not = PropertiesService.getScriptProperties(), simdi = Date.now()
  // Bir saat geriye bindirilir; aynı cevap ikinci kez gelirse sunucu eler
  var son = Number(not.getProperty('son') || simdi) - 3600000
  GmailApp.search('label:' + ETIKET + ' after:' + Math.floor(son / 1000), 0, 50).forEach(function (dizi) {
    dizi.getMessages().forEach(function (m) {
      if (m.isDraft() || bizden(m) || m.getDate().getTime() < son) return
      if (/mailer-daemon|postmaster/i.test(m.getFrom())) {
        if (m.getHeader('X-Failed-Recipients') || /undeliver|failure|teslim edilemedi|iletilemedi/i.test(m.getSubject())) cagir('geri', { dizi: dizi.getId() })
        return
      }
      var oto = m.getHeader('Auto-Submitted')
      if (oto && oto.toLowerCase() !== 'no') return
      var metin = temizle(m.getPlainBody()), ek = m.getAttachments().length
      if (ek) metin += '\\n\\n(' + ek + ' ek dosya var, takımın sponsor Gmail\\'inde aç.)'
      cagir('gelen', { dizi: dizi.getId(), mesaj: m.getId(), metin: metin, zaman: m.getDate().toISOString() })
    })
  })
  not.setProperty('son', String(simdi))
}

// Alttaki eski yazışmayı atar
function temizle(t) {
  t = String(t || '').replace(/\\r/g, '')
  var kisa = t.split(/\\n(?=>|-{2,}\\s*(?:Original|Orijinal|Özgün)|_{10,}|(?:Kimden|From|Gönderen)\\s*:|[^\\n]{0,160}(?:\\n[^\\n]{0,80})?(?:şunu yazdı|wrote):)/)[0].trim()
  return (kisa || t.trim() || '(Boş mail)').slice(0, 7500)
}
`
