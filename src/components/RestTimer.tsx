import React, { useEffect, useRef } from 'react'
import { Timer, Play, Pause, RotateCcw, X, Plus, Minus } from 'lucide-react'

interface RestTimerProps {
  secondsLeft: number
  totalSeconds: number
  running: boolean
  visible: boolean
  onToggle: () => void
  onAdjust: (delta: number) => void
  onReset: () => void
  onClose: () => void
}

function playBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    ;[0, 0.16, 0.32].forEach((offset, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = idx === 2 ? 880 : 660
      gain.gain.setValueAtTime(0.14, now + offset)
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + offset)
      osc.stop(now + offset + 0.15)
    })
  } catch {
    // Audio playback optional if blocked by browser autoplay policy
  }
}

export const RestTimer: React.FC<RestTimerProps> = ({
  secondsLeft,
  totalSeconds,
  running,
  visible,
  onToggle,
  onAdjust,
  onReset,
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
    <div className={`rest-timer-bar ${finished ? 'finished' : ''}`} role="status" aria-live="polite">
      <div className="rest-timer-progress" style={{ width: `${pct}%` }} />
      <div className="rest-timer-inner">
        <div className="rest-timer-left">
          <Timer size={18} className="timer-icon" />
          <div>
            <div className="rest-timer-label">{finished ? 'REST COMPLETE — GO!' : 'REST TIMER'}</div>
            <div className="rest-timer-clock">{formatted}</div>
          </div>
        </div>
        <div className="rest-timer-actions">
          <button type="button" className="timer-btn" onClick={() => onAdjust(-15)} title="Subtract 15 seconds">
            <Minus size={14} /> 15s
          </button>
          <button type="button" className="timer-btn" onClick={() => onAdjust(15)} title="Add 15 seconds">
            <Plus size={14} /> 15s
          </button>
          <button type="button" className="timer-btn accent" onClick={onToggle} title={running ? 'Pause' : 'Resume'}>
            {running ? <Pause size={15} /> : <Play size={15} />}
          </button>
          <button type="button" className="timer-btn" onClick={onReset} title="Reset timer">
            <RotateCcw size={14} />
          </button>
          <button type="button" className="timer-btn ghost" onClick={onClose} title="Dismiss timer">
            <X size={15} />
          </button>
        </div>
      </div>
    </div>
  )
}
