import { AnimationRig } from '../types/workout'
import { HumanPose, Vec3 } from './humanRig'

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function v(x: number, y: number, z: number): Vec3 {
  return { x, y, z }
}

function lv(a: Vec3, b: Vec3, t: number): Vec3 {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) }
}

export interface CameraPreset {
  azimuth: number // radians around Y (0 = front +Z, PI/2 = right +X, PI = back -Z)
  polar: number // radians from top Y (PI/2 = eye level)
  distance: number
  targetY: number
}

export function getDefaultCamera(rig: AnimationRig): CameraPreset {
  switch (rig) {
    case 'bench_flat_barbell':
    case 'tricep_skullcrusher':
    case 'hip_thrust_barbell':
    case 'core_plank_wheel':
      return { azimuth: 0.95, polar: 1.25, distance: 2.5, targetY: 0.76 }
    case 'bench_incline_db':
      return { azimuth: 0.92, polar: 1.26, distance: 2.68, targetY: 0.88 }
    case 'pullup_bodyweight':
    case 'core_hanging_raise':
      return { azimuth: 2.35, polar: 1.32, distance: 3.1, targetY: 1.32 }
    case 'pulldown_wide':
    case 'pulldown_neutral':
    case 'row_cable_seated':
    case 'row_barbell':
    case 'row_db_single':
    case 'facepull_cable':
    case 'reverse_pec_deck':
    case 'rear_delt_fly_db':
      return { azimuth: 2.35, polar: 1.28, distance: 2.55, targetY: 1.08 }
    case 'rdl_barbell':
    case 'rdl_db':
    case 'leg_curl_seated':
    case 'calf_standing':
    case 'calf_seated':
    case 'calf_single_db':
      return { azimuth: 1.85, polar: 1.32, distance: 2.35, targetY: 0.82 }
    case 'squat_barbell':
    case 'squat_goblet':
    case 'bulgarian_split_db':
    case 'leg_press_low':
    case 'leg_extension':
      return { azimuth: 0.85, polar: 1.3, distance: 2.4, targetY: 0.82 }
    default:
      return { azimuth: 0.62, polar: 1.28, distance: 2.4, targetY: 1.0 }
  }
}

