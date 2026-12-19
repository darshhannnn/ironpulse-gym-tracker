import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MuscleId, MuscleImpact } from '../types/workout'
import { HumanPose, solveIK3D } from './humanRig'

interface MuscleRegionSpec {
  id: MuscleId
  // Smooth anatomical distance test in bind-pose standing coordinates (height ~1.83m, facing +Z, arms along +/-X)
  weight: (x: number, y: number, z: number) => number
}

function smoothGaussian(dx: number, dy: number, dz: number, rx: number, ry: number, rz: number): number {
  const d2 = (dx / rx) ** 2 + (dy / ry) ** 2 + (dz / rz) ** 2
  return d2 > 2.6 ? 0 : Math.exp(-d2 * 1.35)
}

function bilateral(
  x: number,
  y: number,
  z: number,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number
): number {
  return Math.max(
    smoothGaussian(Math.abs(x) - cx, y - cy, z - cz, rx, ry, rz),
    0
  )
}

const MUSCLE_REGIONS: MuscleRegionSpec[] = [
  // Chest (front torso z > 0.02, calibrated to m2m_human.glb height 1.83m)
  { id: 'upper_chest', weight: (x, y, z) => (z < 0.02 ? 0 : bilateral(x, y, z, 0.08, 1.41, 0.11, 0.115, 0.068, 0.10)) },
  { id: 'mid_chest', weight: (x, y, z) => (z < 0.02 ? 0 : bilateral(x, y, z, 0.085, 1.33, 0.12, 0.125, 0.08, 0.105)) },
  { id: 'lower_chest', weight: (x, y, z) => (z < 0.02 ? 0 : bilateral(x, y, z, 0.08, 1.26, 0.11, 0.11, 0.055, 0.095)) },

  // Shoulders (deltoids at |x| ~ 0.18..0.28, y ~ 1.40..1.52)
  { id: 'front_delts', weight: (x, y, z) => (z < -0.02 ? 0 : bilateral(x, y, z, 0.21, 1.44, 0.065, 0.09, 0.085, 0.085)) },
  { id: 'side_delts', weight: (x, y, z) => bilateral(x, y, z, 0.24, 1.45, 0.0, 0.095, 0.085, 0.085) },
  { id: 'rear_delts', weight: (x, y, z) => (z > 0.02 ? 0 : bilateral(x, y, z, 0.21, 1.44, -0.065, 0.09, 0.085, 0.085)) },

  // Arms in T-pose: upper arm |x| ~ 0.27..0.55, y ~ 1.40..1.52; forearm |x| ~ 0.55..0.82
  { id: 'biceps_long', weight: (x, y, z) => (z < -0.02 ? 0 : bilateral(x, y, z, 0.40, 1.45, 0.05, 0.14, 0.08, 0.08)) },
  { id: 'biceps_short', weight: (x, y, z) => (z < -0.02 ? 0 : bilateral(x, y, z, 0.38, 1.43, 0.05, 0.14, 0.08, 0.08)) },
  { id: 'triceps_long', weight: (x, y, z) => (z > 0.02 ? 0 : bilateral(x, y, z, 0.39, 1.43, -0.055, 0.14, 0.085, 0.08)) },
  { id: 'triceps_lateral', weight: (x, y, z) => (z > 0.02 ? 0 : bilateral(x, y, z, 0.41, 1.46, -0.05, 0.14, 0.08, 0.08)) },
  { id: 'forearms', weight: (x, y, z) => bilateral(x, y, z, 0.65, 1.45, 0.0, 0.15, 0.085, 0.085) },

  // Back (z < -0.01)
  { id: 'upper_traps', weight: (x, y, z) => bilateral(x, y, z, 0.085, 1.52, -0.035, 0.12, 0.08, 0.10) },
  { id: 'mid_traps', weight: (x, y, z) => (z > 0.01 ? 0 : smoothGaussian(x, y - 1.36, z + 0.09, 0.14, 0.13, 0.10)) },
  { id: 'lats_upper', weight: (x, y, z) => (z > 0.02 ? 0 : bilateral(x, y, z, 0.14, 1.30, -0.065, 0.10, 0.12, 0.105)) },
  { id: 'lats_lower', weight: (x, y, z) => (z > 0.02 ? 0 : bilateral(x, y, z, 0.115, 1.16, -0.065, 0.10, 0.125, 0.105)) },
  { id: 'lower_back', weight: (x, y, z) => (z > 0.01 ? 0 : smoothGaussian(x, y - 1.06, z + 0.08, 0.11, 0.12, 0.095)) },

  // Core (front torso y ~ 0.98..1.26)
  { id: 'abs', weight: (x, y, z) => (z < 0.01 ? 0 : smoothGaussian(x, y - 1.14, z - 0.10, 0.095, 0.155, 0.095)) },
  { id: 'obliques', weight: (x, y, z) => bilateral(x, y, z, 0.135, 1.12, 0.02, 0.075, 0.13, 0.10) },

  // Glutes & Legs
  { id: 'glutes', weight: (x, y, z) => (z > 0.01 ? 0 : bilateral(x, y, z, 0.085, 0.90, -0.095, 0.11, 0.115, 0.11)) },
  { id: 'quads_outer', weight: (x, y, z) => (z < -0.02 ? 0 : bilateral(x, y, z, 0.135, 0.65, 0.06, 0.09, 0.18, 0.105)) },
  { id: 'quads_inner', weight: (x, y, z) => (z < -0.02 ? 0 : bilateral(x, y, z, 0.07, 0.63, 0.07, 0.085, 0.17, 0.105)) },
  { id: 'hamstrings', weight: (x, y, z) => (z > 0.02 ? 0 : bilateral(x, y, z, 0.10, 0.66, -0.065, 0.10, 0.18, 0.105)) },
  { id: 'calves_back', weight: (x, y, z) => (z > 0.02 ? 0 : bilateral(x, y, z, 0.10, 0.30, -0.055, 0.085, 0.15, 0.095)) },
]

