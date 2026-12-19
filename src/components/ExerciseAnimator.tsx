import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { Pause, Play } from 'lucide-react'
import { AnimationRig, MuscleImpact } from '../types/workout'
import { STUDIO_MOTION_VISUALS } from '../data/motionVisuals'
import { SkinnedHumanRig } from '../three/skinnedHumanRig'
import { buildApparatus } from '../three/gymApparatus'
import { getDefaultCamera, sampleExercisePose } from '../three/exercisePoses'

interface ExerciseAnimatorProps {
  rig: AnimationRig
  variationName: string
  gripOrAngle: string
  impacts: MuscleImpact[]
  onPulse?: (value: number) => void
}

type AnglePreset = '3/4' | 'Front' | 'Side' | 'Back'
type ViewMode = 'live' | 'ref'

function sampleMotion(cycleT: number): number {
  const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * x)
  if (cycleT < 0.34) return ease(cycleT / 0.34)
  if (cycleT < 0.46) return 1
  if (cycleT < 0.88) return 1 - ease((cycleT - 0.46) / 0.42)
  return 0
}

export const ExerciseAnimator: React.FC<ExerciseAnimatorProps> = ({
  rig,
  variationName,
  gripOrAngle,
  impacts,
  onPulse,
}) => {
  const studioRef = STUDIO_MOTION_VISUALS[rig]
  const [viewMode, setViewMode] = useState<ViewMode>('live')
  const [playing, setPlaying] = useState(true)
  const [slowMo, setSlowMo] = useState(false)
  const [activeAngle, setActiveAngle] = useState<AnglePreset>('3/4')
  const [webglError, setWebglError] = useState(false)

  const containerRef = useRef<HTMLDivElement | null>(null)
  const progressBarRef = useRef<HTMLDivElement | null>(null)
  const pulseCbRef = useRef(onPulse)
  pulseCbRef.current = onPulse

  const stateRef = useRef({
    rig,
    impacts,
    playing: true,
    slowMo: false,
    cycleT: 0,
    azimuth: 0.7,
    polar: 1.28,
    targetAzimuth: 0.7,
    targetPolar: 1.28,
    distance: 2.4,
    targetY: 0.95,
    dragging: false,
    lastX: 0,
    lastY: 0,
  })
  const apparatusSlotRef = useRef<THREE.Group | null>(null)
  const currentRigRef = useRef<AnimationRig | null>(null)

  // Always default to continuous 60fps Live 3D Motion when changing exercise
  useEffect(() => {
    setViewMode('live')
  }, [rig])

  useEffect(() => {
    stateRef.current.playing = playing
  }, [playing])

  useEffect(() => {
    stateRef.current.slowMo = slowMo
  }, [slowMo])

  useEffect(() => {
    stateRef.current.impacts = impacts
  }, [impacts])

  useEffect(() => {
    stateRef.current.rig = rig
    const cam = getDefaultCamera(rig)
    stateRef.current.targetAzimuth = cam.azimuth
    stateRef.current.targetPolar = cam.polar
    stateRef.current.distance = cam.distance
    stateRef.current.targetY = cam.targetY
    setActiveAngle('3/4')

    if (apparatusSlotRef.current && currentRigRef.current !== rig) {
      const slot = apparatusSlotRef.current
      while (slot.children.length > 0) {
        slot.remove(slot.children[0])
      }
      slot.add(buildApparatus(rig))
      currentRigRef.current = rig
    }
  }, [rig])

  useEffect(() => {
    if (viewMode !== 'live') return
    const el = containerRef.current
    if (!el) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
    } catch {
      setWebglError(true)
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setClearColor(0x060709, 1)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.96
    el.innerHTML = ''
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.fog = new THREE.Fog(0x060709, 5.2, 10.5)

    // Subtle softbox studio reflections (kept dark & moody so chrome gleams without washing out obsidian)
    const pmrem = new THREE.PMREMGenerator(renderer)
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = envTex
    scene.environmentIntensity = 0.28

    const camera = new THREE.PerspectiveCamera(36, 1.4, 0.1, 30)

    // Dramatic Low-Key 4-Point Studio Lighting on Obsidian Black
    const hemi = new THREE.HemisphereLight(0xcbd5e1, 0x07080b, 0.35)
    scene.add(hemi)

    const keyLight = new THREE.DirectionalLight(0xfff5eb, 1.35)
    keyLight.position.set(2.6, 5.2, 3.0)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.width = 1024
    keyLight.shadow.mapSize.height = 1024
    keyLight.shadow.camera.near = 0.5
    keyLight.shadow.camera.far = 12
    const d = 2.4
    keyLight.shadow.camera.left = -d
    keyLight.shadow.camera.right = d
    keyLight.shadow.camera.top = d
    keyLight.shadow.camera.bottom = -d
    keyLight.shadow.bias = -0.0004
    scene.add(keyLight)

    // Crisp cool-blue rim light carving an eye-catching edge outline against jet black
    const rimLight = new THREE.DirectionalLight(0x60a5fa, 1.3)
    rimLight.position.set(-3.2, 3.4, -3.0)
    scene.add(rimLight)

    // Dynamic warm crimson accent light that swells vividly on Peak Contraction
    const pulseLight = new THREE.PointLight(0xff2e24, 0.9, 4.5, 1.6)
    pulseLight.position.set(0.9, 1.35, 1.1)
    scene.add(pulseLight)

    // Deep obsidian radial spotlight studio floor fading seamlessly into #060709
    const floorCanvas = document.createElement('canvas')
    floorCanvas.width = 512
    floorCanvas.height = 512
    const fCtx = floorCanvas.getContext('2d')!
    const grad = fCtx.createRadialGradient(256, 256, 10, 256, 256, 256)
    grad.addColorStop(0, '#141720')
    grad.addColorStop(0.45, '#0b0d12')
    grad.addColorStop(0.78, '#07080b')
    grad.addColorStop(1, '#060709')
    fCtx.fillStyle = grad
    fCtx.fillRect(0, 0, 512, 512)
    const floorTex = new THREE.CanvasTexture(floorCanvas)

    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.72,
      metalness: 0.12,
      envMapIntensity: 0.14,
    })
    const floor = new THREE.Mesh(new THREE.CircleGeometry(3.2, 64), floorMat)
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    scene.add(floor)

    // Sleek dual concentric athletic floor halo rings (inner glowing crimson + subtle outer ring)
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(1.42, 1.438, 72),
      new THREE.MeshBasicMaterial({ color: 0x262b38, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
    )
    outerRing.rotation.x = -Math.PI / 2
    outerRing.position.y = 0.002
    scene.add(outerRing)

    const pulseRingMat = new THREE.MeshBasicMaterial({
      color: 0xff3b30,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    })
    const pulseRing = new THREE.Mesh(new THREE.RingGeometry(1.06, 1.08, 72), pulseRingMat)
    pulseRing.rotation.x = -Math.PI / 2
    pulseRing.position.y = 0.003
    scene.add(pulseRing)

    const human = new SkinnedHumanRig()
    scene.add(human.root)

    const apparatusSlot = new THREE.Group()
    apparatusSlot.add(buildApparatus(stateRef.current.rig))
    currentRigRef.current = stateRef.current.rig
    apparatusSlotRef.current = apparatusSlot
    scene.add(apparatusSlot)

    const initCam = getDefaultCamera(stateRef.current.rig)
    stateRef.current.azimuth = initCam.azimuth
    stateRef.current.polar = initCam.polar
    stateRef.current.targetAzimuth = initCam.azimuth
    stateRef.current.targetPolar = initCam.polar
    stateRef.current.distance = initCam.distance
    stateRef.current.targetY = initCam.targetY

    const resize = () => {
      const w = el.clientWidth || 420
      const h = el.clientHeight || 320
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(el)

    const dom = renderer.domElement
    dom.style.width = '100%'
    dom.style.height = '100%'
    dom.style.display = 'block'
    dom.style.touchAction = 'none'

    const onPointerDown = (e: PointerEvent) => {
      stateRef.current.dragging = true
      stateRef.current.lastX = e.clientX
      stateRef.current.lastY = e.clientY
      dom.setPointerCapture(e.pointerId)
    }
    const onPointerMove = (e: PointerEvent) => {
      if (!stateRef.current.dragging) return
      const dx = e.clientX - stateRef.current.lastX
      const dy = e.clientY - stateRef.current.lastY
      stateRef.current.lastX = e.clientX
      stateRef.current.lastY = e.clientY
      stateRef.current.targetAzimuth -= dx * 0.01
      stateRef.current.targetPolar = Math.max(
        0.55,
        Math.min(1.52, stateRef.current.targetPolar - dy * 0.008)
      )
    }
    const onPointerUp = (e: PointerEvent) => {
      stateRef.current.dragging = false
      try {
        dom.releasePointerCapture(e.pointerId)
      } catch {
        // ignore
      }
    }

    dom.addEventListener('pointerdown', onPointerDown)
    dom.addEventListener('pointermove', onPointerMove)
    dom.addEventListener('pointerup', onPointerUp)
    dom.addEventListener('pointercancel', onPointerUp)

    let rafId = 0
    let lastNow = performance.now()
    let elapsed = 0
    let frameCount = 0

    const animate = (now: number) => {
      const dt = Math.min(80, now - lastNow)
      lastNow = now

      const st = stateRef.current
      if (st.playing) {
        const speed = st.slowMo ? 0.5 : 1
        st.cycleT = (st.cycleT + (dt / 3100) * speed) % 1
        elapsed += dt * 0.001
      }

      const p = sampleMotion(st.cycleT)

      // Smoothly damp camera orbit + subtle cinematic breathing parallax when not dragging
      st.azimuth += (st.targetAzimuth - st.azimuth) * 0.14
      st.polar += (st.targetPolar - st.polar) * 0.14
      const sway = st.dragging || !st.playing ? 0 : Math.sin(elapsed * 0.65) * 0.085

      const az = st.azimuth + sway
      const r = st.distance
      camera.position.set(
        r * Math.sin(st.polar) * Math.sin(az),
        st.targetY + r * Math.cos(st.polar),
        r * Math.sin(st.polar) * Math.cos(az)
      )
      camera.lookAt(0, st.targetY, 0)

      // Dynamic rep-synced studio crimson accent light & pulsing floor halo ring
      pulseLight.intensity = 0.45 + 1.15 * p
      pulseRingMat.opacity = 0.16 + 0.48 * p
      const ringScale = 0.98 + 0.045 * p
      pulseRing.scale.set(ringScale, ringScale, 1)

      human.resetTrails(st.rig)
      const pose = sampleExercisePose(st.rig, p)
      human.applyPose(pose)
      human.setMuscleHighlights(st.impacts, p)

      if (progressBarRef.current) {
        progressBarRef.current.style.width = `${(p * 100).toFixed(1)}%`
      }

      frameCount++
      if (frameCount % 4 === 0) {
        pulseCbRef.current?.(p)
      }

      renderer.render(scene, camera)
      rafId = requestAnimationFrame(animate)
    }

    rafId = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(rafId)
      ro.disconnect()
      dom.removeEventListener('pointerdown', onPointerDown)
      dom.removeEventListener('pointermove', onPointerMove)
      dom.removeEventListener('pointerup', onPointerUp)
      dom.removeEventListener('pointercancel', onPointerUp)
      envTex.dispose()
      pmrem.dispose()
      floorTex.dispose()
      renderer.dispose()
      apparatusSlotRef.current = null
    }
  }, [viewMode])

  const setCameraPreset = (preset: AnglePreset) => {
    setViewMode('live')
    setActiveAngle(preset)
    const def = getDefaultCamera(rig)
    if (preset === '3/4') {
      stateRef.current.targetAzimuth = def.azimuth
      stateRef.current.targetPolar = def.polar
    } else if (preset === 'Front') {
      stateRef.current.targetAzimuth = 0
      stateRef.current.targetPolar = 1.32
    } else if (preset === 'Side') {
      stateRef.current.targetAzimuth = Math.PI / 2
      stateRef.current.targetPolar = 1.32
    } else if (preset === 'Back') {
      stateRef.current.targetAzimuth = Math.PI
      stateRef.current.targetPolar = 1.32
    }
  }

  return (
    <div className="demo-wrap">
      {viewMode === 'ref' && studioRef ? (
        <div className="animator-stage-3d split-stage">
          <img
            src={studioRef}
            alt={`${variationName} start and peak anatomical reference`}
            className="split-img"
          />
          <div className="stage-caption">{gripOrAngle}</div>
        </div>
      ) : (
        <div
          className="animator-stage-3d"
          role="img"
          aria-label={`Live 3D anatomical form demo of ${variationName}`}
        >
          {webglError ? (
            <div className="webgl-fallback">Live 3D motion requires WebGL support.</div>
          ) : (
            <div ref={containerRef} className="three-canvas-host" />
          )}
          <div className="stage-caption">{gripOrAngle}</div>
          <div className="motion-bar">
            <div ref={progressBarRef} />
          </div>
        </div>
      )}

      <div className="camera-bar">
        <div className="angle-pills" role="group" aria-label="Camera angle">
          {(['3/4', 'Front', 'Side', 'Back'] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              className={`angle-btn ${viewMode === 'live' && activeAngle === preset ? 'active' : ''}`}
              onClick={() => setCameraPreset(preset)}
            >
              {preset}
            </button>
          ))}
          {studioRef && (
            <button
              type="button"
              className={`angle-btn ${viewMode === 'ref' ? 'active' : ''}`}
              onClick={() => setViewMode((m) => (m === 'ref' ? 'live' : 'ref'))}
              title="View anatomical Start / Peak studio reference"
            >
              Ref
            </button>
          )}
        </div>

        {viewMode === 'live' && (
          <div className="animator-controls">
            <button
              type="button"
              className={`icon-pill-btn ${slowMo ? 'active' : ''}`}
              onClick={() => setSlowMo((s) => !s)}
              title="Slow motion"
            >
              {slowMo ? '0.5×' : '1×'}
            </button>
            <button
              type="button"
              className="icon-pill-btn"
              onClick={() => setPlaying((v) => !v)}
              aria-label={playing ? 'Pause' : 'Play'}
            >
              {playing ? <Pause size={13} /> : <Play size={13} />}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
