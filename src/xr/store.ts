import { createXRStore } from '@react-three/xr'

export const xrStore = createXRStore({
  offerSession: false,
  emulate: false,
  foveation: 0.5,
  frameRate: (rates) => (Array.from(rates).includes(72) ? 72 : false),
  layers: true,
  anchors: true,
  planeDetection: true,
  handTracking: true,
  hitTest: false,
  meshDetection: false,
  bodyTracking: false,
  domOverlay: false,
  // Hands are your own, seen through the headset; readHands.ts reads them directly.
  hand: false,
  controller: false,
  gaze: false,
  screenInput: false,
  transientPointer: false,
})
