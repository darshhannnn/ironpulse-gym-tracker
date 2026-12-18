import React from 'react'
import { Trash2 } from 'lucide-react'
import { CompletedSession } from '../types/workout'

interface ProgressViewProps {
  history: CompletedSession[]
  onClearHistory: () => void
}

export const ProgressView: React.FC<ProgressViewProps> = ({ history, onClearHistory }) => {
  const totalSessions = history.length
  const totalSets = history.reduce((acc, s) => acc + s.totalSets, 0)
  const totalVolume = history.reduce((acc, s) => acc + s.totalVolume, 0)

  return (
    <div className="history-view">
      <div className="history-header">
        <div>
          <h1 className="page-title">Workout History</h1>
          <p className="page-subtitle">Saved locally on your device</p>
        </div>
        {history.length > 0 && (
          <button type="button" className="subtle-btn danger" onClick={onClearHistory}>
            <Trash2 size={14} /> Clear history
          </button>
        )}
      </div>

      <div className="summary-stats">
        <div className="summary-stat-card">
          <span className="summary-stat-val">{totalSessions}</span>
          <span className="summary-stat-label">Workouts</span>
        </div>
        <div className="summary-stat-card">
          <span className="summary-stat-val">{totalSets}</span>
          <span className="summary-stat-label">Sets completed</span>
        </div>
        <div className="summary-stat-card">
          <span className="summary-stat-val">{totalVolume.toLocaleString()}</span>
          <span className="summary-stat-label">Total volume</span>
        </div>
      </div>

      {history.length === 0 ? (
        <div className="empty-card">
          <p>No saved workouts yet. Check off sets on your daily plan and click <strong>Save workout</strong>.</p>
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
              <div key={session.id} className="history-item">
                <div className="history-item-top">
                  <div>
                    <div className="history-date">{dateStr} · {session.splitName}</div>
                    <h3 className="history-title">{session.dayTitle}</h3>
                  </div>
                  <div className="history-totals">
                    <span>{session.totalSets} sets</span>
                    <span>{session.totalVolume.toLocaleString()} {session.unit}</span>
                  </div>
                </div>
                <div className="history-ex-list">
                  {session.exercisesCompleted.map((item, i) => (
                    <div key={i} className="history-ex-row">
                      <span>{item.exerciseName}</span>
                      <span className="history-ex-var">{item.variationName}</span>
                      <span className="history-ex-sets">{item.setsDone} sets</span>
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
