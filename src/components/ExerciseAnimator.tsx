import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Pause, Play, RotateCw } from 'lucide-react'
import { AnimationRig, MuscleImpact } from '../types/workout'
import { Human3DRig } from '../three/humanRig'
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
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [playing, setPlaying] = useState(true)
  const [slowMo, setSlowMo] = useState(false)
  const [activeAngle, setActiveAngle] = useState<AnglePreset>('3/4')
  const [webglError, setWebglError] = useState(false)

  // Mutable refs shared with the single 60fps Three.js loop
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
  const pulseCbRef = useRef(onPulse)
  pulseCbRef.current = onPulse

  const apparatusSlotRef = useRef<THREE.Group | null>(null)
  const currentRigRef = useRef<AnimationRig | null>(null)

  useEffect(() => {
    stateRef.current.playing = playing
  }, [playing])

  useEffect(() => {
    stateRef.current.slowMo = slowMo
  }, [slowMo])

  useEffect(() => {
    stateRef.current.impacts = impacts
  }, [impacts])

  // Swap 3D apparatus & reset ideal camera angle whenever exercise variation changes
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
    renderer.setClearColor(0x07080b, 1)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.2
    el.innerHTML = ''
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.fog = new THREE.Fog(0x07080b, 5.5, 11)

    const camera = new THREE.PerspectiveCamera(36, 1.4, 0.1, 30)

    // High-contrast Studio 3-Point Lighting on Pitch-Obsidian Backdrop
    const hemi = new THREE.HemisphereLight(0xf1f5f9, 0x14161c, 0.85)
    scene.add(hemi)

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.85)
    keyLight.position.set(2.8, 4.8, 3.2)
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
    keyLight.shadow.bias = -0.0005
    scene.add(keyLight)

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 1.35)
    rimLight.position.set(-3.0, 3.0, -2.8)
    scene.add(rimLight)

    const fillLight = new THREE.DirectionalLight(0xe2e8f0, 0.55)
    fillLight.position.set(-2.5, 1.8, 2.5)
    scene.add(fillLight)

    // Subtle Dark Matte Studio Floor Disc + Rim Ring
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0e1015,
      roughness: 0.92,
      metalness: 0.04,
    })
    const floor = new THREE.Mesh(new THREE.CircleGeometry(2.8, 48), floorMat)
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    scene.add(floor)

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.45, 1.47, 64),
      new THREE.MeshBasicMaterial({ color: 0x262933, side: THREE.DoubleSide })
    )
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.002
    scene.add(ring)

    // 3D Human Rig + Equipment Apparatus Slot
    const human = new Human3DRig()
    scene.add(human.root)

    const apparatusSlot = new THREE.Group()
    apparatusSlot.add(buildApparatus(stateRef.current.rig))
    currentRigRef.current = stateRef.current.rig
    apparatusSlotRef.current = apparatusSlot
    scene.add(apparatusSlot)

    // Initial camera values
    const initCam = getDefaultCamera(stateRef.current.rig)
    stateRef.current.azimuth = initCam.azimuth
    stateRef.current.polar = initCam.polar
    stateRef.current.targetAzimuth = initCam.azimuth
    stateRef.current.targetPolar = initCam.polar
    stateRef.current.distance = initCam.distance
    stateRef.current.targetY = initCam.targetY

    const resize = () => {
      const w = el.clientWidth || 420
      const h = el.clientHeight || 300
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(el)

    // Pointer drag-to-orbit handlers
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

    // Main 60fps Render Loop
    let rafId = 0
    let lastNow = performance.now()
    let frameCount = 0

    const animate = (now: number) => {
      const dt = Math.min(80, now - lastNow)
      lastNow = now

      const st = stateRef.current
      if (st.playing) {
        const speed = st.slowMo ? 0.5 : 1
        st.cycleT = (st.cycleT + (dt / 3400) * speed) % 1
      }

      const p = sampleMotion(st.cycleT)

      // Smoothly damp camera orbit
      st.azimuth += (st.targetAzimuth - st.azimuth) * 0.14
      st.polar += (st.targetPolar - st.polar) * 0.14

      const r = st.distance
      camera.position.set(
        r * Math.sin(st.polar) * Math.sin(st.azimuth),
        st.targetY + r * Math.cos(st.polar),
        r * Math.sin(st.polar) * Math.cos(st.azimuth)
      )
      camera.lookAt(0, st.targetY, 0)

      // Update 3D Human Pose & Glowing Muscles
      const pose = sampleExercisePose(st.rig, p)
      human.applyPose(pose)
      human.setMuscleHighlights(st.impacts, p)

      // Throttle React pulse callback slightly (~15Hz) so parent MuscleMap pulses smoothly without excessive re-renders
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
      renderer.dispose()
    }
  }, [])

  const setCameraPreset = (preset: AnglePreset) => {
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
    <div className="animator-card">
      <div className="card-header-row">
        <div>
          <span className="card-label">3D Form Demo</span>
          <span className="card-sub-inline">{gripOrAngle}</span>
        </div>
        <div className="animator-controls">
          <button
            type="button"
            className={`icon-pill-btn ${slowMo ? 'active' : ''}`}
            onClick={() => setSlowMo((s) => !s)}
            title="Toggle slow motion"
          >
            {slowMo ? '0.5×' : '1×'}
          </button>
          <button
            type="button"
            className="icon-pill-btn"
            onClick={() => setPlaying((v) => !v)}
            aria-label={playing ? 'Pause animation' : 'Play animation'}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
          </button>
        </div>
      </div>

      <div
        className="animator-stage-3d"
        role="img"
        aria-label={`Interactive 3D human form demonstration of ${variationName}`}
      >
        {webglError ? (
          <div className="webgl-fallback">3D view requires WebGL support in your browser.</div>
        ) : (
          <div ref={containerRef} className="three-canvas-host" />
        )}
      </div>

      <div className="camera-bar">
        <span className="orbit-hint">
          <RotateCw size={12} /> Drag to rotate 360°
        </span>
        <div className="angle-pills" role="group" aria-label="Camera angle">
          {(['3/4', 'Front', 'Side', 'Back'] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              className={`angle-btn ${activeAngle === preset ? 'active' : ''}`}
              onClick={() => setCameraPreset(preset)}
            >
              {preset}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
