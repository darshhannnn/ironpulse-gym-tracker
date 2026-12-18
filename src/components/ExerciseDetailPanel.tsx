import React, { useState } from 'react'
import { Check, Plus, Trash2, Timer } from 'lucide-react'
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

function formatRest(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return s === 0 ? `${m}m` : `${m}:${s.toString().padStart(2, '0')}`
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
      {/* Clean Exercise Title Row */}
      <div className="detail-header">
        <div>
          <h2 className="detail-title">{exercise.name}</h2>
          <p className="detail-meta">
            {exercise.sets} sets · {exercise.repRange} reps · {formatRest(exercise.restSeconds)} rest
          </p>
        </div>
        <button
          type="button"
          className="subtle-btn"
          onClick={() => onStartRest(exercise.restSeconds)}
        >
          <Timer size={14} />
          <span>Start rest</span>
        </button>
      </div>

      {/* Clean Equipment Variation Switcher */}
      <div className="variation-bar">
        <div className="variation-label">Equipment variation</div>
        <div className="variation-grid" role="tablist" aria-label="Equipment variations">
          {exercise.variations.map((v) => {
            const active = v.id === variation.id
            return (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`variation-btn ${active ? 'active' : ''}`}
                onClick={() => onSelectVariation(v.id)}
              >
                <span className="variation-eq">{v.equipment}</span>
                <span className="variation-name">{v.name}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Animation + Muscle Map */}
      <div className="visual-grid">
        <ExerciseAnimator
          rig={variation.rig}
          variationName={variation.name}
          gripOrAngle={variation.gripOrAngle}
          impacts={variation.muscles}
          onPulse={setPulse}
        />
        <MuscleMap impacts={variation.muscles} pulsePhase={pulse} />
      </div>

      {/* Concise Guide: Where You Feel It + How To Do It */}
      <div className="guide-grid">
        <div className="guide-card">
          <h3 className="guide-heading">Where you should feel it</h3>
          <p className="guide-text">{variation.feelItHere}</p>
          <div className="guide-divider" />
          <p className="guide-note">
            <strong>Why this equipment:</strong> {variation.whyItShifts}
          </p>
          <p className="guide-fix">
            <strong>Quick fix:</strong> {variation.mistakeFix}
          </p>
        </div>

        <div className="guide-card">
          <h3 className="guide-heading">How to do it</h3>
          <ol className="howto-list">
            <li>
              <strong>Setup:</strong> {variation.howToSteps.setup}
            </li>
            <li>
              <strong>Movement:</strong> {variation.howToSteps.execution}
            </li>
            <li>
              <strong>Breathing &amp; tip:</strong> {variation.howToSteps.breathing} {variation.howToSteps.proTip}
            </li>
          </ol>
        </div>
      </div>

      {/* Direct Set Logger */}
      <div className="logger-card">
        <div className="logger-header">
          <div>
            <h3 className="guide-heading">
              Log sets <span className="muted-count">({completedCount}/{logState.sets.length})</span>
            </h3>
          </div>
          <button type="button" className="subtle-btn" onClick={onAddSet}>
            <Plus size={14} /> Add set
          </button>
        </div>

        <div className="sets-list">
          <div className="sets-head-row">
            <span>Set</span>
            <span>Weight ({unit})</span>
            <span>Reps</span>
            <span>Done</span>
            <span />
          </div>
          {logState.sets.map((s, idx) => (
            <div key={s.setNumber} className={`set-row ${s.completed ? 'completed' : ''}`}>
              <span className="set-num">{s.setNumber}</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                placeholder={variation.equipment === 'Bodyweight' ? 'BW' : '0'}
                value={s.weight}
                onChange={(e) => onUpdateSet(idx, 'weight', e.target.value)}
                className="set-input"
                aria-label={`Set ${s.setNumber} weight`}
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
                className={`check-btn ${s.completed ? 'checked' : ''}`}
                onClick={() => handleToggleComplete(idx, !s.completed)}
                aria-label={`Complete set ${s.setNumber}`}
              >
                <Check size={15} />
              </button>
              <button
                type="button"
                className="remove-btn"
                onClick={() => onRemoveSet(idx)}
                disabled={logState.sets.length <= 1}
                aria-label="Remove set"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
