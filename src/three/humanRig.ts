import * as THREE from 'three'
import { MuscleId, MuscleImpact } from '../types/workout'

export interface Vec3 {
  x: number
  y: number
  z: number
}

export interface HumanPose {
  pelvis: Vec3
  chest: Vec3
  torsoForward: Vec3 // unit-ish direction the chest faces
  headOffset?: Vec3
  lHand: Vec3
  rHand: Vec3
  lElbowHint: Vec3
  rElbowHint: Vec3
  lFoot: Vec3
  rFoot: Vec3
  lKneeHint: Vec3
  rKneeHint: Vec3
  // Optional equipment transforms
  barbell?: { a: Vec3; b: Vec3; plateRadius?: number }
  dumbbells?: {
    left?: { pos: Vec3; dir?: Vec3 }
    right?: { pos: Vec3; dir?: Vec3 }
  }
  cables?: { from: Vec3; to: Vec3 }[]
  cableHandles?: Vec3[]
  abWheel?: Vec3
}

/** Analytical 3D 2-bone inverse kinematics */
export function solveIK3D(
  root: THREE.Vector3,
  target: THREE.Vector3,
  l1: number,
  l2: number,
  poleHint: THREE.Vector3
): THREE.Vector3 {
  const diff = new THREE.Vector3().subVectors(target, root)
  const rawDist = diff.length()
  const dist = Math.max(Math.abs(l1 - l2) + 0.01, Math.min(l1 + l2 - 0.005, rawDist))
  const dir = rawDist > 0.0001 ? diff.clone().divideScalar(rawDist) : new THREE.Vector3(0, -1, 0)

  // Project poleHint perpendicular to dir to get clean bend direction
  const poleDir = poleHint.clone().sub(root)
  const proj = dir.clone().multiplyScalar(poleDir.dot(dir))
  const bendAxis = poleDir.sub(proj)
  if (bendAxis.lengthSq() < 0.0001) {
    bendAxis.set(0, 0, 1)
  } else {
    bendAxis.normalize()
  }

  const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)
  const clamped = Math.max(-1, Math.min(1, cosA))
  const along = l1 * clamped
  const perp = l1 * Math.sqrt(Math.max(0, 1 - clamped * clamped))

  return root
    .clone()
    .addScaledVector(dir, along)
    .addScaledVector(bendAxis, perp)
}

/** Orients a bone group so its local +Y points from `a` to `b` and local +Z aligns toward `forwardHint` */
function orientSegment(
  group: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  forwardHint: THREE.Vector3
) {
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5)
  group.position.copy(mid)

  const yAxis = new THREE.Vector3().subVectors(b, a)
  const len = yAxis.length()
  if (len < 0.0001) return
  yAxis.divideScalar(len)

  // Compute orthogonal X and Z axes
  const f = forwardHint.clone().normalize()
  let xAxis = new THREE.Vector3().crossVectors(yAxis, f)
  if (xAxis.lengthSq() < 0.0001) {
    xAxis = new THREE.Vector3().crossVectors(yAxis, new THREE.Vector3(1, 0, 0))
    if (xAxis.lengthSq() < 0.0001) {
      xAxis = new THREE.Vector3().crossVectors(yAxis, new THREE.Vector3(0, 0, 1))
    }
  }
  xAxis.normalize()
  const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize()

  const mat = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis)
  group.quaternion.setFromRotationMatrix(mat)
}

