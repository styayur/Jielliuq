import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {Line2} from 'three/examples/jsm/lines/Line2.js'
import {LineMaterial} from 'three/examples/jsm/lines/LineMaterial.js'
import {LineGeometry} from 'three/examples/jsm/lines/LineGeometry.js'

const colors=[0xe14e18,0x145fda]
const point=p=>new T.Vector3().copy(p)
const up=new T.Vector3(0,1,0)
const initial=new T.Vector3(110,6,-486)
const keyLight=new T.Vector3(650,900,-350)
function clear(group){
  for(const object of group.children){
    object.geometry?.dispose()
    object.material?.dispose()
  }
  group.clear()
}

export function view(host){
  const renderer=new T.WebGLRenderer({antialias:true})
  renderer.setPixelRatio(Math.min(1.5,devicePixelRatio))
  renderer.setClearColor(0xcde5e7)
  host.append(renderer.domElement)
  const scene=new T.Scene(),terrain=new T.Group(),routes=new T.Group()
  const sky=new T.HemisphereLight(0xfffef2,0x9bc0ba,1.8)
  const sun=new T.DirectionalLight(0xfff2d2,1.55)
  sun.position.copy(keyLight)
  scene.add(terrain,routes,sky,sun)
  const camera=new T.OrthographicCamera(-1,1,1,-1,1,12000)
  const controls=new OrbitControls(camera,renderer.domElement)
  controls.maxPolarAngle=Math.PI*.48
  controls.minZoom=.4
  controls.maxZoom=32
  let marker=[],impact,scale=1
  function draw(){
    scale=(camera.right-camera.left)/host.clientWidth/camera.zoom
    for(const item of marker)item.scale.setScalar(9*scale)
    if(impact)impact.scale.setScalar(5*scale)
    renderer.render(scene,camera)
  }
  function resize(){
    const w=host.clientWidth,h=host.clientHeight
    renderer.setSize(w,h,false)
    const aspect=w/h,width=Math.max(1700,1050*aspect)
    Object.assign(camera,{left:-width/2,right:width/2,top:width/(2*aspect),bottom:-width/(2*aspect)})
    camera.updateProjectionMatrix()
    draw()
  }
  function frame(target=initial,zoom=1){
    camera.zoom=zoom
    controls.target.copy(target)
    camera.position.copy(controls.target).add(new T.Vector3(2220,2580,680))
    camera.updateProjectionMatrix()
    controls.update()
    draw()
  }
  function map(meshes,metadata){
    clear(terrain)
    clear(routes)
    marker=[];impact=null
    for(const {origin,positions,colors} of meshes){
      const geometry=new T.BufferGeometry()
      geometry.setAttribute('position',new T.BufferAttribute(positions,3))
      geometry.setAttribute('color',new T.BufferAttribute(colors,3))
      geometry.computeVertexNormals()
      const mesh=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
      mesh.position.copy(origin)
      terrain.add(mesh)
    }
    const water=new T.Mesh(new T.PlaneGeometry(660,1540),new T.MeshBasicMaterial({color:0x418b9b}))
    water.rotation.x=-Math.PI/2
    water.position.set(110,0,-550)
    terrain.add(water)
    for(const gate of metadata.gates){
      const ring=new T.Mesh(new T.TorusGeometry(gate.radius,1.9,6,32),new T.MeshBasicMaterial({color:0xfff9d5}))
      ring.position.copy(gate.position)
      terrain.add(ring)
    }
    frame()
  }
  function paths(runs){
    clear(routes)
    marker=[];impact=null
    for(const [i,run] of runs.entries()){
      const samples=run.samples.map(s=>point(s.position))
      if(run.witness?.center)samples.push(point(run.witness.center))
      const points=samples.flatMap(p=>p.toArray())
      if(points.length>=6){
        for(const [linewidth,color] of [[7,0xfffff5],[4,colors[i]]]){
          const line=new Line2(new LineGeometry().setPositions(points),
            new LineMaterial({color,linewidth,depthTest:false,depthWrite:false}))
          line.renderOrder=linewidth===7?1:2
          routes.add(line)
        }
      }
      const pin=new T.Mesh(new T.ConeGeometry(.74,2.6,5),new T.MeshBasicMaterial({color:colors[i],depthTest:false}))
      pin.renderOrder=4
      routes.add(pin)
      marker.push(pin)
    }
    const contact=runs.find(r=>r.witness?.point)?.witness
    if(contact){
      impact=new T.Mesh(new T.SphereGeometry(1,16,10),new T.MeshBasicMaterial({color:0x831c1a,depthTest:false}))
      impact.position.copy(contact.point)
      impact.renderOrder=5
      routes.add(impact)
    }
  }
  function move(states){
    for(const [i,{position,velocity}] of states.entries()){
      marker[i].position.copy(position)
      marker[i].quaternion.setFromUnitVectors(up,point(velocity).normalize())
    }
    draw()
  }
  controls.addEventListener('change',draw)
  frame()
  new ResizeObserver(resize).observe(host)
  resize()
  return {map,paths,move,reset:()=>frame(),focus:()=>{if(impact)frame(impact.position,10)}}
}
