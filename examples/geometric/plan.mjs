// Installed package only. This file is shared by Node and the browser.
import { BoxGeometry } from 'three';
import { createRigidWorld, rigidGeometry, createMotionDriver } from 'jielliuq';

const p=(x=0,y=0,z=0)=>({x,y,z});

export async function fly() {
  const wall=new BoxGeometry(1,6,.01);
  const world=await createRigidWorld([{id:'fin',revision:1,origin:p(0,0,-12.2),
    linear:p(1),geometry:wall,obstacle:true}]);
  wall.dispose();
  // The demo declares a fully populated, finite obstacle course with exterior spawn.
  const geometry=rigidGeometry(world,(q,r)=>Math.hypot(q.x,q.y,q.z)+r<=90);
  const spawn={position:p(),velocity:p(0,0,-48)};
  const limits={radius:.5,maxAcceleration:100,ticks:36};
  const run=createMotionDriver(geometry,spawn,limits);
  const route=[spawn.position];
  for(let tick=0;tick<60;tick++){
    const result=run.step(tick,{target:p(0,0,-48*(tick+36)/120),
      candidates:[p(),p(40),p(-40),p(80),p(-80)]});
    if(result.reason!=='CLEAR')throw Error('Stopped at tick '+tick+' · '+result.reason);
    route.push(result.position);
  }
  const record=JSON.parse(JSON.stringify(run.exportReplay()));
  const replay=createMotionDriver(geometry,spawn,limits).restore(record);
  if(JSON.stringify(replay)!==JSON.stringify(run.observe()))throw Error('Replay mismatch');
  return {route,replay,identity:world.fingerprint};
}
