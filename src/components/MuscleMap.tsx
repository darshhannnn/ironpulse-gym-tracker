import React from 'react'
import { MuscleId, MuscleImpact } from '../types/workout'
import { MUSCLE_META } from '../data/muscles'

interface MuscleMapProps {
  impacts: MuscleImpact[]
  pulsePhase?: number
}

const SHORT_NAME = (id: MuscleId) => MUSCLE_META[id].label.split(' (')[0]

export const MuscleMap: React.FC<MuscleMapProps> = ({ impacts, pulsePhase = 0.6 }) => {
  // Keep only Primary and Secondary so the diagram stays immediately readable
  const visibleImpacts = impacts.filter((m) => m.intensity === 'primary' || m.intensity === 'secondary')
  const impactMap = new Map<MuscleId, MuscleImpact>()
  visibleImpacts.forEach((m) => impactMap.set(m.muscle, m))

  const primaryList = visibleImpacts.filter((m) => m.intensity === 'primary')
  const secondaryList = visibleImpacts.filter((m) => m.intensity === 'secondary')

  const getStyle = (id: MuscleId) => {
    const impact = impactMap.get(id)
    if (!impact) {
      return { fill: '#1E2330', stroke: '#2A3142', fillOpacity: 0.85 }
    }
    const pulse = 0.78 + 0.22 * pulsePhase
    if (impact.intensity === 'primary') {
      return { fill: '#F43F5E', stroke: '#FDA4AF', fillOpacity: pulse }
    }
    return { fill: '#F59E0B', stroke: '#FCD34D', fillOpacity: 0.65 * pulse }
  }

  const renderMuscle = (id: MuscleId, d: string) => {
    const s = getStyle(id)
    const active = impactMap.has(id)
    return (
      <path
        key={id + d.slice(0, 10)}
        d={d}
        fill={s.fill}
        fillOpacity={s.fillOpacity}
        stroke={s.stroke}
        strokeWidth={active ? 1 : 0.6}
        style={{ transition: 'fill 220ms ease, fill-opacity 180ms ease' }}
      />
    )
  }

  return (
    <div className="muscle-card">
      <div className="card-header-row">
        <span className="card-label">Target Muscles</span>
        <div className="legend-inline">
          <span className="legend-item">
            <span className="dot primary" /> Primary
          </span>
          <span className="legend-item">
            <span className="dot secondary" /> Secondary
          </span>
        </div>
      </div>

      <div className="anatomy-grid">
        <div className="anatomy-col">
          <svg viewBox="0 0 180 340" className="anatomy-svg" aria-label="Front body muscle map">
            <g fill="#161A24" stroke="#2A3142" strokeWidth="1.2">
              <ellipse cx="90" cy="24" rx="14" ry="17" />
              <path d="M82 40 L98 40 L102 52 L78 52 Z" />
              <path d="M56 54 Q90 48 124 54 L132 76 L120 124 L118 164 L62 164 L60 124 L48 76 Z" />
              <path d="M48 58 L32 82 L24 128 L18 168 L28 171 L38 132 L46 95 Z" />
              <path d="M132 58 L148 82 L156 128 L162 168 L152 171 L142 132 L134 95 Z" />
              <path d="M62 164 L54 236 L58 312 L48 326 L68 326 L75 242 L88 182 L92 182 L105 242 L112 326 L132 326 L122 312 L126 236 L118 164 Z" />
            </g>

            {renderMuscle('upper_traps', 'M77 48 L60 56 L72 60 L82 52 Z')}
            {renderMuscle('upper_traps', 'M103 48 L120 56 L108 60 L98 52 Z')}

            {renderMuscle('upper_chest', 'M61 62 Q75 56 89 62 L89 72 Q74 69 59 73 Z')}
            {renderMuscle('upper_chest', 'M119 62 Q105 56 91 62 L91 72 Q106 69 121 73 Z')}

            {renderMuscle('mid_chest', 'M59 74 Q74 71 89 74 L89 88 Q73 90 61 85 Z')}
            {renderMuscle('mid_chest', 'M121 74 Q106 71 91 74 L91 88 Q107 90 119 85 Z')}

            {renderMuscle('lower_chest', 'M62 87 Q74 91 89 90 L88 97 Q73 99 64 93 Z')}
            {renderMuscle('lower_chest', 'M118 87 Q106 91 91 90 L92 97 Q107 99 116 93 Z')}

            {renderMuscle('front_delts', 'M48 61 Q56 56 62 63 L59 79 Q51 80 46 72 Z')}
            {renderMuscle('front_delts', 'M132 61 Q124 56 118 63 L121 79 Q129 80 134 72 Z')}

            {renderMuscle('side_delts', 'M40 65 Q44 58 50 62 L46 82 Q39 81 38 73 Z')}
            {renderMuscle('side_delts', 'M140 65 Q136 58 130 62 L134 82 Q141 81 142 73 Z')}

            {renderMuscle('biceps_long', 'M36 86 L43 87 L38 119 L31 116 Z')}
            {renderMuscle('biceps_long', 'M144 86 L137 87 L142 119 L149 116 Z')}

            {renderMuscle('biceps_short', 'M44 87 L50 90 L44 120 L39 119 Z')}
            {renderMuscle('biceps_short', 'M136 87 L130 90 L136 120 L141 119 Z')}

            {renderMuscle('forearms', 'M30 123 L41 124 L31 163 L22 160 Z')}
            {renderMuscle('forearms', 'M150 123 L139 124 L149 163 L158 160 Z')}

            {renderMuscle(
              'abs',
              'M78 102 L88 102 L88 115 L78 115 Z M92 102 L102 102 L102 115 L92 115 Z M78 118 L88 118 L88 131 L78 131 Z M92 118 L102 118 L102 131 L92 131 Z M79 134 L88 134 L88 148 L81 148 Z M92 134 L101 134 L99 148 L92 148 Z M82 151 L98 151 L94 166 L86 166 Z'
            )}

            {renderMuscle('obliques', 'M64 100 L75 103 L76 149 L65 156 L61 124 Z')}
            {renderMuscle('obliques', 'M116 100 L105 103 L104 149 L115 156 L119 124 Z')}

            {renderMuscle('quads_outer', 'M61 171 L72 174 L68 238 L57 234 Q55 202 61 171 Z')}
            {renderMuscle('quads_outer', 'M119 171 L108 174 L112 238 L123 234 Q125 202 119 171 Z')}

            {renderMuscle('quads_inner', 'M74 176 L86 183 L80 236 L70 241 Z')}
            {renderMuscle('quads_inner', 'M106 176 L94 183 L100 236 L110 241 Z')}
          </svg>
          <span className="anatomy-caption">Front</span>
        </div>

        <div className="anatomy-col">
          <svg viewBox="0 0 180 340" className="anatomy-svg" aria-label="Back body muscle map">
            <g fill="#161A24" stroke="#2A3142" strokeWidth="1.2">
              <ellipse cx="90" cy="24" rx="14" ry="17" />
              <path d="M82 40 L98 40 L102 52 L78 52 Z" />
              <path d="M56 54 Q90 48 124 54 L132 76 L120 124 L118 164 L62 164 L60 124 L48 76 Z" />
              <path d="M48 58 L32 82 L24 128 L18 168 L28 171 L38 132 L46 95 Z" />
              <path d="M132 58 L148 82 L156 128 L162 168 L152 171 L142 132 L134 95 Z" />
              <path d="M62 164 L54 236 L58 312 L48 326 L68 326 L75 242 L88 182 L92 182 L105 242 L112 326 L132 326 L122 312 L126 236 L118 164 Z" />
            </g>

            {renderMuscle('upper_traps', 'M82 44 L98 44 L118 59 L90 66 L62 59 Z')}
            {renderMuscle('mid_traps', 'M70 67 L90 68 L110 67 L104 104 L90 112 L76 104 Z')}

            {renderMuscle('rear_delts', 'M43 62 Q52 57 62 64 L57 81 Q47 82 41 74 Z')}
            {renderMuscle('rear_delts', 'M137 62 Q128 57 118 64 L123 81 Q133 82 139 74 Z')}

            {renderMuscle('lats_upper', 'M56 80 L72 78 L75 106 L58 108 L52 92 Z')}
            {renderMuscle('lats_upper', 'M124 80 L108 78 L105 106 L122 108 L128 92 Z')}

            {renderMuscle('lats_lower', 'M59 110 L76 109 L81 136 L65 142 L61 124 Z')}
            {renderMuscle('lats_lower', 'M121 110 L104 109 L99 136 L115 142 L119 124 Z')}

            {renderMuscle('lower_back', 'M78 122 L88 122 L88 156 L75 154 Z M92 122 L102 122 L105 154 L92 156 Z')}

            {renderMuscle('triceps_long', 'M42 86 L49 88 L43 120 L37 118 Z')}
            {renderMuscle('triceps_long', 'M138 86 L131 88 L137 120 L143 118 Z')}

            {renderMuscle('triceps_lateral', 'M34 84 L41 86 L36 117 L29 114 Z')}
            {renderMuscle('triceps_lateral', 'M146 84 L139 86 L144 117 L151 114 Z')}

            {renderMuscle('forearms', 'M29 123 L40 124 L30 163 L21 160 Z')}
            {renderMuscle('forearms', 'M151 123 L140 124 L150 163 L159 160 Z')}

            {renderMuscle('glutes', 'M62 157 Q75 153 89 160 L89 187 Q71 193 60 179 Z')}
            {renderMuscle('glutes', 'M118 157 Q105 153 91 160 L91 187 Q109 193 120 179 Z')}

            {renderMuscle('hamstrings', 'M61 190 L86 190 L81 243 L59 241 Z')}
            {renderMuscle('hamstrings', 'M119 190 L94 190 L99 243 L121 241 Z')}

            {renderMuscle('calves_back', 'M58 253 Q66 248 73 256 L70 298 L61 298 Q55 275 58 253 Z')}
            {renderMuscle('calves_back', 'M122 253 Q114 248 107 256 L110 298 L119 298 Q125 275 122 253 Z')}
          </svg>
          <span className="anatomy-caption">Back</span>
        </div>
      </div>

      <div className="muscle-summary">
        {primaryList.length > 0 && (
          <div className="muscle-summary-row">
            <span className="summary-tag primary">Primary</span>
            <span className="summary-names">{primaryList.map((m) => SHORT_NAME(m.muscle)).join(', ')}</span>
          </div>
        )}
        {secondaryList.length > 0 && (
          <div className="muscle-summary-row">
            <span className="summary-tag secondary">Secondary</span>
            <span className="summary-names">{secondaryList.map((m) => SHORT_NAME(m.muscle)).join(', ')}</span>
          </div>
        )}
      </div>
    </div>
  )
}
