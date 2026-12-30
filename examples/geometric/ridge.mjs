// A design profile in metres. A host must still check coverage and every travelled chord.
import { HZ, planSurfaceRoute, planSurfaceTransfer } from 'jielliuq'

const profile = Array.from({length:201}, (_, i) => {
  const angle = Math.PI * Math.max(0, Math.min(1, (i-80)/60))
  return { position:{x:0, y:6 + 8*Math.sin(angle)**4, z:-i} }
})
const route = planSurfaceRoute(profile, {
  cruiseSpeed:31, maxNormalAcceleration:18, acceleration:5, braking:9, jerk:80, snap:800,
})
const entry = route.at(0)
const velocity = {x:0,y:0,z:-entry.speed}
const capture = planSurfaceTransfer(
  {position:{x:0,y:12,z:2*entry.speed},velocity},
  {position:entry.position,velocity},
  {duration:2,maxAcceleration:18,maxJerk:80,maxSnap:800})
if (!capture) throw Error('Capture bounds unavailable')
let peak = 0
for (let tick=0;tick<=Math.ceil(route.duration*HZ);tick++) {
  const row = route.atTime(tick/HZ)
  peak = Math.max(peak,row.speed**2 * row.curvature)
}
console.log({captureSeconds:capture.duration, duration:route.duration, metres:route.length,
  entrySpeed:entry.speed, peakDesignLoad:peak})
