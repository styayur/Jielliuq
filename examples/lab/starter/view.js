import * as T from 'three';

const viewport = document.getElementById('viewport');
const scene = new T.Scene();
scene.background = new T.Color(0xd9e7df);
scene.fog = new T.FogExp2(0xd9e7df, .003);
const camera = new T.PerspectiveCamera(50, 1, .1, 1500);
// A swept wing inside the default body envelope. The dark spine marks forward.
const wing = new T.BufferGeometry();
wing.setAttribute('position', new T.Float32BufferAttribute([
  0, 0, -3.1,  -2.85, 0, 1.4,  0, .55, 1,  2.85, 0, 1.4,  0, -.22, 1,
], 3));
wing.setIndex([0, 1, 2, 0, 2, 3, 0, 4, 1, 0, 3, 4, 1, 4, 2, 2, 4, 3]);
wing.computeVertexNormals();
const plane = new T.Mesh(wing, new T.MeshStandardMaterial({color: 0xff7449, flatShading: true, side: T.DoubleSide}));
const spine = new T.Mesh(new T.SphereGeometry(1, 12, 8), new T.MeshStandardMaterial({color: 0x244541}));
spine.position.set(0, .31, -.2);
spine.scale.set(.33, .38, 1.5);
plane.add(spine);
const sun = new T.DirectionalLight(0xfff9eb, 2.3);
sun.position.set(70, 100, 120);
const ground = new T.GridHelper(1400, 140, 0x52796c, 0x9db6a7);
ground.position.y = -28;
scene.add(plane, sun, new T.HemisphereLight(0xfff8e5, 0x526c68, 2), ground);

let renderer;
try {
  renderer = new T.WebGLRenderer({antialias: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  viewport.append(renderer.domElement);
} catch {
  document.getElementById('render-note').hidden = false;
}

let terrain = new T.Group();
export function showTerrain(colliders, name, visual) {
  const next = new T.Group();
  if (visual) next.add(visual);
  for (const collider of visual ? [] : colliders) {
    const mesh = new T.Mesh(collider.geometry,
      new T.MeshStandardMaterial({color: 0x71988a, side: T.DoubleSide, flatShading: true}));
    if (collider.matrix) mesh.applyMatrix4(collider.matrix);
    const edges = new T.LineSegments(name === 'wall' ? new T.EdgesGeometry(mesh.geometry, 1) : new T.WireframeGeometry(mesh.geometry),
      new T.LineBasicMaterial({color: 0x42695f, transparent: true, opacity: .42}));
    mesh.add(edges);
    next.add(mesh);
  }
  if (name === 'wall') {
    const grid = new T.GridHelper(650, 65, 0x3c6158, 0x55786d);
    grid.rotation.x = Math.PI / 2;
    grid.position.z = .02;
    next.add(grid);
  }
  scene.remove(terrain);
  terrain.traverse(node => { node.geometry?.dispose();
    for (const material of [].concat(node.material ?? [])) {
      for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
      material.dispose();
    } });
  terrain = next;
  scene.add(terrain);
}

const guides = new T.Group();
scene.add(guides);
function marker(radius, color, wireframe = false) {
  const mesh = new T.Mesh(new T.SphereGeometry(radius, 16, 12),
    new T.MeshBasicMaterial({color, wireframe, depthTest: false, depthWrite: false}));
  mesh.renderOrder = 2;
  guides.add(mesh);
  return mesh;
}
const contact = marker(.55, 0x006360);
const envelope = new T.Group();
guides.add(envelope);
const ringPoints = Array.from({length: 64}, (_, i) => {
  const angle = i * 2 * Math.PI / 64;
  return new T.Vector3(Math.cos(angle), Math.sin(angle), 0);
});
const ringGeometry = new T.BufferGeometry().setFromPoints(ringPoints);
const ringMaterial = new T.LineBasicMaterial({color: 0xb77600, depthTest: false, depthWrite: false});
for (const rotation of [[0, 0, 0], [Math.PI / 2, 0, 0], [0, Math.PI / 2, 0]]) {
  const ring = new T.LineLoop(ringGeometry, ringMaterial);
  ring.rotation.set(...rotation);
  ring.renderOrder = 2;
  envelope.add(ring);
}
const obstruction = marker(.85, 0xd52c48);
const eventMarker = marker(1, 0x9138b7, true);
const direction = new T.Vector3();
const normal = new T.ArrowHelper(new T.Vector3(0, 1, 0), new T.Vector3(), 8, 0x006360, 2, 1);
normal.traverse(node => {
  if (node.material) { node.material.depthTest = false; node.material.depthWrite = false; node.renderOrder = 3; }
});
guides.add(normal);
function line(color, capacity) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(capacity * 3), 3));
  geometry.setDrawRange(0, 0);
  const result = new T.Line(geometry, new T.LineBasicMaterial({color, depthTest: false, depthWrite: false}));
  result.frustumCulled = false;
  result.renderOrder = 2;
  guides.add(result);
  return result;
}
const gap = line(0xb77600, 4);
const dimensionOffset = new T.Vector3();
const dimensionStart = new T.Vector3(), dimensionEnd = new T.Vector3();
const worldX = new T.Vector3(1, 0, 0);
export const trailLength = 240;
const path = line(0x425fba, trailLength);
function setPoints(line, points) {
  const positions = line.geometry.attributes.position;
  points.forEach(({x, y, z}, i) => positions.setXYZ(i, x, y, z));
  positions.needsUpdate = true;
  line.geometry.setDrawRange(0, points.length);
}

