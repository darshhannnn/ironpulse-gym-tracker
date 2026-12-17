import React, { useEffect, useRef, useState } from 'react'
import { Pause, Play, Gauge } from 'lucide-react'
import { AnimationRig } from '../types/workout'

interface ExerciseAnimatorProps {
  rig: AnimationRig
  variationName: string
  equipment: string
  gripOrAngle: string
  tempo: string
  onPulse?: (value: number) => void
}

interface Pt {
  x: number
  y: number
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function lerpPt(a: Pt, b: Pt, t: number): Pt {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) }
}

/** Analytical 2-bone inverse kinematics for natural elbow/knee articulation */
function solve2IK(root: Pt, target: Pt, l1: number, l2: number, bendDir: 1 | -1): Pt {
  const dx = target.x - root.x
  const dy = target.y - root.y
  const rawDist = Math.hypot(dx, dy)
  const dist = Math.max(Math.abs(l1 - l2) + 0.5, Math.min(l1 + l2 - 0.5, rawDist))
  const angle = Math.atan2(dy, dx)
  const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)
  const clampedCos = Math.max(-1, Math.min(1, cosA))
  const bendAngle = Math.acos(clampedCos) * bendDir
  return {
    x: root.x + Math.cos(angle + bendAngle) * l1,
    y: root.y + Math.sin(angle + bendAngle) * l1,
  }
}

/** Smooth lifting tempo wave: returns { p: 0..1 contraction progress, phaseLabel, phaseType } */
function sampleTempo(cycleT: number): {
  p: number
  phaseLabel: string
  phaseType: 'eccentric' | 'pause' | 'concentric' | 'peak'
} {
  // Cycle 0..1:
  // 0.00 - 0.32: Concentric drive (0 -> 1)
  // 0.32 - 0.46: Peak squeeze hold (1)
  // 0.46 - 0.88: Controlled eccentric lowering (1 -> 0)
  // 0.88 - 1.00: Stretched bottom pause (0)
  const easeInOut = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * x)

  if (cycleT < 0.32) {
    const u = cycleT / 0.32
    return { p: easeInOut(u), phaseLabel: 'CONCENTRIC · DRIVE', phaseType: 'concentric' }
  }
  if (cycleT < 0.46) {
    return { p: 1, phaseLabel: 'PEAK CONTRACTION', phaseType: 'peak' }
  }
  if (cycleT < 0.88) {
    const u = (cycleT - 0.46) / 0.42
    return { p: 1 - easeInOut(u), phaseLabel: 'ECCENTRIC · CONTROL', phaseType: 'eccentric' }
  }
  return { p: 0, phaseLabel: 'STRETCH PAUSE', phaseType: 'pause' }
}

const Limb: React.FC<{ a: Pt; b: Pt; width?: number; color?: string }> = ({
  a,
  b,
  width = 10,
  color = '#CBD5E1',
}) => (
  <line
    x1={a.x}
    y1={a.y}
    x2={b.x}
    y2={b.y}
    stroke={color}
    strokeWidth={width}
    strokeLinecap="round"
  />
)

const Joint: React.FC<{ pt: Pt; r?: number; active?: boolean }> = ({ pt, r = 4, active = false }) => (
  <circle
    cx={pt.x}
    cy={pt.y}
    r={r}
    fill={active ? '#FF3B5C' : '#0F172A'}
    stroke={active ? '#FF9EB0' : '#94A3B8'}
    strokeWidth="2"
  />
)

const Hotspot: React.FC<{ x: number; y: number; r?: number; p: number; label?: string }> = ({
  x,
  y,
  r = 14,
  p,
}) => {
  const glowR = r * (0.85 + 0.32 * p)
  const opacity = 0.38 + 0.52 * p
  return (
    <g>
      <circle cx={x} cy={y} r={glowR * 1.45} fill="#FF3B5C" fillOpacity={opacity * 0.32} />
      <circle cx={x} cy={y} r={glowR} fill="#FF3B5C" fillOpacity={opacity * 0.68} />
      <circle cx={x} cy={y} r={4} fill="#FFE4E9" />
    </g>
  )
}

const ForceArrow: React.FC<{ from: Pt; to: Pt; label?: string; color?: string }> = ({
  from,
  to,
  label,
  color = '#22D3EE',
}) => {
  const angle = Math.atan2(to.y - from.y, to.x - from.x)
  const head = 7
  const p1 = { x: to.x - head * Math.cos(angle - 0.5), y: to.y - head * Math.sin(angle - 0.5) }
  const p2 = { x: to.x - head * Math.cos(angle + 0.5), y: to.y - head * Math.sin(angle + 0.5) }
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
  return (
    <g opacity="0.9">
      <line
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
        stroke={color}
        strokeWidth="2"
        strokeDasharray="4 3"
      />
      <polygon points={`${to.x},${to.y} ${p1.x},${p1.y} ${p2.x},${p2.y}`} fill={color} />
      {label && (
        <text
          x={mid.x + 6}
          y={mid.y - 4}
          fill={color}
          fontSize="8.5"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="600"
        >
          {label}
        </text>
      )}
    </g>
  )
}

const BarbellPlate: React.FC<{ pt: Pt; r?: number }> = ({ pt, r = 13 }) => (
  <g>
    <circle cx={pt.x} cy={pt.y} r={r} fill="#1E293B" stroke="#C8FF00" strokeWidth="3" />
    <circle cx={pt.x} cy={pt.y} r={4} fill="#C8FF00" />
  </g>
)

const DumbbellSide: React.FC<{ pt: Pt; angleDeg?: number }> = ({ pt, angleDeg = 0 }) => (
  <g transform={`translate(${pt.x}, ${pt.y}) rotate(${angleDeg})`}>
    <rect x="-12" y="-3" width="24" height="6" rx="2" fill="#94A3B8" />
    <rect x="-16" y="-8" width="7" height="16" rx="2.5" fill="#C8FF00" stroke="#090B10" strokeWidth="1" />
    <rect x="9" y="-8" width="7" height="16" rx="2.5" fill="#C8FF00" stroke="#090B10" strokeWidth="1" />
  </g>
)

