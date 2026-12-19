import { useEffect, useMemo, useState } from 'react'
import { Dumbbell, Check, RotateCcw } from 'lucide-react'
import { SPLIT_PROGRAMS } from './data/splits'
import { ExerciseDetailPanel } from './components/ExerciseDetailPanel'

interface ExercisePrefs {
  variationId: string
  done: boolean
}

type PrefsMap = Record<string, ExercisePrefs>

const STORAGE_KEYS = {
  split: 'ironpulse_split_v1',
  prefs: 'ironpulse_prefs_v2',
}

export default function App() {
  const todayJsDay = new Date().getDay()

  const [splitId, setSplitId] = useState<string>(() => localStorage.getItem(STORAGE_KEYS.split) || 'ppl_6')
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(todayJsDay)
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('')

  const [prefs, setPrefs] = useState<PrefsMap>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.prefs)
      return raw ? (JSON.parse(raw) as PrefsMap) : {}
    } catch {
      return {}
    }
  })

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.split, splitId)
  }, [splitId])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify(prefs))
  }, [prefs])

  const currentSplit = useMemo(
    () => SPLIT_PROGRAMS.find((s) => s.id === splitId) ?? SPLIT_PROGRAMS[0],
    [splitId]
  )

  const currentDay = useMemo(
    () => currentSplit.days.find((d) => d.dayIndex === selectedDayIndex) ?? currentSplit.days[0],
    [currentSplit, selectedDayIndex]
  )

  const activeExercise = useMemo(
    () => currentDay.exercises.find((e) => e.id === selectedExerciseId) ?? currentDay.exercises[0],
    [currentDay, selectedExerciseId]
  )

  const makeKey = (dayIdx: number, exId: string) => `${splitId}:${dayIdx}:${exId}`

  const getPref = (dayIdx: number, exId: string, defaultVarId: string): ExercisePrefs => {
    return prefs[makeKey(dayIdx, exId)] ?? { variationId: defaultVarId, done: false }
  }

  const handleSelectVariation = (variationId: string) => {
    const key = makeKey(currentDay.dayIndex, activeExercise.id)
    setPrefs((prev) => ({
      ...prev,
      [key]: { ...getPref(currentDay.dayIndex, activeExercise.id, activeExercise.defaultVariationId), variationId },
    }))
  }

  const handleToggleDone = (dayIdx: number, exId: string, defaultVarId: string) => {
    const key = makeKey(dayIdx, exId)
    setPrefs((prev) => {
      const cur = prev[key] ?? { variationId: defaultVarId, done: false }
      return { ...prev, [key]: { ...cur, done: !cur.done } }
    })
  }

  const handleResetDay = () => {
    setPrefs((prev) => {
      const copy = { ...prev }
      currentDay.exercises.forEach((ex) => {
        const key = makeKey(currentDay.dayIndex, ex.id)
        const cur = copy[key] ?? { variationId: ex.defaultVariationId, done: false }
        copy[key] = { ...cur, done: false }
      })
      return copy
    })
  }

  const doneCount = currentDay.exercises.filter(
    (ex) => getPref(currentDay.dayIndex, ex.id, ex.defaultVariationId).done
  ).length

  const activePref = getPref(currentDay.dayIndex, activeExercise.id, activeExercise.defaultVariationId)

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <div className="brand">
            <Dumbbell size={17} className="brand-icon" />
            <span className="brand-name">IronPulse</span>
          </div>

          <select
            className="split-select"
            value={splitId}
            onChange={(e) => {
              setSplitId(e.target.value)
              setSelectedExerciseId('')
            }}
            aria-label="Workout split"
          >
            {SPLIT_PROGRAMS.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.name}
              </option>
            ))}
          </select>
        </div>
      </header>

      <main className="main">
        <div className="workout-page">
          {/* Clean 7-Day Bar */}
          <div className="week-strip" role="tablist" aria-label="Days of the week">
            {currentSplit.days.map((day) => {
              const isToday = day.dayIndex === todayJsDay
              const isSelected = day.dayIndex === currentDay.dayIndex
              const allDone =
                day.exercises.length > 0 &&
                day.exercises.every((ex) => getPref(day.dayIndex, ex.id, ex.defaultVariationId).done)
              return (
                <button
                  key={day.dayIndex}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`day-tab ${isSelected ? 'selected' : ''} ${allDone ? 'done' : ''}`}
                  onClick={() => {
                    setSelectedDayIndex(day.dayIndex)
                    setSelectedExerciseId(day.exercises[0]?.id ?? '')
                  }}
                >
                  <span className="day-abbr">
                    {day.shortDay}
                    {isToday && <span className="today-dot" title="Today" />}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Single-Line Day Header */}
          <div className="day-bar">
            <h1 className="page-title">
              {currentDay.fullDay} · {currentDay.title.replace(/ [AB]$/, '')}
            </h1>
            <div className="day-bar-actions">
              <span className="day-progress-text">
                {doneCount}/{currentDay.exercises.length} done
              </span>
              {doneCount > 0 && (
                <button type="button" className="text-btn" onClick={handleResetDay} title="Reset day">
                  <RotateCcw size={13} /> Reset
                </button>
              )}
            </div>
          </div>

          {/* Clean 2-Column Workspace */}
          <div className="workspace">
            <aside className="exercise-list" aria-label="Exercises">
              {currentDay.exercises.map((ex, idx) => {
                const pref = getPref(currentDay.dayIndex, ex.id, ex.defaultVariationId)
                const isSelected = ex.id === activeExercise.id
                return (
                  <div
                    key={ex.id}
                    className={`ex-item ${isSelected ? 'active' : ''} ${pref.done ? 'done' : ''}`}
                    onClick={() => setSelectedExerciseId(ex.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setSelectedExerciseId(ex.id)
                      }
                    }}
                  >
                    <button
                      type="button"
                      className="ex-index"
                      title={pref.done ? 'Mark incomplete' : 'Mark done'}
                      aria-label={pref.done ? `Mark ${ex.name} incomplete` : `Mark ${ex.name} done`}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleToggleDone(currentDay.dayIndex, ex.id, ex.defaultVariationId)
                      }}
                    >
                      {pref.done ? <Check size={12} /> : idx + 1}
                    </button>
                    <span className="ex-name">{ex.name}</span>
                  </div>
                )
              })}
            </aside>

            <ExerciseDetailPanel
              exercise={activeExercise}
              selectedVariationId={activePref.variationId}
              onSelectVariation={handleSelectVariation}
            />
          </div>
        </div>
      </main>
    </div>
  )
}
