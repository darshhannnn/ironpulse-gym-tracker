import React, { useState } from 'react'
import { Check, Plus, Trash2, ChevronDown, ChevronUp } from 'lucide-react'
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

function getShortVarLabel(v: Exercise['variations'][number], all: Exercise['variations']): string {
  const countSameEq = all.filter((x) => x.equipment === v.equipment).length
  if (countSameEq === 1) return v.equipment
  // Short clear 2-word distinguisher when multiple variations share an equipment type
  const words = v.name
    .replace(/\(.*?\)/g, '')
    .replace(/\b(Press|Curl|Extension|Raise|Fly|Pulldown|Row|Squat|Deadlift|Machine|Barbell|Dumbbell|Cable|Rope)\b/gi, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  const tag = words.slice(0, 2).join(' ')
  return tag ? `${tag}` : v.equipment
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
  const [showMore, setShowMore] = useState(false)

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
      {/* Title + Compact Equipment Segmented Switcher */}
      <div className="detail-top">
        <div>
          <h2 className="detail-title">{variation.name}</h2>
          <p className="detail-meta">
            {exercise.sets} sets × {exercise.repRange} reps
          </p>
        </div>

        <div className="eq-segment" role="tablist" aria-label="Equipment variation">
          {exercise.variations.map((v) => {
            const active = v.id === variation.id
            return (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`eq-seg-btn ${active ? 'active' : ''}`}
                onClick={() => onSelectVariation(v.id)}
              >
                {getShortVarLabel(v, exercise.variations)}
              </button>
            )
          })}
        </div>
      </div>

      {/* 3D Human Demo + Clean Front/Back Muscle Target */}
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

      {/* Concise 2-Line Form & Impact Summary + Optional Expand */}
      <div className="cue-section">
        <div className="cue-row">
          <span className="cue-tag feel">Feel it</span>
          <p>{variation.feelItHere}</p>
        </div>
        <div className="cue-row">
          <span className="cue-tag">Form</span>
          <p>{variation.howToSteps.execution}</p>
        </div>

        <button
          type="button"
          className="more-toggle"
          onClick={() => setShowMore((v) => !v)}
        >
          <span>{showMore ? 'Hide details' : 'Setup, fix & tip'}</span>
          {showMore ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {showMore && (
          <div className="more-details">
            <p><strong>Setup:</strong> {variation.howToSteps.setup}</p>
            <p><strong>Why this equipment:</strong> {variation.whyItShifts}</p>
            <p><strong>Quick fix:</strong> {variation.mistakeFix}</p>
            <p><strong>Tip:</strong> {variation.howToSteps.proTip}</p>
          </div>
        )}
      </div>

      {/* Clean Minimal Set Logger */}
      <div className="logger-section">
        <div className="logger-header">
          <span className="section-title">
            Sets <span className="muted-count">{completedCount}/{logState.sets.length}</span>
          </span>
          <button type="button" className="text-btn" onClick={onAddSet}>
            <Plus size={13} /> Add set
          </button>
        </div>

        <div className="sets-list">
          <div className="sets-head-row">
            <span>Set</span>
            <span>{unit}</span>
            <span>Reps</span>
            <span />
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
                <Check size={14} />
              </button>
              <button
                type="button"
                className="remove-btn"
                onClick={() => onRemoveSet(idx)}
                disabled={logState.sets.length <= 1}
                aria-label="Remove set"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