/** Computes realistic 3D athletic human pose for every exercise variation at contraction phase p in [0,1] */
export function sampleExercisePose(rig: AnimationRig, p: number): HumanPose {
  switch (rig) {
    // ================== CHEST ==================
    case 'bench_flat_barbell': {
      const handY = lerp(0.71, 1.15, p)
      const handZ = lerp(0.0, -0.14, p)
      const lHand = v(-0.34, handY, handZ)
      const rHand = v(0.34, handY, handZ)
      return {
        pelvis: v(0, 0.56, 0.24),
        chest: v(0, 0.57, -0.22),
        torsoForward: v(0, 1, 0),
        lHand,
        rHand,
        lElbowHint: v(-0.46, 0.38, 0.08),
        rElbowHint: v(0.46, 0.38, 0.08),
        lFoot: v(-0.22, 0.05, 0.58),
        rFoot: v(0.22, 0.05, 0.58),
        lKneeHint: v(-0.22, 0.68, 0.68),
        rKneeHint: v(0.22, 0.68, 0.68),
        barbell: { a: lHand, b: rHand, plateRadius: 0.2 },
      }
    }

    case 'bench_incline_db': {
      // 30 deg incline bench
      const lHand = lv(v(-0.32, 0.85, -0.02), v(-0.17, 1.32, -0.16), p)
      const rHand = lv(v(0.32, 0.85, -0.02), v(0.17, 1.32, -0.16), p)
      return {
        pelvis: v(0, 0.54, 0.14),
        chest: v(0, 0.78, -0.25),
        torsoForward: v(0, 0.86, 0.5),
        lHand,
        rHand,
        lElbowHint: v(-0.44, 0.56, 0.08),
        rElbowHint: v(0.44, 0.56, 0.08),
        lFoot: v(-0.2, 0.05, 0.55),
        rFoot: v(0.2, 0.05, 0.55),
        lKneeHint: v(-0.2, 0.62, 0.58),
        rKneeHint: v(0.2, 0.62, 0.58),
        dumbbells: {
          left: { pos: lHand, dir: v(0.9, 0, 0.35) },
          right: { pos: rHand, dir: v(0.9, 0, -0.35) },
        },
      }
    }

    case 'cable_fly_low': {
      const lHand = lv(v(-0.62, 0.88, -0.05), v(-0.08, 1.42, 0.44), p)
      const rHand = lv(v(0.62, 0.88, -0.05), v(0.08, 1.42, 0.44), p)
      return {
        pelvis: v(0, 0.93, 0.05),
        chest: v(0, 1.38, 0.12),
        torsoForward: v(0, 0.1, 1),
        lHand,
        rHand,
        lElbowHint: v(-0.52, 1.12, -0.1),
        rElbowHint: v(0.52, 1.12, -0.1),
        lFoot: v(-0.18, 0.05, 0.24),
        rFoot: v(0.18, 0.05, -0.18),
        lKneeHint: v(-0.18, 0.52, 0.48),
        rKneeHint: v(0.18, 0.52, 0.15),
        cables: [
          { from: v(-1.05, 0.24, -0.35), to: lHand },
          { from: v(1.05, 0.24, -0.35), to: rHand },
        ],
        cableHandles: [lHand, rHand],
      }
    }

    // ================== OVERHEAD PRESS ==================
    case 'ohp_seated_db':
    case 'arnold_press': {
      const isArnold = rig === 'arnold_press'
      const lHand = isArnold
        ? lv(v(-0.14, 1.12, 0.24), v(-0.22, 1.62, 0.0), p)
        : lv(v(-0.34, 1.12, 0.08), v(-0.2, 1.64, -0.02), p)
      const rHand = isArnold
        ? lv(v(0.14, 1.12, 0.24), v(0.22, 1.62, 0.0), p)
        : lv(v(0.34, 1.12, 0.08), v(0.2, 1.64, -0.02), p)
      const rotX = isArnold ? lerp(0.2, 1, p) : 1
      const rotZ = isArnold ? lerp(0.98, 0, p) : 0.18
      return {
        pelvis: v(0, 0.54, 0.14),
        chest: v(0, 1.0, 0.02),
        torsoForward: v(0, 0.22, 0.97),
        lHand,
        rHand,
        lElbowHint: lv(v(-0.34, 0.85, isArnold ? 0.35 : 0.2), v(-0.38, 1.25, 0.12), p),
        rElbowHint: lv(v(0.34, 0.85, isArnold ? 0.35 : 0.2), v(0.38, 1.25, 0.12), p),
        lFoot: v(-0.2, 0.05, 0.56),
        rFoot: v(0.2, 0.05, 0.56),
        lKneeHint: v(-0.2, 0.62, 0.56),
        rKneeHint: v(0.2, 0.62, 0.56),
        dumbbells: {
          left: { pos: lHand, dir: v(rotX, 0, rotZ) },
          right: { pos: rHand, dir: v(rotX, 0, -rotZ) },
        },
      }
    }

    case 'ohp_barbell': {
      const handY = lerp(1.42, 1.94, p)
      const handZ = lerp(0.16, 0.02, p)
      const lHand = v(-0.32, handY, handZ)
      const rHand = v(0.32, handY, handZ)
      return {
        pelvis: v(0, 0.94, 0),
        chest: v(0, 1.4, lerp(-0.02, 0.03, p)),
        torsoForward: v(0, 0, 1),
        lHand,
        rHand,
        lElbowHint: v(-0.32, lerp(1.14, 1.58, p), 0.35),
        rElbowHint: v(0.32, lerp(1.14, 1.58, p), 0.35),
        lFoot: v(-0.18, 0.05, 0),
        rFoot: v(0.18, 0.05, 0),
        lKneeHint: v(-0.18, 0.52, 0.3),
        rKneeHint: v(0.18, 0.52, 0.3),
        barbell: { a: lHand, b: rHand, plateRadius: 0.19 },
      }
    }

    // ================== LATERAL RAISES ==================
    case 'lat_raise_cable': {
      // Right arm sweeps out from across hip (cable tower on -X)
      const rHand = lv(v(-0.1, 0.9, 0.14), v(0.66, 1.4, 0.16), p)
      return {
        pelvis: v(0.08, 0.94, 0),
        chest: v(0.14, 1.4, 0),
        torsoForward: v(0, 0, 1),
        lHand: v(-0.68, 1.24, 0.02),
        rHand,
        lElbowHint: v(-0.4, 1.1, -0.15),
        rElbowHint: lv(v(0.28, 1.1, -0.1), v(0.55, 1.44, -0.12), p),
        lFoot: v(-0.08, 0.05, 0),
        rFoot: v(0.22, 0.05, 0),
        lKneeHint: v(-0.08, 0.52, 0.3),
        rKneeHint: v(0.22, 0.52, 0.3),
        cables: [{ from: v(-0.78, 0.84, 0), to: rHand }],
        cableHandles: [rHand],
      }
    }

    case 'lat_raise_db': {
      const lHand = lv(v(-0.28, 0.88, 0.14), v(-0.68, 1.38, 0.18), p)
      const rHand = lv(v(0.28, 0.88, 0.14), v(0.68, 1.38, 0.18), p)
      return {
        pelvis: v(0, 0.94, -0.04),
        chest: v(0, 1.39, 0.06),
        torsoForward: v(0, -0.14, 0.98),
        lHand,
        rHand,
        lElbowHint: lv(v(-0.34, 1.12, -0.1), v(-0.56, 1.42, -0.12), p),
        rElbowHint: lv(v(0.34, 1.12, -0.1), v(0.56, 1.42, -0.12), p),
        lFoot: v(-0.16, 0.05, 0),
        rFoot: v(0.16, 0.05, 0),
        lKneeHint: v(-0.16, 0.52, 0.3),
        rKneeHint: v(0.16, 0.52, 0.3),
        dumbbells: {
          left: { pos: lHand, dir: v(0, 0, 1) },
          right: { pos: rHand, dir: v(0, 0, 1) },
        },
      }
    }

    case 'lat_raise_machine': {
      const lHand = lv(v(-0.34, 0.78, 0.2), v(-0.62, 1.06, 0.24), p)
      const rHand = lv(v(0.34, 0.78, 0.2), v(0.62, 1.06, 0.24), p)
      return {
        pelvis: v(0, 0.54, 0.14),
        chest: v(0, 1.0, 0.04),
        torsoForward: v(0, 0.15, 0.98),
        lHand,
        rHand,
        lElbowHint: lv(v(-0.36, 0.82, -0.05), v(-0.58, 1.12, -0.05), p),
        rElbowHint: lv(v(0.36, 0.82, -0.05), v(0.58, 1.12, -0.05), p),
        lFoot: v(-0.2, 0.05, 0.56),
        rFoot: v(0.2, 0.05, 0.56),
        lKneeHint: v(-0.2, 0.62, 0.56),
        rKneeHint: v(0.2, 0.62, 0.56),
      }
    }

    // ================== TRICEPS ==================
    case 'tricep_overhead_cable': {
      const lHand = lv(v(-0.1, 1.45, -0.08), v(-0.12, 1.66, 0.42), p)
      const rHand = lv(v(0.1, 1.45, -0.08), v(0.12, 1.66, 0.42), p)
      return {
        pelvis: v(0, 0.92, -0.08),
        chest: v(0, 1.36, 0.12),
        torsoForward: v(0, -0.35, 0.94),
        lHand,
        rHand,
        lElbowHint: v(-0.18, 1.68, 0.26),
        rElbowHint: v(0.18, 1.68, 0.26),
        lFoot: v(-0.16, 0.05, 0.24),
        rFoot: v(0.16, 0.05, -0.22),
        lKneeHint: v(-0.16, 0.52, 0.48),
        rKneeHint: v(0.16, 0.52, 0.08),
        cables: [{ from: v(0, 1.12, -0.75), to: lv(lHand, rHand, 0.5) }],
        cableHandles: [lHand, rHand],
      }
    }

    case 'tricep_pushdown': {
      const lHand = lv(v(-0.1, 1.24, 0.34), v(-0.16, 0.84, 0.16), p)
      const rHand = lv(v(0.1, 1.24, 0.34), v(0.16, 0.84, 0.16), p)
      return {
        pelvis: v(0, 0.93, -0.05),
        chest: v(0, 1.38, 0.04),
        torsoForward: v(0, -0.18, 0.98),
        lHand,
        rHand,
        lElbowHint: v(-0.22, 1.05, -0.05),
        rElbowHint: v(0.22, 1.05, -0.05),
        lFoot: v(-0.16, 0.05, 0),
        rFoot: v(0.16, 0.05, 0),
        lKneeHint: v(-0.16, 0.52, 0.3),
        rKneeHint: v(0.16, 0.52, 0.3),
        cables: [{ from: v(0, 1.98, 0.65), to: lv(lHand, rHand, 0.5) }],
        cableHandles: [lHand, rHand],
      }
    }

    case 'tricep_skullcrusher': {
      const lHand = lv(v(-0.15, 0.72, -0.52), v(-0.15, 1.14, -0.32), p)
      const rHand = lv(v(0.15, 0.72, -0.52), v(0.15, 1.14, -0.32), p)
      return {
        pelvis: v(0, 0.56, 0.24),
        chest: v(0, 0.57, -0.22),
        torsoForward: v(0, 1, 0),
        lHand,
        rHand,
        lElbowHint: v(-0.18, 0.96, -0.26),
        rElbowHint: v(0.18, 0.96, -0.26),
        lFoot: v(-0.2, 0.05, 0.58),
        rFoot: v(0.2, 0.05, 0.58),
        lKneeHint: v(-0.2, 0.66, 0.68),
        rKneeHint: v(0.2, 0.66, 0.68),
        barbell: { a: lHand, b: rHand, plateRadius: 0.14 },
      }
    }

    // ================== VERTICAL PULL ==================
    case 'pulldown_wide':
    case 'pulldown_neutral': {
      const isWide = rig === 'pulldown_wide'
      const gripX = isWide ? 0.44 : 0.16
      const barY = lerp(1.56, 1.08, p)
      const barZ = lerp(0.06, 0.16, p)
      const lHand = v(-gripX, barY, barZ)
      const rHand = v(gripX, barY, barZ)
      return {
        pelvis: v(0, 0.58, 0),
        chest: v(0, 1.03, lerp(-0.02, -0.1, p)),
        torsoForward: v(0, 0.18, 0.98),
        lHand,
        rHand,
        lElbowHint: v(isWide ? -0.52 : -0.22, lerp(1.25, 0.82, p), isWide ? -0.05 : 0.35),
        rElbowHint: v(isWide ? 0.52 : 0.22, lerp(1.25, 0.82, p), isWide ? -0.05 : 0.35),
        lFoot: v(-0.18, 0.05, 0.44),
        rFoot: v(0.18, 0.05, 0.44),
        lKneeHint: v(-0.18, 0.64, 0.46),
        rKneeHint: v(0.18, 0.64, 0.46),
        cables: [{ from: v(0, 2.16, 0), to: v(0, barY, barZ) }],
        cableHandles: [lHand, rHand],
      }
    }

    case 'pullup_bodyweight': {
      const lift = lerp(0, 0.42, p)
      const lHand = v(-0.34, 2.22, 0)
      const rHand = v(0.34, 2.22, 0)
      return {
        pelvis: v(0, 1.18 + lift, -0.04),
        chest: v(0, 1.64 + lift, -0.06),
        torsoForward: v(0, 0.12, 0.99),
        lHand,
        rHand,
        lElbowHint: v(-0.46, 1.72 + lift * 0.5, 0.14),
        rElbowHint: v(0.46, 1.72 + lift * 0.5, 0.14),
        lFoot: v(-0.12, 0.36 + lift, -0.12),
        rFoot: v(0.12, 0.36 + lift, -0.12),
        lKneeHint: v(-0.14, 0.78 + lift, 0.22),
        rKneeHint: v(0.14, 0.78 + lift, 0.22),
      }
    }

    // ================== HORIZONTAL ROWS ==================
    case 'row_cable_seated': {
      const lHand = lv(v(-0.14, 0.86, 0.48), v(-0.2, 0.8, 0.02), p)
      const rHand = lv(v(0.14, 0.86, 0.48), v(0.2, 0.8, 0.02), p)
      return {
        pelvis: v(0, 0.55, -0.18),
        chest: v(0, 1.0, lerp(-0.04, -0.2, p)),
        torsoForward: v(0, 0, 1),
        lHand,
        rHand,
        lElbowHint: v(-0.36, 0.84, -0.35),
        rElbowHint: v(0.36, 0.84, -0.35),
        lFoot: v(-0.16, 0.36, 0.66),
        rFoot: v(0.16, 0.36, 0.66),
        lKneeHint: v(-0.16, 0.62, 0.34),
        rKneeHint: v(0.16, 0.62, 0.34),
        cables: [{ from: v(0, 0.72, 0.89), to: lv(lHand, rHand, 0.5) }],
        cableHandles: [lHand, rHand],
      }
    }

    case 'row_db_single': {
      // Left hand & knee braced on bench, right arm rows DB in sweeping arc to hip!
      const rHand = lv(v(0.26, 0.34, 0.28), v(0.26, 0.68, -0.06), p)
      return {
        pelvis: v(0, 0.78, -0.22),
        chest: v(0, 0.84, 0.24),
        torsoForward: v(0, -1, 0),
        lHand: v(-0.08, 0.48, 0.32),
        rHand,
        lElbowHint: v(-0.2, 0.72, 0.24),
        rElbowHint: v(0.36, 1.04, -0.16),
        lFoot: v(-0.06, 0.48, -0.48),
        rFoot: v(0.32, 0.05, -0.28),
        lKneeHint: v(-0.06, 0.48, -0.16),
        rKneeHint: v(0.32, 0.45, 0.08),
        dumbbells: { right: { pos: rHand, dir: v(0, 0, 1) } },
      }
    }

    case 'row_barbell': {
      const lHand = lv(v(-0.3, 0.66, 0.24), v(-0.3, 0.94, 0.04), p)
      const rHand = lv(v(0.3, 0.66, 0.24), v(0.3, 0.94, 0.04), p)
      return {
        pelvis: v(0, 0.88, -0.18),
        chest: v(0, 1.18, 0.16),
        torsoForward: v(0, -0.7, 0.7),
        lHand,
        rHand,
        lElbowHint: v(-0.42, 1.32, -0.24),
        rElbowHint: v(0.42, 1.32, -0.24),
        lFoot: v(-0.18, 0.05, 0),
        rFoot: v(0.18, 0.05, 0),
        lKneeHint: v(-0.18, 0.5, 0.32),
        rKneeHint: v(0.18, 0.5, 0.32),
        barbell: { a: lHand, b: rHand, plateRadius: 0.2 },
      }
    }

    // ================== REAR DELTS ==================
    case 'facepull_cable': {
      const lHand = lv(v(-0.12, 1.48, 0.48), v(-0.34, 1.6, 0.04), p)
      const rHand = lv(v(0.12, 1.48, 0.48), v(0.34, 1.6, 0.04), p)
      return {
        pelvis: v(0, 0.93, -0.06),
        chest: v(0, 1.39, -0.08),
        torsoForward: v(0, 0.05, 1),
        lHand,
        rHand,
        lElbowHint: v(-0.5, 1.38, -0.1),
        rElbowHint: v(0.5, 1.38, -0.1),
        lFoot: v(-0.16, 0.05, 0.16),
        rFoot: v(0.16, 0.05, -0.16),
        lKneeHint: v(-0.16, 0.52, 0.38),
        rKneeHint: v(0.16, 0.52, 0.14),
        cables: [
          { from: v(0, 1.56, 0.85), to: lHand },
          { from: v(0, 1.56, 0.85), to: rHand },
        ],
        cableHandles: [lHand, rHand],
      }
    }

    case 'reverse_pec_deck': {
      const angle = lerp(0.25, 1.5, p)
      const r = 0.54
      const lHand = v(-0.2 - Math.sin(angle) * r, 1.04, 0.08 + Math.cos(angle) * r)
      const rHand = v(0.2 + Math.sin(angle) * r, 1.04, 0.08 + Math.cos(angle) * r)
      return {
        pelvis: v(0, 0.58, -0.04),
        chest: v(0, 1.04, 0.02),
        torsoForward: v(0, 0, 1),
        lHand,
        rHand,
        lElbowHint: v(-0.56, 1.02, -0.12),
        rElbowHint: v(0.56, 1.02, -0.12),
        lFoot: v(-0.2, 0.05, -0.12),
        rFoot: v(0.2, 0.05, -0.12),
        lKneeHint: v(-0.22, 0.55, 0.25),
        rKneeHint: v(0.22, 0.55, 0.25),
        cableHandles: [lHand, rHand],
      }
    }

    case 'rear_delt_fly_db': {
      // Chest-supported facing down on 30° incline bench
      const lHand = lv(v(-0.22, 0.52, -0.26), v(-0.68, 0.94, -0.2), p)
      const rHand = lv(v(0.22, 0.52, -0.26), v(0.68, 0.94, -0.2), p)
      return {
        pelvis: v(0, 0.58, 0.14),
        chest: v(0, 0.86, -0.24),
        torsoForward: v(0, -0.82, -0.55),
        lHand,
        rHand,
        lElbowHint: v(-0.52, 0.94, -0.24),
        rElbowHint: v(0.52, 0.94, -0.24),
        lFoot: v(-0.22, 0.05, 0.54),
        rFoot: v(0.22, 0.05, 0.54),
        lKneeHint: v(-0.22, 0.4, 0.42),
        rKneeHint: v(0.22, 0.4, 0.42),
        dumbbells: {
          left: { pos: lHand, dir: v(0, 0, 1) },
          right: { pos: rHand, dir: v(0, 0, 1) },
        },
      }
    }

    // ================== BICEPS ==================
    case 'curl_incline_db': {
      // Arms hang vertically BEHIND reclined torso
      const lHand = lv(v(-0.26, 0.42, -0.2), v(-0.24, 0.94, 0.04), p)
      const rHand = lv(v(0.26, 0.42, -0.2), v(0.24, 0.94, 0.04), p)
      return {
        pelvis: v(0, 0.54, 0.14),
        chest: v(0, 0.89, -0.18),
        torsoForward: v(0, 0.65, 0.76),
        lHand,
        rHand,
        lElbowHint: v(-0.28, 0.58, -0.24),
        rElbowHint: v(0.28, 0.58, -0.24),
        lFoot: v(-0.2, 0.05, 0.56),
        rFoot: v(0.2, 0.05, 0.56),
        lKneeHint: v(-0.2, 0.62, 0.56),
        rKneeHint: v(0.2, 0.62, 0.56),
        dumbbells: {
          left: { pos: lHand, dir: v(1, 0, 0) },
          right: { pos: rHand, dir: v(1, 0, 0) },
        },
      }
    }

    case 'curl_barbell': {
      const lHand = lv(v(-0.24, 0.84, 0.06), v(-0.24, 1.32, 0.24), p)
      const rHand = lv(v(0.24, 0.84, 0.06), v(0.24, 1.32, 0.24), p)
      return {
        pelvis: v(0, 0.94, 0),
        chest: v(0, 1.4, 0),
        torsoForward: v(0, 0, 1),
        lHand,
        rHand,
        lElbowHint: v(-0.24, 1.06, -0.12),
        rElbowHint: v(0.24, 1.06, -0.12),
        lFoot: v(-0.16, 0.05, 0),
        rFoot: v(0.16, 0.05, 0),
        lKneeHint: v(-0.16, 0.52, 0.3),
        rKneeHint: v(0.16, 0.52, 0.3),
        barbell: { a: lHand, b: rHand, plateRadius: 0.14 },
      }
    }

    case 'curl_cable_hammer': {
      const lHand = lv(v(-0.14, 0.85, 0.18), v(-0.18, 1.32, 0.22), p)
      const rHand = lv(v(0.14, 0.85, 0.18), v(0.18, 1.32, 0.22), p)
      return {
        pelvis: v(0, 0.94, -0.06),
        chest: v(0, 1.4, -0.06),
        torsoForward: v(0, 0, 1),
        lHand,
        rHand,
        lElbowHint: v(-0.24, 1.06, -0.16),
        rElbowHint: v(0.24, 1.06, -0.16),
        lFoot: v(-0.16, 0.05, -0.06),
        rFoot: v(0.16, 0.05, -0.06),
        lKneeHint: v(-0.16, 0.52, 0.25),
        rKneeHint: v(0.16, 0.52, 0.25),
        cables: [{ from: v(0, 0.18, 0.78), to: lv(lHand, rHand, 0.5) }],
        cableHandles: [lHand, rHand],
      }
    }

    // ================== LEGS: SQUAT & PRESS ==================
    case 'squat_barbell': {
      // p=0 bottom hole, p=1 standing top
      const pelvis = lv(v(0, 0.52, -0.24), v(0, 0.94, 0), p)
      const chest = lv(v(0, 0.92, -0.02), v(0, 1.4, 0), p)
      const lHand = v(-0.42, chest.y + 0.13, chest.z - 0.06)
      const rHand = v(0.42, chest.y + 0.13, chest.z - 0.06)
      return {
        pelvis,
        chest,
        torsoForward: lv(v(0, -0.32, 0.94), v(0, 0, 1), p),
        lHand,
        rHand,
        lElbowHint: v(-0.42, chest.y - 0.24, chest.z - 0.14),
        rElbowHint: v(0.42, chest.y - 0.24, chest.z - 0.14),
        lFoot: v(-0.22, 0.05, 0.04),
        rFoot: v(0.22, 0.05, 0.04),
        lKneeHint: v(-0.26, 0.54, 0.55),
        rKneeHint: v(0.26, 0.54, 0.55),
        barbell: { a: v(-0.44, chest.y + 0.14, chest.z - 0.06), b: v(0.44, chest.y + 0.14, chest.z - 0.06), plateRadius: 0.21 },
      }
    }

    case 'squat_goblet': {
      const pelvis = lv(v(0, 0.48, -0.16), v(0, 0.94, 0), p)
      const chest = lv(v(0, 0.93, -0.06), v(0, 1.4, 0), p)
      const dbPos = v(0, chest.y - 0.04, chest.z + 0.22)
      return {
        pelvis,
        chest,
        torsoForward: lv(v(0, -0.14, 0.99), v(0, 0, 1), p),
        lHand: v(-0.08, dbPos.y, dbPos.z),
        rHand: v(0.08, dbPos.y, dbPos.z),
        lElbowHint: v(-0.18, chest.y - 0.26, chest.z + 0.24),
        rElbowHint: v(0.18, chest.y - 0.26, chest.z + 0.24),
        lFoot: v(-0.16, 0.07, 0.02),
        rFoot: v(0.16, 0.07, 0.02),
        lKneeHint: v(-0.2, 0.54, 0.62),
        rKneeHint: v(0.2, 0.54, 0.62),
        dumbbells: { left: { pos: dbPos, dir: v(0, 1, 0) } },
      }
    }

    case 'leg_press_low': {
      const footY = lerp(0.62, 1.02, p)
      const footZ = lerp(0.42, 0.86, p)
      return {
        pelvis: v(0, 0.42, 0.0),
        chest: v(0, 0.72, -0.34),
        torsoForward: v(0, 0.76, 0.65),
        lHand: v(-0.26, 0.44, 0.04),
        rHand: v(0.26, 0.44, 0.04),
        lElbowHint: v(-0.34, 0.5, -0.16),
        rElbowHint: v(0.34, 0.5, -0.16),
        lFoot: v(-0.15, footY, footZ),
        rFoot: v(0.15, footY, footZ),
        lKneeHint: v(-0.2, 1.15, 0.05),
        rKneeHint: v(0.2, 1.15, 0.05),
        barbell: { a: v(-0.35, footY + 0.04, footZ + 0.08), b: v(0.35, footY + 0.04, footZ + 0.08), plateRadius: 0.16 },
      }
    }

    // ================== HINGE & HAMS ==================
    case 'rdl_barbell':
    case 'rdl_db': {
      const isDb = rig === 'rdl_db'
      const pelvis = lv(v(0, 0.84, -0.28), v(0, 0.94, 0), p)
      const chest = lv(v(0, 0.98, 0.16), v(0, 1.4, 0), p)
      const handY = lv(v(0, 0.44, 0.12), v(0, 0.86, 0.1), p).y
      const lHand = v(isDb ? -0.22 : -0.28, handY, isDb ? 0.06 : 0.15)
      const rHand = v(isDb ? 0.22 : 0.28, handY, isDb ? 0.06 : 0.15)
      return {
        pelvis,
        chest,
        torsoForward: lv(v(0, -0.92, 0.38), v(0, 0, 1), p),
        lHand,
        rHand,
        lElbowHint: v(-0.28, chest.y - 0.24, chest.z - 0.1),
        rElbowHint: v(0.28, chest.y - 0.24, chest.z - 0.1),
        lFoot: v(-0.16, 0.05, 0),
        rFoot: v(0.16, 0.05, 0),
        lKneeHint: v(-0.16, 0.5, isDb ? 0.34 : 0.2),
        rKneeHint: v(0.16, 0.5, isDb ? 0.34 : 0.2),
        ...(isDb
          ? {
              dumbbells: {
                left: { pos: lHand, dir: v(0.4, 0, 0.9) },
                right: { pos: rHand, dir: v(-0.4, 0, 0.9) },
              },
            }
          : { barbell: { a: lHand, b: rHand, plateRadius: 0.21 } }),
      }
    }

    case 'leg_curl_seated': {
      const foot = lv(v(0, 0.62, 0.72), v(0, 0.26, 0.16), p)
      return {
        pelvis: v(0, 0.65, -0.05),
        chest: v(0, 1.11, -0.12),
        torsoForward: v(0, 0, 1),
        lHand: v(-0.26, 0.74, 0.16),
        rHand: v(0.26, 0.74, 0.16),
        lElbowHint: v(-0.34, 0.86, -0.1),
        rElbowHint: v(0.34, 0.86, -0.1),
        lFoot: v(-0.14, foot.y, foot.z),
        rFoot: v(0.14, foot.y, foot.z),
        lKneeHint: v(-0.14, 0.82, 0.44),
        rKneeHint: v(0.14, 0.82, 0.44),
      }
    }

    // ================== GLUTE / UNILATERAL ==================
    case 'bulgarian_split_db': {
      const pelvis = lv(v(0, 0.56, -0.04), v(0, 0.94, 0.04), p)
      const chest = lv(v(0, 0.99, 0.14), v(0, 1.38, 0.16), p)
      const lHand = v(-0.24, chest.y - 0.48, chest.z + 0.02)
      const rHand = v(0.24, chest.y - 0.48, chest.z + 0.02)
      return {
        pelvis,
        chest,
        torsoForward: v(0, -0.28, 0.96),
        lHand,
        rHand,
        lElbowHint: v(-0.26, chest.y - 0.24, chest.z - 0.1),
        rElbowHint: v(0.26, chest.y - 0.24, chest.z - 0.1),
        lFoot: v(-0.14, 0.05, 0.34),
        rFoot: v(0.14, 0.49, -0.58),
        lKneeHint: v(-0.14, 0.52, 0.74),
        rKneeHint: v(0.14, 0.22, -0.14),
        dumbbells: {
          left: { pos: lHand, dir: v(0, 0, 1) },
          right: { pos: rHand, dir: v(0, 0, 1) },
        },
      }
    }

    case 'leg_extension': {
      const foot = lv(v(0, 0.26, 0.32), v(0, 0.68, 0.76), p)
      return {
        pelvis: v(0, 0.65, -0.05),
        chest: v(0, 1.1, -0.18),
        torsoForward: v(0, 0.16, 0.98),
        lHand: v(-0.26, 0.62, 0.06),
        rHand: v(0.26, 0.62, 0.06),
        lElbowHint: v(-0.34, 0.82, -0.14),
        rElbowHint: v(0.34, 0.82, -0.14),
        lFoot: v(-0.14, foot.y, foot.z),
        rFoot: v(0.14, foot.y, foot.z),
        lKneeHint: v(-0.14, 0.82, 0.44),
        rKneeHint: v(0.14, 0.82, 0.44),
      }
    }

    case 'hip_thrust_barbell': {
      const pelvis = lv(v(0, 0.24, 0.12), v(0, 0.56, 0.18), p)
      const chest = lv(v(0, 0.56, -0.22), v(0, 0.57, -0.28), p)
      return {
        pelvis,
        chest,
        torsoForward: lv(v(0, 0.72, 0.68), v(0, 1, 0), p),
        lHand: v(-0.24, pelvis.y + 0.1, pelvis.z),
        rHand: v(0.24, pelvis.y + 0.1, pelvis.z),
        lElbowHint: v(-0.34, chest.y - 0.1, -0.12),
        rElbowHint: v(0.34, chest.y - 0.1, -0.12),
        lFoot: v(-0.2, 0.05, 0.58),
        rFoot: v(0.2, 0.05, 0.58),
        lKneeHint: v(-0.2, 0.78, 0.62),
        rKneeHint: v(0.2, 0.78, 0.62),
        barbell: { a: v(-0.36, pelvis.y + 0.11, pelvis.z), b: v(0.36, pelvis.y + 0.11, pelvis.z), plateRadius: 0.21 },
      }
    }

    // ================== CALVES ==================
    case 'calf_standing':
    case 'calf_single_db': {
      const lift = lerp(-0.04, 0.12, p)
      const isSingle = rig === 'calf_single_db'
      const rHand = v(0.26, 0.9 + lift, 0)
      return {
        pelvis: v(0, 1.04 + lift, 0),
        chest: v(0, 1.5 + lift, 0),
        torsoForward: v(0, 0, 1),
        lHand: isSingle ? v(-0.28, 1.15 + lift, 0.12) : v(-0.24, 1.48 + lift, 0.12),
        rHand: isSingle ? rHand : v(0.24, 1.48 + lift, 0.12),
        lElbowHint: v(-0.34, 1.2 + lift, -0.1),
        rElbowHint: v(0.34, 1.2 + lift, -0.1),
        lFoot: v(-0.14, isSingle ? 0.26 + lift : 0.14 + lift * 0.5, isSingle ? -0.14 : 0.04),
        rFoot: v(0.14, 0.14 + lift * 0.5, 0.04),
        lKneeHint: v(-0.14, 0.6 + lift, 0.26),
        rKneeHint: v(0.14, 0.6 + lift, 0.26),
        ...(isSingle ? { dumbbells: { right: { pos: rHand, dir: v(0, 0, 1) } } } : {}),
      }
    }

    case 'calf_seated': {
      const lift = lerp(-0.03, 0.1, p)
      return {
        pelvis: v(0, 0.58, -0.2),
        chest: v(0, 1.04, -0.2),
        torsoForward: v(0, 0, 1),
        lHand: v(-0.2, 0.72 + lift, 0.18),
        rHand: v(0.2, 0.72 + lift, 0.18),
        lElbowHint: v(-0.32, 0.84, -0.05),
        rElbowHint: v(0.32, 0.84, -0.05),
        lFoot: v(-0.15, 0.14 + lift * 0.6, 0.26),
        rFoot: v(0.15, 0.14 + lift * 0.6, 0.26),
        lKneeHint: v(-0.15, 0.78 + lift, 0.34),
        rKneeHint: v(0.15, 0.78 + lift, 0.34),
      }
    }

    // ================== CORE ==================
    case 'core_cable_crunch': {
      const chest = lv(v(0, 1.02, -0.04), v(0, 0.62, 0.28), p)
      const lHand = v(-0.12, chest.y + 0.14, chest.z + 0.1)
      const rHand = v(0.12, chest.y + 0.14, chest.z + 0.1)
      return {
        pelvis: v(0, 0.56, -0.04),
        chest,
        torsoForward: lv(v(0, -0.1, 1), v(0, -0.85, 0.52), p),
        lHand,
        rHand,
        lElbowHint: v(-0.24, chest.y - 0.08, chest.z + 0.28),
        rElbowHint: v(0.24, chest.y - 0.08, chest.z + 0.28),
        lFoot: v(-0.14, 0.06, -0.44),
        rFoot: v(0.14, 0.06, -0.44),
        lKneeHint: v(-0.14, 0.06, -0.02),
        rKneeHint: v(0.14, 0.06, -0.02),
        cables: [{ from: v(0, 1.98, 0.65), to: lv(lHand, rHand, 0.5) }],
        cableHandles: [lHand, rHand],
      }
    }

    case 'core_hanging_raise': {
      const lHand = v(-0.28, 2.22, 0)
      const rHand = v(0.28, 2.22, 0)
      const foot = lv(v(0, 0.36, 0), v(0, 1.02, 0.56), p)
      return {
        pelvis: lv(v(0, 1.18, 0), v(0, 1.24, 0.06), p),
        chest: v(0, 1.64, 0),
        torsoForward: v(0, 0, 1),
        lHand,
        rHand,
        lElbowHint: v(-0.34, 1.92, -0.06),
        rElbowHint: v(0.34, 1.92, -0.06),
        lFoot: v(-0.12, foot.y, foot.z),
        rFoot: v(0.12, foot.y, foot.z),
        lKneeHint: lv(v(-0.12, 0.78, 0.14), v(-0.12, 1.44, 0.42), p),
        rKneeHint: lv(v(0.12, 0.78, 0.14), v(0.12, 1.44, 0.42), p),
      }
    }

    case 'core_plank_wheel': {
      const wheelZ = lerp(0.26, 0.92, p)
      const pelvis = lv(v(0, 0.56, -0.34), v(0, 0.34, 0.04), p)
      const chest = lv(v(0, 0.68, 0.12), v(0, 0.38, 0.48), p)
      const lHand = v(-0.14, 0.1, wheelZ)
      const rHand = v(0.14, 0.1, wheelZ)
      return {
        pelvis,
        chest,
        torsoForward: v(0, -1, 0),
        lHand,
        rHand,
        lElbowHint: v(-0.18, 0.52, wheelZ - 0.12),
        rElbowHint: v(0.18, 0.52, wheelZ - 0.12),
        lFoot: v(-0.14, 0.06, -0.78),
        rFoot: v(0.14, 0.06, -0.78),
        lKneeHint: v(-0.14, 0.06, -0.34),
        rKneeHint: v(0.14, 0.06, -0.34),
        abWheel: v(0, 0.1, wheelZ),
      }
    }

    // ================== MOBILITY ==================
    case 'mobility_flow':
    default: {
      // World's Greatest Stretch thoracic rotation
      const rHand = lv(v(0.12, 0.1, 0.34), v(0.42, 1.18, 0.24), p)
      return {
        pelvis: v(0, 0.42, -0.06),
        chest: v(0, 0.62, 0.34),
        torsoForward: lv(v(0, -1, 0), v(0.85, -0.5, 0), p),
        lHand: v(-0.18, 0.08, 0.42),
        rHand,
        lElbowHint: v(-0.24, 0.36, 0.38),
        rElbowHint: lv(v(0.22, 0.34, 0.34), v(0.32, 0.9, 0.28), p),
        lFoot: v(-0.18, 0.05, 0.42),
        rFoot: v(0.16, 0.06, -0.68),
        lKneeHint: v(-0.2, 0.46, 0.52),
        rKneeHint: v(0.16, 0.08, -0.24),
      }
    }
  }
}
