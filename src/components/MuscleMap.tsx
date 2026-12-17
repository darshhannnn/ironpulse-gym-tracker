import React, { useState } from 'react'
import { MuscleId, MuscleImpact } from '../types/workout'
import { MUSCLE_META } from '../data/muscles'

interface MuscleMapProps {
  impacts: MuscleImpact[]
  defaultView?: 'front' | 'back' | 'both'
  compact?: boolean
  pulsePhase?: number // 0..1 optional sync with exercise animation
}

export const MuscleMap: React.FC<MuscleMapProps> = ({
  impacts,
  defaultView = 'both',
  compact = false,
  pulsePhase = 0.7,
}) => {
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleId | null>(null)
  const [viewMode, setViewMode] = useState<'both' | 'front' | 'back'>(defaultView === 'both' ? 'both' : 'both')

  const impactMap = new Map<MuscleId, MuscleImpact>()
  impacts.forEach((m) => impactMap.set(m.muscle, m))

  const getMuscleStyle = (id: MuscleId) => {
    const impact = impactMap.get(id)
    if (!impact) {
      return {
        fill: '#1B2232',
        stroke: '#2A344B',
        fillOpacity: 0.75,
        filter: undefined as string | undefined,
        cursor: 'default',
      }
    }

    const pulseBoost = 0.72 + 0.28 * pulsePhase
    if (impact.intensity === 'primary') {
      return {
        fill: '#FF3B5C',
        stroke: '#FF8599',
        fillOpacity: Math.min(1, 0.72 + (impact.percentage / 100) * 0.28 * pulseBoost),
        filter: 'url(#glow-primary)',
        cursor: 'pointer',
      }
    }
    if (impact.intensity === 'secondary') {
      return {
        fill: '#FFB020',
        stroke: '#FFD27A',
        fillOpacity: 0.58 + (impact.percentage / 100) * 0.3 * pulseBoost,
        filter: 'url(#glow-secondary)',
        cursor: 'pointer',
      }
    }
    return {
      fill: '#22D3EE',
      stroke: '#80EBFA',
      fillOpacity: 0.45 + (impact.percentage / 100) * 0.3 * pulseBoost,
      filter: 'url(#glow-stabilizer)',
      cursor: 'pointer',
    }
  }

  const activeDetail = selectedMuscle
    ? impactMap.get(selectedMuscle)
    : impacts.find((i) => i.intensity === 'primary') ?? impacts[0]

  const renderMusclePath = (id: MuscleId, d: string) => {
    const s = getMuscleStyle(id)
    const isHighlighted = impactMap.has(id)
    const isSelected = selectedMuscle === id
    return (
      <path
        key={id + d.slice(0, 12)}
        d={d}
        fill={s.fill}
        fillOpacity={s.fillOpacity}
        stroke={isSelected ? '#FFFFFF' : s.stroke}
        strokeWidth={isSelected ? 1.8 : isHighlighted ? 1.1 : 0.7}
        filter={s.filter}
        style={{
          cursor: s.cursor,
          transition: 'fill 260ms ease, fill-opacity 180ms ease, stroke 200ms ease',
        }}
        onClick={() => isHighlighted && setSelectedMuscle(id)}
        onMouseEnter={() => isHighlighted && setSelectedMuscle(id)}
      />
    )
  }

  const showFront = viewMode === 'both' || viewMode === 'front'
  const showBack = viewMode === 'both' || viewMode === 'back'

  return (
    <div className={`muscle-map-wrapper ${compact ? 'muscle-map-compact' : ''}`}>
      <div className="muscle-map-header">
        <div className="muscle-legend">
          <span className="legend-pill primary">
            <span className="dot" /> Primary Target
          </span>
          <span className="legend-pill secondary">
            <span className="dot" /> Secondary
          </span>
          <span className="legend-pill stabilizer">
            <span className="dot" /> Stabilizer
          </span>
        </div>
        {!compact && (
          <div className="view-toggle">
            {(['both', 'front', 'back'] as const).map((m) => (
              <button
                key={m}
                type="button"
                className={`view-toggle-btn ${viewMode === m ? 'active' : ''}`}
                onClick={() => setViewMode(m)}
              >
                {m === 'both' ? 'Front + Back' : m === 'front' ? 'Front' : 'Back'}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={`anatomy-stage ${viewMode !== 'both' ? 'single-view' : ''}`}>
        {showFront && (
          <div className="anatomy-figure">
            <span className="anatomy-label">ANTERIOR (FRONT)</span>
            <svg viewBox="0 0 180 340" className="anatomy-svg" aria-label="Front muscle impact map">
              <defs>
                <filter id="glow-primary" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="3.2" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id="glow-secondary" x="-25%" y="-25%" width="150%" height="150%">
                  <feGaussianBlur stdDeviation="2.2" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id="glow-stabilizer" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="1.8" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Base Silhouette */}
              <g fill="#121826" stroke="#28334A" strokeWidth="1.2">
                {/* Head & Neck */}
                <ellipse cx="90" cy="24" rx="14" ry="17" />
                <path d="M82 40 L98 40 L102 52 L78 52 Z" />
                {/* Torso outline */}
                <path d="M56 54 Q90 48 124 54 L132 76 L120 124 L118 164 L62 164 L60 124 L48 76 Z" />
                {/* Arms silhouette */}
                <path d="M48 58 L32 82 L24 128 L18 168 L28 171 L38 132 L46 95 Z" />
                <path d="M132 58 L148 82 L156 128 L162 168 L152 171 L142 132 L134 95 Z" />
                {/* Legs silhouette */}
                <path d="M62 164 L54 236 L58 312 L48 326 L68 326 L75 242 L88 182 L92 182 L105 242 L112 326 L132 326 L122 312 L126 236 L118 164 Z" />
              </g>

              {/* Upper Traps Front Peek */}
              {renderMusclePath('upper_traps', 'M77 48 L60 56 L72 60 L82 52 Z')}
              {renderMusclePath('upper_traps', 'M103 48 L120 56 L108 60 L98 52 Z')}

              {/* Upper Chest (Clavicular) */}
              {renderMusclePath('upper_chest', 'M61 62 Q75 56 89 62 L89 72 Q74 69 59 73 Z')}
              {renderMusclePath('upper_chest', 'M119 62 Q105 56 91 62 L91 72 Q106 69 121 73 Z')}

              {/* Mid Chest (Sternal) */}
              {renderMusclePath('mid_chest', 'M59 74 Q74 71 89 74 L89 88 Q73 90 61 85 Z')}
              {renderMusclePath('mid_chest', 'M121 74 Q106 71 91 74 L91 88 Q107 90 119 85 Z')}

              {/* Lower Chest (Costal) */}
              {renderMusclePath('lower_chest', 'M62 87 Q74 91 89 90 L88 97 Q73 99 64 93 Z')}
              {renderMusclePath('lower_chest', 'M118 87 Q106 91 91 90 L92 97 Q107 99 116 93 Z')}

              {/* Front Delts */}
              {renderMusclePath('front_delts', 'M48 61 Q56 56 62 63 L59 79 Q51 80 46 72 Z')}
              {renderMusclePath('front_delts', 'M132 61 Q124 56 118 63 L121 79 Q129 80 134 72 Z')}

              {/* Side Delts */}
              {renderMusclePath('side_delts', 'M40 65 Q44 58 50 62 L46 82 Q39 81 38 73 Z')}
              {renderMusclePath('side_delts', 'M140 65 Q136 58 130 62 L134 82 Q141 81 142 73 Z')}

              {/* Biceps Long Head (Outer) */}
              {renderMusclePath('biceps_long', 'M36 86 L43 87 L38 119 L31 116 Z')}
              {renderMusclePath('biceps_long', 'M144 86 L137 87 L142 119 L149 116 Z')}

              {/* Biceps Short Head (Inner) */}
              {renderMusclePath('biceps_short', 'M44 87 L50 90 L44 120 L39 119 Z')}
              {renderMusclePath('biceps_short', 'M136 87 L130 90 L136 120 L141 119 Z')}

              {/* Forearms */}
              {renderMusclePath('forearms', 'M30 123 L41 124 L31 163 L22 160 Z')}
              {renderMusclePath('forearms', 'M150 123 L139 124 L149 163 L158 160 Z')}

              {/* Rectus Abdominis (6-pack blocks) */}
              {renderMusclePath('abs', 'M78 102 L88 102 L88 115 L78 115 Z M92 102 L102 102 L102 115 L92 115 Z M78 118 L88 118 L88 131 L78 131 Z M92 118 L102 118 L102 131 L92 131 Z M79 134 L88 134 L88 148 L81 148 Z M92 134 L101 134 L99 148 L92 148 Z M82 151 L98 151 L94 166 L86 166 Z')}

              {/* Obliques */}
              {renderMusclePath('obliques', 'M64 100 L75 103 L76 149 L65 156 L61 124 Z')}
              {renderMusclePath('obliques', 'M116 100 L105 103 L104 149 L115 156 L119 124 Z')}

              {/* Outer Quads (Vastus Lateralis) */}
              {renderMusclePath('quads_outer', 'M61 171 L72 174 L68 238 L57 234 Q55 202 61 171 Z')}
              {renderMusclePath('quads_outer', 'M119 171 L108 174 L112 238 L123 234 Q125 202 119 171 Z')}

              {/* Inner Quads / VMO Teardrop & Rectus Femoris */}
              {renderMusclePath('quads_inner', 'M74 176 L86 183 L80 236 L70 241 Z')}
              {renderMusclePath('quads_inner', 'M106 176 L94 183 L100 236 L110 241 Z')}

              {/* Lower Leg Front */}
              <path d="M58 256 L70 256 L68 308 L59 306 Z" fill="#182030" stroke="#28334A" strokeWidth="0.7" />
              <path d="M122 256 L110 256 L112 308 L121 306 Z" fill="#182030" stroke="#28334A" strokeWidth="0.7" />
            </svg>
          </div>
        )}

        {showBack && (
          <div className="anatomy-figure">
            <span className="anatomy-label">POSTERIOR (BACK)</span>
            <svg viewBox="0 0 180 340" className="anatomy-svg" aria-label="Back muscle impact map">
              {/* Base Silhouette */}
              <g fill="#121826" stroke="#28334A" strokeWidth="1.2">
                <ellipse cx="90" cy="24" rx="14" ry="17" />
                <path d="M82 40 L98 40 L102 52 L78 52 Z" />
                <path d="M56 54 Q90 48 124 54 L132 76 L120 124 L118 164 L62 164 L60 124 L48 76 Z" />
                <path d="M48 58 L32 82 L24 128 L18 168 L28 171 L38 132 L46 95 Z" />
                <path d="M132 58 L148 82 L156 128 L162 168 L152 171 L142 132 L134 95 Z" />
                <path d="M62 164 L54 236 L58 312 L48 326 L68 326 L75 242 L88 182 L92 182 L105 242 L112 326 L132 326 L122 312 L126 236 L118 164 Z" />
              </g>

              {/* Upper Traps */}
              {renderMusclePath('upper_traps', 'M82 44 L98 44 L118 59 L90 66 L62 59 Z')}

              {/* Mid Traps & Rhomboids */}
              {renderMusclePath('mid_traps', 'M70 67 L90 68 L110 67 L104 104 L90 112 L76 104 Z')}

              {/* Rear Delts */}
              {renderMusclePath('rear_delts', 'M43 62 Q52 57 62 64 L57 81 Q47 82 41 74 Z')}
              {renderMusclePath('rear_delts', 'M137 62 Q128 57 118 64 L123 81 Q133 82 139 74 Z')}

              {/* Upper Lats & Teres Major */}
              {renderMusclePath('lats_upper', 'M56 80 L72 78 L75 106 L58 108 L52 92 Z')}
              {renderMusclePath('lats_upper', 'M124 80 L108 78 L105 106 L122 108 L128 92 Z')}

              {/* Lower Lats Sweep */}
              {renderMusclePath('lats_lower', 'M59 110 L76 109 L81 136 L65 142 L61 124 Z')}
              {renderMusclePath('lats_lower', 'M121 110 L104 109 L99 136 L115 142 L119 124 Z')}

              {/* Lower Back (Erectors) */}
              {renderMusclePath('lower_back', 'M78 122 L88 122 L88 156 L75 154 Z M92 122 L102 122 L105 154 L92 156 Z')}

              {/* Triceps Long Head (Inner Back Arm) */}
              {renderMusclePath('triceps_long', 'M42 86 L49 88 L43 120 L37 118 Z')}
              {renderMusclePath('triceps_long', 'M138 86 L131 88 L137 120 L143 118 Z')}

              {/* Triceps Lateral Head (Outer Horseshoe) */}
              {renderMusclePath('triceps_lateral', 'M34 84 L41 86 L36 117 L29 114 Z')}
              {renderMusclePath('triceps_lateral', 'M146 84 L139 86 L144 117 L151 114 Z')}

              {/* Forearms Back */}
              {renderMusclePath('forearms', 'M29 123 L40 124 L30 163 L21 160 Z')}
              {renderMusclePath('forearms', 'M151 123 L140 124 L150 163 L159 160 Z')}

              {/* Glutes */}
              {renderMusclePath('glutes', 'M62 157 Q75 153 89 160 L89 187 Q71 193 60 179 Z')}
              {renderMusclePath('glutes', 'M118 157 Q105 153 91 160 L91 187 Q109 193 120 179 Z')}

              {/* Hamstrings */}
              {renderMusclePath('hamstrings', 'M61 190 L86 190 L81 243 L59 241 Z')}
              {renderMusclePath('hamstrings', 'M119 190 L94 190 L99 243 L121 241 Z')}

              {/* Calves (Gastroc + Soleus) */}
              {renderMusclePath('calves_back', 'M58 253 Q66 248 73 256 L70 298 L61 298 Q55 275 58 253 Z')}
              {renderMusclePath('calves_back', 'M122 253 Q114 248 107 256 L110 298 L119 298 Q125 275 122 253 Z')}
            </svg>
          </div>
        )}
      </div>

      {/* Active Muscle Callout Strip */}
      {activeDetail && (
        <div className={`muscle-callout intensity-${activeDetail.intensity}`}>
          <div className="muscle-callout-top">
            <span className="muscle-callout-name">{MUSCLE_META[activeDetail.muscle].label}</span>
            <span className="muscle-callout-pct">{activeDetail.percentage}% IMPACT</span>
          </div>
          <p className="muscle-callout-note">{activeDetail.note}</p>
        </div>
      )}

      {/* Clickable Impact Chips */}
      <div className="muscle-chips-row">
        {impacts.map((imp) => (
          <button
            key={imp.muscle}
            type="button"
            className={`muscle-chip intensity-${imp.intensity} ${activeDetail?.muscle === imp.muscle ? 'selected' : ''}`}
            onClick={() => setSelectedMuscle(imp.muscle)}
          >
            <span className="chip-dot" />
            <span>{MUSCLE_META[imp.muscle].label.split(' (')[0]}</span>
            <span className="chip-pct">{imp.percentage}%</span>
          </button>
        ))}
      </div>
    </div>
  )
}
