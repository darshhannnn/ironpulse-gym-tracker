import React from 'react'
import { Trophy, Calendar, Flame, Dumbbell, Trash2 } from 'lucide-react'
import { CompletedSession } from '../types/workout'

interface ProgressViewProps {
  history: CompletedSession[]
  onClearHistory: () => void
}

export const ProgressView: React.FC<ProgressViewProps> = ({ history, onClearHistory }) => {
  const totalSessions = history.length
  const totalSets = history.reduce((acc, s) => acc + s.totalSets, 0)
  const totalVolume = history.reduce((acc, s) => acc + s.totalVolume, 0)

  // Compute unique training dates in last 7 days
  const now = Date.now()
  const recent7 = history.filter((h) => now - new Date(h.dateIso).getTime() <= 7 * 86400 * 1000).length

  return (
    <div className="progress-view">
      <div className="progress-header">
        <div>
          <div className="section-mini-label">
            <Trophy size={13} />
            <span>TRAINING LOG & CONSISTENCY</span>
          </div>
          <h2 className="lab-title">Your Workout History</h2>
        </div>
        {history.length > 0 && (
          <button type="button" className="danger-ghost-btn" onClick={onClearHistory}>
            <Trash2 size={14} /> Reset History
          </button>
        )}
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon lime"><Trophy size={18} /></div>
          <div className="stat-val">{totalSessions}</div>
          <div className="stat-label">Sessions Logged</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon crimson"><Flame size={18} /></div>
          <div className="stat-val">{recent7}</div>
          <div className="stat-label">Sessions (7 Days)</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon cyan"><Dumbbell size={18} /></div>
          <div className="stat-val">{totalSets}</div>
          <div className="stat-label">Total Sets Done</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon amber"><Calendar size={18} /></div>
          <div className="stat-val">{totalVolume.toLocaleString()}</div>
          <div className="stat-label">Total Volume Lifted</div>
        </div>
      </div>

      {history.length === 0 ? (
        <div className="empty-history-card">
          <Dumbbell size={36} className="empty-icon" />
          <h3>No completed sessions yet</h3>
          <p>
            Check off your sets on Today’s Workout and tap <strong>Finish & Save Workout</strong> to track your consistency, volume, and equipment variations over time. All data saves locally on your device.
          </p>
        </div>
      ) : (
        <div className="history-list">
          {history.map((session) => {
            const d = new Date(session.dateIso)
            const dateStr = d.toLocaleDateString(undefined, {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })
            return (
              <div key={session.id} className="history-card">
                <div className="history-card-top">
                  <div>
                    <div className="history-date">{dateStr} · {session.splitName}</div>
                    <h3 className="history-title">{session.dayTitle}</h3>
                  </div>
                  <div className="history-metrics">
                    <span className="h-pill">{session.totalSets} sets</span>
                    <span className="h-pill lime">
                      {session.totalVolume.toLocaleString()} {session.unit}
                    </span>
                  </div>
                </div>
                <div className="history-ex-list">
                  {session.exercisesCompleted.map((item, i) => (
                    <div key={i} className="history-ex-row">
                      <span>{item.exerciseName}</span>
                      <span className="history-var">{item.variationName}</span>
                      <span className="history-sets">{item.setsDone} sets</span>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