/** Generates procedural ecorche anatomical muscle-fiber striation diffuse + bump textures */
function createEcorcheTextures(): { fiberMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256
  const diffCanvas = document.createElement('canvas')
  diffCanvas.width = size
  diffCanvas.height = size
  const dCtx = diffCanvas.getContext('2d')!

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = size
  bumpCanvas.height = size
  const bCtx = bumpCanvas.getContext('2d')!

  // Base neutral tone (tinted by material.color)
  dCtx.fillStyle = '#c8ccd4'
  dCtx.fillRect(0, 0, size, size)
  bCtx.fillStyle = '#808080'
  bCtx.fillRect(0, 0, size, size)

  // Draw fine longitudinal muscle fiber striations with subtle organic wave
  for (let x = 0; x < size; x += 3) {
    const shade = 155 + Math.round(Math.sin(x * 0.42) * 32 + Math.cos(x * 1.15) * 18)
    const bump = 110 + Math.round(Math.sin(x * 0.42) * 55 + Math.cos(x * 1.15) * 35)
    dCtx.strokeStyle = `rgb(${shade}, ${shade}, ${shade + 4})`
    dCtx.lineWidth = 2
    dCtx.beginPath()
    dCtx.moveTo(x, 0)
    dCtx.bezierCurveTo(x + 2, size * 0.33, x - 2, size * 0.66, x, size)
    dCtx.stroke()

    bCtx.strokeStyle = `rgb(${bump}, ${bump}, ${bump})`
    bCtx.lineWidth = 2
    bCtx.beginPath()
    bCtx.moveTo(x, 0)
    bCtx.bezierCurveTo(x + 2, size * 0.33, x - 2, size * 0.66, x, size)
    bCtx.stroke()
  }

  // Pale silvery-white tendon/fascia bands at top & bottom muscle insertions
  const topTendon = dCtx.createLinearGradient(0, 0, 0, size * 0.16)
  topTendon.addColorStop(0, 'rgba(236, 239, 244, 0.72)')
  topTendon.addColorStop(1, 'rgba(236, 239, 244, 0)')
  dCtx.fillStyle = topTendon
  dCtx.fillRect(0, 0, size, size * 0.16)

  const botTendon = dCtx.createLinearGradient(0, size * 0.84, 0, size)
  botTendon.addColorStop(0, 'rgba(236, 239, 244, 0)')
  botTendon.addColorStop(1, 'rgba(236, 239, 244, 0.72)')
  dCtx.fillStyle = botTendon
  dCtx.fillRect(0, size * 0.84, size, size * 0.16)

  const fiberMap = new THREE.CanvasTexture(diffCanvas)
  fiberMap.wrapS = THREE.RepeatWrapping
  fiberMap.wrapT = THREE.RepeatWrapping
  fiberMap.repeat.set(2, 1)

  const bumpMap = new THREE.CanvasTexture(bumpCanvas)
  bumpMap.wrapS = THREE.RepeatWrapping
  bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.repeat.set(2, 1)

  return { fiberMap, bumpMap }
}

export class Human3DRig {
  public root = new THREE.Group()
  private muscleMeshes = new Map<MuscleId, THREE.Mesh[]>()
  private muscleMaterials = new Map<MuscleId, THREE.MeshStandardMaterial>()

  // Articulated anatomical bone groups
  private pelvisGroup = new THREE.Group()
  private torsoGroup = new THREE.Group()
  private headGroup = new THREE.Group()
  private lUpperArm = new THREE.Group()
  private rUpperArm = new THREE.Group()
  private lForearm = new THREE.Group()
  private rForearm = new THREE.Group()
  private lThigh = new THREE.Group()
  private rThigh = new THREE.Group()
  private lShin = new THREE.Group()
  private rShin = new THREE.Group()
  private lFootMesh!: THREE.Mesh
  private rFootMesh!: THREE.Mesh

  // Joint spheres for seamless silhouette transitions
  private jointSpheres: {
    lShoulder: THREE.Mesh
    rShoulder: THREE.Mesh
    lElbow: THREE.Mesh
    rElbow: THREE.Mesh
    lWrist: THREE.Mesh
    rWrist: THREE.Mesh
    lKnee: THREE.Mesh
    rKnee: THREE.Mesh
    lAnkle: THREE.Mesh
    rAnkle: THREE.Mesh
  }

  // Dynamic equipment meshes
  private barbellGroup = new THREE.Group()
  private barbellPlateL!: THREE.Mesh
  private barbellPlateR!: THREE.Mesh
  private barbellPlateL2!: THREE.Mesh
  private barbellPlateR2!: THREE.Mesh
  private dbLeft = new THREE.Group()
  private dbRight = new THREE.Group()
  private abWheelGroup = new THREE.Group()
  private cableLines: THREE.Line[] = []
  private handleSpheres: THREE.Mesh[] = []

  private bodyMat: THREE.MeshStandardMaterial
  private jointMat: THREE.MeshStandardMaterial
  private shortsMat: THREE.MeshStandardMaterial
  private fiberMap: THREE.CanvasTexture
  private fiberBump: THREE.CanvasTexture

