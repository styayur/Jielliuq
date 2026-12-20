export const sourceFiles = ['index.html', 'start.js', 'flight.html', 'flight.js', 'view.js', 'flight.css',
  'course.js', 'package.json', 'project.json', 'README.md'];
export const assets = ['worlds/glide-gallery.glb', 'LICENSE.txt', 'CREDITS.md', 'three-LICENSE.txt', 'three-mesh-bvh-LICENSE.txt'];
import metadata from '../../package.json' with {type:'json'};
export const version = metadata.version;
export const vendor = 'vendor/jielliuq-' + version + '.tgz';