const chase = new T.Vector3();
const offset = new T.Vector3();
const look = new T.Vector3();
export function updateView(state, inspect, trail, located) {
  const {position, attitude} = state.flight;
  plane.position.copy(position);
  plane.rotation.set(attitude.pitch, attitude.yaw, attitude.roll, 'YXZ');
  guides.visible = inspect;
  const hit = state.contact;
  if (inspect) {
    const radius = state.config?.bodyRadius ?? (hit && hit.distance - state.clearance);
    envelope.visible = Number.isFinite(radius);
    envelope.position.copy(position);
    if (envelope.visible) envelope.scale.setScalar(radius);
    contact.visible = gap.visible = Boolean(hit);
    normal.visible = Boolean(hit?.contact?.normal);
    if (hit) {
      contact.position.copy(hit.point);
      direction.subVectors(position, hit.point).normalize();
      const hullPoint = offset.copy(position).addScaledVector(direction, -radius);
      dimensionOffset.crossVectors(direction, Math.abs(direction.y) < .8 ? T.Object3D.DEFAULT_UP : worldX)
        .normalize().multiplyScalar(.85);
      setPoints(gap, [hit.point, dimensionStart.copy(hit.point).add(dimensionOffset),
        dimensionEnd.copy(hullPoint).add(dimensionOffset), hullPoint]);
      if (normal.visible) {
        normal.position.copy(hit.point);
        normal.setDirection(direction.copy(hit.contact.normal).normalize());
      }
    }
    obstruction.visible = Boolean(state.obstruction?.point);
    if (obstruction.visible) obstruction.position.copy(state.obstruction.point);
    eventMarker.visible = Boolean(located);
    if (located) eventMarker.position.copy(located);
    setPoints(path, trail);
  }
  look.copy(inspect && located ? located : position);
  chase.set(14, 10, 26).applyAxisAngle(T.Object3D.DEFAULT_UP, attitude.yaw).add(look);
  if (hit?.contact?.normal && !located) {
    direction.copy(hit.contact.normal).normalize();
    const distance = offset.subVectors(chase, hit.point).dot(direction);
    if (distance < 3) chase.addScaledVector(direction, 3 - distance);
  }
  camera.position.copy(chase);
  camera.lookAt(look);
}

export function draw() {
  if (!renderer) return;
  const {clientWidth: width, clientHeight: height} = viewport;
  const ratio = renderer.getPixelRatio();
  if (renderer.domElement.width !== Math.floor(width * ratio) ||
      renderer.domElement.height !== Math.floor(height * ratio)) {
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  renderer.render(scene, camera);
}