function createSubtleGrainBump(): THREE.CanvasTexture {
  const size = 256
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, size, size)
  for (let x = 0; x < size; x += 3) {
    const v = 120 + Math.round(Math.sin(x * 0.45) * 18)
    ctx.strokeStyle = `rgb(${v},${v},${v})`
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, size)
    ctx.stroke()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(4, 4)
  return tex
}

export class SkinnedHumanRig {
  public root = new THREE.Group()
  public ready = false

  private modelRoot: THREE.Object3D | null = null
  private skinnedMesh: THREE.SkinnedMesh | null = null
  private bones = new Map<string, THREE.Bone>()
  private restLocalQuats = new Map<string, THREE.Quaternion>()
  private pelvisRestWorldQuat = new THREE.Quaternion()
  private upperArmLen = 0.297
  private forearmLen = 0.28
  private thighLen = 0.407
  private shinLen = 0.433

  // Cached bind-pose vertex coordinates for instant muscle vertex-color painting
  private bindPositions: Float32Array | null = null
  private vertexColors: Float32Array | null = null
  private lastImpactKey = ''
  private pulseUniform = { value: 0.5 }

  // Glowing 3D trajectory path trails (left & right hand / bar / foot)
  private trailLeft!: THREE.Line
  private trailRight!: THREE.Line
  private trailPointsL: THREE.Vector3[] = []
  private trailPointsR: THREE.Vector3[] = []
  private readonly maxTrailPts = 28
  private lastRigKey = ''

  // Dynamic 3D equipment meshes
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

  constructor(onReady?: () => void) {
    this.buildEquipment()
    this.loadModel(onReady)
  }

