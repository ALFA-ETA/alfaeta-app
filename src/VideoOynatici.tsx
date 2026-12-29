// Görüntüleyicinin video oynatıcısı: oynat, 10 sn geri/ileri, ses, süre, hız, tam ekran.
import { useRef, useState } from 'react'
import { I } from './ui'

const HIZLAR = [1, 1.25, 1.5, 2, 0.5]
const sureYaz = (sn: number) => (Number.isFinite(sn) ? `${Math.floor(sn / 60)}:${String(Math.floor(sn % 60)).padStart(2, '0')}` : '0:00')

export default function VideoOynatici({ src, onError }: { src: string; onError: () => void }) {
  const kutu = useRef<HTMLDivElement>(null)
  const v = useRef<HTMLVideoElement>(null)
  const [d, setD] = useState({ oynuyor: false, an: 0, sure: 0, ses: 1, sessiz: false, hiz: 1 })
  const oku = () => { const x = v.current!; setD({ oynuyor: !x.paused, an: x.currentTime, sure: Number.isFinite(x.duration) ? x.duration : 0, ses: x.volume, sessiz: x.muted, hiz: x.playbackRate }) }
  const oynat = () => { const x = v.current!; if (x.paused) void x.play().catch(() => {}); else x.pause() }
  const sar = (sn: number) => { v.current!.currentTime = Math.max(0, v.current!.currentTime + sn) }
  const tam = () => {
    if (document.fullscreenElement) return void document.exitFullscreen()
    // iPhone yalnız video ögesini tam ekran yapabiliyor
    if ('requestFullscreen' in kutu.current!) void kutu.current!.requestFullscreen()
    else (v.current as HTMLVideoElement & { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.()
  }
  const dugme = (ad: string, ikon: string, tikla: () => void, yazi?: string) => (
    <button type="button" className="oz-btn" title={ad} aria-label={ad} onClick={tikla}><I n={ikon} s={20} />{yazi && <small>{yazi}</small>}</button>
  )
  return (
    <div ref={kutu} className="vo">
      <video ref={v} src={src} autoPlay playsInline onClick={oynat} onError={onError} onPlay={oku} onPause={oku} onTimeUpdate={oku} onDurationChange={oku} onVolumeChange={oku} onRateChange={oku} />
      <input type="range" className="vo-cizgi" aria-label="Videoda ilerle" min={0} max={d.sure || 1} step="any" value={Math.min(d.an, d.sure || 1)} onChange={(e) => { v.current!.currentTime = Number(e.target.value) }} />
      <div className="vo-arac">
        {dugme(d.oynuyor ? 'Duraklat' : 'Oynat', d.oynuyor ? 'pause' : 'play', oynat)}
        {dugme('10 saniye geri', 'rotate', () => sar(-10), '10')}
        {dugme('10 saniye ileri', 'rotate-cw', () => sar(10), '10')}
        {dugme(d.sessiz ? 'Sesi aç' : 'Sesi kapat', d.sessiz || !d.ses ? 'volume-x' : 'volume', () => { v.current!.muted = !d.sessiz })}
        <input type="range" className="vo-ses" aria-label="Ses düzeyi" min={0} max={1} step={0.05} value={d.sessiz ? 0 : d.ses} onChange={(e) => { v.current!.volume = Number(e.target.value); v.current!.muted = false }} />
        <span className="vo-sure">{sureYaz(d.an)} / {sureYaz(d.sure)}</span>
        <button type="button" className="oz-btn vo-hiz" title="Oynatma hızı" onClick={() => { v.current!.playbackRate = HIZLAR[(HIZLAR.indexOf(d.hiz) + 1) % HIZLAR.length] }}>{d.hiz}×</button>
        {dugme('Tam ekran', 'maximize', tam)}
      </div>
    </div>
  )
}
