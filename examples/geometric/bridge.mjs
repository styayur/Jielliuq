// Two independent pieces share an edge and a harmonic displacement at that edge.
// The only solid in this fully specified scene is the moving triangle shell.
import {createMotionAtlas} from 'jielliuq'
const p=(x=0,y=0,z=0)=>({x,y,z})
function span(id,z,d){
  return {
    id,vertices:[p(-4,0,z),p(4,0,z),p(-4,0,z-8),p(4,0,z-8)],
    indices:[0,1,2,2,1,3],seams:['l'+z,'r'+z,'l'+(z-8),'r'+(z-8)],
    offsets:[p(0,d),p(0,d),p(0,d+1),p(0,d+1)],
  }
}
const atlas=createMotionAtlas([span('entry',0,0),span('exit',-8,1)],{
  revision:'bridge/1',linear:p(1,.3),angular:p(0,.32),frequency:1.3,
})
const noOtherSolids={revision:'empty/1',distance:(_,r)=>r,sweep:()=> 'CLEAR'}
let cursor={face:0,local:p(0,0,-2),forward:p(0,0,-1),tick:0,speed:8,clearance:2}
for(let i=0;i<200;i++){
  const step=atlas.step(cursor,{},1,noOtherSolids)
  if(step.reason!=='CLEAR')throw Error(step.reason)
  cursor=step.state
}
const {tick,owner,position,velocity,inertial}=atlas.sample(cursor)
console.log({tick,owner,position,velocity,inertial})