  private loadModel(onReady?: () => void) {
    const loader = new GLTFLoader()
    loader.load(
      './models/m2m_human.glb',
      (gltf) => {
        const scene = gltf.scene
        this.modelRoot = scene
        this.root.add(scene)

        // Ensure world matrices reflect clean rest T-pose
        scene.updateMatrixWorld(true)

        // Index bones & capture rest quaternions
        scene.traverse((obj) => {
          if ((obj as THREE.Bone).isBone) {
            const b = obj as THREE.Bone
            this.bones.set(b.name, b)
            this.restLocalQuats.set(b.name, b.quaternion.clone())
          }
          if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
            this.skinnedMesh = obj as THREE.SkinnedMesh
          }
        })

        // Capture pelvis rest world orientation
        const pelvis = this.bones.get('pelvis')
        if (pelvis) {
          pelvis.getWorldQuaternion(this.pelvisRestWorldQuat)
        }

        // Measure exact real limb bone lengths from loaded skeleton
        const measureDist = (aName: string, bName: string, fallback: number) => {
          const a = this.bones.get(aName)
          const b = this.bones.get(bName)
          if (!a || !b) return fallback
          const pa = new THREE.Vector3()
          const pb = new THREE.Vector3()
          a.getWorldPosition(pa)
          b.getWorldPosition(pb)
          return pa.distanceTo(pb)
        }
        this.upperArmLen = measureDist('upperarm_l', 'lowerarm_l', 0.297)
        this.forearmLen = measureDist('lowerarm_l', 'hand_l', 0.28)
        this.thighLen = measureDist('thigh_l', 'calf_l', 0.407)
        this.shinLen = measureDist('calf_l', 'foot_l', 0.433)

        // Curl fingers slightly into a natural athletic grip
        this.curlFingers()

        // Configure natural studio material with smooth per-vertex anatomical muscle colors
        if (this.skinnedMesh) {
          this.skinnedMesh.castShadow = true
          this.skinnedMesh.receiveShadow = true
          this.skinnedMesh.frustumCulled = false

          const geom = this.skinnedMesh.geometry
          const posAttr = geom.getAttribute('position')
          const count = posAttr.count
          this.bindPositions = new Float32Array(count * 3)
          this.vertexColors = new Float32Array(count * 3)

          // Transform vertex positions into model standing world coordinates (Y-up, height ~1.83m)
          const meshWorld = this.skinnedMesh.matrixWorld
          const tmp = new THREE.Vector3()
          for (let i = 0; i < count; i++) {
            tmp.set(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i)).applyMatrix4(meshWorld)
            this.bindPositions[i * 3] = tmp.x
            this.bindPositions[i * 3 + 1] = tmp.y
            this.bindPositions[i * 3 + 2] = tmp.z
          }

          geom.setAttribute('color', new THREE.BufferAttribute(this.vertexColors, 3))

          const bump = createSubtleGrainBump()
          const mat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            vertexColors: true,
            bumpMap: bump,
            bumpScale: 0.006,
            roughness: 0.52,
            metalness: 0.08,
            envMapIntensity: 0.35,
            side: THREE.FrontSide,
          })

          // Vivid dynamic subsurface crimson muscle radiance + crisp cool Fresnel rim
          mat.onBeforeCompile = (shader) => {
            shader.uniforms.uPulse = this.pulseUniform
            shader.fragmentShader =
              'uniform float uPulse;\n' +
              shader.fragmentShader.replace(
                '#include <emissivemap_fragment>',
                `#include <emissivemap_fragment>
                float muscleHeat = clamp((vColor.r - vColor.b) * 1.6, 0.0, 1.0);
                vec3 heatColor = mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.14, 0.10), smoothstep(0.4, 0.85, muscleHeat));
                totalEmissiveRadiance += heatColor * muscleHeat * (0.48 + 0.92 * uPulse);
                float rimFactor = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.8);
                totalEmissiveRadiance += vec3(0.22, 0.34, 0.52) * rimFactor * 0.48;`
              )
          }

          this.skinnedMesh.material = mat

