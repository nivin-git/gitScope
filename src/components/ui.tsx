import { useEffect, useId, useRef, useState } from 'react'

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Counts up to `target` once, and again whenever the target changes. */
export function useCountUp(target: number, duration = 900) {
  const [value, setValue] = useState(() => (reducedMotion() ? target : 0))
  const from = useRef(0)
  useEffect(() => {
    if (reducedMotion()) { setValue(target); return }
    const start = performance.now(), origin = from.current
    let frame = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      const current = origin + (target - origin) * eased
      from.current = current
      setValue(current)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, duration])
  return value
}

export function AnimatedNumber({ value, format }: { value: number; format?: (n: number) => string }) {
  const current = useCountUp(value)
  return <>{format ? format(Math.round(current)) : Math.round(current)}</>
}

/** Circular score gauge with a gradient stroke that sweeps in on mount. */
export function ScoreRing({ score, size = 168, label = 'out of 100', accent }: { score: number; size?: number; label?: string; accent?: string }) {
  const id = useId().replace(/:/g, '')
  const [ready, setReady] = useState(reducedMotion())
  useEffect(() => { const t = requestAnimationFrame(() => setReady(true)); return () => cancelAnimationFrame(t) }, [])
  const r = 66, c = 2 * Math.PI * r
  const shown = ready ? Math.max(0, Math.min(100, score)) : 0
  const from = accent ? accent : '#25b8a5'
  return <div className="score-ring" style={{ width: size, height: size, '--ring': `${size}px` } as React.CSSProperties} role="img" aria-label={`Score ${score} out of 100`}>
    <svg viewBox="0 0 160 160" width={size} height={size}>
      <defs>
        <linearGradient id={`ring-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={from} /><stop offset="55%" stopColor="#7c6cf0" /><stop offset="100%" stopColor="#ed6d91" />
        </linearGradient>
      </defs>
      <circle cx="80" cy="80" r={r} className="ring-track" fill="none" strokeWidth="13" />
      <circle cx="80" cy="80" r={r} fill="none" stroke={`url(#ring-${id})`} strokeWidth="13" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - shown / 100)} transform="rotate(-90 80 80)" className="ring-progress" />
    </svg>
    <div className="ring-center"><strong><AnimatedNumber value={score} /></strong><span>{label}</span></div>
  </div>
}