  constructor() {
    const { fiberMap, bumpMap } = createEcorcheTextures()
    this.fiberMap = fiberMap
    this.fiberBump = bumpMap

    this.bodyMat = new THREE.MeshStandardMaterial({
      color: 0xa2a9b5,
      map: this.fiberMap,
      bumpMap: this.fiberBump,
      bumpScale: 0.012,
      roughness: 0.56,
      metalness: 0.08,
    })
    this.jointMat = new THREE.MeshStandardMaterial({
      color: 0xb4bac4,
      map: this.fiberMap,
      bumpMap: this.fiberBump,
      bumpScale: 0.008,
      roughness: 0.52,
      metalness: 0.08,
    })
    this.shortsMat = new THREE.MeshStandardMaterial({
      color: 0x12141a,
      roughness: 0.88,
      metalness: 0.04,
    })

    const makeJoint = (r: number) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), this.jointMat)
      m.castShadow = true
      this.root.add(m)
      return m
    }

    this.jointSpheres = {
      lShoulder: makeJoint(0.062),
      rShoulder: makeJoint(0.062),
      lElbow: makeJoint(0.044),
      rElbow: makeJoint(0.044),
      lWrist: makeJoint(0.036),
      rWrist: makeJoint(0.036),
      lKnee: makeJoint(0.056),
      rKnee: makeJoint(0.056),
      lAnkle: makeJoint(0.042),
      rAnkle: makeJoint(0.042),
    }

    this.buildAnatomy()
    this.buildEquipment()
  }

  private getMuscleMat(id: MuscleId): THREE.MeshStandardMaterial {
    let mat = this.muscleMaterials.get(id)
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: 0xa8afb9,
        map: this.fiberMap,
        bumpMap: this.fiberBump,
        bumpScale: 0.016,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.52,
        metalness: 0.06,
      })
      this.muscleMaterials.set(id, mat)
    }
    return mat
  }

  private addMuscle(
    parent: THREE.Object3D,
    id: MuscleId,
    geo: THREE.BufferGeometry,
    pos: [number, number, number],
    scale: [number, number, number] = [1, 1, 1],
    rot: [number, number, number] = [0, 0, 0]
  ) {
    const mesh = new THREE.Mesh(geo, this.getMuscleMat(id))
    mesh.position.set(...pos)
    mesh.scale.set(...scale)
    mesh.rotation.set(...rot)
    mesh.castShadow = true
    parent.add(mesh)
    const arr = this.muscleMeshes.get(id) ?? []
    arr.push(mesh)
    this.muscleMeshes.set(id, arr)
    return mesh
  }

  private buildAnatomy() {
    // 1. PELVIS (Matte Black Compression Shorts) + GLUTES
    const pelvisCore = new THREE.Mesh(new THREE.SphereGeometry(0.144, 20, 16), this.shortsMat)
    pelvisCore.scale.set(1.24, 0.78, 0.88)
    pelvisCore.castShadow = true
    this.pelvisGroup.add(pelvisCore)

    // Sculpted bilateral Glutes on -Z (back of pelvis)
    const gluteGeo = new THREE.SphereGeometry(0.095, 18, 14)
    this.addMuscle(this.pelvisGroup, 'glutes', gluteGeo, [-0.075, -0.02, -0.065], [1.05, 1.0, 0.92])
    this.addMuscle(this.pelvisGroup, 'glutes', gluteGeo, [0.075, -0.02, -0.065], [1.05, 1.0, 0.92])
    this.root.add(this.pelvisGroup)

    // 2. TORSO (length ~0.46m from pelvis to upper chest)
    // Lower waist core
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.13, 0.24, 20), this.bodyMat)
    waist.position.set(0, -0.1, 0)
    waist.scale.set(1.05, 1, 0.76)
    waist.castShadow = true
    this.torsoGroup.add(waist)

    // Upper ribcage / chest core
    const ribcage = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.142, 0.26, 22), this.bodyMat)
    ribcage.position.set(0, 0.12, 0)
    ribcage.scale.set(1.08, 1, 0.72)
    ribcage.castShadow = true
    this.torsoGroup.add(ribcage)

    // Muscle overlays on Torso (+Z = Front, -Z = Back, +Y = Up)
    const pecGeo = new THREE.SphereGeometry(0.088, 18, 14)
    // Upper chest (clavicular shelf)
    this.addMuscle(this.torsoGroup, 'upper_chest', pecGeo, [-0.082, 0.20, 0.082], [1.08, 0.45, 0.56], [-0.25, 0.12, 0])
    this.addMuscle(this.torsoGroup, 'upper_chest', pecGeo, [0.082, 0.20, 0.082], [1.08, 0.45, 0.56], [-0.25, -0.12, 0])
    // Mid chest (sternal)
    this.addMuscle(this.torsoGroup, 'mid_chest', pecGeo, [-0.084, 0.135, 0.095], [1.1, 0.62, 0.58], [0, 0.15, 0])
    this.addMuscle(this.torsoGroup, 'mid_chest', pecGeo, [0.084, 0.135, 0.095], [1.1, 0.62, 0.58], [0, -0.15, 0])
    // Lower chest (costal)
    this.addMuscle(this.torsoGroup, 'lower_chest', pecGeo, [-0.078, 0.085, 0.09], [1.0, 0.36, 0.5], [0.2, 0.12, 0])
    this.addMuscle(this.torsoGroup, 'lower_chest', pecGeo, [0.078, 0.085, 0.09], [1.0, 0.36, 0.5], [0.2, -0.12, 0])

    // Abs (6-pack contoured front core)
    const abGeo = new THREE.CapsuleGeometry(0.055, 0.16, 8, 14)
    this.addMuscle(this.torsoGroup, 'abs', abGeo, [-0.042, -0.075, 0.082], [0.85, 1, 0.55])
    this.addMuscle(this.torsoGroup, 'abs', abGeo, [0.042, -0.075, 0.082], [0.85, 1, 0.55])

    // Obliques (side waist)
    const obGeo = new THREE.CapsuleGeometry(0.048, 0.14, 8, 12)
    this.addMuscle(this.torsoGroup, 'obliques', obGeo, [-0.125, -0.075, 0.025], [0.75, 1, 0.9])
    this.addMuscle(this.torsoGroup, 'obliques', obGeo, [0.125, -0.075, 0.025], [0.75, 1, 0.9])

    // Upper Traps (neck-to-shoulder slopes)
    const trapGeo = new THREE.SphereGeometry(0.08, 16, 12)
    this.addMuscle(this.torsoGroup, 'upper_traps', trapGeo, [-0.095, 0.255, -0.035], [1.15, 0.55, 0.72], [0, 0, -0.35])
    this.addMuscle(this.torsoGroup, 'upper_traps', trapGeo, [0.095, 0.255, -0.035], [1.15, 0.55, 0.72], [0, 0, 0.35])

    // Mid Traps & Rhomboids (center upper back)
    const midTrapGeo = new THREE.SphereGeometry(0.095, 16, 12)
    this.addMuscle(this.torsoGroup, 'mid_traps', midTrapGeo, [0, 0.155, -0.095], [1.18, 1.15, 0.52])

    // Upper Lats (V-taper wings high)
    const latGeo = new THREE.SphereGeometry(0.085, 16, 12)
    this.addMuscle(this.torsoGroup, 'lats_upper', latGeo, [-0.135, 0.11, -0.072], [0.88, 1.15, 0.65], [0, -0.25, 0.15])
    this.addMuscle(this.torsoGroup, 'lats_upper', latGeo, [0.135, 0.11, -0.072], [0.88, 1.15, 0.65], [0, 0.25, -0.15])

    // Lower Lats Sweep
    this.addMuscle(this.torsoGroup, 'lats_lower', latGeo, [-0.112, -0.015, -0.072], [0.75, 1.15, 0.6], [0, -0.2, 0.12])
    this.addMuscle(this.torsoGroup, 'lats_lower', latGeo, [0.112, -0.015, -0.072], [0.75, 1.15, 0.6], [0, 0.2, -0.12])

    // Lower Back (Erectors)
    const lbGeo = new THREE.CapsuleGeometry(0.042, 0.14, 8, 12)
    this.addMuscle(this.torsoGroup, 'lower_back', lbGeo, [-0.045, -0.105, -0.082], [1, 1, 0.68])
    this.addMuscle(this.torsoGroup, 'lower_back', lbGeo, [0.045, -0.105, -0.082], [1, 1, 0.68])

    // Deltoids (3 heads on each shoulder mounted to upper torso shoulder sockets)
    const deltGeo = new THREE.SphereGeometry(0.058, 16, 12)
    // Front delts
    this.addMuscle(this.torsoGroup, 'front_delts', deltGeo, [-0.215, 0.20, 0.042], [0.85, 1.05, 0.72])
    this.addMuscle(this.torsoGroup, 'front_delts', deltGeo, [0.215, 0.20, 0.042], [0.85, 1.05, 0.72])
    // Side delts
    this.addMuscle(this.torsoGroup, 'side_delts', deltGeo, [-0.238, 0.205, 0.0], [0.72, 1.12, 0.85])
    this.addMuscle(this.torsoGroup, 'side_delts', deltGeo, [0.238, 0.205, 0.0], [0.72, 1.12, 0.85])
    // Rear delts
    this.addMuscle(this.torsoGroup, 'rear_delts', deltGeo, [-0.215, 0.20, -0.045], [0.85, 1.05, 0.72])
    this.addMuscle(this.torsoGroup, 'rear_delts', deltGeo, [0.215, 0.20, -0.045], [0.85, 1.05, 0.72])

    this.root.add(this.torsoGroup)

    // 3. HEAD & NECK
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.1, 14), this.bodyMat)
    neck.position.set(0, -0.06, 0)
    this.headGroup.add(neck)

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 22, 18), this.jointMat)
    head.scale.set(0.92, 1.12, 1.0)
    head.position.set(0, 0.06, 0.01)
    head.castShadow = true
    this.headGroup.add(head)

    // Subtle visor/face line so facing direction is unmistakably clear from any 3D angle!
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.125, 0.026, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x1e2432, roughness: 0.3, metalness: 0.4 })
    )
    visor.position.set(0, 0.072, 0.095)
    this.headGroup.add(visor)
    this.root.add(this.headGroup)

    // 4. UPPER ARMS (length 0.30m, oriented from shoulder -> elbow along +Y, +Z = bicep front, -Z = tricep back)
    const buildUpperArm = (group: THREE.Group) => {
      const core = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.21, 8, 16), this.bodyMat)
      core.castShadow = true
      group.add(core)
      const bicepGeo = new THREE.SphereGeometry(0.044, 14, 12)
      this.addMuscle(group, 'biceps_long', bicepGeo, [0.012, 0, 0.032], [0.82, 1.85, 0.72])
      this.addMuscle(group, 'biceps_short', bicepGeo, [-0.012, 0, 0.032], [0.82, 1.8, 0.72])
      const triGeo = new THREE.SphereGeometry(0.045, 14, 12)
      this.addMuscle(group, 'triceps_long', triGeo, [-0.012, -0.01, -0.033], [0.85, 1.9, 0.74])
      this.addMuscle(group, 'triceps_lateral', triGeo, [0.018, 0.01, -0.03], [0.82, 1.75, 0.72])
      this.root.add(group)
    }
    buildUpperArm(this.lUpperArm)
    buildUpperArm(this.rUpperArm)

    // 5. FOREARMS (length 0.27m)
    const buildForearm = (group: THREE.Group) => {
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.043, 0.25, 14), this.bodyMat)
      core.castShadow = true
      group.add(core)
      const fGeo = new THREE.CapsuleGeometry(0.034, 0.14, 8, 12)
      this.addMuscle(group, 'forearms', fGeo, [0, -0.02, 0.012], [1.05, 1.0, 0.92])
      this.root.add(group)
    }
    buildForearm(this.lForearm)
    buildForearm(this.rForearm)

    // 6. THIGHS (length 0.44m, oriented hip -> knee along +Y, +Z = quads front, -Z = hamstrings back)
    const buildThigh = (group: THREE.Group, side: -1 | 1) => {
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.088, 0.41, 18), this.bodyMat)
      core.castShadow = true
      group.add(core)
      const quadGeo = new THREE.SphereGeometry(0.068, 16, 12)
      this.addMuscle(group, 'quads_outer', quadGeo, [side * 0.034, -0.01, 0.042], [0.85, 2.3, 0.78])
      this.addMuscle(group, 'quads_inner', quadGeo, [-side * 0.026, 0.035, 0.046], [0.8, 2.0, 0.78])
      const hamGeo = new THREE.SphereGeometry(0.068, 16, 12)
      this.addMuscle(group, 'hamstrings', hamGeo, [0, -0.01, -0.048], [1.02, 2.35, 0.75])
      this.root.add(group)
    }
    buildThigh(this.lThigh, -1)
    buildThigh(this.rThigh, 1)

    // 7. SHINS & CALVES (length 0.42m)
    const buildShin = (group: THREE.Group) => {
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.056, 0.39, 16), this.bodyMat)
      core.castShadow = true
      group.add(core)
      const calfGeo = new THREE.SphereGeometry(0.054, 16, 12)
      this.addMuscle(group, 'calves_back', calfGeo, [0, -0.055, -0.034], [0.95, 1.85, 0.85])
      this.root.add(group)
    }
    buildShin(this.lShin)
    buildShin(this.rShin)

    // 8. FEET / SHOES
    const footGeo = new THREE.BoxGeometry(0.095, 0.062, 0.22)
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x3a404d, roughness: 0.55, metalness: 0.12 })
    this.lFootMesh = new THREE.Mesh(footGeo, shoeMat)
    this.rFootMesh = new THREE.Mesh(footGeo, shoeMat)
    this.lFootMesh.castShadow = true
    this.rFootMesh.castShadow = true
    this.root.add(this.lFootMesh, this.rFootMesh)
  }

  private buildEquipment() {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xd4dbe6, roughness: 0.24, metalness: 0.85 })
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x262a34, roughness: 0.42, metalness: 0.35 })
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xff3b5c, roughness: 0.38, metalness: 0.2 })

    // Barbell
    const barShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.95, 14), steelMat)
    barShaft.rotation.z = Math.PI / 2
    barShaft.castShadow = true
    this.barbellGroup.add(barShaft)

    const makePlate = (x: number, r: number, w: number, mat: THREE.Material) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 24), mat)
      p.rotation.z = Math.PI / 2
      p.position.x = x
      p.castShadow = true
      return p
    }
    this.barbellPlateL = makePlate(-0.76, 0.21, 0.048, plateMat)
    this.barbellPlateR = makePlate(0.76, 0.21, 0.048, plateMat)
    this.barbellPlateL2 = makePlate(-0.82, 0.17, 0.036, ringMat)
    this.barbellPlateR2 = makePlate(0.82, 0.17, 0.036, ringMat)
    this.barbellGroup.add(this.barbellPlateL, this.barbellPlateR, this.barbellPlateL2, this.barbellPlateR2)
    this.barbellGroup.visible = false
    this.root.add(this.barbellGroup)

    // Dumbbells
    const buildDb = (g: THREE.Group) => {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 12), steelMat)
      handle.rotation.z = Math.PI / 2
      const headL = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.075, 6), plateMat)
      headL.rotation.z = Math.PI / 2
      headL.position.x = -0.105
      headL.castShadow = true
      const headR = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.075, 6), plateMat)
      headR.rotation.z = Math.PI / 2
      headR.position.x = 0.105
      headR.castShadow = true
      g.add(handle, headL, headR)
      g.visible = false
      this.root.add(g)
    }
    buildDb(this.dbLeft)
    buildDb(this.dbRight)

    // Ab Wheel
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.055, 22), plateMat)
    wheel.rotation.z = Math.PI / 2
    const wheelAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 12), steelMat)
    wheelAxle.rotation.z = Math.PI / 2
    this.abWheelGroup.add(wheel, wheelAxle)
    this.abWheelGroup.visible = false
    this.root.add(this.abWheelGroup)

    // Pool of 2 live cable lines & handle spheres
    for (let i = 0; i < 2; i++) {
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()])
      const mat = new THREE.LineBasicMaterial({ color: 0xcbd5e1 })
      const line = new THREE.Line(geo, mat)
      line.visible = false
      this.cableLines.push(line)
      this.root.add(line)

      const h = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), steelMat)
      h.visible = false
      this.handleSpheres.push(h)
      this.root.add(h)
    }
  }

  public setMuscleHighlights(impacts: MuscleImpact[], pulse: number) {
    const impactMap = new Map<MuscleId, MuscleImpact>()
    impacts.forEach((m) => {
      if (m.intensity === 'primary' || m.intensity === 'secondary') {
        impactMap.set(m.muscle, m)
      }
    })

    const glow = 0.45 + 0.55 * pulse

    this.muscleMaterials.forEach((mat, id) => {
      const imp = impactMap.get(id)
      if (!imp) {
        if (id === 'glutes') {
          mat.color.setHex(0x16181f)
          mat.emissive.setHex(0x000000)
          mat.emissiveIntensity = 0
        } else {
          mat.color.setHex(0xa8afb9)
          mat.emissive.setHex(0x000000)
          mat.emissiveIntensity = 0
        }
      } else if (imp.intensity === 'primary') {
        mat.color.setHex(0xe04a3d)
        mat.emissive.setHex(0xb82c20)
        mat.emissiveIntensity = 0.42 * glow
      } else {
        mat.color.setHex(0xc46b4b)
        mat.emissive.setHex(0x8c3c24)
        mat.emissiveIntensity = 0.24 * glow
      }
    })
  }

  public applyPose(pose: HumanPose) {
    const pelvis = new THREE.Vector3(pose.pelvis.x, pose.pelvis.y, pose.pelvis.z)
    const chest = new THREE.Vector3(pose.chest.x, pose.chest.y, pose.chest.z)
    const forward = new THREE.Vector3(pose.torsoForward.x, pose.torsoForward.y, pose.torsoForward.z).normalize()

    // 1. Torso & Pelvis orientation
    orientSegment(this.torsoGroup, pelvis, chest, forward)

    // Compute torso basis vectors so shoulders & hips sit accurately in 3D space!
    const torsoUp = new THREE.Vector3().subVectors(chest, pelvis).normalize()
    const torsoRight = new THREE.Vector3().crossVectors(torsoUp, forward).normalize()
    // Ensure right is truly anatomical right (+X when standing facing +Z)
    // Wait: (0,1,0) x (0,0,1) = (1,0,0) = +X! That's anatomical LEFT in viewer coords, let's be consistent:
    // +X = Right side of screen (person's Left if facing +Z), -X = Left side of screen.
    // Let's keep left = -torsoRight, right = +torsoRight consistently!
    const torsoFwd = new THREE.Vector3().crossVectors(torsoRight, torsoUp).normalize()

    this.pelvisGroup.position.copy(pelvis)
    this.pelvisGroup.quaternion.copy(this.torsoGroup.quaternion)

    // Head sits above chest along torsoUp
    const headPos = chest.clone().addScaledVector(torsoUp, 0.22)
    if (pose.headOffset) {
      headPos.add(new THREE.Vector3(pose.headOffset.x, pose.headOffset.y, pose.headOffset.z))
    }
    this.headGroup.position.copy(headPos)
    this.headGroup.quaternion.copy(this.torsoGroup.quaternion)

    // Shoulder & Hip sockets in world space
    const shoulderBase = pelvis.clone().lerp(chest, 0.92)
    const lShoulder = shoulderBase.clone().addScaledVector(torsoRight, -0.21)
    const rShoulder = shoulderBase.clone().addScaledVector(torsoRight, 0.21)

    const lHip = pelvis.clone().addScaledVector(torsoRight, -0.105).addScaledVector(torsoUp, -0.04)
    const rHip = pelvis.clone().addScaledVector(torsoRight, 0.105).addScaledVector(torsoUp, -0.04)

    // 2. Arms IK
    const lHand = new THREE.Vector3(pose.lHand.x, pose.lHand.y, pose.lHand.z)
    const rHand = new THREE.Vector3(pose.rHand.x, pose.rHand.y, pose.rHand.z)
    const lElHint = new THREE.Vector3(pose.lElbowHint.x, pose.lElbowHint.y, pose.lElbowHint.z)
    const rElHint = new THREE.Vector3(pose.rElbowHint.x, pose.rElbowHint.y, pose.rElbowHint.z)

    const lElbow = solveIK3D(lShoulder, lHand, 0.30, 0.27, lElHint)
    const rElbow = solveIK3D(rShoulder, rHand, 0.30, 0.27, rElHint)

    // Orient upper arms so +Z faces bicep front (roughly toward hand flex / torsoFwd)
    const lArmFwd = new THREE.Vector3().subVectors(lHand, lElbow).normalize().add(torsoFwd).normalize()
    const rArmFwd = new THREE.Vector3().subVectors(rHand, rElbow).normalize().add(torsoFwd).normalize()
    orientSegment(this.lUpperArm, lShoulder, lElbow, lArmFwd)
    orientSegment(this.rUpperArm, rShoulder, rElbow, rArmFwd)
    orientSegment(this.lForearm, lElbow, lHand, torsoFwd)
    orientSegment(this.rForearm, rElbow, rHand, torsoFwd)

    // 3. Legs IK
    const lFoot = new THREE.Vector3(pose.lFoot.x, pose.lFoot.y, pose.lFoot.z)
    const rFoot = new THREE.Vector3(pose.rFoot.x, pose.rFoot.y, pose.rFoot.z)
    const lKnHint = new THREE.Vector3(pose.lKneeHint.x, pose.lKneeHint.y, pose.lKneeHint.z)
    const rKnHint = new THREE.Vector3(pose.rKneeHint.x, pose.rKneeHint.y, pose.rKneeHint.z)

    const lKnee = solveIK3D(lHip, lFoot, 0.44, 0.42, lKnHint)
    const rKnee = solveIK3D(rHip, rFoot, 0.44, 0.42, rKnHint)

    // Knee forward vector = direction from hip-ankle line toward knee
    const lLegFwd = new THREE.Vector3().subVectors(lKnHint, lHip).normalize()
    const rLegFwd = new THREE.Vector3().subVectors(rKnHint, rHip).normalize()
    orientSegment(this.lThigh, lHip, lKnee, lLegFwd)
    orientSegment(this.rThigh, rHip, rKnee, rLegFwd)
    orientSegment(this.lShin, lKnee, lFoot, lLegFwd)
    orientSegment(this.rShin, rKnee, rFoot, rLegFwd)

    // Feet placement
    this.lFootMesh.position.copy(lFoot).add(new THREE.Vector3(0, -0.02, 0.045))
    this.rFootMesh.position.copy(rFoot).add(new THREE.Vector3(0, -0.02, 0.045))

    // Update Joint Spheres
    this.jointSpheres.lShoulder.position.copy(lShoulder)
    this.jointSpheres.rShoulder.position.copy(rShoulder)
    this.jointSpheres.lElbow.position.copy(lElbow)
    this.jointSpheres.rElbow.position.copy(rElbow)
    this.jointSpheres.lWrist.position.copy(lHand)
    this.jointSpheres.rWrist.position.copy(rHand)
    this.jointSpheres.lKnee.position.copy(lKnee)
    this.jointSpheres.rKnee.position.copy(rKnee)
    this.jointSpheres.lAnkle.position.copy(lFoot)
    this.jointSpheres.rAnkle.position.copy(rFoot)

    // 4. Equipment Placement
    if (pose.barbell) {
      this.barbellGroup.visible = true
      const a = new THREE.Vector3(pose.barbell.a.x, pose.barbell.a.y, pose.barbell.a.z)
      const b = new THREE.Vector3(pose.barbell.b.x, pose.barbell.b.y, pose.barbell.b.z)
      this.barbellGroup.position.addVectors(a, b).multiplyScalar(0.5)
      const axis = new THREE.Vector3().subVectors(b, a).normalize()
      this.barbellGroup.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), axis)
      const scale = (pose.barbell.plateRadius ?? 0.21) / 0.21
      this.barbellPlateL.scale.set(scale, 1, scale)
      this.barbellPlateR.scale.set(scale, 1, scale)
      this.barbellPlateL2.scale.set(scale, 1, scale)
      this.barbellPlateR2.scale.set(scale, 1, scale)
    } else {
      this.barbellGroup.visible = false
    }

    if (pose.dumbbells?.left) {
      this.dbLeft.visible = true
      this.dbLeft.position.set(pose.dumbbells.left.pos.x, pose.dumbbells.left.pos.y, pose.dumbbells.left.pos.z)
      const d = pose.dumbbells.left.dir
        ? new THREE.Vector3(pose.dumbbells.left.dir.x, pose.dumbbells.left.dir.y, pose.dumbbells.left.dir.z).normalize()
        : new THREE.Vector3(1, 0, 0)
      this.dbLeft.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d)
    } else {
      this.dbLeft.visible = false
    }

    if (pose.dumbbells?.right) {
      this.dbRight.visible = true
      this.dbRight.position.set(pose.dumbbells.right.pos.x, pose.dumbbells.right.pos.y, pose.dumbbells.right.pos.z)
      const d = pose.dumbbells.right.dir
        ? new THREE.Vector3(pose.dumbbells.right.dir.x, pose.dumbbells.right.dir.y, pose.dumbbells.right.dir.z).normalize()
        : new THREE.Vector3(1, 0, 0)
      this.dbRight.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d)
    } else {
      this.dbRight.visible = false
    }

    if (pose.abWheel) {
      this.abWheelGroup.visible = true
      this.abWheelGroup.position.set(pose.abWheel.x, pose.abWheel.y, pose.abWheel.z)
    } else {
      this.abWheelGroup.visible = false
    }

    // Dynamic cables & handles
    this.cableLines.forEach((line, i) => {
      const c = pose.cables?.[i]
      if (c) {
        line.visible = true
        const posAttr = line.geometry.getAttribute('position') as THREE.BufferAttribute
        posAttr.setXYZ(0, c.from.x, c.from.y, c.from.z)
        posAttr.setXYZ(1, c.to.x, c.to.y, c.to.z)
        posAttr.needsUpdate = true
      } else {
        line.visible = false
      }
    })

    this.handleSpheres.forEach((h, i) => {
      const hp = pose.cableHandles?.[i]
      if (hp) {
        h.visible = true
        h.position.set(hp.x, hp.y, hp.z)
      } else {
        h.visible = false
      }
    })
  }
}