          this.paintVertexColors([], 0.5, true)
        }

        this.ready = true
        onReady?.()
      },
      undefined,
      (err) => {
        console.error('Failed to load human 3D model:', err)
      }
    )
  }

  private curlFingers() {
    const fingerPatterns = [/^index_0[123]_/, /^middle_0[123]_/, /^ring_0[123]_/, /^pinky_0[123]_/]
    this.bones.forEach((bone, name) => {
      if (fingerPatterns.some((re) => re.test(name))) {
        const rest = this.restLocalQuats.get(name)
        if (rest) {
          const sign = name.endsWith('_l') ? 1 : -1
          const curl = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), sign * 0.95)
          const next = rest.clone().multiply(curl)
          this.restLocalQuats.set(name, next)
          bone.quaternion.copy(next)
        }
      } else if (/^thumb_0[12]_/.test(name)) {
        const rest = this.restLocalQuats.get(name)
        if (rest) {
          const sign = name.endsWith('_l') ? -1 : 1
          const curl = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), sign * 0.55)
          const next = rest.clone().multiply(curl)
          this.restLocalQuats.set(name, next)
          bone.quaternion.copy(next)
        }
      }
    })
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
      const mat = new THREE.LineBasicMaterial({ color: 0xe2e8f0 })
      const line = new THREE.Line(geo, mat)
      line.visible = false
      this.cableLines.push(line)
      this.root.add(line)

      const h = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), steelMat)
      h.visible = false
      this.handleSpheres.push(h)
      this.root.add(h)
    }

    // Sleek glowing 3D motion-path trails
    const makeTrail = () => {
      const positions = new Float32Array(this.maxTrailPts * 3)
      const colors = new Float32Array(this.maxTrailPts * 3)
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
      geo.setDrawRange(0, 0)
      const mat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const line = new THREE.Line(geo, mat)
      line.frustumCulled = false
      this.root.add(line)
      return line
    }
    this.trailLeft = makeTrail()
    this.trailRight = makeTrail()
  }

  public resetTrails(rigKey: string) {
    if (this.lastRigKey === rigKey) return
    this.lastRigKey = rigKey
    this.trailPointsL = []
    this.trailPointsR = []
    this.trailLeft.geometry.setDrawRange(0, 0)
    this.trailRight.geometry.setDrawRange(0, 0)
  }

  private pushTrail(line: THREE.Line, buffer: THREE.Vector3[], pt: THREE.Vector3) {
    if (buffer.length > 0 && buffer[buffer.length - 1].distanceToSquared(pt) < 0.00015) {
      return
    }
    buffer.push(pt.clone())
    if (buffer.length > this.maxTrailPts) buffer.shift()

    const posAttr = line.geometry.getAttribute('position') as THREE.BufferAttribute
    const colAttr = line.geometry.getAttribute('color') as THREE.BufferAttribute
    const n = buffer.length
    for (let i = 0; i < n; i++) {
      const p = buffer[i]
      posAttr.setXYZ(i, p.x, p.y, p.z)
      const t = i / Math.max(1, n - 1) // 0 = old tail, 1 = bright leading head
      const fade = t * t
      colAttr.setXYZ(i, 1.0 * fade, 0.34 * fade, 0.28 * fade)
    }
    posAttr.needsUpdate = true
    colAttr.needsUpdate = true
    line.geometry.setDrawRange(0, n)
  }

  public setMuscleHighlights(impacts: MuscleImpact[], pulse: number) {
    this.pulseUniform.value = pulse
    const bucket = Math.round(pulse * 12)
    const key = impacts.map((m) => `${m.muscle}:${m.intensity}`).join('|') + '@' + bucket
    if (key === this.lastImpactKey) return
    this.lastImpactKey = key
    this.paintVertexColors(impacts, pulse, false)
  }

  private paintVertexColors(impacts: MuscleImpact[], pulse: number, force: boolean) {
    if (!this.skinnedMesh || !this.bindPositions || !this.vertexColors) return
    if (!force && !this.ready) return

    const active = impacts.filter((m) => m.intensity === 'primary' || m.intensity === 'secondary')
    const activeRegions = active
      .map((imp) => {
        const spec = MUSCLE_REGIONS.find((r) => r.id === imp.muscle)
        return spec ? { spec, intensity: imp.intensity } : null
      })
      .filter((x): x is { spec: MuscleRegionSpec; intensity: 'primary' | 'secondary' } => x !== null)

    const glutesActive = active.some((a) => a.muscle === 'glutes')
    const boost = 0.86 + 0.22 * pulse

    // Rich sculpted graphite-silver body so dark obsidian studio stays moody & glowing crimson pops vividly
    const baseCol = new THREE.Color(0x7c8494)
    const shortCol = new THREE.Color(0x111319)
    const shoeCol = new THREE.Color(0x1c1f27)
    const priCol = new THREE.Color(0xff2e22)
    const secCol = new THREE.Color(0xe57a28)

    const pos = this.bindPositions
    const col = this.vertexColors
    const count = pos.length / 3

    for (let i = 0; i < count; i++) {
      const x = pos[i * 3]
      const y = pos[i * 3 + 1]
      const z = pos[i * 3 + 2]

      let r = baseCol.r
      let g = baseCol.g
      let b = baseCol.b

      // Clean athletic compression shorts band (hips + upper thighs)
      const inShorts = y > 0.77 && y < 1.00 && Math.abs(x) < 0.24
      if (inShorts) {
        r = shortCol.r
        g = shortCol.g
        b = shortCol.b
      } else if (y < 0.085) {
        r = shoeCol.r
        g = shoeCol.g
        b = shoeCol.b
      }

      let pW = 0
      let sW = 0
      for (let k = 0; k < activeRegions.length; k++) {
        const w = activeRegions[k].spec.weight(x, y, z)
        if (w <= 0.02) continue
        if (activeRegions[k].intensity === 'primary') {
          if (w > pW) pW = w
        } else {
          if (w > sW) sW = w
        }
      }

      if (inShorts && !glutesActive) {
        pW *= 0.15
        sW *= 0.15
      }

      if (pW > 0.06) {
        const t = Math.min(1, pW * 1.45)
        r = r * (1 - t) + priCol.r * boost * t
        g = g * (1 - t) + priCol.g * boost * t
        b = b * (1 - t) + priCol.b * boost * t
      } else if (sW > 0.06) {
        const t = Math.min(0.9, sW * 1.15)
        r = r * (1 - t) + secCol.r * boost * t
        g = g * (1 - t) + secCol.g * boost * t
        b = b * (1 - t) + secCol.b * boost * t
      }

      col[i * 3] = Math.min(1, r)
      col[i * 3 + 1] = Math.min(1, g)
      col[i * 3 + 2] = Math.min(1, b)
    }

    const colorAttr = this.skinnedMesh.geometry.getAttribute('color') as THREE.BufferAttribute
    colorAttr.needsUpdate = true
  }

  /** Rotates `bone` so the vector from `bone` to `child` points smoothly toward `targetWorldPos` */
  private aimBone(boneName: string, childName: string, targetWorldPos: THREE.Vector3) {
    const bone = this.bones.get(boneName)
    const child = this.bones.get(childName)
    if (!bone || !child || !bone.parent) return

    const rest = this.restLocalQuats.get(boneName)
    if (rest) bone.quaternion.copy(rest)
    bone.updateMatrixWorld(true)

    const curFrom = new THREE.Vector3()
    const curTo = new THREE.Vector3()
    bone.getWorldPosition(curFrom)
    child.getWorldPosition(curTo)

    const curDir = curTo.sub(curFrom).normalize()
    const desiredDir = targetWorldPos.clone().sub(curFrom)
    if (desiredDir.lengthSq() < 0.00001) return
    desiredDir.normalize()

    const swingWorld = new THREE.Quaternion().setFromUnitVectors(curDir, desiredDir)
    const curWorldQ = new THREE.Quaternion()
    bone.getWorldQuaternion(curWorldQ)

    const targetWorldQ = swingWorld.multiply(curWorldQ)
    const parentWorldQ = new THREE.Quaternion()
    bone.parent.getWorldQuaternion(parentWorldQ)

    bone.quaternion.copy(parentWorldQ.invert().multiply(targetWorldQ))
    bone.updateMatrixWorld(true)
  }

  public applyPose(pose: HumanPose) {
    if (!this.ready || !this.modelRoot) return

    const pelvis = this.bones.get('pelvis')
    if (!pelvis || !pelvis.parent) return

    // 1. Reset upper-body spine/clavicle/neck/head to natural rest pose
    const resetBones = ['spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'clavicle_r', 'foot_l', 'foot_r']
    resetBones.forEach((name) => {
      const b = this.bones.get(name)
      const q = this.restLocalQuats.get(name)
      if (b && q) b.quaternion.copy(q)
    })

    // 2. Position & orient Pelvis in world space from pose.pelvis, pose.chest, pose.torsoForward
    const pelvisW = new THREE.Vector3(pose.pelvis.x, pose.pelvis.y, pose.pelvis.z)
    const chestW = new THREE.Vector3(pose.chest.x, pose.chest.y, pose.chest.z)
    const up = chestW.clone().sub(pelvisW).normalize()
    const rawFwd = new THREE.Vector3(pose.torsoForward.x, pose.torsoForward.y, pose.torsoForward.z).normalize()

    // Orthonormal right-handed torso frame: X = Up x Fwd (+X is character's anatomical left _l)
    let right = new THREE.Vector3().crossVectors(up, rawFwd)
    if (right.lengthSq() < 0.0001) {
      right = new THREE.Vector3(1, 0, 0)
    } else {
      right.normalize()
    }
    const fwd = new THREE.Vector3().crossVectors(right, up).normalize()

    const torsoMat = new THREE.Matrix4().makeBasis(right, up, fwd)
    const torsoWorldQ = new THREE.Quaternion().setFromRotationMatrix(torsoMat)

    // Place pelvis at exact world position inside pelvis.parent
    pelvis.parent.updateMatrixWorld(true)
    const pelvisLocalPos = pelvis.parent.worldToLocal(pelvisW.clone())
    pelvis.position.copy(pelvisLocalPos)

    const parentWorldQ = new THREE.Quaternion()
    pelvis.parent.getWorldQuaternion(parentWorldQ)
    const targetPelvisWorldQ = torsoWorldQ.clone().multiply(this.pelvisRestWorldQuat)
    pelvis.quaternion.copy(parentWorldQ.invert().multiply(targetPelvisWorldQ))

    this.modelRoot.updateMatrixWorld(true)

    // 3. Solve 3D 2-Bone IK for Arms
    // Note: in m2m_human.glb, _l is +X (pose.rHand) and _r is -X (pose.lHand)
    const solveArm = (
      upperName: string,
      lowerName: string,
      handName: string,
      targetHand: THREE.Vector3,
      elbowHint: THREE.Vector3
    ) => {
      const shBone = this.bones.get(upperName)
      if (!shBone) return
      const shPos = new THREE.Vector3()
      shBone.getWorldPosition(shPos)
      const elbowPos = solveIK3D(shPos, targetHand, this.upperArmLen, this.forearmLen, elbowHint)
      this.aimBone(upperName, lowerName, elbowPos)
      this.aimBone(lowerName, handName, targetHand)
    }

    solveArm(
      'upperarm_l',
      'lowerarm_l',
      'hand_l',
      new THREE.Vector3(pose.rHand.x, pose.rHand.y, pose.rHand.z),
      new THREE.Vector3(pose.rElbowHint.x, pose.rElbowHint.y, pose.rElbowHint.z)
    )
    solveArm(
      'upperarm_r',
      'lowerarm_r',
      'hand_r',
      new THREE.Vector3(pose.lHand.x, pose.lHand.y, pose.lHand.z),
      new THREE.Vector3(pose.lElbowHint.x, pose.lElbowHint.y, pose.lElbowHint.z)
    )

    // 4. Solve 3D 2-Bone IK for Legs
    const solveLeg = (
      thighName: string,
      calfName: string,
      footName: string,
      targetFoot: THREE.Vector3,
      kneeHint: THREE.Vector3
    ) => {
      const hipBone = this.bones.get(thighName)
      if (!hipBone) return
      const hipPos = new THREE.Vector3()
      hipBone.getWorldPosition(hipPos)
      const kneePos = solveIK3D(hipPos, targetFoot, this.thighLen, this.shinLen, kneeHint)
      this.aimBone(thighName, calfName, kneePos)
      this.aimBone(calfName, footName, targetFoot)
    }

    solveLeg(
      'thigh_l',
      'calf_l',
      'foot_l',
      new THREE.Vector3(pose.rFoot.x, pose.rFoot.y, pose.rFoot.z),
      new THREE.Vector3(pose.rKneeHint.x, pose.rKneeHint.y, pose.rKneeHint.z)
    )
    solveLeg(
      'thigh_r',
      'calf_r',
      'foot_r',
      new THREE.Vector3(pose.lFoot.x, pose.lFoot.y, pose.lFoot.z),
      new THREE.Vector3(pose.lKneeHint.x, pose.lKneeHint.y, pose.lKneeHint.z)
    )

    // 5. Place Dynamic Equipment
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

    // 6. Update glowing 3D motion-path trails on moving extremities
    if (pose.barbell) {
      const mid = new THREE.Vector3(
        (pose.barbell.a.x + pose.barbell.b.x) * 0.5,
        (pose.barbell.a.y + pose.barbell.b.y) * 0.5,
        (pose.barbell.a.z + pose.barbell.b.z) * 0.5
      )
      this.pushTrail(this.trailLeft, this.trailPointsL, mid)
      this.trailRight.geometry.setDrawRange(0, 0)
    } else if (pose.dumbbells?.left && pose.dumbbells?.right) {
      this.pushTrail(
        this.trailLeft,
        this.trailPointsL,
        new THREE.Vector3(pose.dumbbells.left.pos.x, pose.dumbbells.left.pos.y, pose.dumbbells.left.pos.z)
      )
      this.pushTrail(
        this.trailRight,
        this.trailPointsR,
        new THREE.Vector3(pose.dumbbells.right.pos.x, pose.dumbbells.right.pos.y, pose.dumbbells.right.pos.z)
      )
    } else if (pose.dumbbells?.right) {
      this.pushTrail(
        this.trailRight,
        this.trailPointsR,
        new THREE.Vector3(pose.dumbbells.right.pos.x, pose.dumbbells.right.pos.y, pose.dumbbells.right.pos.z)
      )
      this.trailLeft.geometry.setDrawRange(0, 0)
    } else if (pose.cableHandles && pose.cableHandles.length === 2) {
      this.pushTrail(
        this.trailLeft,
        this.trailPointsL,
        new THREE.Vector3(pose.cableHandles[0].x, pose.cableHandles[0].y, pose.cableHandles[0].z)
      )
      this.pushTrail(
        this.trailRight,
        this.trailPointsR,
        new THREE.Vector3(pose.cableHandles[1].x, pose.cableHandles[1].y, pose.cableHandles[1].z)
      )
    } else if (pose.cableHandles && pose.cableHandles.length === 1) {
      this.pushTrail(
        this.trailRight,
        this.trailPointsR,
        new THREE.Vector3(pose.cableHandles[0].x, pose.cableHandles[0].y, pose.cableHandles[0].z)
      )
      this.trailLeft.geometry.setDrawRange(0, 0)
    } else {
      // Bodyweight / machine legs: track chest or feet movement
      const lMove = Math.abs(pose.lFoot.y - 0.05) + Math.abs(pose.rFoot.y - 0.05)
      if (lMove > 0.35) {
        this.pushTrail(this.trailLeft, this.trailPointsL, new THREE.Vector3(pose.lFoot.x, pose.lFoot.y, pose.lFoot.z))
        this.pushTrail(this.trailRight, this.trailPointsR, new THREE.Vector3(pose.rFoot.x, pose.rFoot.y, pose.rFoot.z))
      } else {
        this.pushTrail(this.trailLeft, this.trailPointsL, new THREE.Vector3(pose.chest.x, pose.chest.y, pose.chest.z))
        this.trailRight.geometry.setDrawRange(0, 0)
      }
    }
  }
}
