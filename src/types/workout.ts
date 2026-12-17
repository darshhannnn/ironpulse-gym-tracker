export type MuscleId =
  | 'upper_chest'
  | 'mid_chest'
  | 'lower_chest'
  | 'front_delts'
  | 'side_delts'
  | 'rear_delts'
  | 'biceps_long'
  | 'biceps_short'
  | 'triceps_long'
  | 'triceps_lateral'
  | 'forearms'
  | 'upper_traps'
  | 'mid_traps'
  | 'lats_upper'
  | 'lats_lower'
  | 'lower_back'
  | 'abs'
  | 'obliques'
  | 'glutes'
  | 'quads_outer'
  | 'quads_inner'
  | 'hamstrings'
  | 'calves_back'

export type ImpactIntensity = 'primary' | 'secondary' | 'stabilizer'

export interface MuscleImpact {
  muscle: MuscleId
  intensity: ImpactIntensity
  percentage: number
  note: string
}

export type EquipmentCategory = 'Barbell' | 'Dumbbell' | 'Cable' | 'Machine' | 'Bodyweight'

export type AnimationRig =
  | 'bench_flat_barbell'
  | 'bench_incline_db'
  | 'cable_fly_low'
  | 'ohp_barbell'
  | 'ohp_seated_db'
  | 'arnold_press'
  | 'lat_raise_db'
  | 'lat_raise_cable'
  | 'lat_raise_machine'
  | 'tricep_pushdown'
  | 'tricep_overhead_cable'
  | 'tricep_skullcrusher'
  | 'pulldown_wide'
  | 'pulldown_neutral'
  | 'pullup_bodyweight'
  | 'row_barbell'
  | 'row_db_single'
  | 'row_cable_seated'
  | 'facepull_cable'
  | 'rear_delt_fly_db'
  | 'reverse_pec_deck'
  | 'curl_barbell'
  | 'curl_incline_db'
  | 'curl_cable_hammer'
  | 'squat_barbell'
  | 'squat_goblet'
  | 'leg_press_low'
  | 'rdl_barbell'
  | 'rdl_db'
  | 'leg_curl_seated'
  | 'bulgarian_split_db'
  | 'leg_extension'
  | 'hip_thrust_barbell'
  | 'calf_standing'
  | 'calf_seated'
  | 'calf_single_db'
  | 'core_cable_crunch'
  | 'core_hanging_raise'
  | 'core_plank_wheel'
  | 'mobility_flow'

export interface EquipmentVariation {
  id: string
  name: string
  equipment: EquipmentCategory
  gripOrAngle: string
  rig: AnimationRig
  tempo: string // e.g. "3-1-1-0"
  defaultView: 'front' | 'back' | 'both'
  muscles: MuscleImpact[]
  feelItHere: string
  whyItShifts: string
  mistakeFix: string
  metrics: {
    stretchTension: number // 0-100
    peakContraction: number // 0-100
    stabilityDemand: number // 0-100
    jointFriendliness: number // 0-100
  }
  howToSteps: {
    setup: string
    execution: string
    breathing: string
    proTip: string
  }
}

export interface Exercise {
  id: string
  name: string
  category: 'Chest' | 'Back' | 'Shoulders' | 'Arms' | 'Legs' | 'Core' | 'Recovery'
  sets: number
  repRange: string
  restSeconds: number
  rpe: string
  defaultVariationId: string
  variations: EquipmentVariation[]
}

export interface DayPlan {
  dayIndex: number // 0 = Sun, 1 = Mon, ... 6 = Sat
  shortDay: string
  fullDay: string
  title: string
  focus: string
  tag: 'PUSH' | 'PULL' | 'LEGS' | 'UPPER' | 'LOWER' | 'FULL' | 'RECOVERY'
  durationMin: number
  exercises: Exercise[]
}

export interface SplitProgram {
  id: string
  name: string
  subtitle: string
  daysPerWeek: number
  days: DayPlan[] // length 7, indexed Mon..Sun display order
}

export interface SetLog {
  setNumber: number
  weight: string
  reps: string
  completed: boolean
}

export interface ExerciseLogState {
  selectedVariationId: string
  sets: SetLog[]
}

export interface CompletedSession {
  id: string
  dateIso: string
  dayTitle: string
  splitName: string
  totalSets: number
  totalVolume: number
  unit: 'kg' | 'lbs'
  durationSec: number
  exercisesCompleted: {
    exerciseName: string
    variationName: string
    setsDone: number
  }[]
}