export const ExerciseAnimator: React.FC<ExerciseAnimatorProps> = ({
  rig,
  variationName,
  equipment,
  gripOrAngle,
  tempo,
  onPulse,
}) => {
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState<0.5 | 1 | 1.5>(1)
  const [cycleT, setCycleT] = useState(0)
  const lastTimeRef = useRef<number | null>(null)
  const pulseCbRef = useRef(onPulse)
  pulseCbRef.current = onPulse

  useEffect(() => {
    if (!playing) {
      lastTimeRef.current = null
      return
    }
    let rafId = 0
    const durationMs = 3600
    const tick = (now: number) => {
      if (lastTimeRef.current !== null) {
        const dt = now - lastTimeRef.current
        setCycleT((prev) => {
          const next = (prev + (dt / durationMs) * speed) % 1
          return next
        })
      }
      lastTimeRef.current = now
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [playing, speed])

  const { p, phaseLabel, phaseType } = sampleTempo(cycleT)

  useEffect(() => {
    pulseCbRef.current?.(p)
  }, [p])

  const renderScene = () => {
    switch (rig) {
      // ================== CHEST PRESSES ==================
      case 'bench_flat_barbell': {
        const shoulder: Pt = { x: 145, y: 140 }
        const hip: Pt = { x: 215, y: 142 }
        const knee: Pt = { x: 256, y: 152 }
        const foot: Pt = { x: 266, y: 202 }
        const hand = lerpPt({ x: 162, y: 122 }, { x: 148, y: 74 }, p)
        const elbow = solve2IK(shoulder, hand, 34, 34, 1)
        return (
          <g>
            {/* Rack upright */}
            <line x1="126" y1="62" x2="126" y2="205" stroke="#334155" strokeWidth="5" />
            <line x1="122" y1="78" x2="136" y2="78" stroke="#64748B" strokeWidth="3" />
            {/* Flat Bench */}
            <rect x="108" y="148" width="136" height="12" rx="4" fill="#1E293B" stroke="#475569" strokeWidth="1.5" />
            <line x1="130" y1="160" x2="130" y2="205" stroke="#475569" strokeWidth="5" />
            <line x1="222" y1="160" x2="222" y2="205" stroke="#475569" strokeWidth="5" />
            {/* Athlete */}
            <circle cx="118" cy="136" r="12" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={15} color="#94A3B8" />
            <Limb a={hip} b={knee} width={12} color="#64748B" />
            <Limb a={knee} b={foot} width={10} color="#64748B" />
            {/* Target Glow */}
            <Hotspot x={160} y={134} r={14} p={p} label="MID CHEST" />
            {/* Arm + Barbell */}
            <Limb a={shoulder} b={elbow} width={9} color="#E2E8F0" />
            <Limb a={elbow} b={hand} width={8} color="#F8FAFC" />
            <Joint pt={shoulder} />
            <Joint pt={elbow} />
            <BarbellPlate pt={hand} r={16} />
            <ForceArrow from={{ x: hand.x + 28, y: hand.y - 8 }} to={{ x: hand.x + 28, y: hand.y + 30 }} label="GRAVITY" />
            <text x="155" y="182" fill="#64748B" fontSize="9" fontFamily="JetBrains Mono">0° FLAT BENCH · J-CURVE PATH</text>
          </g>
        )
      }

      case 'bench_incline_db': {
        const hip: Pt = { x: 204, y: 156 }
        const shoulder: Pt = { x: 146, y: 120 }
        const head: Pt = { x: 124, y: 104 }
        const knee: Pt = { x: 248, y: 162 }
        const foot: Pt = { x: 258, y: 202 }
        const hand = lerpPt({ x: 158, y: 112 }, { x: 150, y: 58 }, p)
        const elbow = solve2IK(shoulder, hand, 33, 33, 1)
        return (
          <g>
            {/* 30° Incline Bench */}
            <line x1="115" y1="115" x2="205" y2="168" stroke="#334155" strokeWidth="12" strokeLinecap="round" />
            <line x1="205" y1="168" x2="242" y2="162" stroke="#334155" strokeWidth="10" strokeLinecap="round" />
            <line x1="142" y1="136" x2="142" y2="205" stroke="#475569" strokeWidth="5" />
            <line x1="214" y1="168" x2="214" y2="205" stroke="#475569" strokeWidth="5" />
            {/* Angle arc */}
            <path d="M180 168 L145 168" stroke="#C8FF00" strokeWidth="1" strokeDasharray="3 2" />
            <text x="148" y="180" fill="#C8FF00" fontSize="9.5" fontFamily="JetBrains Mono" fontWeight="700">30° INCLINE</text>
            {/* Athlete */}
            <circle cx={head.x} cy={head.y} r="12" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={15} color="#94A3B8" />
            <Limb a={hip} b={knee} width={12} color="#64748B" />
            <Limb a={knee} b={foot} width={10} color="#64748B" />
            {/* Upper Chest Glow */}
            <Hotspot x={152} y={118} r={14} p={p} label="UPPER CHEST" />
            {/* Arm + Dumbbell */}
            <Limb a={shoulder} b={elbow} width={9} color="#E2E8F0" />
            <Limb a={elbow} b={hand} width={8} color="#F8FAFC" />
            <Joint pt={shoulder} />
            <Joint pt={elbow} />
            <DumbbellSide pt={hand} angleDeg={0} />
            <ForceArrow from={{ x: hand.x + 26, y: hand.y - 6 }} to={{ x: hand.x + 26, y: hand.y + 30 }} label="DEEP STRETCH" />
          </g>
        )
      }

      case 'cable_fly_low': {
        // Front view showing dual low pulleys sweeping up & inward!
        const cx = 180
        const lSh: Pt = { x: cx - 22, y: 92 }
        const rSh: Pt = { x: cx + 22, y: 92 }
        const lHand = lerpPt({ x: cx - 72, y: 148 }, { x: cx - 8, y: 84 }, p)
        const rHand = lerpPt({ x: cx + 72, y: 148 }, { x: cx + 8, y: 84 }, p)
        const lEl = solve2IK(lSh, lHand, 34, 34, -1)
        const rEl = solve2IK(rSh, rHand, 34, 34, 1)
        return (
          <g>
            {/* Dual Cable Towers */}
            <rect x="44" y="42" width="12" height="164" rx="3" fill="#1E293B" stroke="#475569" />
            <rect x="304" y="42" width="12" height="164" rx="3" fill="#1E293B" stroke="#475569" />
            <circle cx="56" cy="186" r="7" fill="#0F172A" stroke="#22D3EE" strokeWidth="2.5" />
            <circle cx="304" cy="186" r="7" fill="#0F172A" stroke="#22D3EE" strokeWidth="2.5" />
            {/* Live Cables */}
            <line x1="56" y1="186" x2={lHand.x} y2={lHand.y} stroke="#22D3EE" strokeWidth="2" />
            <line x1="304" y1="186" x2={rHand.x} y2={rHand.y} stroke="#22D3EE" strokeWidth="2" />
            {/* Athlete Front Silhouette */}
            <circle cx={cx} cy="66" r="12" fill="#E2E8F0" />
            <path d="M158 88 L202 88 L194 148 L166 148 Z" fill="#64748B" />
            <Limb a={{ x: 170, y: 148 }} b={{ x: 162, y: 202 }} width={11} color="#475569" />
            <Limb a={{ x: 190, y: 148 }} b={{ x: 198, y: 202 }} width={11} color="#475569" />
            <Hotspot x={cx} y={97} r={16} p={p} label="UPPER + INNER PEC" />
            {/* Arms */}
            <Limb a={lSh} b={lEl} width={8} color="#E2E8F0" />
            <Limb a={lEl} b={lHand} width={7} color="#F8FAFC" />
            <Limb a={rSh} b={rEl} width={8} color="#E2E8F0" />
            <Limb a={rEl} b={rHand} width={7} color="#F8FAFC" />
            <circle cx={lHand.x} cy={lHand.y} r="4.5" fill="#C8FF00" />
            <circle cx={rHand.x} cy={rHand.y} r="4.5" fill="#C8FF00" />
            <text x="108" y="196" fill="#22D3EE" fontSize="8.5" fontFamily="JetBrains Mono">OUTWARD CABLE TENSION AT PEAK</text>
          </g>
        )
      }

      // ================== OVERHEAD PRESSES ==================
      case 'ohp_seated_db':
      case 'arnold_press': {
        const isArnold = rig === 'arnold_press'
        const cx = 180
        const lSh: Pt = { x: cx - 22, y: 106 }
        const rSh: Pt = { x: cx + 22, y: 106 }
        const lHand = isArnold
          ? lerpPt({ x: cx - 14, y: 98 }, { x: cx - 20, y: 46 }, p)
          : lerpPt({ x: cx - 44, y: 96 }, { x: cx - 20, y: 44 }, p)
        const rHand = isArnold
          ? lerpPt({ x: cx + 14, y: 98 }, { x: cx + 20, y: 46 }, p)
          : lerpPt({ x: cx + 44, y: 96 }, { x: cx + 20, y: 44 }, p)
        const lEl = solve2IK(lSh, lHand, 28, 28, -1)
        const rEl = solve2IK(rSh, rHand, 28, 28, 1)
        return (
          <g>
            {/* High-incline seat back */}
            <rect x="164" y="88" width="32" height="72" rx="6" fill="#1E293B" stroke="#475569" strokeWidth="1.5" />
            <rect x="150" y="158" width="60" height="10" rx="4" fill="#334155" />
            <line x1="180" y1="168" x2="180" y2="205" stroke="#475569" strokeWidth="6" />
            {/* Athlete */}
            <circle cx={cx} cy="78" r="12" fill="#E2E8F0" />
            <path d="M158 100 L202 100 L195 156 L165 156 Z" fill="#64748B" />
            <Limb a={{ x: 168, y: 158 }} b={{ x: 156, y: 202 }} width={10} color="#475569" />
            <Limb a={{ x: 192, y: 158 }} b={{ x: 204, y: 202 }} width={10} color="#475569" />
            <Hotspot x={lSh.x - 2} y={lSh.y} r={11} p={p} />
            <Hotspot x={rSh.x + 2} y={rSh.y} r={11} p={p} label={isArnold ? 'FRONT + SIDE DELT' : 'FRONT DELT'} />
            {/* Arms + DBs */}
            <Limb a={lSh} b={lEl} width={8} color="#E2E8F0" />
            <Limb a={lEl} b={lHand} width={7} color="#F8FAFC" />
            <Limb a={rSh} b={rEl} width={8} color="#E2E8F0" />
            <Limb a={rEl} b={rHand} width={7} color="#F8FAFC" />
            <DumbbellSide pt={lHand} angleDeg={isArnold ? lerp(90, 0, p) : 0} />
            <DumbbellSide pt={rHand} angleDeg={isArnold ? lerp(-90, 0, p) : 0} />
            <text x="115" y="198" fill="#94A3B8" fontSize="8.5" fontFamily="JetBrains Mono">
              {isArnold ? '180° ROTATING ARC · CONTINUOUS TENSION' : '75° SEATED · SCAPULAR PLANE PRESS'}
            </text>
          </g>
        )
      }

      case 'ohp_barbell': {
        const shoulder: Pt = { x: 175, y: 92 }
        const hip: Pt = { x: 176, y: 142 }
        const knee: Pt = { x: 178, y: 174 }
        const foot: Pt = { x: 176, y: 204 }
        const hand = lerpPt({ x: 188, y: 92 }, { x: 176, y: 36 }, p)
        const elbow = solve2IK(shoulder, hand, 29, 29, 1)
        return (
          <g>
            {/* Athlete side standing */}
            <circle cx={lerp(172, 178, p)} cy="70" r="11" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={14} color="#94A3B8" />
            <Limb a={hip} b={knee} width={11} color="#64748B" />
            <Limb a={knee} b={foot} width={9} color="#64748B" />
            <Hotspot x={shoulder.x + 2} y={shoulder.y} r={12} p={p} label="FRONT DELTS" />
            <Hotspot x={175} y={122} r={8} p={p * 0.6} />
            <Limb a={shoulder} b={elbow} width={8} color="#E2E8F0" />
            <Limb a={elbow} b={hand} width={7} color="#F8FAFC" />
            <BarbellPlate pt={hand} r={14} />
            <ForceArrow from={{ x: hand.x + 26, y: hand.y }} to={{ x: hand.x + 26, y: hand.y + 38 }} label="VERTICAL LOAD" />
            <text x="108" y="198" fill="#64748B" fontSize="8.5" fontFamily="JetBrains Mono">GLUTES + ABS BRACED · HEAD THROUGH</text>
          </g>
        )
      }

      // ================== LATERAL RAISES ==================
      case 'lat_raise_cable': {
        const cx = 205
        const sh: Pt = { x: cx + 20, y: 90 }
        const hand = lerpPt({ x: cx - 10, y: 146 }, { x: cx + 76, y: 88 }, p)
        const el = solve2IK(sh, hand, 30, 30, 1)
        return (
          <g>
            {/* Cable tower on left at wrist height */}
            <rect x="64" y="40" width="14" height="166" rx="3" fill="#1E293B" stroke="#475569" />
            <circle cx="78" cy="144" r="7" fill="#0F172A" stroke="#22D3EE" strokeWidth="2.5" />
            {/* Cable running from wrist height pulley */}
            <line x1="78" y1="144" x2={hand.x} y2={hand.y} stroke="#22D3EE" strokeWidth="2.2" />
            {/* Athlete */}
            <circle cx={cx} cy="64" r="12" fill="#E2E8F0" />
            <path d="M185 84 L225 84 L218 144 L192 144 Z" fill="#64748B" />
            {/* Free hand stabilizing */}
            <Limb a={{ x: cx - 20, y: 90 }} b={{ x: 140, y: 112 }} width={7} color="#94A3B8" />
            <Limb a={{ x: 140, y: 112 }} b={{ x: 80, y: 102 }} width={7} color="#94A3B8" />
            <Limb a={{ x: 196, y: 144 }} b={{ x: 190, y: 204 }} width={10} color="#475569" />
            <Limb a={{ x: 214, y: 144 }} b={{ x: 222, y: 204 }} width={10} color="#475569" />
            <Hotspot x={sh.x + 2} y={sh.y} r={13} p={0.3 + 0.7 * (1 - Math.abs(p - 0.35))} label="SIDE DELT (STRETCH)" />
            {/* Working arm */}
            <Limb a={sh} b={el} width={8} color="#E2E8F0" />
            <Limb a={el} b={hand} width={7} color="#F8FAFC" />
            <circle cx={hand.x} cy={hand.y} r="4.5" fill="#C8FF00" />
            <ForceArrow from={{ x: 148, y: 158 }} to={{ x: 96, y: 150 }} label="STRETCH LOAD" />
          </g>
        )
      }

      case 'lat_raise_db': {
        const cx = 180
        const lSh: Pt = { x: cx - 22, y: 92 }
        const rSh: Pt = { x: cx + 22, y: 92 }
        const lHand = lerpPt({ x: cx - 28, y: 150 }, { x: cx - 82, y: 92 }, p)
        const rHand = lerpPt({ x: cx + 28, y: 150 }, { x: cx + 82, y: 92 }, p)
        const lEl = solve2IK(lSh, lHand, 32, 32, -1)
        const rEl = solve2IK(rSh, rHand, 32, 32, 1)
        return (
          <g>
            <circle cx={cx} cy="66" r="12" fill="#E2E8F0" />
            <path d="M158 86 L202 86 L195 144 L165 144 Z" fill="#64748B" />
            <Limb a={{ x: 170, y: 144 }} b={{ x: 164, y: 204 }} width={10} color="#475569" />
            <Limb a={{ x: 190, y: 144 }} b={{ x: 196, y: 204 }} width={10} color="#475569" />
            <Hotspot x={lSh.x - 4} y={lSh.y} r={11} p={p} />
            <Hotspot x={rSh.x + 4} y={rSh.y} r={11} p={p} label="PEAK AT 90°" />
            <Limb a={lSh} b={lEl} width={8} color="#E2E8F0" />
            <Limb a={lEl} b={lHand} width={7} color="#F8FAFC" />
            <Limb a={rSh} b={rEl} width={8} color="#E2E8F0" />
            <Limb a={rEl} b={rHand} width={7} color="#F8FAFC" />
            <DumbbellSide pt={lHand} angleDeg={lerp(90, 0, p)} />
            <DumbbellSide pt={rHand} angleDeg={lerp(-90, 0, p)} />
            <ForceArrow from={{ x: rHand.x, y: rHand.y + 12 }} to={{ x: rHand.x, y: rHand.y + 44 }} label="GRAVITY ↓" />
          </g>
        )
      }

      case 'lat_raise_machine': {
        const cx = 180
        const lSh: Pt = { x: cx - 22, y: 100 }
        const rSh: Pt = { x: cx + 22, y: 100 }
        const lEl = lerpPt({ x: cx - 34, y: 132 }, { x: cx - 58, y: 98 }, p)
        const rEl = lerpPt({ x: cx + 34, y: 132 }, { x: cx + 58, y: 98 }, p)
        const lHand = { x: lEl.x + 8, y: lEl.y + 20 }
        const rHand = { x: rEl.x - 8, y: rEl.y + 20 }
        return (
          <g>
            {/* Machine Frame & Cam */}
            <rect x="158" y="84" width="44" height="80" rx="6" fill="#1E293B" stroke="#475569" />
            <line x1="180" y1="164" x2="180" y2="205" stroke="#475569" strokeWidth="6" />
            {/* Machine Lever Arms */}
            <line x1={lSh.x} y1={lSh.y} x2={lEl.x} y2={lEl.y} stroke="#C8FF00" strokeWidth="4" />
            <line x1={rSh.x} y1={rSh.y} x2={rEl.x} y2={rEl.y} stroke="#C8FF00" strokeWidth="4" />
            <circle cx={lEl.x} cy={lEl.y} r="7" fill="#C8FF00" />
            <circle cx={rEl.x} cy={rEl.y} r="7" fill="#C8FF00" />
            {/* Athlete */}
            <circle cx={cx} cy="72" r="12" fill="#E2E8F0" />
            <path d="M160 94 L200 94 L194 152 L166 152 Z" fill="#64748B" />
            <Limb a={{ x: 168, y: 154 }} b={{ x: 160, y: 202 }} width={10} color="#475569" />
            <Limb a={{ x: 192, y: 154 }} b={{ x: 200, y: 202 }} width={10} color="#475569" />
            <Hotspot x={rSh.x + 3} y={rSh.y} r={12} p={p} label="ELBOW-DRIVEN" />
            <Hotspot x={lSh.x - 3} y={lSh.y} r={12} p={p} />
            <Limb a={lSh} b={lEl} width={8} color="#E2E8F0" />
            <Limb a={lEl} b={lHand} width={7} color="#F8FAFC" />
            <Limb a={rSh} b={rEl} width={8} color="#E2E8F0" />
            <Limb a={rEl} b={rHand} width={7} color="#F8FAFC" />
          </g>
        )
      }

      // ================== TRICEPS ==================
      case 'tricep_overhead_cable': {
        const shoulder: Pt = { x: 186, y: 98 }
        const hip: Pt = { x: 166, y: 146 }
        const elbow: Pt = { x: 206, y: 66 }
        const hand = lerpPt({ x: 168, y: 80 }, { x: 244, y: 54 }, p)
        return (
          <g>
            {/* Mid-height cable pulley behind athlete */}
            <rect x="64" y="42" width="14" height="164" rx="3" fill="#1E293B" stroke="#475569" />
            <circle cx="78" cy="116" r="7" fill="#0F172A" stroke="#22D3EE" strokeWidth="2.5" />
            <line x1="78" y1="116" x2={hand.x} y2={hand.y} stroke="#22D3EE" strokeWidth="2.2" />
            {/* Athlete leaning forward */}
            <circle cx="198" cy="80" r="11" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={14} color="#94A3B8" />
            <Limb a={hip} b={{ x: 190, y: 204 }} width={11} color="#64748B" />
            <Limb a={hip} b={{ x: 144, y: 204 }} width={10} color="#475569" />
            <Hotspot x={196} y={84} r={13} p={0.35 + 0.65 * (1 - p)} label="LONG HEAD STRETCH" />
            <Limb a={shoulder} b={elbow} width={9} color="#E2E8F0" />
            <Limb a={elbow} b={hand} width={8} color="#F8FAFC" />
            <Joint pt={elbow} active />
            <circle cx={hand.x} cy={hand.y} r="5" fill="#C8FF00" />
          </g>
        )
      }

      case 'tricep_pushdown': {
        const shoulder: Pt = { x: 196, y: 92 }
        const hip: Pt = { x: 202, y: 144 }
        const elbow: Pt = { x: 190, y: 126 }
        const hand = lerpPt({ x: 158, y: 112 }, { x: 184, y: 164 }, p)
        return (
          <g>
            <rect x="116" y="34" width="14" height="172" rx="3" fill="#1E293B" stroke="#475569" />
            <line x1="130" y1="42" x2="176" y2="42" stroke="#475569" strokeWidth="5" />
            <circle cx="170" cy="46" r="6" fill="#0F172A" stroke="#22D3EE" strokeWidth="2.5" />
            <line x1="170" y1="52" x2={hand.x} y2={hand.y} stroke="#22D3EE" strokeWidth="2.2" />
            {/* Athlete */}
            <circle cx="198" cy="70" r="11" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={14} color="#94A3B8" />
            <Limb a={hip} b={{ x: 204, y: 204 }} width={11} color="#64748B" />
            <Hotspot x={196} y={110} r={13} p={p} label="LATERAL HORSESHOE" />
            <Limb a={shoulder} b={elbow} width={9} color="#E2E8F0" />
            <Limb a={elbow} b={hand} width={8} color="#F8FAFC" />
            <Joint pt={elbow} active />
            <circle cx={hand.x} cy={hand.y} r="5" fill="#C8FF00" />
          </g>
        )
      }

      case 'tricep_skullcrusher': {
        const shoulder: Pt = { x: 150, y: 140 }
        const hip: Pt = { x: 218, y: 142 }
        const elbow: Pt = { x: 138, y: 108 } // angled 15 deg behind vertical!
        const hand = lerpPt({ x: 104, y: 128 }, { x: 126, y: 74 }, p)
        return (
          <g>
            <rect x="114" y="148" width="132" height="12" rx="4" fill="#1E293B" stroke="#475569" />
            <line x1="136" y1="160" x2="136" y2="205" stroke="#475569" strokeWidth="5" />
            <line x1="224" y1="160" x2="224" y2="205" stroke="#475569" strokeWidth="5" />
            <circle cx="122" cy="136" r="11" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={15} color="#94A3B8" />
            <Limb a={hip} b={{ x: 256, y: 152 }} width={12} color="#64748B" />
            <Limb a={{ x: 256, y: 152 }} b={{ x: 266, y: 202 }} width={10} color="#64748B" />
            <Hotspot x={144} y={124} r={13} p={0.35 + 0.65 * (1 - p)} label="15° BACK TILT" />
            <Limb a={shoulder} b={elbow} width={9} color="#E2E8F0" />
            <Limb a={elbow} b={hand} width={8} color="#F8FAFC" />
            <BarbellPlate pt={hand} r={10} />
          </g>
        )
      }

      // ================== BACK VERTICAL PULL ==================
      case 'pulldown_wide':
      case 'pulldown_neutral': {
        const isWide = rig === 'pulldown_wide'
        const cx = 180
        const lSh: Pt = { x: cx - 22, y: 106 }
        const rSh: Pt = { x: cx + 22, y: 106 }
        const barY = lerp(52, 102, p)
        const halfGrip = isWide ? 54 : 18
        const lHand: Pt = { x: cx - halfGrip, y: barY }
        const rHand: Pt = { x: cx + halfGrip, y: barY }
        const lEl = solve2IK(lSh, lHand, 31, 31, -1)
        const rEl = solve2IK(rSh, rHand, 31, 31, 1)
        return (
          <g>
            {/* Overhead Pulley + Cable */}
            <line x1="120" y1="26" x2="240" y2="26" stroke="#334155" strokeWidth="5" />
            <circle cx={cx} cy="30" r="6" fill="#0F172A" stroke="#22D3EE" strokeWidth="2.5" />
            <line x1={cx} y1="36" x2={cx} y2={barY} stroke="#22D3EE" strokeWidth="2.2" />
            {/* Lat Bar */}
            <line x1={cx - halfGrip - 10} y1={barY} x2={cx + halfGrip + 10} y2={barY} stroke="#C8FF00" strokeWidth="4.5" strokeLinecap="round" />
            {/* Seat */}
            <rect x="152" y="160" width="56" height="10" rx="4" fill="#334155" />
            <line x1="180" y1="170" x2="180" y2="205" stroke="#475569" strokeWidth="6" />
            {/* Athlete Back View */}
            <circle cx={cx} cy="80" r="12" fill="#E2E8F0" />
            <path d="M156 100 L204 100 L194 158 L166 158 Z" fill="#64748B" />
            <Limb a={{ x: 168, y: 160 }} b={{ x: 162, y: 204 }} width={10} color="#475569" />
            <Limb a={{ x: 192, y: 160 }} b={{ x: 198, y: 204 }} width={10} color="#475569" />
            {/* Impact Hotspot shifts HIGH for wide vs LOW for neutral! */}
            <Hotspot x={cx - 16} y={isWide ? 114 : 134} r={12} p={p} />
            <Hotspot x={cx + 16} y={isWide ? 114 : 134} r={12} p={p} label={isWide ? 'UPPER LATS (V)' : 'LOWER LAT SWEEP'} />
            <Limb a={lSh} b={lEl} width={8} color="#E2E8F0" />
            <Limb a={lEl} b={lHand} width={7} color="#F8FAFC" />
            <Limb a={rSh} b={rEl} width={8} color="#E2E8F0" />
            <Limb a={rEl} b={rHand} width={7} color="#F8FAFC" />
          </g>
        )
      }

      case 'pullup_bodyweight': {
        const cx = 180
        const bodyShift = lerp(0, -42, p)
        const lSh: Pt = { x: cx - 22, y: 120 + bodyShift }
        const rSh: Pt = { x: cx + 22, y: 120 + bodyShift }
        const lHand: Pt = { x: cx - 36, y: 54 }
        const rHand: Pt = { x: cx + 36, y: 54 }
        const lEl = solve2IK(lSh, lHand, 35, 35, -1)
        const rEl = solve2IK(rSh, rHand, 35, 35, 1)
        return (
          <g>
            {/* Pull-up bar */}
            <line x1="88" y1="54" x2="272" y2="54" stroke="#C8FF00" strokeWidth="5" strokeLinecap="round" />
            <line x1="94" y1="54" x2="94" y2="205" stroke="#334155" strokeWidth="5" />
            <line x1="266" y1="54" x2="266" y2="205" stroke="#334155" strokeWidth="5" />
            {/* Moving Body */}
            <circle cx={cx} cy={96 + bodyShift} r="11" fill="#E2E8F0" />
            <path d={`M158 ${114 + bodyShift} L202 ${114 + bodyShift} L194 ${162 + bodyShift} L166 ${162 + bodyShift} Z`} fill="#64748B" />
            <Limb a={{ x: 170, y: 162 + bodyShift }} b={{ x: 172, y: 200 + bodyShift }} width={10} color="#475569" />
            <Limb a={{ x: 190, y: 162 + bodyShift }} b={{ x: 188, y: 200 + bodyShift }} width={10} color="#475569" />
            <Hotspot x={cx - 15} y={132 + bodyShift} r={12} p={p} />
            <Hotspot x={cx + 15} y={132 + bodyShift} r={12} p={p} label="FULL LAT SHEET" />
            <Limb a={lSh} b={lEl} width={8} color="#E2E8F0" />
            <Limb a={lEl} b={lHand} width={7} color="#F8FAFC" />
            <Limb a={rSh} b={rEl} width={8} color="#E2E8F0" />
            <Limb a={rEl} b={rHand} width={7} color="#F8FAFC" />
          </g>
        )
      }

      // ================== HORIZONTAL ROWS ==================
      case 'row_cable_seated': {
        const hip: Pt = { x: 222, y: 164 }
        const shoulder = lerpPt({ x: 206, y: 112 }, { x: 224, y: 110 }, p)
        const hand = lerpPt({ x: 146, y: 128 }, { x: 204, y: 134 }, p)
        const elbow = solve2IK(shoulder, hand, 30, 30, 1)
        return (
          <g>
            {/* Cable tower & seat */}
            <rect x="60" y="54" width="14" height="152" rx="3" fill="#1E293B" stroke="#475569" />
            <circle cx="74" cy="134" r="7" fill="#0F172A" stroke="#22D3EE" strokeWidth="2.5" />
            <rect x="176" y="172" width="84" height="12" rx="4" fill="#1E293B" stroke="#475569" />
            <line x1="126" y1="158" x2="126" y2="204" stroke="#475569" strokeWidth="5" />
            {/* Cable */}
            <line x1="74" y1="134" x2={hand.x} y2={hand.y} stroke="#22D3EE" strokeWidth="2.2" />
            {/* Athlete */}
            <circle cx={shoulder.x + 2} cy={shoulder.y - 22} r="11" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={14} color="#94A3B8" />
            <Limb a={hip} b={{ x: 164, y: 170 }} width={11} color="#64748B" />
            <Limb a={{ x: 164, y: 170 }} b={{ x: 132, y: 178 }} width={10} color="#64748B" />
            <Hotspot x={shoulder.x + 10} y={shoulder.y + 12} r={14} p={p} label="MID TRAPS / RHOMBOIDS" />
            <Limb a={shoulder} b={elbow} width={9} color="#E2E8F0" />
            <Limb a={elbow} b={hand} width={8} color="#F8FAFC" />
            <circle cx={hand.x} cy={hand.y} r="5" fill="#C8FF00" />
          </g>
        )
      }

      case 'row_db_single': {
        const shoulder: Pt = { x: 158, y: 112 }
        const hip: Pt = { x: 222, y: 120 }
        // Sweeping J-arc back toward hip!
        const hand = lerpPt({ x: 150, y: 174 }, { x: 202, y: 140 }, p)
        const elbow = solve2IK(shoulder, hand, 32, 32, -1)
        return (
          <g>
            {/* Bench */}
            <rect x="116" y="148" width="128" height="12" rx="4" fill="#1E293B" stroke="#475569" />
            <line x1="132" y1="160" x2="132" y2="205" stroke="#475569" strokeWidth="5" />
            <line x1="226" y1="160" x2="226" y2="205" stroke="#475569" strokeWidth="5" />
            {/* Support arm & knee */}
            <Limb a={shoulder} b={{ x: 140, y: 148 }} width={8} color="#64748B" />
            <Limb a={hip} b={{ x: 220, y: 148 }} width={11} color="#475569" />
            <Limb a={hip} b={{ x: 256, y: 202 }} width={11} color="#64748B" />
            {/* Torso */}
            <circle cx="132" cy="106" r="11" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={15} color="#94A3B8" />
            <Hotspot x={192} y={122} r={14} p={p} label="LOWER LAT ARC" />
            {/* Working arm + DB */}
            <Limb a={shoulder} b={elbow} width={9} color="#E2E8F0" />
            <Limb a={elbow} b={hand} width={8} color="#F8FAFC" />
            <DumbbellSide pt={hand} />
            {/* Curved arc guide */}
            <path d="M150 174 Q182 172 202 140" fill="none" stroke="#C8FF00" strokeWidth="1.5" strokeDasharray="4 3" />
          </g>
        )
      }

      case 'row_barbell': {
        const hip: Pt = { x: 214, y: 126 }
        const shoulder: Pt = { x: 156, y: 92 }
        const knee: Pt = { x: 202, y: 164 }
        const foot: Pt = { x: 196, y: 204 }
        const hand = lerpPt({ x: 158, y: 162 }, { x: 184, y: 124 }, p)
        const elbow = solve2IK(shoulder, hand, 34, 34, -1)
        return (
          <g>
            <circle cx="138" cy="78" r="11" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={15} color="#94A3B8" />
            <Limb a={hip} b={knee} width={12} color="#64748B" />
            <Limb a={knee} b={foot} width={10} color="#64748B" />
            <Hotspot x={178} y={104} r={14} p={p} label="MID-BACK + ERECTORS" />
            <Limb a={shoulder} b={elbow} width={9} color="#E2E8F0" />
            <Limb a={elbow} b={hand} width={8} color="#F8FAFC" />
            <BarbellPlate pt={hand} r={15} />
            <ForceArrow from={{ x: hand.x - 28, y: hand.y }} to={{ x: hand.x - 28, y: hand.y + 32 }} label="45° HINGE" />
          </g>
        )
      }

      // ================== REAR DELTS ==================
      case 'facepull_cable': {
        const shoulder: Pt = { x: 216, y: 96 }
        const hip: Pt = { x: 222, y: 148 }
        const hand = lerpPt({ x: 152, y: 88 }, { x: 212, y: 72 }, p)
        const elbow = lerpPt({ x: 184, y: 94 }, { x: 226, y: 96 }, p)
        return (
          <g>
            <rect x="64" y="38" width="14" height="168" rx="3" fill="#1E293B" stroke="#475569" />
            <circle cx="78" cy="84" r="7" fill="#0F172A" stroke="#22D3EE" strokeWidth="2.5" />
            <line x1="78" y1="84" x2={hand.x} y2={hand.y} stroke="#22D3EE" strokeWidth="2.2" />
            <circle cx="218" cy="74" r="11" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={14} color="#94A3B8" />
            <Limb a={hip} b={{ x: 204, y: 204 }} width={10} color="#64748B" />
            <Limb a={hip} b={{ x: 238, y: 204 }} width={10} color="#475569" />
            <Hotspot x={222} y={92} r={13} p={p} label="REAR DELT + CUFF" />
            <Limb a={shoulder} b={elbow} width={8} color="#E2E8F0" />
            <Limb a={elbow} b={hand} width={7} color="#F8FAFC" />
            <circle cx={hand.x} cy={hand.y} r="5" fill="#C8FF00" />
          </g>
        )
      }

      case 'reverse_pec_deck':
      case 'rear_delt_fly_db': {
        const isMachine = rig === 'reverse_pec_deck'
        // Top-down schematic view! Super clear for horizontal abduction
        const cx = 180
        const cy = 122
        const lSh: Pt = { x: cx - 26, y: cy }
        const rSh: Pt = { x: cx + 26, y: cy }
        const angle = lerp(0.18, 1.52, p) // radians from forward to wide out
        const armLen = 58
        const lHand: Pt = { x: lSh.x - Math.sin(angle) * armLen, y: lSh.y - Math.cos(angle) * armLen }
        const rHand: Pt = { x: rSh.x + Math.sin(angle) * armLen, y: rSh.y - Math.cos(angle) * armLen }
        return (
          <g>
            <text x="116" y="42" fill="#64748B" fontSize="9" fontFamily="JetBrains Mono">
              TOP-DOWN VIEW · {isMachine ? 'CHEST PAD LOCKED' : '30° BENCH SUPPORTED'}
            </text>
            {/* Pad */}
            <rect x={cx - 20} y={cy - 28} width="40" height="16" rx="5" fill="#1E293B" stroke="#475569" />
            {/* Machine tracks if machine */}
            {isMachine && (
              <path
                d={`M ${cx - 82} ${cy} A 82 82 0 0 1 ${cx + 82} ${cy}`}
                fill="none"
                stroke="#334155"
                strokeWidth="3"
                strokeDasharray="5 4"
              />
            )}
            {/* Shoulders & Head top-down */}
            <rect x={cx - 32} y={cy - 10} width="64" height="22" rx="11" fill="#64748B" />
            <circle cx={cx} cy={cy - 6} r="13" fill="#E2E8F0" />
            {/* Rear delt hotspots */}
            <Hotspot x={lSh.x - 2} y={cy + 6} r={12} p={p} />
            <Hotspot x={rSh.x + 2} y={cy + 6} r={12} p={p} label="REAR DELTS" />
            {/* Arms */}
            <Limb a={lSh} b={lHand} width={9} color="#E2E8F0" />
            <Limb a={rSh} b={rHand} width={9} color="#E2E8F0" />
            {isMachine ? (
              <>
                <circle cx={lHand.x} cy={lHand.y} r="6" fill="#C8FF00" />
                <circle cx={rHand.x} cy={rHand.y} r="6" fill="#C8FF00" />
              </>
            ) : (
              <>
                <DumbbellSide pt={lHand} angleDeg={-20} />
                <DumbbellSide pt={rHand} angleDeg={20} />
              </>
            )}
          </g>
        )
      }

      // ================== BICEPS CURLS ==================
      case 'curl_incline_db': {
        const shoulder: Pt = { x: 158, y: 112 }
        const hip: Pt = { x: 204, y: 156 }
        const elbow: Pt = { x: 156, y: 148 } // pinned vertically behind torso!
        const hand = lerpPt({ x: 158, y: 184 }, { x: 186, y: 128 }, p)
        return (
          <g>
            {/* 45° Incline Bench */}
            <line x1="126" y1="90" x2="206" y2="168" stroke="#334155" strokeWidth="12" strokeLinecap="round" />
            <line x1="206" y1="168" x2="246" y2="162" stroke="#334155" strokeWidth="10" strokeLinecap="round" />
            <line x1="152" y1="122" x2="152" y2="205" stroke="#475569" strokeWidth="5" />
            <line x1="216" y1="168" x2="216" y2="205" stroke="#475569" strokeWidth="5" />
            <circle cx="144" cy="92" r="11" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={15} color="#94A3B8" />
            <Limb a={hip} b={{ x: 248, y: 162 }} width={11} color="#64748B" />
            <Limb a={{ x: 248, y: 162 }} b={{ x: 256, y: 202 }} width={10} color="#64748B" />
            <Hotspot x={160} y={132} r={13} p={0.4 + 0.6 * (1 - p)} label="LONG HEAD STRETCH" />
            <Limb a={shoulder} b={elbow} width={9} color="#E2E8F0" />
            <Limb a={elbow} b={hand} width={8} color="#F8FAFC" />
            <Joint pt={elbow} active />
            <DumbbellSide pt={hand} />
            <text x="86" y="198" fill="#C8FF00" fontSize="8.5" fontFamily="JetBrains Mono">ARM BEHIND TORSO = MAX PEAK STRETCH</text>
          </g>
        )
      }

      case 'curl_barbell':
      case 'curl_cable_hammer': {
        const isCable = rig === 'curl_cable_hammer'
        const shoulder: Pt = { x: 196, y: 92 }
        const hip: Pt = { x: 198, y: 144 }
        const elbow: Pt = { x: 192, y: 128 }
        const hand = lerpPt({ x: 186, y: 164 }, { x: 168, y: 102 }, p)
        return (
          <g>
            {isCable && (
              <>
                <rect x="76" y="42" width="14" height="164" rx="3" fill="#1E293B" stroke="#475569" />
                <circle cx="90" cy="186" r="7" fill="#0F172A" stroke="#22D3EE" strokeWidth="2.5" />
                <line x1="90" y1="186" x2={hand.x} y2={hand.y} stroke="#22D3EE" strokeWidth="2.2" />
              </>
            )}
            <circle cx="196" cy="70" r="11" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={14} color="#94A3B8" />
            <Limb a={hip} b={{ x: 198, y: 204 }} width={11} color="#64748B" />
            <Hotspot
              x={isCable ? 178 : 192}
              y={isCable ? 118 : 112}
              r={13}
              p={p}
              label={isCable ? 'BRACHIALIS + FOREARM' : 'FULL BICEP BELLY'}
            />
            <Limb a={shoulder} b={elbow} width={9} color="#E2E8F0" />
            <Limb a={elbow} b={hand} width={8} color="#F8FAFC" />
            <Joint pt={elbow} active />
            {isCable ? <circle cx={hand.x} cy={hand.y} r="5.5" fill="#C8FF00" /> : <BarbellPlate pt={hand} r={12} />}
          </g>
        )
      }

      // ================== LEGS: SQUAT / PRESS ==================
      case 'squat_barbell':
      case 'squat_goblet': {
        const isGoblet = rig === 'squat_goblet'
        const foot: Pt = { x: 180, y: 202 }
        // p=0 is bottom stretched hole, p=1 is standing top
        const hip = lerpPt({ x: 206, y: 160 }, { x: 186, y: 122 }, p)
        const knee = solve2IK(hip, foot, 44, 44, 1) // knee goes forward (left)
        const shoulder = isGoblet
          ? { x: hip.x - 8, y: hip.y - 46 }
          : lerpPt({ x: hip.x - 22, y: hip.y - 42 }, { x: hip.x - 4, y: hip.y - 48 }, p)
        const head = { x: shoulder.x - 4, y: shoulder.y - 18 }
        return (
          <g>
            {/* Heel wedge for Goblet Squat! */}
            {isGoblet && (
              <>
                <polygon points="168,205 196,205 196,195" fill="#C8FF00" />
                <text x="198" y="201" fill="#C8FF00" fontSize="8.5" fontFamily="JetBrains Mono">HEEL WEDGE</text>
              </>
            )}
            <circle cx={head.x} cy={head.y} r="11" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={15} color="#94A3B8" />
            <Limb a={hip} b={knee} width={13} color="#CBD5E1" />
            <Limb a={knee} b={foot} width={10} color="#94A3B8" />
            <Joint pt={knee} active={isGoblet} />
            <Hotspot
              x={isGoblet ? knee.x + 12 : (hip.x + knee.x) / 2}
              y={isGoblet ? knee.y - 12 : (hip.y + knee.y) / 2}
              r={14}
              p={0.35 + 0.65 * (1 - p)}
              label={isGoblet ? 'VMO TEARDROP' : 'FULL QUADS + GLUTES'}
            />
            {isGoblet ? (
              <>
                <Limb a={shoulder} b={{ x: shoulder.x - 16, y: shoulder.y + 18 }} width={8} color="#E2E8F0" />
                <DumbbellSide pt={{ x: shoulder.x - 22, y: shoulder.y + 14 }} angleDeg={90} />
              </>
            ) : (
              <BarbellPlate pt={{ x: shoulder.x + 2, y: shoulder.y - 2 }} r={16} />
            )}
          </g>
        )
      }

      case 'leg_press_low': {
        const hip: Pt = { x: 146, y: 164 }
        const shoulder: Pt = { x: 112, y: 126 }
        const foot = lerpPt({ x: 186, y: 148 }, { x: 238, y: 108 }, p)
        const knee = solve2IK(hip, foot, 44, 42, 1)
        return (
          <g>
            {/* 45° Rail & Sled */}
            <line x1="154" y1="196" x2="294" y2="86" stroke="#334155" strokeWidth="6" />
            <rect x="86" y="138" width="70" height="12" rx="4" transform="rotate(42 120 144)" fill="#1E293B" stroke="#475569" />
            {/* Moving Sled Plate */}
            <g transform={`translate(${foot.x + 8}, ${foot.y - 14}) rotate(-38)`}>
              <rect x="-6" y="-28" width="12" height="58" rx="3" fill="#475569" stroke="#C8FF00" strokeWidth="2" />
            </g>
            {/* Athlete */}
            <circle cx="98" cy="112" r="11" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={15} color="#94A3B8" />
            <Limb a={hip} b={knee} width={13} color="#CBD5E1" />
            <Limb a={knee} b={foot} width={10} color="#94A3B8" />
            <Hotspot x={(hip.x + knee.x) / 2} y={(hip.y + knee.y) / 2 - 4} r={14} p={0.35 + 0.65 * (1 - p)} label="LOW FOOT = QUADS" />
            <text x="155" y="198" fill="#C8FF00" fontSize="8.5" fontFamily="JetBrains Mono">ZERO SPINAL LOAD · DEEP KNEE FLEXION</text>
          </g>
        )
      }

      // ================== LEGS: HINGE / HAMS ==================
      case 'rdl_barbell':
      case 'rdl_db': {
        const isDb = rig === 'rdl_db'
        const foot: Pt = { x: 180, y: 202 }
        const knee: Pt = { x: isDb ? 172 : 176, y: 164 }
        // p=0 is stretched hinge bottom, p=1 is standing lockout
        const hip = lerpPt({ x: 214, y: 132 }, { x: 182, y: 122 }, p)
        const shoulder = lerpPt({ x: 158, y: 112 }, { x: 180, y: 74 }, p)
        const hand = lerpPt({ x: isDb ? 174 : 164, y: 162 }, { x: 180, y: 124 }, p)
        return (
          <g>
            <circle cx={shoulder.x - (1 - p) * 14} cy={shoulder.y - 14 - p * 4} r="11" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={15} color="#94A3B8" />
            <Limb a={hip} b={knee} width={13} color="#CBD5E1" />
            <Limb a={knee} b={foot} width={10} color="#94A3B8" />
            <Hotspot
              x={isDb ? hip.x - 4 : (hip.x + knee.x) / 2 + 8}
              y={isDb ? hip.y + 4 : (hip.y + knee.y) / 2}
              r={15}
              p={0.4 + 0.6 * (1 - p)}
              label={isDb ? 'GLUTE + HAM BIAS' : 'HAMSTRING STRETCH'}
            />
            <Limb a={shoulder} b={hand} width={8} color="#E2E8F0" />
            {isDb ? <DumbbellSide pt={hand} /> : <BarbellPlate pt={hand} r={15} />}
            <ForceArrow from={{ x: 222, y: 128 }} to={{ x: 256, y: 128 }} label="HIPS BACK" color="#C8FF00" />
          </g>
        )
      }

      case 'leg_curl_seated': {
        const hip: Pt = { x: 146, y: 138 }
        const shoulder: Pt = { x: 140, y: 88 }
        const knee: Pt = { x: 196, y: 138 }
        const foot = lerpPt({ x: 242, y: 144 }, { x: 180, y: 182 }, p)
        return (
          <g>
            {/* Seated Curl Machine */}
            <rect x="122" y="84" width="12" height="62" rx="4" fill="#1E293B" stroke="#475569" />
            <rect x="124" y="144" width="76" height="12" rx="4" fill="#1E293B" stroke="#475569" />
            <line x1="158" y1="156" x2="158" y2="204" stroke="#475569" strokeWidth="6" />
            {/* Thigh clamp pad */}
            <circle cx="182" cy="126" r="7" fill="#C8FF00" />
            {/* Machine pivot & lever */}
            <line x1={knee.x} y1={knee.y} x2={foot.x} y2={foot.y} stroke="#475569" strokeWidth="5" />
            <circle cx={foot.x} cy={foot.y} r="7" fill="#C8FF00" />
            {/* Athlete */}
            <circle cx="140" cy="66" r="11" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={15} color="#94A3B8" />
            <Limb a={hip} b={knee} width={13} color="#CBD5E1" />
            <Limb a={knee} b={foot} width={10} color="#F8FAFC" />
            <Hotspot x={172} y={145} r={14} p={p} label="90° PRE-STRETCH HAMS" />
          </g>
        )
      }

      // ================== GLUTE / UNILATERAL ==================
      case 'bulgarian_split_db': {
        const frontFoot: Pt = { x: 148, y: 202 }
        const rearFoot: Pt = { x: 246, y: 156 }
        const hip = lerpPt({ x: 190, y: 158 }, { x: 178, y: 118 }, p)
        const frontKnee = solve2IK(hip, frontFoot, 42, 42, 1)
        const rearKnee = solve2IK(hip, rearFoot, 40, 40, -1)
        const shoulder = { x: hip.x - 16, y: hip.y - 44 }
        const hand = { x: shoulder.x + 2, y: shoulder.y + 48 }
        return (
          <g>
            {/* Rear bench */}
            <rect x="234" y="156" width="54" height="12" rx="4" fill="#1E293B" stroke="#475569" />
            <line x1="258" y1="168" x2="258" y2="204" stroke="#475569" strokeWidth="5" />
            {/* Rear leg */}
            <Limb a={hip} b={rearKnee} width={10} color="#475569" />
            <Limb a={rearKnee} b={rearFoot} width={8} color="#475569" />
            {/* Torso & Front leg */}
            <circle cx={shoulder.x - 6} cy={shoulder.y - 16} r="11" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={14} color="#94A3B8" />
            <Limb a={hip} b={frontKnee} width={13} color="#CBD5E1" />
            <Limb a={frontKnee} b={frontFoot} width={10} color="#94A3B8" />
            <Hotspot x={hip.x} y={hip.y + 4} r={14} p={0.35 + 0.65 * (1 - p)} label="GLUTE + QUAD STRETCH" />
            <Limb a={shoulder} b={hand} width={8} color="#E2E8F0" />
            <DumbbellSide pt={hand} />
          </g>
        )
      }

      case 'leg_extension': {
        const hip: Pt = { x: 148, y: 142 }
        const shoulder: Pt = { x: 132, y: 92 }
        const knee: Pt = { x: 196, y: 142 }
        const foot = lerpPt({ x: 190, y: 186 }, { x: 244, y: 140 }, p)
        return (
          <g>
            <line x1="120" y1="88" x2="138" y2="148" stroke="#334155" strokeWidth="11" strokeLinecap="round" />
            <rect x="134" y="148" width="66" height="12" rx="4" fill="#1E293B" stroke="#475569" />
            <line x1="164" y1="160" x2="164" y2="204" stroke="#475569" strokeWidth="6" />
            <circle cx={foot.x} cy={foot.y - 6} r="7" fill="#C8FF00" />
            <circle cx="128" cy="70" r="11" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={15} color="#94A3B8" />
            <Limb a={hip} b={knee} width={13} color="#CBD5E1" />
            <Limb a={knee} b={foot} width={10} color="#F8FAFC" />
            <Hotspot x={176} y={134} r={14} p={p} label="RECTUS FEMORIS + VMO" />
          </g>
        )
      }

      case 'hip_thrust_barbell': {
        const foot: Pt = { x: 244, y: 202 }
        const shoulder = lerpPt({ x: 132, y: 136 }, { x: 126, y: 146 }, p)
        const hip = lerpPt({ x: 176, y: 182 }, { x: 182, y: 144 }, p)
        const knee = solve2IK(hip, foot, 44, 44, -1)
        return (
          <g>
            {/* Bench */}
            <rect x="78" y="146" width="54" height="14" rx="4" fill="#1E293B" stroke="#475569" />
            <line x1="92" y1="160" x2="92" y2="204" stroke="#475569" strokeWidth="5" />
            <line x1="120" y1="160" x2="120" y2="204" stroke="#475569" strokeWidth="5" />
            {/* Athlete */}
            <circle cx={shoulder.x - 14} cy={shoulder.y - 14} r="11" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={15} color="#94A3B8" />
            <Limb a={hip} b={knee} width={13} color="#CBD5E1" />
            <Limb a={knee} b={foot} width={10} color="#94A3B8" />
            <Hotspot x={hip.x} y={hip.y + 8} r={15} p={p} label="PEAK GLUTE LOCKOUT" />
            <BarbellPlate pt={{ x: hip.x + 2, y: hip.y - 6 }} r={16} />
          </g>
        )
      }

      // ================== CALVES ==================
      case 'calf_standing':
      case 'calf_single_db': {
        const isSingle = rig === 'calf_single_db'
        const heelLift = lerp(8, -18, p)
        const toe: Pt = { x: 172, y: 184 }
        const ankle: Pt = { x: 184, y: 180 + heelLift }
        const knee: Pt = { x: 184, y: 142 + heelLift }
        const hip: Pt = { x: 184, y: 104 + heelLift }
        const shoulder: Pt = { x: 184, y: 64 + heelLift }
        return (
          <g>
            {/* Deficit Step Block */}
            <rect x="136" y="184" width="44" height="20" rx="3" fill="#1E293B" stroke="#C8FF00" strokeWidth="1.5" />
            <circle cx={shoulder.x} cy={shoulder.y - 18} r="10" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={14} color="#94A3B8" />
            <Limb a={hip} b={knee} width={12} color="#CBD5E1" />
            <Limb a={knee} b={ankle} width={10} color="#F8FAFC" />
            <Limb a={ankle} b={toe} width={8} color="#CBD5E1" />
            {isSingle ? (
              <DumbbellSide pt={{ x: shoulder.x - 16, y: hip.y + 8 }} />
            ) : (
              <rect x={shoulder.x - 16} y={shoulder.y - 10} width="32" height="10" rx="4" fill="#C8FF00" />
            )}
            <Hotspot x={190} y={162 + heelLift} r={13} p={p} label="GASTROCNEMIUS" />
          </g>
        )
      }

      case 'calf_seated': {
        const heelLift = lerp(8, -16, p)
        const hip: Pt = { x: 144, y: 142 }
        const knee: Pt = { x: 196, y: 138 + heelLift }
        const ankle: Pt = { x: 196, y: 182 + heelLift }
        const toe: Pt = { x: 208, y: 184 }
        return (
          <g>
            <rect x="120" y="148" width="52" height="12" rx="4" fill="#1E293B" stroke="#475569" />
            <line x1="144" y1="160" x2="144" y2="204" stroke="#475569" strokeWidth="5" />
            <rect x="200" y="184" width="32" height="20" rx="3" fill="#1E293B" stroke="#C8FF00" strokeWidth="1.5" />
            {/* Knee Lever Pad */}
            <rect x={knee.x - 12} y={knee.y - 16} width="24" height="10" rx="4" fill="#C8FF00" />
            <circle cx="144" cy="70" r="11" fill="#E2E8F0" />
            <Limb a={{ x: 144, y: 90 }} b={hip} width={14} color="#94A3B8" />
            <Limb a={hip} b={knee} width={12} color="#CBD5E1" />
            <Limb a={knee} b={ankle} width={10} color="#F8FAFC" />
            <Limb a={ankle} b={toe} width={8} color="#CBD5E1" />
            <Hotspot x={190} y={166 + heelLift} r={13} p={p} label="DEEP SOLEUS (90° KNEE)" />
          </g>
        )
      }

      // ================== CORE ==================
      case 'core_cable_crunch': {
        const knee: Pt = { x: 214, y: 198 }
        const hip: Pt = { x: 212, y: 146 } // locked above knees!
        const shoulder = lerpPt({ x: 190, y: 102 }, { x: 162, y: 146 }, p)
        const hand = { x: shoulder.x - 10, y: shoulder.y - 6 }
        return (
          <g>
            <rect x="82" y="34" width="14" height="170" rx="3" fill="#1E293B" stroke="#475569" />
            <circle cx="96" cy="46" r="7" fill="#0F172A" stroke="#22D3EE" strokeWidth="2.5" />
            <line x1="96" y1="46" x2={hand.x} y2={hand.y} stroke="#22D3EE" strokeWidth="2.2" />
            <Limb a={hip} b={knee} width={12} color="#64748B" />
            <Limb a={knee} b={{ x: 248, y: 200 }} width={9} color="#475569" />
            {/* Curved spine crunch! */}
            <path
              d={`M ${hip.x} ${hip.y} Q ${lerp(200, 198, p)} ${lerp(122, 114, p)} ${shoulder.x} ${shoulder.y}`}
              fill="none"
              stroke="#CBD5E1"
              strokeWidth="14"
              strokeLinecap="round"
            />
            <circle cx={shoulder.x - 12} cy={shoulder.y - 12} r="10" fill="#E2E8F0" />
            <Hotspot x={lerp(194, 184, p)} y={lerp(128, 146, p)} r={14} p={p} label="SPINAL FLEXION ABS" />
            <circle cx={hand.x} cy={hand.y} r="5" fill="#C8FF00" />
          </g>
        )
      }

      case 'core_hanging_raise': {
        const shoulder: Pt = { x: 180, y: 92 }
        const hip = lerpPt({ x: 180, y: 138 }, { x: 170, y: 132 }, p)
        const knee = lerpPt({ x: 180, y: 172 }, { x: 142, y: 112 }, p)
        const foot = lerpPt({ x: 180, y: 200 }, { x: 148, y: 140 }, p)
        return (
          <g>
            <line x1="108" y1="44" x2="252" y2="44" stroke="#C8FF00" strokeWidth="5" strokeLinecap="round" />
            <Limb a={shoulder} b={{ x: 180, y: 46 }} width={8} color="#E2E8F0" />
            <circle cx="180" cy="76" r="10" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={14} color="#94A3B8" />
            <Limb a={hip} b={knee} width={12} color="#CBD5E1" />
            <Limb a={knee} b={foot} width={9} color="#94A3B8" />
            <Hotspot x={172} y={128} r={13} p={p} label="PELVIC CURL ABS" />
          </g>
        )
      }

      case 'core_plank_wheel': {
        const knee: Pt = { x: 248, y: 198 }
        const hip = lerpPt({ x: 234, y: 148 }, { x: 196, y: 172 }, p)
        const shoulder = lerpPt({ x: 196, y: 136 }, { x: 142, y: 162 }, p)
        const hand = lerpPt({ x: 188, y: 192 }, { x: 98, y: 192 }, p)
        return (
          <g>
            <circle cx={shoulder.x - 14} cy={shoulder.y - 8} r="10" fill="#E2E8F0" />
            <Limb a={shoulder} b={hip} width={14} color="#94A3B8" />
            <Limb a={hip} b={knee} width={12} color="#64748B" />
            <Limb a={shoulder} b={hand} width={8} color="#E2E8F0" />
            {/* Ab Wheel */}
            <circle cx={hand.x} cy={hand.y} r="10" fill="#0F172A" stroke="#C8FF00" strokeWidth="3.5" />
            <Hotspot x={(shoulder.x + hip.x) / 2} y={(shoulder.y + hip.y) / 2 + 6} r={14} p={p} label="ANTI-EXTENSION CORE" />
          </g>
        )
      }

      // ================== MOBILITY FLOW ==================
      case 'mobility_flow':
      default: {
        const frontFoot: Pt = { x: 146, y: 200 }
        const rearKnee: Pt = { x: 244, y: 198 }
        const hip: Pt = { x: 198, y: 164 }
        const shoulder: Pt = { x: 158, y: 140 }
        const reachHand = lerpPt({ x: 156, y: 196 }, { x: 164, y: 74 }, p)
        return (
          <g>
            <Limb a={hip} b={rearKnee} width={11} color="#475569" />
            <Limb a={hip} b={{ x: 150, y: 166 }} width={12} color="#64748B" />
            <Limb a={{ x: 150, y: 166 }} b={frontFoot} width={10} color="#64748B" />
            <Limb a={shoulder} b={hip} width={14} color="#94A3B8" />
            <Limb a={shoulder} b={{ x: 170, y: 198 }} width={8} color="#64748B" />
            <circle cx="144" cy="128" r="10" fill="#E2E8F0" />
            <Hotspot x={170} y={146} r={14} p={p} label="THORACIC + HIP FLOW" />
            <Limb a={shoulder} b={reachHand} width={8} color="#C8FF00" />
            <circle cx={reachHand.x} cy={reachHand.y} r="5" fill="#C8FF00" />
          </g>
        )
      }
    }
  }

  return (
    <div className="animator-card">
      <div className="animator-topbar">
        <div className="animator-badges">
          <span className="eq-pill">{equipment}</span>
          <span className="angle-pill">{gripOrAngle}</span>
        </div>
        <div className="animator-controls">
          <button
            type="button"
            className="ctrl-btn"
            onClick={() => setSpeed((s) => (s === 0.5 ? 1 : s === 1 ? 1.5 : 0.5))}
            title="Animation Speed"
          >
            <Gauge size={14} />
            <span>{speed}×</span>
          </button>
          <button
            type="button"
            className="ctrl-btn primary"
            onClick={() => setPlaying((v) => !v)}
            title={playing ? 'Pause animation' : 'Play animation'}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
            <span>{playing ? 'Pause' : 'Play'}</span>
          </button>
        </div>
      </div>

      <div className="animator-stage">
        <svg viewBox="0 0 360 220" className="animator-svg" role="img" aria-label={`Animated demonstration of ${variationName}`}>
          <defs>
            <pattern id="lab-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#182133" strokeWidth="0.7" />
            </pattern>
            <linearGradient id="floor-fade" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1E293B" stopOpacity="0" />
              <stop offset="50%" stopColor="#334155" stopOpacity="1" />
              <stop offset="100%" stopColor="#1E293B" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width="360" height="220" fill="url(#lab-grid)" />
          {/* Floor line */}
          <line x1="24" y1="205" x2="336" y2="205" stroke="url(#floor-fade)" strokeWidth="2" />
          {renderScene()}
        </svg>

        {/* Live Tempo HUD */}
        <div className="animator-hud">
          <span className={`phase-pill phase-${phaseType}`}>
            <span className="phase-dot" />
            {phaseLabel}
          </span>
          <span className="tempo-pill">TEMPO {tempo}</span>
        </div>

        {/* Rep Contraction Bar */}
        <div className="rep-progress-track" aria-hidden="true">
          <div className="rep-progress-fill" style={{ width: `${Math.round(p * 100)}%` }} />
        </div>
      </div>
    </div>
  )
}
