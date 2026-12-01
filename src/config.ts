export const DEFAULT_MOTION = Object.freeze({
  version:'0.2' as const, bodyRadius:3.2, clearance:6, cruiseSpeed:66, boostSpeed:102,
  captureAcceleration:260, emergencyAcceleration:560
});
export type MotionConfig = { [K in keyof typeof DEFAULT_MOTION]: K extends 'version' ? '0.2' : number };
export function resolveMotionConfig(overrides:Partial<MotionConfig> = {}):Readonly<MotionConfig> {
  const c={...DEFAULT_MOTION,...overrides};
  if (Object.keys(overrides).some(k=>!Object.hasOwn(DEFAULT_MOTION,k)) || c.version!=='0.2' ||
    ![c.bodyRadius,c.clearance,c.cruiseSpeed,c.boostSpeed,c.captureAcceleration,c.emergencyAcceleration].every(Number.isFinite) ||
    c.bodyRadius<=0 || c.clearance<c.bodyRadius+1.6 || c.clearance>9 || c.cruiseSpeed<34 ||
    c.boostSpeed<c.cruiseSpeed || c.boostSpeed>116 || c.captureAcceleration<=0 ||
    c.emergencyAcceleration<c.captureAcceleration || c.emergencyAcceleration>560) throw Error('INVALID_MOTION_CONFIG');
  return Object.freeze(c);
}
