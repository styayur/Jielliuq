import { DEFAULT_MOTION as m, DEFAULT_CONTROLS, FLIGHT as f, NEUTRAL_INPUT, createFlightState,
  glideRange, glideTuning as g, stepFlight } from 'jielliuq';

// Two private handoff constants are checked against the source in the unit suite.
export const stock = {
  profile:'stock', fixedHz:1/f.fixedDt, bodyRadiusM:m.bodyRadius, glideClearanceM:m.clearance,
  speed:{min:f.minSpeed, cruise:m.cruiseSpeed, boost:m.boostSpeed, max:f.maxSpeed},
  rate:{pitch:f.pitchRate,roll:f.rollRate,yaw:f.yawRate,bankTurn:f.bankTurnRate,
    pitchLimit:f.pitchLimit,rollLimit:f.rollLimit},
  control:{attack:f.controlAttack,release:f.controlRelease,autoLevel:f.autoLevel,
    speedResponse:f.speedResponse,gravityAlongNose:f.gravityAlongNose},
  glide:{planningHz:g.planningHz,attitudeRate:g.attitudeRate,captureSeconds:g.captureSeconds,
    reacquireSeconds:g.reacquireSeconds,captureAcceleration:m.captureAcceleration,
    emergencyAcceleration:m.emergencyAcceleration,followingAcceleration:g.followingAcceleration,
    followingJerk:g.followingJerk,releaseAcceleration:110,glideRangeM:glideRange,handoffSeconds:0.25}
};

export function turnSamples() {
  const rows = [];
  for (const profile of ['classic','precision']) for (const speed of [34,66,102,116]) {
    for (const [roll, yaw] of [[0,1],[1,0],[1,1]]) {
      const state = createFlightState({position:{x:0,y:0,z:0},yaw:0,speed});
      const input = {...NEUTRAL_INPUT,roll,yaw,boost:speed>=102};
      const controls = {...DEFAULT_CONTROLS,profile};
      const first = stepFlight(state,input,f.fixedDt,controls);
      // One local derivative at a bank of 1.36 rad, not a steady turn or a roll limit in precision.
      state.attitude.roll = roll*f.rollLimit;
      state.control = input;
      const next = stepFlight(state,input,f.fixedDt,controls);
      rows.push({profile,speed,roll,yaw,firstYawRate:first.attitude.yaw/f.fixedDt,
        radiusM:next.speed*f.fixedDt/next.attitude.yaw,bankRad:next.attitude.roll});
    }
  }
  return rows;
}
