import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { MOTION_CAPABILITIES, negotiateMotionCapabilities, type MotionQualification } from '../../src/index';
import { invalidField } from '../../src/contracts';

const read = (path:string) => readFileSync(
  (path.endsWith('/schedules.json') ? 'acceptance/geometric/' : 'acceptance/dynamis/') + path);
const parse = (path:string) => JSON.parse(read(path).toString('utf8'));
const verdant:MotionQualification = parse('verdant-abyss/qualification.json');
const metro:MotionQualification = parse('vertical-core/qualification.json');
const request = { ...MOTION_CAPABILITIES, profile:'stock', required:['static-surface'], identity:verdant.identity };

describe('Morphogenesis admission', () => {
  it('rejects stale and cross-world authorizations even if both captures used stock motion', () => {
    const dev = JSON.parse(readFileSync('acceptance/candidate/verdant-abyss/qualification.json','utf8'));
    expect(negotiateMotionCapabilities(request,[dev]).supported).toBe(false);
    expect(verdant.identity).toMatchObject({worldId:'verdant-abyss', seed:630317, worldVersion:'1.0.0'});
    expect(metro.identity).toMatchObject({worldId:'kinetic-metropolis', seed:11});
    expect(negotiateMotionCapabilities(request,[metro]).supported).toBe(false);
    expect(negotiateMotionCapabilities({...request,identity:metro.identity},[verdant]).supported).toBe(false);
    for (const record of [metro,verdant]) {
      expect(negotiateMotionCapabilities({...request,identity:record.identity},[metro,verdant]))
        .toMatchObject({supported:true,replaySha256:record.replaySha256});
    }
    for (const key of ['spawnSha256','transformSha256','motionSha256','collisionSha256','seed','worldId'] as const) {
      const identity = {...verdant.identity,[key]:key === 'seed' ? 630318 : key === 'worldId' ? 'different' : '0'.repeat(64)};
      expect(negotiateMotionCapabilities({...request,identity},[metro,verdant]).supported).toBe(false);
    }
    expect(negotiateMotionCapabilities(request,[{...verdant,version:'0.6.0-dev.1'}]).supported).toBe(false);
    expect(negotiateMotionCapabilities({...request,geometry:'dynamic'},[verdant]).supported).toBe(false);
  });

  it('keeps the original qualification bound to the RC runtime', () => {
    for (const name of ['vertical-core','verdant-abyss']) {
      const prior = JSON.parse(readFileSync('acceptance/kinematogenesis/'+name+'/qualification.json','utf8'));
      expect(negotiateMotionCapabilities({...request,identity:prior.identity},[prior]).supported).toBe(false);
      expect(parse(name+'/qualification.json').identity).toEqual(prior.identity);
      const geodesia = JSON.parse(readFileSync('acceptance/geodesia/'+name+'/qualification.json','utf8'));
      expect(negotiateMotionCapabilities({...request,identity:geodesia.identity},[geodesia]).supported).toBe(false);
      expect(parse(name+'/qualification.json').identity).toEqual(geodesia.identity);
      const geometric = JSON.parse(readFileSync('acceptance/geometric/'+name+'/qualification.json','utf8'));
      expect(negotiateMotionCapabilities({...request,identity:geometric.identity},[geometric]).supported).toBe(false);
      expect(parse(name+'/qualification.json').identity).toEqual(geometric.identity);
      const old = JSON.parse(readFileSync('acceptance/morphogenesis/'+name+'/qualification.json','utf8'));
      const stable = JSON.parse(readFileSync('acceptance/stable/'+name+'/qualification.json','utf8'));
      expect(negotiateMotionCapabilities({...request,identity:stable.identity},[stable]).supported).toBe(false);
      expect(old.version).toBe('0.6.0-rc.1');
      expect(negotiateMotionCapabilities({...request,identity:old.identity},[old]).supported).toBe(false);
      expect(parse(name+'/qualification.json').identity).toEqual(old.identity);
    }
  });

  it('ties the generated qualification records to both manifests and their evidence', () => {
    const source = JSON.parse(readFileSync('verification/dynamis-source.json','utf8'));
    for (const name of ['vertical-core','verdant-abyss']) {
      const file = name+'/qualification.json', record = parse(file);
      expect(createHash('sha256').update(read(file)).digest('hex')).toBe(source[name].qualificationSha256);
      expect(parse(name+'/evidence.json')).toMatchObject({identity:record.identity,source:record.source,
        version:record.version,replaySha256:record.replaySha256});
    }
    expect(parse('verdant-abyss/evidence.json').manifestSha256).toBe(source['verdant-abyss'].manifestSha256);
  });

  it('replays require two distinct legal pilot schedules with a single capture and release each', () => {
    const evidence = parse('verdant-abyss/evidence.json');
    const schedules = parse('verdant-abyss/schedules.json');
    expect(Object.keys(schedules).sort()).toEqual(['riftline','waterfall-veil']);
    expect(schedules.riftline).not.toEqual(schedules['waterfall-veil']);
    expect(evidence.routes.map((route:{id:string}) => route.id).sort()).toEqual(Object.keys(schedules).sort());
    for (const route of evidence.routes) {
      let tick = 0;
      const actions = [];
      for (const command of schedules[route.id]) {
        expect(invalidField({...command, schemaVersion:'0.1',episodeId:route.id,commandId:'at-'+tick,
          expectedTick:tick,worldEpoch:1})).toBeUndefined();
        if (command.input.surface !== 'none') actions.push([tick,command.input.surface]);
        tick += command.ticks;
      }
      expect(actions).toEqual([[0,'capture'],[route.releaseAt,'release']]);
      expect(route).toMatchObject({ticks:tick,chords:tick,gateCount:179,finalPhase:'FLIGHT',
        replayResult:{ok:true,tick},lease:{retired:true,disposed:1,collisionSha256:verdant.identity.collisionSha256}});
      expect(route.minSweepBoundM).toBeGreaterThan(0);
      expect(route.uncommandedExit.minSweepBoundM).toBeGreaterThan(0);
      expect(route.uncommandedExit.phases.map((event:{phase:string})=>event.phase))
        .toEqual(['REACQUIRE','RECOVERY','FLIGHT']);
    }
  });
});
