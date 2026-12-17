import React, { useState } from 'react'
import { ArrowLeftRight, Flame, Zap, Sparkles } from 'lucide-react'
import { ALL_UNIQUE_EXERCISES } from '../data/splits'
import { ExerciseAnimator } from './ExerciseAnimator'
import { MuscleMap } from './MuscleMap'

const CATEGORIES = ['All', 'Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core'] as const

export const ImpactLabView: React.FC = () => {
  const [catFilter, setCatFilter] = useState<(typeof CATEGORIES)[number]>('All')
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(ALL_UNIQUE_EXERCISES[0].id)
  const [leftIdx, setLeftIdx] = useState(0)
  const [rightIdx, setRightIdx] = useState(1)

  const filtered = ALL_UNIQUE_EXERCISES.filter(
    (ex) => ex.category !== 'Recovery' && (catFilter === 'All' || ex.category === catFilter)
  )

  const exercise = filtered.find((e) => e.id === selectedExerciseId) ?? filtered[0] ?? ALL_UNIQUE_EXERCISES[0]
  const leftVar = exercise.variations[leftIdx] ?? exercise.variations[0]
  const rightVar = exercise.variations[rightIdx] ?? exercise.variations[1] ?? exercise.variations[0]

  const handleSelectExercise = (id: string) => {
    setSelectedExerciseId(id)
    setLeftIdx(0)
    setRightIdx(1)
  }

  return (
    <div className="lab-view">
      <div className="lab-hero">
        <div>
          <div className="section-mini-label">
            <ArrowLeftRight size={13} />
            <span>BIOMECHANICS COMPARISON LAB</span>
          </div>
          <h2 className="lab-title">Compare Equipment Variations Side-by-Side</h2>
          <p className="lab-subtitle">
            See exactly how switching between Barbell, Dumbbell, Cable, and Machine shifts the motion path, force vector, and target muscle activation.
          </p>
        </div>
      </div>

      {/* Category Filter */}
      <div className="lab-filters">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`filter-pill ${catFilter === cat ? 'active' : ''}`}
            onClick={() => {
              setCatFilter(cat)
              const nextList = ALL_UNIQUE_EXERCISES.filter(
                (ex) => ex.category !== 'Recovery' && (cat === 'All' || ex.category === cat)
              )
              if (nextList.length > 0 && !nextList.some((x) => x.id === selectedExerciseId)) {
                handleSelectExercise(nextList[0].id)
              }
            }}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Exercise Picker */}
      <div className="lab-exercise-strip">
        {filtered.map((ex) => (
          <button
            key={ex.id}
            type="button"
            className={`lab-ex-btn ${ex.id === exercise.id ? 'active' : ''}`}
            onClick={() => handleSelectExercise(ex.id)}
          >
            <span className="lab-ex-cat">{ex.category}</span>
            <span className="lab-ex-name">{ex.name}</span>
          </button>
        ))}
      </div>

      {/* Side-by-side comparison columns */}
      <div className="lab-compare-grid">
        {[
          { side: 'VARIATION A', varIdx: leftIdx, setIdx: setLeftIdx, variation: leftVar },
          { side: 'VARIATION B', varIdx: rightIdx, setIdx: setRightIdx, variation: rightVar },
        ].map((col) => (
          <div key={col.side} className="lab-col-card">
            <div className="lab-col-header">
              <span className="lab-side-tag">{col.side}</span>
              <div className="lab-var-switcher">
                {exercise.variations.map((v, idx) => (
                  <button
                    key={v.id}
                    type="button"
                    className={`lab-var-btn ${col.varIdx === idx ? 'active' : ''}`}
                    onClick={() => col.setIdx(idx)}
                  >
                    {v.equipment}: {v.name.split(' ')[0]} {v.name.split(' ')[1] ?? ''}
                  </button>
                ))}
              </div>
            </div>

            <h3 className="lab-var-heading">{col.variation.name}</h3>
            <p className="lab-var-angle">{col.variation.gripOrAngle}</p>

            <ExerciseAnimator
              rig={col.variation.rig}
              variationName={col.variation.name}
              equipment={col.variation.equipment}
              gripOrAngle={col.variation.gripOrAngle}
              tempo={col.variation.tempo}
            />

            <div className="lab-muscle-box">
              <MuscleMap impacts={col.variation.muscles} defaultView={col.variation.defaultView} compact />
            </div>

            <div className="lab-feel-box">
              <div className="lab-feel-head">
                <Flame size={14} /> <span>WHERE YOU FEEL IT</span>
              </div>
              <p>{col.variation.feelItHere}</p>
            </div>

            <div className="lab-shift-box">
              <div className="lab-shift-head">
                <Zap size={14} /> <span>BIOMECHANICAL ADVANTAGE</span>
              </div>
              <p>{col.variation.whyItShifts}</p>
            </div>

            {/* Compact Metrics */}
            <div className="lab-mini-metrics">
              {[
                { label: 'Stretch Load', v: col.variation.metrics.stretchTension, c: '#FF3B5C' },
                { label: 'Peak Squeeze', v: col.variation.metrics.peakContraction, c: '#C8FF00' },
                { label: 'Joint Friendly', v: col.variation.metrics.jointFriendliness, c: '#22D3EE' },
              ].map((m) => (
                <div key={m.label} className="mini-metric">
                  <span>{m.label}</span>
                  <div className="mini-metric-bar">
                    <div style={{ width: `${m.v}%`, background: m.c }} />
                  </div>
                  <strong>{m.v}</strong>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="lab-takeaway">
        <Sparkles size={16} />
        <span>
          <strong>Smart Programming Tip:</strong> Pair a high-stretch variation (e.g., Incline DB or Overhead Cable) with a high peak-contraction variation (e.g., Cable Fly or Pushdown) across your weekly A/B sessions for complete muscle fiber coverage.
        </span>
      </div>
    </div>
  )
}
