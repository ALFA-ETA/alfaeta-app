// Uygulamanın içindeki açık kaynak paketlerin lisans metinlerini public/lisanslar.txt dosyasına toplar.
// Bağımlılık eklenince ya da güncellenince çalıştır: npm ci && (cd src-tauri && cargo fetch) && node scripts/lisans-topla.mjs
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const LISANS = /^(licen[cs]e|copying|copyright|notice|unlicense)/i
const metinler = (klasor) => !existsSync(klasor) ? [] : readdirSync(klasor)
  .filter((d) => LISANS.test(d) && statSync(join(klasor, d)).isFile()).sort()
  .map((d) => readFileSync(join(klasor, d), 'utf8').replace(/\r\n/g, '\n').trim()).filter(Boolean)

const paketler = []
const kilit = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages
for (const [yol, p] of Object.entries(kilit)) {
  // Tip paketleri ve pdfjs'in yalnız Node'da kullandığı canvas uygulamaya girmez
  if (!yol || p.dev || /@types\/|@napi-rs\/|csstype/.test(yol)) continue
  paketler.push({ ad: `${yol.replace(/^.*node_modules\//, '')} ${p.version}`, lisans: p.license ?? '', metin: metinler(yol) })
}
const cargo = JSON.parse(execFileSync('cargo', ['metadata', '--locked', '--offline', '--format-version', '1'], { cwd: 'src-tauri', encoding: 'utf8', maxBuffer: 1 << 28 }))
for (const p of cargo.packages) {
  if (!p.source) continue
  paketler.push({ ad: `${p.name} ${p.version}`, lisans: p.license ?? '', yazar: p.authors.join(', '), metin: metinler(dirname(p.manifest_path)) })
}

// Aynı metni taşıyan paketler tek başlıkta toplanır
const gruplar = new Map()
const metinsiz = []
for (const p of paketler) {
  if (!p.metin.length) { metinsiz.push(p); continue }
  for (const m of p.metin) gruplar.set(m, [...(gruplar.get(m) ?? []), `${p.ad} (${p.lisans})`])
}
const cizgi = '\n\n' + '-'.repeat(60) + '\n\n'
const cikti = [...gruplar].sort((a, b) => b[1].length - a[1].length).map(([m, l]) => `${l.sort().join('\n')}\n\n${m}`)
if (metinsiz.length) cikti.push(`Paketinde ayrı lisans dosyası olmayanlar:\n\n${metinsiz.map((p) => `${p.ad} (${p.lisans})${p.yazar ? `, ${p.yazar}` : ''}`).sort().join('\n')}`)
writeFileSync('public/lisanslar.txt', cikti.join(cizgi) + '\n')
console.log(`${paketler.length} paket, ${gruplar.size} metin, ${metinsiz.length} metinsiz`)
