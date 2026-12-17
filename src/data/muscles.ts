import { MuscleId } from '../types/workout'

export interface MuscleMeta {
  id: MuscleId
  label: string
  region: string
  side: 'front' | 'back'
}

export const MUSCLE_META: Record<MuscleId, MuscleMeta> = {
  upper_chest: { id: 'upper_chest', label: 'Upper Chest (Clavicular)', region: 'Chest', side: 'front' },
  mid_chest: { id: 'mid_chest', label: 'Mid Chest (Sternal)', region: 'Chest', side: 'front' },
  lower_chest: { id: 'lower_chest', label: 'Lower Chest (Costal)', region: 'Chest', side: 'front' },
  front_delts: { id: 'front_delts', label: 'Front Delts (Anterior)', region: 'Shoulders', side: 'front' },
  side_delts: { id: 'side_delts', label: 'Side Delts (Lateral)', region: 'Shoulders', side: 'front' },
  rear_delts: { id: 'rear_delts', label: 'Rear Delts (Posterior)', region: 'Shoulders', side: 'back' },
  biceps_long: { id: 'biceps_long', label: 'Biceps (Long / Outer Head)', region: 'Arms', side: 'front' },
  biceps_short: { id: 'biceps_short', label: 'Biceps (Short Head & Brachialis)', region: 'Arms', side: 'front' },
  triceps_long: { id: 'triceps_long', label: 'Triceps (Long Head)', region: 'Arms', side: 'back' },
  triceps_lateral: { id: 'triceps_lateral', label: 'Triceps (Lateral Horseshoe)', region: 'Arms', side: 'back' },
  forearms: { id: 'forearms', label: 'Forearms & Brachioradialis', region: 'Arms', side: 'front' },
  upper_traps: { id: 'upper_traps', label: 'Upper Traps', region: 'Back', side: 'back' },
  mid_traps: { id: 'mid_traps', label: 'Mid Traps & Rhomboids', region: 'Back', side: 'back' },
  lats_upper: { id: 'lats_upper', label: 'Upper Lats & Teres Major', region: 'Back', side: 'back' },
  lats_lower: { id: 'lats_lower', label: 'Lower Lats (Sweep)', region: 'Back', side: 'back' },
  lower_back: { id: 'lower_back', label: 'Erector Spinae (Lower Back)', region: 'Back', side: 'back' },
  abs: { id: 'abs', label: 'Rectus Abdominis (Abs)', region: 'Core', side: 'front' },
  obliques: { id: 'obliques', label: 'Obliques & Deep Core', region: 'Core', side: 'front' },
  glutes: { id: 'glutes', label: 'Gluteus Maximus & Medius', region: 'Legs', side: 'back' },
  quads_outer: { id: 'quads_outer', label: 'Outer Quads (Vastus Lateralis)', region: 'Legs', side: 'front' },
  quads_inner: { id: 'quads_inner', label: 'Inner Quads / VMO Teardrop', region: 'Legs', side: 'front' },
  hamstrings: { id: 'hamstrings', label: 'Hamstrings', region: 'Legs', side: 'back' },
  calves_back: { id: 'calves_back', label: 'Calves (Gastroc & Soleus)', region: 'Legs', side: 'back' },
}
