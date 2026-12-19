import React, { useState } from 'react'
import { Exercise } from '../types/workout'
import { ExerciseAnimator } from './ExerciseAnimator'
import { MuscleMap } from './MuscleMap'

interface ExerciseDetailPanelProps {
  exercise: Exercise
  selectedVariationId: string
  onSelectVariation: (variationId: string) => void
}

function getShortVarLabel(v: Exercise['variations'][number], all: Exercise['variations']): string {
  const countSameEq = all.filter((x) => x.equipment === v.equipment).length
  if (countSameEq === 1) return v.equipment
  const words = v.name
    .replace(/\(.*?\)/g, '')
    .replace(/\b(Press|Curl|Extension|Raise|Fly|Pulldown|Row|Squat|Deadlift|Machine|Barbell|Dumbbell|Cable|Rope)\b/gi, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  const tag = words.slice(0, 2).join(' ')
  return tag || v.equipment
}

export const ExerciseDetailPanel: React.FC<ExerciseDetailPanelProps> = ({
  exercise,
  selectedVariationId,
  onSelectVariation,
}) => {
  const [pulse, setPulse] = useState(0.5)

  const variation =
    exercise.variations.find((v) => v.id === selectedVariationId) ?? exercise.variations[0]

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

      {/* Live 3D Human Demo + Front/Back Muscle Target */}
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
    </div>
  )
}
