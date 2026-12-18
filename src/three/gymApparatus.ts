import * as THREE from 'three'
import { AnimationRig } from '../types/workout'

/** Creates clean studio 3D gym apparatus matched to the active exercise variation */
export function buildApparatus(rig: AnimationRig): THREE.Group {
  const group = new THREE.Group()

  const padMat = new THREE.MeshStandardMaterial({ color: 0x1b1e25, roughness: 0.75, metalness: 0.08 })
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x333844, roughness: 0.38, metalness: 0.65 })
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 })

  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, rx = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
    m.position.set(x, y, z)
    m.rotation.x = rx
    m.castShadow = true
    m.receiveShadow = true
    group.add(m)
    return m
  }

  const cyl = (r: number, h: number, x: number, y: number, z: number, mat: THREE.Material, rz = 0, rx = 0) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 18), mat)
    m.position.set(x, y, z)
    m.rotation.z = rz
    m.rotation.x = rx
    m.castShadow = true
    group.add(m)
    return m
  }

  const addFlatBench = (zCenter = 0, len = 1.22, height = 0.44) => {
    box(0.32, 0.075, len, 0, height, zCenter, padMat)
    box(0.06, height - 0.04, 0.06, 0, (height - 0.04) / 2, zCenter - len * 0.38, frameMat)
    box(0.06, height - 0.04, 0.06, 0, (height - 0.04) / 2, zCenter + len * 0.38, frameMat)
    box(0.46, 0.04, 0.06, 0, 0.02, zCenter - len * 0.38, frameMat)
    box(0.46, 0.04, 0.06, 0, 0.02, zCenter + len * 0.38, frameMat)
  }

  const addInclineBench = (angleDeg: number) => {
    const rad = THREE.MathUtils.degToRad(angleDeg)
    // Seat pad
    box(0.32, 0.07, 0.38, 0, 0.44, 0.2, padMat)
    // Backrest angled up toward -Z
    const backLen = 0.78
    const pivotZ = 0.02
    const pivotY = 0.44
    const cx = 0
    const cy = pivotY + Math.sin(rad) * (backLen / 2)
    const cz = pivotZ - Math.cos(rad) * (backLen / 2)
    box(0.32, 0.07, backLen, cx, cy, cz, padMat, rad)
    // Support posts
    box(0.06, 0.42, 0.06, 0, 0.21, 0.25, frameMat)
    box(0.06, cy, 0.06, 0, cy / 2, cz, frameMat)
    box(0.48, 0.04, 0.06, 0, 0.02, 0.25, frameMat)
    box(0.48, 0.04, 0.06, 0, 0.02, cz, frameMat)
  }

  const addCableTower = (x: number, z: number, pulleyY: number) => {
    box(0.11, 2.1, 0.11, x, 1.05, z, frameMat)
    box(0.36, 0.04, 0.36, x, 0.02, z, frameMat)
    cyl(0.055, 0.035, x, pulleyY, z + (z < 0 ? 0.07 : -0.07), accentMat, Math.PI / 2)
  }

  switch (rig) {
    case 'bench_flat_barbell': {
      addFlatBench(0, 1.24, 0.44)
      // Bench rack uprights near head (-Z)
      box(0.06, 1.18, 0.06, -0.58, 0.59, -0.45, frameMat)
      box(0.06, 1.18, 0.06, 0.58, 0.59, -0.45, frameMat)
      box(1.22, 0.05, 0.06, 0, 0.03, -0.45, frameMat)
      break
    }

    case 'bench_incline_db': {
      addInclineBench(30)
      break
    }

    case 'curl_incline_db': {
      addInclineBench(48)
      break
    }

    case 'ohp_seated_db':
    case 'arnold_press': {
      addInclineBench(78)
      break
    }

    case 'cable_fly_low': {
      addCableTower(-1.05, -0.42, 0.24)
      addCableTower(1.05, -0.42, 0.24)
      box(2.2, 0.06, 0.08, 0, 2.1, -0.42, frameMat)
      break
    }

    case 'lat_raise_cable': {
      addCableTower(-0.78, 0, 0.84)
      break
    }

    case 'lat_raise_machine': {
      addInclineBench(82)
      // Side pivot arms housing
      box(0.08, 0.9, 0.08, -0.42, 0.8, -0.08, frameMat)
      box(0.08, 0.9, 0.08, 0.42, 0.8, -0.08, frameMat)
      break
    }

    case 'tricep_overhead_cable': {
      addCableTower(0, -0.82, 1.12)
      break
    }

    case 'tricep_pushdown':
    case 'core_cable_crunch': {
      addCableTower(0, 0.72, 1.98)
      break
    }

    case 'tricep_skullcrusher': {
      addFlatBench(0, 1.24, 0.44)
      break
    }

    case 'pulldown_wide':
    case 'pulldown_neutral': {
      // Seat + overhead lat pulldown column
      box(0.34, 0.08, 0.4, 0, 0.48, 0, padMat)
      box(0.07, 0.46, 0.07, 0, 0.23, 0, frameMat)
      // Knee roller pad
      cyl(0.06, 0.44, 0, 0.68, 0.22, padMat, Math.PI / 2)
      box(0.12, 2.25, 0.12, 0, 1.125, 0.68, frameMat)
      box(0.1, 0.08, 0.78, 0, 2.22, 0.34, frameMat)
      cyl(0.055, 0.035, 0, 2.16, 0.0, accentMat, Math.PI / 2)
      break
    }

    case 'pullup_bodyweight':
    case 'core_hanging_raise': {
      // Pull-up station
      box(0.06, 2.26, 0.06, -0.68, 1.13, 0, frameMat)
      box(0.06, 2.26, 0.06, 0.68, 1.13, 0, frameMat)
      box(0.06, 0.05, 0.85, -0.68, 0.025, 0, frameMat)
      box(0.06, 0.05, 0.85, 0.68, 0.025, 0, frameMat)
      cyl(0.02, 1.4, 0, 2.22, 0, accentMat, Math.PI / 2)
      break
    }

    case 'row_cable_seated': {
      // Long seated row bench + cable column in front (+Z)
      box(0.32, 0.08, 0.96, 0, 0.44, -0.08, padMat)
      box(0.07, 0.42, 0.07, 0, 0.21, -0.42, frameMat)
      box(0.07, 0.42, 0.07, 0, 0.21, 0.3, frameMat)
      // Footplate
      box(0.46, 0.34, 0.05, 0, 0.42, 0.72, frameMat, -0.25)
      addCableTower(0, 0.96, 0.72)
      break
    }

    case 'row_db_single': {
      addFlatBench(0, 1.16, 0.44)
      break
    }

    case 'facepull_cable': {
      addCableTower(0, 0.92, 1.56)
      break
    }

    case 'reverse_pec_deck': {
      // Chest-supported seat facing +Z
      box(0.32, 0.08, 0.36, 0, 0.48, -0.04, padMat)
      box(0.07, 0.46, 0.07, 0, 0.23, -0.04, frameMat)
      box(0.28, 0.44, 0.08, 0, 0.96, 0.22, padMat)
      box(0.08, 1.35, 0.08, 0, 0.68, 0.32, frameMat)
      break
    }

    case 'rear_delt_fly_db': {
      addInclineBench(30)
      break
    }

    case 'curl_cable_hammer': {
      addCableTower(0, 0.85, 0.18)
      break
    }

    case 'squat_goblet': {
      // Subtle heel wedge
      box(0.56, 0.045, 0.14, 0, 0.022, -0.06, frameMat, 0.24)
      break
    }

    case 'leg_press_low': {
      // Reclined 45° back pad + seat + angled rails
      box(0.44, 0.08, 0.78, 0, 0.54, -0.34, padMat, THREE.MathUtils.degToRad(40))
      box(0.44, 0.08, 0.34, 0, 0.32, 0.06, padMat)
      // Angled sled rails
      box(0.06, 0.06, 1.5, -0.32, 0.68, 0.42, frameMat, THREE.MathUtils.degToRad(-42))
      box(0.06, 0.06, 1.5, 0.32, 0.68, 0.42, frameMat, THREE.MathUtils.degToRad(-42))
      box(0.7, 0.05, 1.4, 0, 0.025, 0.1, frameMat)
      break
    }

    case 'leg_curl_seated':
    case 'leg_extension': {
      // Seat + upright backrest + thigh clamp
      box(0.42, 0.08, 0.44, 0, 0.56, -0.04, padMat)
      box(0.42, 0.56, 0.08, 0, 0.88, -0.26, padMat, rig === 'leg_extension' ? -0.14 : 0)
      box(0.08, 0.54, 0.08, 0, 0.27, -0.08, frameMat)
      box(0.48, 0.04, 0.56, 0, 0.02, -0.04, frameMat)
      if (rig === 'leg_curl_seated') {
        cyl(0.055, 0.46, 0, 0.74, 0.16, accentMat, Math.PI / 2)
      }
      break
    }

    case 'bulgarian_split_db': {
      // Rear foot elevation bench behind (-Z)
      box(0.38, 0.08, 0.54, 0, 0.44, -0.68, padMat)
      box(0.06, 0.42, 0.06, 0, 0.21, -0.68, frameMat)
      box(0.42, 0.04, 0.42, 0, 0.02, -0.68, frameMat)
      break
    }

    case 'hip_thrust_barbell': {
      // Transverse bench behind upper back (-Z)
      box(0.92, 0.09, 0.34, 0, 0.42, -0.36, padMat)
      box(0.06, 0.4, 0.06, -0.38, 0.2, -0.36, frameMat)
      box(0.06, 0.4, 0.06, 0.38, 0.2, -0.36, frameMat)
      break
    }

    case 'calf_standing':
    case 'calf_single_db': {
      // Deficit calf raise step block
      box(0.54, 0.11, 0.24, 0, 0.055, 0.06, frameMat)
      break
    }

    case 'calf_seated': {
      box(0.36, 0.08, 0.38, 0, 0.48, -0.22, padMat)
      box(0.07, 0.46, 0.07, 0, 0.23, -0.22, frameMat)
      box(0.44, 0.1, 0.22, 0, 0.05, 0.28, frameMat)
      break
    }

    default:
      break
  }

  return group
}
