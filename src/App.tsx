import { useEffect, useMemo, useState } from 'react'
import { Dumbbell, Check, RotateCcw } from 'lucide-react'
import { SPLIT_PROGRAMS } from './data/splits'
import { CompletedSession, Exercise, ExerciseLogState, SetLog } from './types/workout'
import { ExerciseDetailPanel } from './components/ExerciseDetailPanel'
import { ProgressView } from './components/ProgressView'
import { RestTimer } from './components/RestTimer'

type NavTab = 'workout' | 'history'
type LogsMap = Record<string, ExerciseLogState>

const STORAGE_KEYS = {
  split: 'ironpulse_split_v1',
  unit: 'ironpulse_unit_v1',
  logs: 'ironpulse_logs_v1',
  history: 'ironpulse_history_v1',
}

function buildDefaultLog(exercise: Exercise): ExerciseLogState {
  const defaultReps = exercise.repRange.split('–')[0].replace(/[^0-9]/g, '') || '10'
  const sets: SetLog[] = Array.from({ length: exercise.sets }, (_, i) => ({
    setNumber: i + 1,
    weight: '',
    reps: defaultReps,
    completed: false,
  }))
  return {
    selectedVariationId: exercise.defaultVariationId,
    sets,
  }
}

export default function App() {
  const todayJsDay = new Date().getDay()

  const [activeTab, setActiveTab] = useState<NavTab>('workout')
  const [splitId, setSplitId] = useState<string>(() => localStorage.getItem(STORAGE_KEYS.split) || 'ppl_6')
  const [unit, setUnit] = useState<'kg' | 'lbs'>(
    () => (localStorage.getItem(STORAGE_KEYS.unit) as 'kg' | 'lbs') || 'kg'
  )
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(todayJsDay)
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('')
  const [toastMsg, setToastMsg] = useState<string | null>(null)

  const [logs, setLogs] = useState<LogsMap>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.logs)
      return raw ? (JSON.parse(raw) as LogsMap) : {}
    } catch {
      return {}
    }
  })

  const [history, setHistory] = useState<CompletedSession[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.history)
      return raw ? (JSON.parse(raw) as CompletedSession[]) : []
    } catch {
      return {} as CompletedSession[]
    }
  })

  // Rest Timer state
  const [timerVisible, setTimerVisible] = useState(false)
  const [timerTotal, setTimerTotal] = useState(90)
  const [timerLeft, setTimerLeft] = useState(90)
  const [timerRunning, setTimerRunning] = useState(false)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.split, splitId)
  }, [splitId])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.unit, unit)
  }, [unit])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(logs))
  }, [logs])

  useEffect(() => {
    if (Array.isArray(history)) {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history))
    }
  }, [history])

  useEffect(() => {
    if (!timerRunning || timerLeft <= 0) return
    const id = window.setInterval(() => {
      setTimerLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [timerRunning, timerLeft])

  const safeHistory = Array.isArray(history) ? history : []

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

  const makeLogKey = (dayIdx: number, exId: string) => `${splitId}:${dayIdx}:${exId}`

  const getLogState = (dayIdx: number, ex: Exercise): ExerciseLogState => {
    const key = makeLogKey(dayIdx, ex.id)
    return logs[key] ?? buildDefaultLog(ex)
  }

  const updateLogState = (
    dayIdx: number,
    ex: Exercise,
    updater: (prev: ExerciseLogState) => ExerciseLogState
  ) => {
    const key = makeLogKey(dayIdx, ex.id)
    setLogs((prev) => {
      const current = prev[key] ?? buildDefaultLog(ex)
      return { ...prev, [key]: updater(current) }
    })
  }

  const handleSelectVariation = (variationId: string) => {
    updateLogState(currentDay.dayIndex, activeExercise, (prev) => ({
      ...prev,
      selectedVariationId: variationId,
    }))
  }

  const handleUpdateSet = (
    setIndex: number,
    field: 'weight' | 'reps' | 'completed',
    value: string | boolean
  ) => {
    updateLogState(currentDay.dayIndex, activeExercise, (prev) => ({
      ...prev,
      sets: prev.sets.map((s, idx) => (idx === setIndex ? { ...s, [field]: value } : s)),
    }))
  }

  const handleAddSet = () => {
    updateLogState(currentDay.dayIndex, activeExercise, (prev) => {
      const last = prev.sets[prev.sets.length - 1]
      return {
        ...prev,
        sets: [
          ...prev.sets,
          {
            setNumber: prev.sets.length + 1,
            weight: last?.weight ?? '',
            reps: last?.reps ?? '10',
            completed: false,
          },
        ],
      }
    })
  }

  const handleRemoveSet = (setIndex: number) => {
    updateLogState(currentDay.dayIndex, activeExercise, (prev) => {
      if (prev.sets.length <= 1) return prev
      return {
        ...prev,
        sets: prev.sets
          .filter((_, idx) => idx !== setIndex)
          .map((s, idx) => ({ ...s, setNumber: idx + 1 })),
      }
    })
  }

  const startRestTimer = (seconds: number) => {
    setTimerTotal(seconds)
    setTimerLeft(seconds)
    setTimerVisible(true)
    setTimerRunning(true)
  }

  const getDayStats = (dayIdx: number, exercises: Exercise[]) => {
    let done = 0
    let total = 0
    exercises.forEach((ex) => {
      const st = getLogState(dayIdx, ex)
      total += st.sets.length
      done += st.sets.filter((s) => s.completed).length
    })
    return { done, total }
  }

  const dayStats = getDayStats(currentDay.dayIndex, currentDay.exercises)

  const showToast = (msg: string) => {
    setToastMsg(msg)
    window.setTimeout(() => setToastMsg(null), 3000)
  }

  const handleSaveWorkout = () => {
    let totalSets = 0
    let totalVolume = 0
    const exercisesCompleted: CompletedSession['exercisesCompleted'] = []

    currentDay.exercises.forEach((ex) => {
      const st = getLogState(currentDay.dayIndex, ex)
      const doneSets = st.sets.filter((s) => s.completed)
      if (doneSets.length > 0) {
        totalSets += doneSets.length
        doneSets.forEach((s) => {
          const w = parseFloat(s.weight) || 0
          const r = parseFloat(s.reps) || 0
          totalVolume += Math.round(w * r)
        })
        const chosenVar =
          ex.variations.find((v) => v.id === st.selectedVariationId) ?? ex.variations[0]
        exercisesCompleted.push({
          exerciseName: ex.name,
          variationName: chosenVar.name,
          setsDone: doneSets.length,
        })
      }
    })

    if (totalSets === 0) {
      showToast('Complete at least one set first.')
      return
    }

    const session: CompletedSession = {
      id: `${Date.now()}`,
      dateIso: new Date().toISOString(),
      dayTitle: currentDay.title,
      splitName: currentSplit.name,
      totalSets,
      totalVolume,
      unit,
      durationSec: currentDay.durationMin * 60,
      exercisesCompleted,
    }

    setHistory((prev) => [session, ...(Array.isArray(prev) ? prev : [])])
    showToast(`Saved ${totalSets} sets to History.`)
  }

  const handleResetDay = () => {
    setLogs((prev) => {
      const copy = { ...prev }
      currentDay.exercises.forEach((ex) => {
        const key = makeLogKey(currentDay.dayIndex, ex.id)
        const existing = copy[key] ?? buildDefaultLog(ex)
        copy[key] = {
          ...existing,
          sets: existing.sets.map((s) => ({ ...s, completed: false })),
        }
      })
      return copy
    })
    showToast(`Reset ${currentDay.fullDay} sets.`)
  }

  const activeLog = getLogState(currentDay.dayIndex, activeExercise)

  return (
    <div className="app">
      {/* Minimal Header */}
      <header className="header">
        <div className="header-inner">
          <div className="brand">
            <Dumbbell size={18} className="brand-icon" />
            <span className="brand-name">IronPulse</span>
          </div>

          <nav className="nav-pills" aria-label="Main navigation">
            <button
              type="button"
              className={activeTab === 'workout' ? 'active' : ''}
              onClick={() => setActiveTab('workout')}
            >
              Workout
            </button>
            <button
              type="button"
              className={activeTab === 'history' ? 'active' : ''}
              onClick={() => setActiveTab('history')}
            >
              History{safeHistory.length > 0 ? ` (${safeHistory.length})` : ''}
            </button>
          </nav>

          <div className="header-right">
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

            <div className="unit-switch" role="group" aria-label="Weight unit">
              <button type="button" className={unit === 'kg' ? 'active' : ''} onClick={() => setUnit('kg')}>
                kg
              </button>
              <button type="button" className={unit === 'lbs' ? 'active' : ''} onClick={() => setUnit('lbs')}>
                lbs
              </button>
            </div>
          </div>
        </div>
      </header>

      {toastMsg && (
        <div className="toast" role="status">
          {toastMsg}
        </div>
      )}

      <main className="main">
        {activeTab === 'workout' ? (
          <div className="workout-page">
            {/* Clean 7-Day Strip */}
            <div className="week-strip" role="tablist" aria-label="Days of the week">
              {currentSplit.days.map((day) => {
                const isToday = day.dayIndex === todayJsDay
                const isSelected = day.dayIndex === currentDay.dayIndex
                const stats = getDayStats(day.dayIndex, day.exercises)
                const doneAll = stats.total > 0 && stats.done === stats.total
                return (
                  <button
                    key={day.dayIndex}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`day-pill ${isSelected ? 'selected' : ''} ${doneAll ? 'done' : ''}`}
                    onClick={() => {
                      setSelectedDayIndex(day.dayIndex)
                      setSelectedExerciseId(day.exercises[0]?.id ?? '')
                    }}
                  >
                    <div className="day-pill-top">
                      <span className="day-abbr">{day.shortDay}</span>
                      {isToday && <span className="today-indicator" title="Today" />}
                    </div>
                    <span className="day-focus-short">
                      {day.title.replace(/ [AB]$/, '').replace(' — Strength & Width', '').replace(' — Squat & Hinge', '').replace(' — Incline & Angles', '').replace(' — Glutes & Hamstrings', '').replace('Rest & Active Recovery', 'Rest').replace('Mid-Week Mobility & Core', 'Mobility').replace('Active Recovery', 'Recovery')}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Compact Day Bar */}
            <div className="day-bar">
              <div>
                <h1 className="page-title">
                  {currentDay.fullDay} — {currentDay.title}
                </h1>
                <p className="page-subtitle">
                  {currentDay.focus} · {dayStats.done}/{dayStats.total} sets done
                </p>
              </div>
              <div className="day-bar-actions">
                <button type="button" className="subtle-btn" onClick={handleResetDay} title="Reset sets">
                  <RotateCcw size={14} /> Reset
                </button>
                <button type="button" className="primary-btn" onClick={handleSaveWorkout}>
                  <Check size={15} /> Save workout
                </button>
              </div>
            </div>

            {/* Clean 2-Column Workspace */}
            <div className="workspace">
              <aside className="exercise-list" aria-label="Exercises">
                {currentDay.exercises.map((ex, idx) => {
                  const st = getLogState(currentDay.dayIndex, ex)
                  const chosenVar =
                    ex.variations.find((v) => v.id === st.selectedVariationId) ?? ex.variations[0]
                  const setsDone = st.sets.filter((s) => s.completed).length
                  const allDone = setsDone === st.sets.length && st.sets.length > 0
                  const isSelected = ex.id === activeExercise.id
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      className={`ex-item ${isSelected ? 'active' : ''} ${allDone ? 'done' : ''}`}
                      onClick={() => setSelectedExerciseId(ex.id)}
                    >
                      <span className="ex-index">{allDone ? <Check size={13} /> : idx + 1}</span>
                      <div className="ex-info">
                        <div className="ex-name">{ex.name}</div>
                        <div className="ex-sub">
                          {chosenVar.equipment} · {setsDone}/{st.sets.length} sets
                        </div>
                      </div>
                    </button>
                  )
                })}
              </aside>

              <ExerciseDetailPanel
                exercise={activeExercise}
                logState={activeLog}
                unit={unit}
                onSelectVariation={handleSelectVariation}
                onUpdateSet={handleUpdateSet}
                onAddSet={handleAddSet}
                onRemoveSet={handleRemoveSet}
                onStartRest={startRestTimer}
              />
            </div>
          </div>
        ) : (
          <ProgressView
            history={safeHistory}
            onClearHistory={() => {
              setHistory([])
              showToast('History cleared.')
            }}
          />
        )}
      </main>

      <RestTimer
        secondsLeft={timerLeft}
        totalSeconds={timerTotal}
        running={timerRunning}
        visible={timerVisible}
        onToggle={() => setTimerRunning((r) => !r)}
        onAdjust={(delta) => {
          setTimerLeft((prev) => Math.max(0, prev + delta))
          setTimerTotal((prev) => Math.max(15, prev + delta))
        }}
        onClose={() => {
          setTimerVisible(false)
          setTimerRunning(false)
        }}
      />
    </div>
  )
}
