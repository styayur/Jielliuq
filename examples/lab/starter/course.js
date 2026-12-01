import {BoxGeometry, LoadingManager} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createStaticWorld, sceneColliders} from 'jielliuq/three';

export const galleryPath = './worlds/glide-gallery.glb';
export const localPath = './worlds/import.glb';

export function defaultSpawn(name) {
  return {position: name === 'wall' ? {x: 0, y: 0, z: 42} : {x: 0, y: 8.599486291408539, z: 112},
    yaw: 0, speed: name === 'wall' ? 84 : 66};
}

async function readScene(bytes) {
  // The project ZIP contains one self-contained binary glTF.
  const manager = new LoadingManager();
  manager.setURLModifier(url => {
    if (/^(blob:|data:)/.test(url)) return url;
    throw Error('请把外部纹理和缓冲区嵌入 GLB');
  });
  if (new DataView(bytes).getUint32(0, true) !== 0x46546c67) throw Error('需要二进制 GLB');
  const gltf = await new GLTFLoader(manager).parseAsync(bytes, '');
  if (gltf.animations.length) throw Error('请选择静态 GLB');
  return gltf.scene;
}

export async function loadCourse(project, bytes) {
  const {course: name, collisionMeshes, spawn} = project;
  let colliders, visual;
  if (name === 'wall') {
    colliders = [{id: 'wall', geometry: new BoxGeometry(650, 650, .12).translate(0, 0, -.06)}];
  } else {
    if (!['gallery', 'local'].includes(name)) throw Error('未知场景');
    if (!bytes) {
      const res = await fetch(project.asset ?? (name === 'gallery' ? galleryPath : localPath));
      if (!res.ok) throw Error('GLB HTTP ' + res.status);
      bytes = await res.arrayBuffer();
    }
    const scene = await readScene(bytes);
    const meshes = [];
    scene.traverse(node => {
      if (!node.isMesh) return;
      if (!node.name) node.name = 'mesh-' + meshes.length;
      meshes.push(node.name);
    });
    colliders = sceneColliders(scene, collisionMeshes?.length ? collisionMeshes : meshes);
    if (name === 'local') visual = scene;
  }
  const world = await createStaticWorld(colliders);
  return {name, colliders, world, visual, initial: {episodeId: name, seed: 11, spawn: spawn ?? defaultSpawn(name)}};
}
