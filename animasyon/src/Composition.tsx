import { Composition, Easing, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion'

type BadgeProps = { badgeFile: string; tierColor: string }

const clamp = { extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const }

/** Tek rozet ve kademe rengi alarak şeffaf zeminde kısa kazanım animasyonu üretir. */
export const BadgeUnlock: React.FC<BadgeProps> = ({ badgeFile, tierColor }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const enter = spring({ frame, fps, config: { damping: 12, stiffness: 165, mass: 0.72 }, durationInFrames: 12 })
  const overshoot = interpolate(frame, [0, 9, 12, 17], [0.52, 1.09, 0.99, 1], { ...clamp, easing: Easing.bezier(0.2, 0.85, 0.28, 1) })
  const breathe = interpolate(frame, [48, 57, 66, 74], [1, 1.018, 1, 0.99], { ...clamp, easing: Easing.inOut(Easing.sin) })
  const scale = frame < 15 ? overshoot * (0.72 + enter * 0.28) : frame >= 48 ? breathe : 1
  const glintX = interpolate(frame, [12, 36], [-390, 510], { ...clamp, easing: Easing.bezier(0.25, 0.05, 0.75, 1) })
  const ring = interpolate(frame, [18, 29, 48], [72, 118, 248], { ...clamp, easing: Easing.out(Easing.cubic) })
  const ringOpacity = interpolate(frame, [18, 24, 39, 48], [0, 0.52, 0.28, 0], clamp)
  const particles = Array.from({ length: 16 }, (_, i) => {
    const angle = (Math.PI * 2 * i) / 16 + (i % 3) * 0.12
    const start = 18 + (i % 4)
    const travel = interpolate(frame, [start, start + 11, 48], [0, 50 + (i % 4) * 7, 142 + (i % 5) * 13], { ...clamp, easing: Easing.out(Easing.cubic) })
    const opacity = interpolate(frame, [start, start + 5, 36 + (i % 6), 48], [0, 0.85, 0.56, 0], clamp)
    const x = 256 + Math.cos(angle) * (92 + travel)
    const y = 254 + Math.sin(angle) * (92 + travel)
    const length = 5 + (i % 4) * 1.6
    return { x, y, x2: x + Math.cos(angle) * length, y2: y + Math.sin(angle) * length, opacity, width: i % 5 === 0 ? 2.1 : 1.35, round: i % 3 === 0 }
  })
  const badge = staticFile(badgeFile)

  return (
    <div style={{ width: 512, height: 512, display: 'grid', placeItems: 'center', overflow: 'hidden', background: 'transparent' }}>
      <svg width="512" height="512" viewBox="0 0 512 512" style={{ overflow: 'visible' }}>
        <defs>
          <clipPath id="badgeClip"><circle cx="256" cy="256" r="124" /></clipPath>
          <linearGradient id="metalGlint" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset=".34" stopColor="#8293a1" stopOpacity=".18" />
            <stop offset=".47" stopColor="#fff" stopOpacity="1" />
            <stop offset=".53" stopColor="#eaf6ff" stopOpacity=".7" />
            <stop offset=".68" stopColor="#718390" stopOpacity=".24" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <filter id="softTierGlow" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>

        <g style={{ transformOrigin: '256px 256px', scale }}>
          <circle cx="256" cy="256" r={ring} fill="none" stroke={tierColor} strokeWidth="1.8" opacity={ringOpacity * 0.1} filter="url(#softTierGlow)" />
          <circle cx="256" cy="256" r={ring} fill="none" stroke={tierColor} strokeWidth="1.4" opacity={ringOpacity * 0.44} />
          {particles.map((p, i) => (
            <line key={i} x1={p.x} y1={p.y} x2={p.x2} y2={p.y2} stroke={tierColor} strokeWidth={p.width * 0.78} strokeLinecap={p.round ? 'round' : 'square'} opacity={p.opacity * 0.62} />
          ))}
          <image href={badge} x="132" y="132" width="248" height="248" preserveAspectRatio="xMidYMid meet" />
          <g clipPath="url(#badgeClip)" pointerEvents="none">
            <rect x={glintX} y="40" width="180" height="432" fill="url(#metalGlint)" transform={`rotate(28 ${glintX + 90} 256)`} opacity={interpolate(frame, [12, 18, 31, 36], [0, 0.78, 0.82, 0], clamp)} />
          </g>
        </g>
      </svg>
    </div>
  )
}

export const MyComposition = () => (
  <Composition
    id="BadgeUnlock"
    component={BadgeUnlock}
    durationInFrames={75}
    fps={30}
    width={512}
    height={512}
    defaultProps={{ badgeFile: 'rozetler/gorev-4.webp', tierColor: '#7fd3ff' }}
  />
)
