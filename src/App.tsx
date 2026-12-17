import { useEffect, useMemo, useState } from 'react'
import {
  Dumbbell,
  CalendarDays,
  ArrowLeftRight,
  Trophy,
  CheckCircle2,
  Clock,
  RotateCcw,
  ChevronRight,
  Sparkles,
} from 'lucide-react'
import { SPLIT_PROGRAMS } from './data/splits'
import { CompletedSession, Exercise, ExerciseLogState, SetLog } from './types/workout'
import { ExerciseDetailPanel } from './components/ExerciseDetailPanel'
import { ImpactLabView } from './components/ImpactLabView'
import { ProgressView } from './components/ProgressView'
import { RestTimer } from './components/RestTimer'

type NavTab = 'workout' | 'lab' | 'progress'
type LogsMap = Record<string, ExerciseLogState> // key: `${splitId}:${dayIndex}:${exerciseId}`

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
  const todayJsDay = new Date().getDay() // 0 = Sun, 1 = Mon ... 6 = Sat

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
      return []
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
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history))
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

  const currentSplit = useMemo(
    () => SPLIT_PROGRAMS.find((s) => s.id === splitId) ?? SPLIT_PROGRAMS[0],
    [splitId]
  )

  const currentDay = useMemo(
    () => currentSplit.days.find((d) => d.dayIndex === selectedDayIndex) ?? currentSplit.days[0],
    [currentSplit, selectedDayIndex]
  )

  // Ensure selected exercise always belongs to the current day
  const activeExercise = useMemo(() => {
    return (
      currentDay.exercises.find((e) => e.id === selectedExerciseId) ?? currentDay.exercises[0]
    )
  }, [currentDay, selectedExerciseId])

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
    updateLogState(currentDay.dayIndex, activeExercise, (prev) => {
      const nextSets = prev.sets.map((s, idx) =>
        idx === setIndex ? { ...s, [field]: value } : s
      )
      return { ...prev, sets: nextSets }
    })
  }

  const handleAddSet = () => {
    updateLogState(currentDay.dayIndex, activeExercise, (prev) => {
      const last = prev.sets[prev.sets.length - 1]
      const nextSet: SetLog = {
        setNumber: prev.sets.length + 1,
        weight: last?.weight ?? '',
        reps: last?.reps ?? '10',
        completed: false,
      }
      return { ...prev, sets: [...prev.sets, nextSet] }
    })
  }

  const handleRemoveSet = (setIndex: number) => {
    updateLogState(currentDay.dayIndex, activeExercise, (prev) => {
      if (prev.sets.length <= 1) return prev
      const filtered = prev.sets
        .filter((_, idx) => idx !== setIndex)
        .map((s, idx) => ({ ...s, setNumber: idx + 1 }))
      return { ...prev, sets: filtered }
    })
  }

  const startRestTimer = (seconds: number) => {
    setTimerTotal(seconds)
    setTimerLeft(seconds)
    setTimerVisible(true)
    setTimerRunning(true)
  }

  // Compute day completion stats
  const getDayCompletion = (dayIdx: number, exercises: Exercise[]) => {
    let done = 0
    let total = 0
    exercises.forEach((ex) => {
      const st = getLogState(dayIdx, ex)
      total += st.sets.length
      done += st.sets.filter((s) => s.completed).length
    })
    return { done, total, pct: total > 0 ? Math.round((done / total) * 100) : 0 }
  }

  const dayStats = getDayCompletion(currentDay.dayIndex, currentDay.exercises)

  const showToast = (msg: string) => {
    setToastMsg(msg)
    window.setTimeout(() => setToastMsg(null), 3500)
  }

  const handleFinishWorkout = () => {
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
      showToast('Check off at least 1 completed set before saving your session!')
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

    setHistory((prev) => [session, ...prev])
    showToast(`Saved "${currentDay.title}" — ${totalSets} sets logged!`)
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
    showToast(`Reset set checkmarks for ${currentDay.fullDay}`)
  }

  const activeLog = getLogState(currentDay.dayIndex, activeExercise)

  return (
    <div className="app-shell">
      {/* Top App Bar */}
      <header className="app-header">
        <div className="header-inner">
          <div className="brand">
            <div className="brand-mark">
              <Dumbbell size={18} />
            </div>
            <div>
              <div className="brand-name">IRONPULSE</div>
              <div className="brand-sub">BIOMECHANICS GYM TRACKER</div>
            </div>
          </div>

          {/* Desktop Navigation Tabs */}
          <nav className="desktop-nav" aria-label="Primary navigation">
            <button
              type="button"
              className={`nav-tab ${activeTab === 'workout' ? 'active' : ''}`}
              onClick={() => setActiveTab('workout')}
            >
              <CalendarDays size={16} />
              <span>Daily Plan</span>
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'lab' ? 'active' : ''}`}
              onClick={() => setActiveTab('lab')}
            >
              <ArrowLeftRight size={16} />
              <span>Equipment Impact Lab</span>
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'progress' ? 'active' : ''}`}
              onClick={() => setActiveTab('progress')}
            >
              <Trophy size={16} />
              <span>History ({history.length})</span>
            </button>
          </nav>

          {/* Right Controls: Split Picker + Unit Toggle */}
          <div className="header-controls">
            <select
              className="split-select"
              value={splitId}
              onChange={(e) => {
                setSplitId(e.target.value)
                setSelectedExerciseId('')
              }}
              aria-label="Choose weekly workout split"
            >
              {SPLIT_PROGRAMS.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.name}
                </option>
              ))}
            </select>

            <div className="unit-toggle" role="group" aria-label="Weight unit">
              <button
                type="button"
                className={unit === 'kg' ? 'active' : ''}
                onClick={() => setUnit('kg')}
              >
                KG
              </button>
              <button
                type="button"
                className={unit === 'lbs' ? 'active' : ''}
                onClick={() => setUnit('lbs')}
              >
                LBS
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toastMsg && (
        <div className="toast-banner" role="status">
          <Sparkles size={15} />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Main Content */}
      <main className="app-main">
        {activeTab === 'workout' && (
          <div className="workout-workspace">
            {/* 7-Day Weekly Schedule Strip */}
            <section className="week-strip-section" aria-label="Weekly schedule">
              <div className="week-strip-grid">
                {currentSplit.days.map((day) => {
                  const isToday = day.dayIndex === todayJsDay
                  const isSelected = day.dayIndex === currentDay.dayIndex
                  const stats = getDayCompletion(day.dayIndex, day.exercises)
                  return (
                    <button
                      key={day.dayIndex}
                      type="button"
                      className={`day-card ${isSelected ? 'selected' : ''} ${isToday ? 'is-today' : ''} tag-${day.tag.toLowerCase()}`}
                      onClick={() => {
                        setSelectedDayIndex(day.dayIndex)
                        setSelectedExerciseId(day.exercises[0]?.id ?? '')
                      }}
                    >
                      <div className="day-card-top">
                        <span className="day-short">{day.shortDay}</span>
                        {isToday && <span className="today-dot">TODAY</span>}
                      </div>
                      <div className={`day-tag tag-${day.tag.toLowerCase()}`}>{day.tag}</div>
                      <div className="day-card-title">{day.title.split(' — ')[0]}</div>
                      <div className="day-mini-bar">
                        <div style={{ width: `${stats.pct}%` }} />
                      </div>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* Selected Day Hero Summary */}
            <section className="day-hero-card">
              <div className="day-hero-left">
                <div className="day-hero-badges">
                  <span className={`hero-tag tag-${currentDay.tag.toLowerCase()}`}>
                    {currentDay.fullDay.toUpperCase()} · {currentDay.tag}
                  </span>
                  {currentDay.dayIndex === todayJsDay && (
                    <span className="hero-today-pill">TODAY’S SESSION</span>
                  )}
                  <span className="hero-duration">
                    <Clock size={13} /> ~{currentDay.durationMin} min
                  </span>
                </div>
                <h1 className="day-hero-title">{currentDay.title}</h1>
                <p className="day-hero-focus">{currentDay.focus}</p>
              </div>

              <div className="day-hero-right">
                <div className="day-progress-box">
                  <div className="day-progress-meta">
                    <span>SESSION PROGRESS</span>
                    <strong>
                      {dayStats.done}/{dayStats.total} sets ({dayStats.pct}%)
                    </strong>
                  </div>
                  <div className="day-progress-track">
                    <div className="day-progress-fill" style={{ width: `${dayStats.pct}%` }} />
                  </div>
                </div>
                <div className="day-hero-actions">
                  <button type="button" className="secondary-btn" onClick={handleResetDay}>
                    <RotateCcw size={14} /> Reset Sets
                  </button>
                  <button type="button" className="primary-cta-btn" onClick={handleFinishWorkout}>
                    <CheckCircle2 size={16} /> Finish & Save Workout
                  </button>
                </div>
              </div>
            </section>

            {/* Master-Detail Exercise Layout */}
            <section className="workout-master-detail">
              {/* Exercise Queue Sidebar */}
              <aside className="exercise-queue" aria-label="Today's exercises">
                <div className="queue-header">
                  <span>EXERCISES ({currentDay.exercises.length})</span>
                  <span className="queue-hint">Tap to inspect & animate</span>
                </div>
                <div className="queue-list">
                  {currentDay.exercises.map((ex, idx) => {
                    const st = getLogState(currentDay.dayIndex, ex)
                    const chosenVar =
                      ex.variations.find((v) => v.id === st.selectedVariationId) ??
                      ex.variations[0]
                    const setsDone = st.sets.filter((s) => s.completed).length
                    const allDone = setsDone === st.sets.length && st.sets.length > 0
                    const isSelected = ex.id === activeExercise.id
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        className={`queue-item ${isSelected ? 'active' : ''} ${allDone ? 'done' : ''}`}
                        onClick={() => setSelectedExerciseId(ex.id)}
                      >
                        <div className="queue-num">
                          {allDone ? <CheckCircle2 size={16} /> : String(idx + 1).padStart(2, '0')}
                        </div>
                        <div className="queue-body">
                          <div className="queue-ex-name">{ex.name}</div>
                          <div className="queue-var-line">
                            <span className="queue-eq-chip">{chosenVar.equipment}</span>
                            <span className="queue-var-name">{chosenVar.name}</span>
                          </div>
                          <div className="queue-meta-row">
                            <span>
                              {setsDone}/{st.sets.length} sets · {ex.repRange} reps
                            </span>
                            <span className="queue-var-count">{ex.variations.length} variations</span>
                          </div>
                        </div>
                        <ChevronRight size={16} className="queue-arrow" />
                      </button>
                    )
                  })}
                </div>
              </aside>

              {/* Active Exercise Detail, Animator, Muscle Map & Logger */}
              <div className="exercise-detail-col">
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
            </section>
          </div>
        )}

        {activeTab === 'lab' && <ImpactLabView />}

        {activeTab === 'progress' && (
          <ProgressView
            history={history}
            onClearHistory={() => {
              setHistory([])
              showToast('Workout history cleared')
            }}
          />
        )}
      </main>

      {/* Smart Floating Rest Timer */}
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
        onReset={() => {
          setTimerLeft(timerTotal)
          setTimerRunning(true)
        }}
        onClose={() => {
          setTimerVisible(false)
          setTimerRunning(false)
        }}
      />

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        <button
          type="button"
          className={activeTab === 'workout' ? 'active' : ''}
          onClick={() => setActiveTab('workout')}
        >
          <CalendarDays size={19} />
          <span>Daily Plan</span>
        </button>
        <button
          type="button"
          className={activeTab === 'lab' ? 'active' : ''}
          onClick={() => setActiveTab('lab')}
        >
          <ArrowLeftRight size={19} />
          <span>Impact Lab</span>
        </button>
        <button
          type="button"
          className={activeTab === 'progress' ? 'active' : ''}
          onClick={() => setActiveTab('progress')}
        >
          <Trophy size={19} />
          <span>History</span>
        </button>
      </nav>
    </div>
  )
}
