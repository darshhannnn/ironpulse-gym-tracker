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
  torsoForward: Vec3
  headOffset?: Vec3
  lHand: Vec3
  rHand: Vec3
  lElbowHint: Vec3
  rElbowHint: Vec3
  lFoot: Vec3
  rFoot: Vec3
  lKneeHint: Vec3
  rKneeHint: Vec3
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

/** High-detail 512x512 procedural anatomical muscle-fiber striation + bump map */
function createEcorcheTextures(): { fiberMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512
  const diffCanvas = document.createElement('canvas')
  diffCanvas.width = size
  diffCanvas.height = size
  const dCtx = diffCanvas.getContext('2d')!

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = size
  bumpCanvas.height = size
  const bCtx = bumpCanvas.getContext('2d')!

  dCtx.fillStyle = '#c5cad4'
  dCtx.fillRect(0, 0, size, size)
  bCtx.fillStyle = '#808080'
  bCtx.fillRect(0, 0, size, size)

  // Multi-frequency organic muscle fiber bundles (deep grooves + highlighted muscle strands)
  for (let x = 0; x < size; x += 2) {
    const bundle = Math.sin(x * 0.14) * 34
    const fine = Math.sin(x * 0.68) * 24 + Math.cos(x * 1.35) * 14
    const shade = Math.max(75, Math.min(242, Math.round(176 + bundle + fine)))
    const bump = Math.max(30, Math.min(245, Math.round(128 + bundle * 1.4 + fine * 1.6)))

    dCtx.strokeStyle = `rgb(${shade}, ${shade}, ${Math.min(255, shade + 4)})`
    dCtx.lineWidth = 2
    dCtx.beginPath()
    dCtx.moveTo(x, 0)
    dCtx.bezierCurveTo(x + 3, size * 0.32, x - 3, size * 0.68, x, size)
    dCtx.stroke()

    bCtx.strokeStyle = `rgb(${bump}, ${bump}, ${bump})`
    bCtx.lineWidth = 2
    bCtx.beginPath()
    bCtx.moveTo(x, 0)
    bCtx.bezierCurveTo(x + 3, size * 0.32, x - 3, size * 0.68, x, size)
    bCtx.stroke()
  }

  // Silvery-white feathered tendon/aponeurosis insertion bands at ends
  const topTendon = dCtx.createLinearGradient(0, 0, 0, size * 0.18)
  topTendon.addColorStop(0, 'rgba(242, 245, 250, 0.85)')
  topTendon.addColorStop(0.6, 'rgba(232, 236, 244, 0.35)')
  topTendon.addColorStop(1, 'rgba(232, 236, 244, 0)')
  dCtx.fillStyle = topTendon
  dCtx.fillRect(0, 0, size, size * 0.18)

  const botTendon = dCtx.createLinearGradient(0, size * 0.82, 0, size)
  botTendon.addColorStop(0, 'rgba(232, 236, 244, 0)')
  botTendon.addColorStop(0.4, 'rgba(232, 236, 244, 0.35)')
  botTendon.addColorStop(1, 'rgba(242, 245, 250, 0.85)')
  dCtx.fillStyle = botTendon
  dCtx.fillRect(0, size * 0.82, size, size * 0.18)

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
  private lFootGroup = new THREE.Group()
  private rFootGroup = new THREE.Group()
  private lHandGroup = new THREE.Group()
  private rHandGroup = new THREE.Group()

  private jointSpheres: {
    lShoulder: THREE.Mesh
    rShoulder: THREE.Mesh
    lElbow: THREE.Mesh
    rElbow: THREE.Mesh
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
  private tendonMat: THREE.MeshStandardMaterial
  private shortsMat: THREE.MeshStandardMaterial
  private fiberMap: THREE.CanvasTexture
  private fiberBump: THREE.CanvasTexture

  constructor() {
    const { fiberMap, bumpMap } = createEcorcheTextures()
    this.fiberMap = fiberMap
    this.fiberBump = bumpMap

    this.bodyMat = new THREE.MeshStandardMaterial({
      color: 0x9da5b3,
      map: this.fiberMap,
      bumpMap: this.fiberBump,
      bumpScale: 0.018,
      roughness: 0.5,
      metalness: 0.08,
    })

    // Silvery-white fascia / tendon material (linea alba, thoracolumbar fascia, patella, Achilles)
    this.tendonMat = new THREE.MeshStandardMaterial({
      color: 0xd4dae4,
      roughness: 0.42,
      metalness: 0.1,
    })

    // Matte black athletic compression shorts
    this.shortsMat = new THREE.MeshStandardMaterial({
      color: 0x101218,
      roughness: 0.88,
      metalness: 0.04,
    })

    const makeJoint = (r: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), mat)
      m.castShadow = true
      this.root.add(m)
      return m
    }

    this.jointSpheres = {
      lShoulder: makeJoint(0.06, this.bodyMat),
      rShoulder: makeJoint(0.06, this.bodyMat),
      lElbow: makeJoint(0.041, this.tendonMat),
      rElbow: makeJoint(0.041, this.tendonMat),
      lKnee: makeJoint(0.052, this.tendonMat),
      rKnee: makeJoint(0.052, this.tendonMat),
      lAnkle: makeJoint(0.039, this.tendonMat),
      rAnkle: makeJoint(0.039, this.tendonMat),
    }

    this.buildAnatomy()
    this.buildEquipment()
  }

  private getMuscleMat(id: MuscleId): THREE.MeshStandardMaterial {
    let mat = this.muscleMaterials.get(id)
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: 0xa4acb9,
        map: this.fiberMap,
        bumpMap: this.fiberBump,
        bumpScale: 0.022,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.46,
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
    // 1. PELVIS (Matte Black Compression Shorts) + Sculpted Glutes
    const pelvisBrief = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.148, 0.18, 22), this.shortsMat)
    pelvisBrief.scale.set(1.06, 1, 0.78)
    pelvisBrief.position.set(0, -0.02, 0)
    pelvisBrief.castShadow = true
    this.pelvisGroup.add(pelvisBrief)

    const waistband = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.155, 0.035, 22), this.shortsMat)
    waistband.scale.set(1.04, 1, 0.77)
    waistband.position.set(0, 0.075, 0)
    this.pelvisGroup.add(waistband)

    const gluteGeo = new THREE.SphereGeometry(0.098, 18, 14)
    this.addMuscle(this.pelvisGroup, 'glutes', gluteGeo, [-0.075, -0.02, -0.068], [1.04, 1.05, 0.92])
    this.addMuscle(this.pelvisGroup, 'glutes', gluteGeo, [0.075, -0.02, -0.068], [1.04, 1.05, 0.92])
    this.root.add(this.pelvisGroup)

    // 2. TORSO (V-taper ribcage + tapered waist + white sternum & spinal fascia)
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.132, 0.24, 22), this.bodyMat)
    waist.position.set(0, -0.1, 0)
    waist.scale.set(1.04, 1, 0.75)
    waist.castShadow = true
    this.torsoGroup.add(waist)

    const ribcage = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.142, 0.27, 24), this.bodyMat)
    ribcage.position.set(0, 0.125, 0)
    ribcage.scale.set(1.08, 1, 0.72)
    ribcage.castShadow = true
    this.torsoGroup.add(ribcage)

    // Center white sternum & linea alba fascia strip (iconic écorché detail!)
    const lineaAlba = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.32, 6, 10), this.tendonMat)
    lineaAlba.position.set(0, 0.02, 0.106)
    this.torsoGroup.add(lineaAlba)

    // Center white spinal thoracolumbar fascia diamond on back (matches Image 1 Back render!)
    const spinalFascia = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.052, 0.34, 12), this.tendonMat)
    spinalFascia.scale.set(1, 1, 0.35)
    spinalFascia.position.set(0, 0.04, -0.096)
    this.torsoGroup.add(spinalFascia)

    // Collarbone / clavicles
    const clavL = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.14, 6, 10), this.tendonMat)
    clavL.rotation.z = Math.PI / 2 - 0.1
    clavL.position.set(-0.09, 0.245, 0.065)
    const clavR = clavL.clone()
    clavR.rotation.z = -(Math.PI / 2 - 0.1)
    clavR.position.x = 0.09
    this.torsoGroup.add(clavL, clavR)

    // Pectoralis Major (sculpted clavicular, sternal, costal divisions)
    const pecGeo = new THREE.SphereGeometry(0.092, 20, 16)
    this.addMuscle(this.torsoGroup, 'upper_chest', pecGeo, [-0.086, 0.205, 0.086], [1.14, 0.44, 0.56], [-0.22, 0.14, 0.06])
    this.addMuscle(this.torsoGroup, 'upper_chest', pecGeo, [0.086, 0.205, 0.086], [1.14, 0.44, 0.56], [-0.22, -0.14, -0.06])

    this.addMuscle(this.torsoGroup, 'mid_chest', pecGeo, [-0.088, 0.14, 0.098], [1.16, 0.62, 0.58], [0, 0.16, 0])
    this.addMuscle(this.torsoGroup, 'mid_chest', pecGeo, [0.088, 0.14, 0.098], [1.16, 0.62, 0.58], [0, -0.16, 0])

    this.addMuscle(this.torsoGroup, 'lower_chest', pecGeo, [-0.082, 0.088, 0.092], [1.06, 0.35, 0.5], [0.22, 0.14, 0])
    this.addMuscle(this.torsoGroup, 'lower_chest', pecGeo, [0.082, 0.088, 0.092], [1.06, 0.35, 0.5], [0.22, -0.14, 0])

    // Sculpted 6-Pack Rectus Abdominis (6 individual contoured abdominal blocks!)
    const abBlockGeo = new THREE.SphereGeometry(0.044, 14, 12)
    ;[0.02, -0.055, -0.13].forEach((y, row) => {
      const s = row === 2 ? 0.92 : 1.0
      this.addMuscle(this.torsoGroup, 'abs', abBlockGeo, [-0.044, y, 0.092], [0.95 * s, 0.78, 0.48])
      this.addMuscle(this.torsoGroup, 'abs', abBlockGeo, [0.044, y, 0.092], [0.95 * s, 0.78, 0.48])
    })

    // Obliques & Serratus Ribs
    const obGeo = new THREE.CapsuleGeometry(0.046, 0.14, 8, 12)
    this.addMuscle(this.torsoGroup, 'obliques', obGeo, [-0.128, -0.07, 0.032], [0.78, 1.02, 0.85], [0, 0, -0.08])
    this.addMuscle(this.torsoGroup, 'obliques', obGeo, [0.128, -0.07, 0.032], [0.78, 1.02, 0.85], [0, 0, 0.08])

    // Upper Traps (sloped athletic neck-to-shoulder wedges)
    const trapGeo = new THREE.SphereGeometry(0.084, 16, 12)
    this.addMuscle(this.torsoGroup, 'upper_traps', trapGeo, [-0.1, 0.258, -0.035], [1.2, 0.58, 0.74], [0, 0, -0.34])
    this.addMuscle(this.torsoGroup, 'upper_traps', trapGeo, [0.1, 0.258, -0.035], [1.2, 0.58, 0.74], [0, 0, 0.34])

    // Mid Traps & Rhomboids (anatomical upper-back diamond)
    const midTrapGeo = new THREE.SphereGeometry(0.1, 16, 12)
    this.addMuscle(this.torsoGroup, 'mid_traps', midTrapGeo, [-0.052, 0.155, -0.094], [0.85, 1.18, 0.48])
    this.addMuscle(this.torsoGroup, 'mid_traps', midTrapGeo, [0.052, 0.155, -0.094], [0.85, 1.18, 0.48])

    // Upper & Lower Lats (V-taper wings)
    const latGeo = new THREE.SphereGeometry(0.092, 18, 14)
    this.addMuscle(this.torsoGroup, 'lats_upper', latGeo, [-0.142, 0.115, -0.072], [0.92, 1.2, 0.65], [0, -0.25, 0.16])
    this.addMuscle(this.torsoGroup, 'lats_upper', latGeo, [0.142, 0.115, -0.072], [0.92, 1.2, 0.65], [0, 0.25, -0.16])

    this.addMuscle(this.torsoGroup, 'lats_lower', latGeo, [-0.114, -0.015, -0.074], [0.78, 1.2, 0.58], [0, -0.2, 0.14])
    this.addMuscle(this.torsoGroup, 'lats_lower', latGeo, [0.114, -0.015, -0.074], [0.78, 1.2, 0.58], [0, 0.2, -0.14])

    // Lower Back (Erectors)
    const lbGeo = new THREE.CapsuleGeometry(0.044, 0.14, 8, 12)
    this.addMuscle(this.torsoGroup, 'lower_back', lbGeo, [-0.048, -0.105, -0.084], [1, 1, 0.68])
    this.addMuscle(this.torsoGroup, 'lower_back', lbGeo, [0.048, -0.105, -0.084], [1, 1, 0.68])

    // 3-Head Sculpted Deltoid Caps (Tear-drop shaped, wrapping seamlessly into arms)
    const deltGeo = new THREE.SphereGeometry(0.064, 18, 14)
    this.addMuscle(this.torsoGroup, 'front_delts', deltGeo, [-0.214, 0.20, 0.048], [0.88, 1.18, 0.72], [0.12, 0.2, 0.12])
    this.addMuscle(this.torsoGroup, 'front_delts', deltGeo, [0.214, 0.20, 0.048], [0.88, 1.18, 0.72], [0.12, -0.2, -0.12])

    this.addMuscle(this.torsoGroup, 'side_delts', deltGeo, [-0.242, 0.202, 0.0], [0.76, 1.26, 0.88], [0, 0, 0.1])
    this.addMuscle(this.torsoGroup, 'side_delts', deltGeo, [0.242, 0.202, 0.0], [0.76, 1.26, 0.88], [0, 0, -0.1])

    this.addMuscle(this.torsoGroup, 'rear_delts', deltGeo, [-0.214, 0.20, -0.048], [0.88, 1.18, 0.72], [-0.12, -0.2, 0.12])
    this.addMuscle(this.torsoGroup, 'rear_delts', deltGeo, [0.214, 0.20, -0.048], [0.88, 1.18, 0.72], [-0.12, 0.2, -0.12])

    this.root.add(this.torsoGroup)

    // 3. ANATOMICAL HEAD & NECK (Sternocleidomastoid V-muscles + sculpted jaw/brow/nose — zero robot visor!)
    const neckCore = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.11, 16), this.bodyMat)
    neckCore.position.set(0, -0.058, -0.008)
    this.headGroup.add(neckCore)

    // Sternocleidomastoid neck muscles forming anatomical V toward sternum
    const scmL = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.09, 6, 10), this.bodyMat)
    scmL.position.set(-0.032, -0.065, 0.022)
    scmL.rotation.set(0.28, 0, -0.34)
    const scmR = scmL.clone()
    scmR.position.x = 0.032
    scmR.rotation.z = 0.34
    this.headGroup.add(scmL, scmR)

    // Cranium + tapered jawline + subtle nose/brow ridge
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.098, 22, 18), this.bodyMat)
    cranium.scale.set(0.92, 1.05, 1.04)
    cranium.position.set(0, 0.07, -0.005)
    cranium.castShadow = true
    this.headGroup.add(cranium)

    const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.048, 0.085, 16), this.bodyMat)
    jaw.scale.set(0.95, 1, 1.08)
    jaw.position.set(0, 0.015, 0.025)
    this.headGroup.add(jaw)

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.042, 8), this.tendonMat)
    nose.rotation.x = Math.PI / 2 - 0.2
    nose.position.set(0, 0.048, 0.102)
    this.headGroup.add(nose)

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.075, 6, 10), this.bodyMat)
    brow.rotation.z = Math.PI / 2
    brow.position.set(0, 0.078, 0.088)
    this.headGroup.add(brow)

    this.root.add(this.headGroup)

    // 4. UPPER ARMS (Sculpted Bicep Peaks + Triceps Horseshoe)
    const buildUpperArm = (group: THREE.Group) => {
      const core = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.21, 8, 16), this.bodyMat)
      core.castShadow = true
      group.add(core)
      const bicepGeo = new THREE.SphereGeometry(0.046, 16, 12)
      this.addMuscle(group, 'biceps_long', bicepGeo, [0.014, 0, 0.034], [0.85, 1.9, 0.74])
      this.addMuscle(group, 'biceps_short', bicepGeo, [-0.014, 0, 0.034], [0.85, 1.85, 0.74])
      const triGeo = new THREE.SphereGeometry(0.048, 16, 12)
      this.addMuscle(group, 'triceps_long', triGeo, [-0.014, -0.01, -0.034], [0.88, 1.95, 0.76])
      this.addMuscle(group, 'triceps_lateral', triGeo, [0.02, 0.01, -0.032], [0.84, 1.8, 0.74])
      this.root.add(group)
    }
    buildUpperArm(this.lUpperArm)
    buildUpperArm(this.rUpperArm)

    // 5. FOREARMS + GRIPPING HANDS
    const buildForearm = (group: THREE.Group) => {
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.046, 0.25, 16), this.bodyMat)
      core.castShadow = true
      group.add(core)
      const fGeo = new THREE.CapsuleGeometry(0.036, 0.14, 8, 12)
      this.addMuscle(group, 'forearms', fGeo, [0, -0.03, 0.012], [1.08, 1.0, 0.94])
      // Pale wrist tendon cuff
      const wristCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.033, 0.045, 12), this.tendonMat)
      wristCuff.position.set(0, 0.11, 0)
      group.add(wristCuff)
      this.root.add(group)
    }
    buildForearm(this.lForearm)
    buildForearm(this.rForearm)

    const buildHand = (group: THREE.Group) => {
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 12), this.tendonMat)
      palm.scale.set(0.95, 1.15, 0.85)
      palm.castShadow = true
      group.add(palm)
      this.root.add(group)
    }
    buildHand(this.lHandGroup)
    buildHand(this.rHandGroup)

    // 6. THIGHS (Matte Black Compression Shorts Upper Sleeve + Sculpted Quads / VMO Teardrop + Hamstrings!)
    const buildThigh = (group: THREE.Group, side: -1 | 1) => {
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.092, 0.41, 18), this.bodyMat)
      core.castShadow = true
      group.add(core)

      // Compression shorts upper-thigh sleeve (oriented from hip at -Y toward knee at +Y)
      const shortLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.104, 0.19, 20), this.shortsMat)
      shortLeg.position.set(0, -0.125, 0)
      shortLeg.castShadow = true
      group.add(shortLeg)

      // Sculpted Quad Sweep (Vastus Lateralis) & Inner VMO Teardrop + Rectus Femoris
      const quadGeo = new THREE.SphereGeometry(0.07, 16, 14)
      this.addMuscle(group, 'quads_outer', quadGeo, [side * 0.038, 0.02, 0.044], [0.85, 2.05, 0.78])
      this.addMuscle(group, 'quads_inner', quadGeo, [-side * 0.028, 0.075, 0.048], [0.82, 1.65, 0.8])
      // Hamstrings back
      const hamGeo = new THREE.SphereGeometry(0.07, 16, 14)
      this.addMuscle(group, 'hamstrings', hamGeo, [0, 0.025, -0.05], [1.02, 2.1, 0.76])

      // Pale quadriceps tendon above knee
      const kneeTendon = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.06, 6, 10), this.tendonMat)
      kneeTendon.position.set(0, 0.17, 0.055)
      group.add(kneeTendon)
      this.root.add(group)
    }
    buildThigh(this.lThigh, -1)
    buildThigh(this.rThigh, 1)

    // 7. SHINS & TWO-HEADED DIAMOND CALVES + ACHILLES TENDON
    const buildShin = (group: THREE.Group) => {
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.056, 0.39, 16), this.bodyMat)
      core.castShadow = true
      group.add(core)
      const calfGeo = new THREE.SphereGeometry(0.046, 16, 12)
      // Medial & Lateral Gastrocnemius heads
      this.addMuscle(group, 'calves_back', calfGeo, [-0.02, -0.065, -0.038], [0.76, 1.75, 0.84])
      this.addMuscle(group, 'calves_back', calfGeo, [0.02, -0.075, -0.038], [0.76, 1.65, 0.84])
      // Crisp white Achilles tendon running to heel
      const achilles = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.13, 6, 10), this.tendonMat)
      achilles.position.set(0, 0.11, -0.038)
      group.add(achilles)
      this.root.add(group)
    }
    buildShin(this.lShin)
    buildShin(this.rShin)

    // 8. ANATOMICAL FEET (Matching ecorche bare/wrapped athletic foot silhouette)
    const buildFoot = (group: THREE.Group) => {
      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.14, 8, 12), this.tendonMat)
      foot.rotation.x = Math.PI / 2
      foot.scale.set(1.25, 1, 0.68)
      foot.position.set(0, -0.02, 0.055)
      foot.castShadow = true
      group.add(foot)
      this.root.add(group)
    }
    buildFoot(this.lFootGroup)
    buildFoot(this.rFootGroup)
  }

  private buildEquipment() {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xd4dbe6, roughness: 0.24, metalness: 0.85 })
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.42, metalness: 0.35 })
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xe04a3d, roughness: 0.38, metalness: 0.2 })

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

    const buildDb = (g: THREE.Group) => {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 12), steelMat)
      handle.rotation.z = Math.PI / 2
      const headL = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.075, 6), plateMat)
      headL.rotation.z = Math.PI / 2
      headL.position.x = -0.105
      headL.castShadow = true
      const headR = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.075, 6), plateMat)
      headR.rotation.z = Math.PI / 2
      headR.position.x = 0.105
      headR.castShadow = true
      g.add(handle, headL, headR)
      g.visible = false
      this.root.add(g)
    }
    buildDb(this.dbLeft)
    buildDb(this.dbRight)

    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.055, 22), plateMat)
    wheel.rotation.z = Math.PI / 2
    const wheelAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 12), steelMat)
    wheelAxle.rotation.z = Math.PI / 2
    this.abWheelGroup.add(wheel, wheelAxle)
    this.abWheelGroup.visible = false
    this.root.add(this.abWheelGroup)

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

    const glow = 0.5 + 0.5 * pulse

    this.muscleMaterials.forEach((mat, id) => {
      const imp = impactMap.get(id)
      if (!imp) {
        if (id === 'glutes') {
          mat.color.setHex(0x13151c)
          mat.emissive.setHex(0x000000)
          mat.emissiveIntensity = 0
        } else {
          mat.color.setHex(0xa4acb9)
          mat.emissive.setHex(0x000000)
          mat.emissiveIntensity = 0
        }
      } else if (imp.intensity === 'primary') {
        mat.color.setHex(0xe04a3d)
        mat.emissive.setHex(0xb82c20)
        mat.emissiveIntensity = 0.44 * glow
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

    orientSegment(this.torsoGroup, pelvis, chest, forward)

    const torsoUp = new THREE.Vector3().subVectors(chest, pelvis).normalize()
    const torsoRight = new THREE.Vector3().crossVectors(torsoUp, forward).normalize()
    const torsoFwd = new THREE.Vector3().crossVectors(torsoRight, torsoUp).normalize()

    this.pelvisGroup.position.copy(pelvis)
    this.pelvisGroup.quaternion.copy(this.torsoGroup.quaternion)

    const headPos = chest.clone().addScaledVector(torsoUp, 0.22)
    if (pose.headOffset) {
      headPos.add(new THREE.Vector3(pose.headOffset.x, pose.headOffset.y, pose.headOffset.z))
    }
    this.headGroup.position.copy(headPos)
    this.headGroup.quaternion.copy(this.torsoGroup.quaternion)

    const shoulderBase = pelvis.clone().lerp(chest, 0.92)
    const lShoulder = shoulderBase.clone().addScaledVector(torsoRight, -0.215)
    const rShoulder = shoulderBase.clone().addScaledVector(torsoRight, 0.215)

    const lHip = pelvis.clone().addScaledVector(torsoRight, -0.105).addScaledVector(torsoUp, -0.04)
    const rHip = pelvis.clone().addScaledVector(torsoRight, 0.105).addScaledVector(torsoUp, -0.04)

    // Arms IK
    const lHand = new THREE.Vector3(pose.lHand.x, pose.lHand.y, pose.lHand.z)
    const rHand = new THREE.Vector3(pose.rHand.x, pose.rHand.y, pose.rHand.z)
    const lElHint = new THREE.Vector3(pose.lElbowHint.x, pose.lElbowHint.y, pose.lElbowHint.z)
    const rElHint = new THREE.Vector3(pose.rElbowHint.x, pose.rElbowHint.y, pose.rElbowHint.z)

    const lElbow = solveIK3D(lShoulder, lHand, 0.30, 0.27, lElHint)
    const rElbow = solveIK3D(rShoulder, rHand, 0.30, 0.27, rElHint)

    const lArmFwd = new THREE.Vector3().subVectors(lHand, lElbow).normalize().add(torsoFwd).normalize()
    const rArmFwd = new THREE.Vector3().subVectors(rHand, rElbow).normalize().add(torsoFwd).normalize()
    orientSegment(this.lUpperArm, lShoulder, lElbow, lArmFwd)
    orientSegment(this.rUpperArm, rShoulder, rElbow, rArmFwd)
    orientSegment(this.lForearm, lElbow, lHand, torsoFwd)
    orientSegment(this.rForearm, rElbow, rHand, torsoFwd)

    this.lHandGroup.position.copy(lHand)
    this.rHandGroup.position.copy(rHand)

    // Legs IK
    const lFoot = new THREE.Vector3(pose.lFoot.x, pose.lFoot.y, pose.lFoot.z)
    const rFoot = new THREE.Vector3(pose.rFoot.x, pose.rFoot.y, pose.rFoot.z)
    const lKnHint = new THREE.Vector3(pose.lKneeHint.x, pose.lKneeHint.y, pose.lKneeHint.z)
    const rKnHint = new THREE.Vector3(pose.rKneeHint.x, pose.rKneeHint.y, pose.rKneeHint.z)

    const lKnee = solveIK3D(lHip, lFoot, 0.44, 0.42, lKnHint)
    const rKnee = solveIK3D(rHip, rFoot, 0.44, 0.42, rKnHint)

    const lLegFwd = new THREE.Vector3().subVectors(lKnHint, lHip).normalize()
    const rLegFwd = new THREE.Vector3().subVectors(rKnHint, rHip).normalize()
    orientSegment(this.lThigh, lHip, lKnee, lLegFwd)
    orientSegment(this.rThigh, rHip, rKnee, rLegFwd)
    orientSegment(this.lShin, lKnee, lFoot, lLegFwd)
    orientSegment(this.rShin, rKnee, rFoot, rLegFwd)

    this.lFootGroup.position.copy(lFoot)
    this.rFootGroup.position.copy(rFoot)

    this.jointSpheres.lShoulder.position.copy(lShoulder)
    this.jointSpheres.rShoulder.position.copy(rShoulder)
    this.jointSpheres.lElbow.position.copy(lElbow)
    this.jointSpheres.rElbow.position.copy(rElbow)
    this.jointSpheres.lKnee.position.copy(lKnee)
    this.jointSpheres.rKnee.position.copy(rKnee)
    this.jointSpheres.lAnkle.position.copy(lFoot)
    this.jointSpheres.rAnkle.position.copy(rFoot)

    // Equipment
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
