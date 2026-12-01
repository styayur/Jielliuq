import {createRuntime, type Command} from 'jielliuq';
import {createStaticWorld, type Collider} from 'jielliuq/three';
import {BoxGeometry} from 'three';
const ramp:Collider={id:'ramp',geometry:new BoxGeometry(120,2,180).rotateX(0.16)};
const world=await createStaticWorld([ramp]);
const sim=createRuntime({world,initial:{seed:1,episodeId:'ramp',spawn:{position:{x:0,y:8,z:0},yaw:0}}});
const first:Command={schemaVersion:'0.1',episodeId:'ramp',worldEpoch:1,expectedTick:0,commandId:'0',ticks:24,
  input:{surface:'capture',boost:false,pitch:0,yaw:0,roll:0}};
sim.step(first);
