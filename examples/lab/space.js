import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

const vec=p=>new T.Vector3().copy(p);
function mesh(group,g,color,x=0,y=0,z=0){
  const obj=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.68,flatShading:true,side:T.DoubleSide}));
  obj.position.set(x,y,z);group.add(obj);return obj;
}
function line(group,color){
  const object=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color}));
  group.add(object);
  return points=>{
    object.geometry.dispose();
    object.geometry=new T.BufferGeometry().setFromPoints(points.map(vec));
    object.visible=points.length>=2;
  };
}
export function space(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  const camera=new T.PerspectiveCamera(52,1,.15,1500);
  const scene=new T.Scene(),sky=new T.Group();
  scene.fog=new T.FogExp2(0xeaf0e6,.0047);
  scene.add(sky,new T.HemisphereLight(0xfffaff,0xabcede,2));
  const sun=new T.DirectionalLight(0xffecd3,2.15);
  sun.position.set(-70,120,60);scene.add(sun);
  const orbit=new OrbitControls(camera,canvas);
  orbit.enablePan=false;orbit.maxDistance=145;orbit.minDistance=9;
  // A paused simulation needs a new image only after camera or viewport changes.
  let following=false;
  const redraw=()=>{if(!following)renderer.render(scene,camera)};
  orbit.addEventListener('change',redraw);
  canvas.addEventListener('webglcontextrestored',redraw);
  const resize=()=>{
    const {clientWidth:w,clientHeight:h}=canvas;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();redraw();
  };
  new ResizeObserver(resize).observe(canvas);resize();

  // Distant scenery stays outside the measured course.
  let seed=7683;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let i=0;i<66;i++){
    const theta=i*2.4,d=93+rand()*260,x=Math.cos(theta)*d,z=Math.sin(theta)*d;
    const r=9+rand()*32,y=-68+rand()*93;
    const base=mesh(sky,new T.CylinderGeometry(r,r*.3,110,7),0x658f9b,x,y-55,z);
    base.rotation.y=theta;
    mesh(sky,new T.CylinderGeometry(r*.88,r,6,7),0x97c9ae,x,y,z).rotation.y=theta;
    for(let j=0;j<4;j++){
      const a=theta+1.5*j;
      const h=4+rand()*13;
      mesh(sky,new T.ConeGeometry(2+rand()*3,h,6),j%2?0x397e78:0x588b74,
        x+Math.cos(a)*r*.55,y+2+h/2,z+Math.sin(a)*r*.55);
    }
  }
  const sea=mesh(sky,new T.PlaneGeometry(1600,1600),0x9ac9ce,0,-76,0);sea.rotation.x=-Math.PI/2;
  const craft=new T.Group();
  // Swept wings flank a glazed cockpit. The spherical gauge shows the real hull.
  for(const s of [-1,1]){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([
      0,.16,-2.4, 2.8*s,-.04,1.1, .28*s,.15,.91, 0,-.42,1.45
    ],3));g.setIndex([0,1,2,2,3,0,3,1,0,3,2,1]);g.computeVertexNormals();
    mesh(craft,g,0xf45528);
    mesh(craft,new T.BoxGeometry(.18,.38,1.45),0x163850,s*1.05,.04,.46);
  }
  mesh(craft,new T.SphereGeometry(.48,18,10),0x12384a,0,.12,-.05).scale.set(1,.87,2.9);
  mesh(craft,new T.BoxGeometry(.15,.66,.75),0xff9c36,0,.43,1.02);
  scene.add(craft);
  const hull=new T.LineSegments(new T.WireframeGeometry(new T.IcosahedronGeometry(1,1)),
    new T.LineBasicMaterial({color:0xe56335,transparent:true,opacity:.32}));
  scene.add(hull);
  const floorShadow=new T.Mesh(new T.CircleGeometry(1,32),new T.MeshBasicMaterial({color:0x083f4e,opacity:.2,transparent:true,depthWrite:false,side:T.DoubleSide}));
  scene.add(floorShadow);
  const trail=line(scene,0xf55b33),forecast=line(scene,0x004bd5),normal=line(scene,0xe84819);
  const map=new Map(),paths=[];
  function clear(o){
    scene.remove(o);
    o.traverse(c=>{c.geometry?.dispose();c.material?.dispose()});
  }
  function sync(session,t){
    for(const [b,o] of map)if(!session.bodies.includes(b)){clear(o);map.delete(b)}
    for(const [i,b] of session.bodies.entries()){
      let o=map.get(b);
      if(!o){
        const ring=b.id.startsWith('arch');
        o=mesh(scene,b.geometry,ring?0xff9c49:b.obstacle?0xd45437:(i%3===0?0x63bbae:0x9cddd2));
        if(b.trim)mesh(o,b.trim,0xfff5bd);
        if(b.marker){
          o.position.copy(b.origin);
          o.material.color.set(0xff8b3d);
          o.material.transparent=true;
          o.material.opacity=.48;
          o.material.depthWrite=false;
        }
        if(b.update){
          const segments=new T.BufferGeometry();
          segments.setAttribute('position',b.geometry.getAttribute('position'));
          const lines=[];
          for(let k=0;k<segments.attributes.position.count;k+=2){
            if(k%4===0)lines.push(k,k+1);
            if(k>0)lines.push(k-2,k,k-1,k+1);
          }
          segments.setIndex(lines);
          const stripe=new T.LineSegments(segments,new T.LineBasicMaterial({color:0xfff8d6,transparent:true,opacity:.85}));
          stripe.frustumCulled=false;
          o.add(stripe);
        }
        if(b.geometry.type==='BoxGeometry'&&!b.obstacle&&!b.marker){
          const {width,depth}=b.geometry.parameters;
          for(const sign of [-1,1]){
            const stripe=mesh(o,new T.BoxGeometry(.33,.03,depth),0xfff2c1,sign*(width/2-.7),1,0);
            if(b.origin?.y===-.5)stripe.position.y=.5;
            if(b.index!==undefined)stripe.position.set(stripe.position.x,.01,-b.index*96);
          }
          if(depth===48)for(let j=-20;j<=20;j+=5){
            mesh(o,new T.BoxGeometry(.28,.025,2.4),0xf7f3e3,0,1,j);
          }
        }
        map.set(b,o);
      }
      if(b.marker)continue;
      b.update?.(Math.round(t*120));
      const pose=session.world?.pose(b.id,t);
      if(pose){o.position.copy(pose.origin);o.quaternion.copy(pose.quaternion)}
      o.visible=!session.world||!!pose&&pose.revision===b.revision;
    }
  }
  let fresh=true;
  return {
    reset(){paths.length=0;fresh=true},
    render(s,details,radius){
      const state=s.snapshot(),p=vec(state.position),vel=vec(state.velocity),c=state.contact;
      sync(s,state.tick/120);
      if(!paths.length||p.distanceTo(paths.at(-1))>.15)paths.push(p);
      if(paths.length>600)paths.shift();
      trail(paths);
      craft.position.copy(p);hull.position.copy(p);hull.scale.setScalar(radius);hull.visible=details;
      if(state.normal && vel.lengthSq()){
        const back=vel.clone().normalize().negate(),right=vec(state.normal).cross(back).normalize();
        const up=back.clone().cross(right);
        craft.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,back));
      }else if(vel.lengthSq())craft.quaternion.setFromUnitVectors(new T.Vector3(0,0,-1),vel.clone().normalize());
      floorShadow.visible=!!c;
      if(c){
        floorShadow.position.copy(c.point).addScaledVector(c.normal,.05);
        floorShadow.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),vec(c.normal));
        floorShadow.scale.set(1.55,1.05,1);
      }
      normal(details&&c?[c.point,vec(c.point).addScaledVector(c.normal,9)]:[]);
      forecast(s.plans ? s.plans.adaptive.trajectory.slice(state.tick) :
        details?[p,...(s.receipt()?.trajectory??[])]:[]);
      const target=s.plans?p.clone().add(new T.Vector3(0,0,-14)):
        p.clone().addScaledVector(vel.clone().normalize(),camera.aspect<.85?7:10);
      if(fresh){
        camera.position.copy(p).add(s.plans?new T.Vector3(0,21,26):
          new T.Vector3(camera.aspect<.85?5:s.plan?8:15,12,vel.z>0?-25:25));
        fresh=false;
      }else camera.position.add(target.clone().sub(orbit.target));
      following=true;orbit.target.copy(target);orbit.update();following=false;sky.position.set(p.x,0,p.z);
      renderer.render(scene,camera);
    }
  };
}
