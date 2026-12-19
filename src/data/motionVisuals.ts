import { AnimationRig } from '../types/workout'

/** Studio-rendered 16:9 side-by-side (Start | Peak) photorealistic ecorche motion sheets */
export const STUDIO_MOTION_VISUALS: Partial<Record<AnimationRig, string>> = {
  bench_flat_barbell: './visuals/bench_flat_barbell.jpg',
  bench_incline_db: './visuals/bench_incline_db.jpg',
  cable_fly_low: './visuals/cable_fly_low.jpg',
  ohp_seated_db: './visuals/ohp_seated_db.jpg',
  ohp_barbell: './visuals/ohp_barbell.jpg',
  arnold_press: './visuals/arnold_press.jpg',
  lat_raise_cable: './visuals/lat_raise_cable.jpg',
  pulldown_wide: './visuals/pulldown_wide.jpg',
}
