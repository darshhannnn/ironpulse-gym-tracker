import React, { useEffect, useRef } from 'react'
import { Timer, Play, Pause, X, Plus, Minus } from 'lucide-react'

interface RestTimerProps {
  secondsLeft: number
  totalSeconds: number
  running: boolean
  visible: boolean
  onToggle: () => void
  onAdjust: (delta: number) => void
  onClose: () => void
}

function playBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    ;[0, 0.16].forEach((offset, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = idx === 1 ? 880 : 660
      gain.gain.setValueAtTime(0.12, now + offset)
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + offset)
      osc.stop(now + offset + 0.15)
    })
  } catch {
    // ignore if audio blocked
  }
}

export const RestTimer: React.FC<RestTimerProps> = ({
  secondsLeft,
  totalSeconds,
  running,
  visible,
  onToggle,
  onAdjust,
  onClose,
}) => {
  const prevSecRef = useRef(secondsLeft)

  useEffect(() => {
    if (prevSecRef.current > 0 && secondsLeft === 0) {
      playBeep()
    }
    prevSecRef.current = secondsLeft
  }, [secondsLeft])

  if (!visible) return null

  const mins = Math.floor(secondsLeft / 60)
  const secs = secondsLeft % 60
  const formatted = `${mins}:${secs.toString().padStart(2, '0')}`
  const pct = totalSeconds > 0 ? Math.max(0, Math.min(100, (secondsLeft / totalSeconds) * 100)) : 0
  const finished = secondsLeft === 0

  return (
    <div className={`rest-timer ${finished ? 'finished' : ''}`} role="status" aria-live="polite">
      <div className="rest-timer-bar" style={{ width: `${pct}%` }} />
      <div className="rest-timer-body">
        <div className="rest-timer-left">
          <Timer size={16} />
          <span className="rest-clock">{finished ? 'Done' : formatted}</span>
        </div>
        <div className="rest-timer-actions">
          <button type="button" className="mini-btn" onClick={() => onAdjust(-15)} title="-15s">
            <Minus size={13} /> 15s
          </button>
          <button type="button" className="mini-btn" onClick={() => onAdjust(15)} title="+15s">
            <Plus size={13} /> 15s
          </button>
          <button type="button" className="mini-btn primary" onClick={onToggle} aria-label={running ? 'Pause' : 'Resume'}>
            {running ? <Pause size={13} /> : <Play size={13} />}
          </button>
          <button type="button" className="mini-btn ghost" onClick={onClose} aria-label="Close timer">
            <X size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}
