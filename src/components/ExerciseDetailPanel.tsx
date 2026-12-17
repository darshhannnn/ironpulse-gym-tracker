import React, { useState } from 'react'
import {
  Check,
  Plus,
  Trash2,
  Flame,
  Zap,
  AlertTriangle,
  BookOpen,
  Wind,
  Sparkles,
  Dumbbell,
  Timer,
} from 'lucide-react'
import { Exercise, ExerciseLogState } from '../types/workout'
import { ExerciseAnimator } from './ExerciseAnimator'
import { MuscleMap } from './MuscleMap'

interface ExerciseDetailPanelProps {
  exercise: Exercise
  logState: ExerciseLogState
  unit: 'kg' | 'lbs'
  onSelectVariation: (variationId: string) => void
  onUpdateSet: (setIndex: number, field: 'weight' | 'reps' | 'completed', value: string | boolean) => void
  onAddSet: () => void
  onRemoveSet: (setIndex: number) => void
  onStartRest: (seconds: number) => void
}

export const ExerciseDetailPanel: React.FC<ExerciseDetailPanelProps> = ({
  exercise,
  logState,
  unit,
  onSelectVariation,
  onUpdateSet,
  onAddSet,
  onRemoveSet,
  onStartRest,
}) => {
  const [pulse, setPulse] = useState(0.5)
  const [activeSubTab, setActiveSubTab] = useState<'impact' | 'howto' | 'log'>('impact')

  const variation =
    exercise.variations.find((v) => v.id === logState.selectedVariationId) ?? exercise.variations[0]

  const completedCount = logState.sets.filter((s) => s.completed).length

  const handleToggleComplete = (idx: number, nextCompleted: boolean) => {
    onUpdateSet(idx, 'completed', nextCompleted)
    if (nextCompleted) {
      onStartRest(exercise.restSeconds)
    }
  }

  return (
    <div className="detail-panel">
      {/* Header */}
      <div className="detail-header">
        <div>
          <div className="detail-kicker">
            <span className="cat-badge">{exercise.category}</span>
            <span className="meta-dot">•</span>
            <span>{exercise.sets} sets × {exercise.repRange} reps</span>
            <span className="meta-dot">•</span>
            <span>{exercise.rpe}</span>
          </div>
          <h2 className="detail-title">{exercise.name}</h2>
        </div>
        <button
          type="button"
          className="rest-chip-btn"
          onClick={() => onStartRest(exercise.restSeconds)}
        >
          <Timer size={14} />
          <span>{exercise.restSeconds}s Rest</span>
        </button>
      </div>

      {/* Equipment Variation Selector */}
      <div className="variation-picker-section">
        <div className="section-mini-label">
          <Dumbbell size={13} />
          <span>EQUIPMENT VARIATION — TAP TO SHIFT MUSCLE IMPACT & ANIMATION</span>
        </div>
        <div className="variation-pills" role="tablist" aria-label="Equipment variations">
          {exercise.variations.map((v) => {
            const active = v.id === variation.id
            const topMuscle = v.muscles[0]
            return (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`variation-pill ${active ? 'active' : ''}`}
                onClick={() => onSelectVariation(v.id)}
              >
                <div className="vp-top">
                  <span className="vp-eq">{v.equipment}</span>
                  <span className="vp-pct">{topMuscle?.percentage ?? 90}% peak</span>
                </div>
                <div className="vp-name">{v.name}</div>
                <div className="vp-angle">{v.gripOrAngle}</div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Visual Stage: Side-by-Side Animator + Muscle Impact Map */}
      <div className="visual-stage-grid">
        <ExerciseAnimator
          rig={variation.rig}
          variationName={variation.name}
          equipment={variation.equipment}
          gripOrAngle={variation.gripOrAngle}
          tempo={variation.tempo}
          onPulse={setPulse}
        />
        <div className="muscle-stage-card">
          <div className="muscle-stage-title">WHERE YOU SHOULD FEEL THE IMPACT</div>
          <MuscleMap impacts={variation.muscles} defaultView={variation.defaultView} pulsePhase={pulse} />
        </div>
      </div>

      {/* Sub-navigation Tabs for Impact Breakdown / How To / Set Logger */}
      <div className="detail-subtabs">
        <button
          type="button"
          className={`subtab-btn ${activeSubTab === 'impact' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('impact')}
        >
          <Flame size={15} />
          <span>Impact Breakdown</span>
        </button>
        <button
          type="button"
          className={`subtab-btn ${activeSubTab === 'howto' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('howto')}
        >
          <BookOpen size={15} />
          <span>How To Do It</span>
        </button>
        <button
          type="button"
          className={`subtab-btn ${activeSubTab === 'log' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('log')}
        >
          <Check size={15} />
          <span>Log Sets ({completedCount}/{logState.sets.length})</span>
        </button>
      </div>

      {/* Tab Content */}
      {activeSubTab === 'impact' && (
        <div className="impact-breakdown-grid">
          <div className="insight-card feel-card">
            <div className="insight-head">
              <Flame size={16} />
              <span>EXACT SENSATION ZONE (FEEL IT HERE)</span>
            </div>
            <p>{variation.feelItHere}</p>
          </div>

          <div className="insight-card shift-card">
            <div className="insight-head">
              <Zap size={16} />
              <span>WHY THIS EQUIPMENT SHIFTS THE IMPACT</span>
            </div>
            <p>{variation.whyItShifts}</p>
          </div>

          <div className="insight-card fix-card">
            <div className="insight-head">
              <AlertTriangle size={16} />
              <span>FEELING IT IN THE WRONG PLACE? FIX THIS</span>
            </div>
            <p>{variation.mistakeFix}</p>
          </div>

          {/* Biomechanical Profile Meters */}
          <div className="metrics-card">
            <div className="metrics-title">EQUIPMENT BIOMECHANICS PROFILE</div>
            <div className="metrics-bars">
              {[
                { label: 'Stretched-Position Tension', val: variation.metrics.stretchTension, color: '#FF3B5C' },
                { label: 'Peak Contraction Squeeze', val: variation.metrics.peakContraction, color: '#C8FF00' },
                { label: 'Stabilization Demand', val: variation.metrics.stabilityDemand, color: '#FFB020' },
                { label: 'Joint Friendliness', val: variation.metrics.jointFriendliness, color: '#22D3EE' },
              ].map((m) => (
                <div key={m.label} className="metric-row">
                  <div className="metric-meta">
                    <span>{m.label}</span>
                    <span className="metric-num">{m.val}/100</span>
                  </div>
                  <div className="metric-track">
                    <div
                      className="metric-fill"
                      style={{ width: `${m.val}%`, backgroundColor: m.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'howto' && (
        <div className="howto-grid">
          <div className="howto-step">
            <div className="step-num">01</div>
            <div>
              <h4>Setup & Alignment</h4>
              <p>{variation.howToSteps.setup}</p>
            </div>
          </div>
          <div className="howto-step">
            <div className="step-num">02</div>
            <div>
              <h4>Movement Execution</h4>
              <p>{variation.howToSteps.execution}</p>
            </div>
          </div>
          <div className="howto-step">
            <div className="step-num accent-cyan">
              <Wind size={16} />
            </div>
            <div>
              <h4>Breathing & Bracing</h4>
              <p>{variation.howToSteps.breathing}</p>
            </div>
          </div>
          <div className="howto-step pro-tip">
            <div className="step-num accent-lime">
              <Sparkles size={16} />
            </div>
            <div>
              <h4>Coach Pro Tip</h4>
              <p>{variation.howToSteps.proTip}</p>
            </div>
          </div>
        </div>
      )}

      {/* Always show Set Logger on 'log' tab, AND show a compact quick-logger strip at bottom if on other tabs?
          Even better: let's show the full Set Logger in the 'log' tab, PLUS a quick "Log Sets" CTA banner when on impact/howto! */}
      {activeSubTab === 'log' ? (
        <div className="set-logger-card">
          <div className="set-logger-head">
            <div>
              <div className="logger-title">Logging: {variation.name}</div>
              <div className="logger-sub">Target: {exercise.sets} sets × {exercise.repRange} reps · Checking a set starts your {exercise.restSeconds}s rest timer</div>
            </div>
            <button type="button" className="add-set-btn" onClick={onAddSet}>
              <Plus size={14} /> Add Set
            </button>
          </div>

          <div className="sets-table">
            <div className="sets-table-header">
              <span>SET</span>
              <span>WEIGHT ({unit.toUpperCase()})</span>
              <span>REPS</span>
              <span>DONE</span>
              <span />
            </div>
            {logState.sets.map((s, idx) => (
              <div key={s.setNumber} className={`set-row ${s.completed ? 'completed' : ''}`}>
                <span className="set-badge">{s.setNumber}</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  placeholder={variation.equipment === 'Bodyweight' ? 'BW' : '0'}
                  value={s.weight}
                  onChange={(e) => onUpdateSet(idx, 'weight', e.target.value)}
                  className="set-input"
                  aria-label={`Set ${s.setNumber} weight in ${unit}`}
                />
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder={exercise.repRange.split('–')[0]}
                  value={s.reps}
                  onChange={(e) => onUpdateSet(idx, 'reps', e.target.value)}
                  className="set-input"
                  aria-label={`Set ${s.setNumber} reps`}
                />
                <button
                  type="button"
                  className={`set-check-btn ${s.completed ? 'checked' : ''}`}
                  onClick={() => handleToggleComplete(idx, !s.completed)}
                  aria-label={s.completed ? `Mark set ${s.setNumber} incomplete` : `Complete set ${s.setNumber}`}
                >
                  <Check size={16} />
                </button>
                <button
                  type="button"
                  className="set-remove-btn"
                  onClick={() => onRemoveSet(idx)}
                  disabled={logState.sets.length <= 1}
                  title="Remove set"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="quick-log-banner">
          <div className="quick-log-info">
            <strong>Ready to lift {variation.name}?</strong>
            <span>{completedCount} of {logState.sets.length} sets completed today</span>
          </div>
          <button type="button" className="quick-log-cta" onClick={() => setActiveSubTab('log')}>
            <Check size={15} /> Open Set Tracker
          </button>
        </div>
      )}
    </div>
  )
}
