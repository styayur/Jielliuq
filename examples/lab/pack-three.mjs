import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {zipSync} from 'three/addons/libs/fflate.module.js';
import {assets, sourceFiles, vendor} from './starter-files.js';

const [tgz, target] = process.argv.slice(2);
if (!tgz || !target) throw Error('node examples/lab/pack-three.mjs <jielliuq-VERSION.tgz> <three.zip>');
const files = {};
for (const path of [...sourceFiles, ...assets.map(name => 'public/' + name)]) {
  files[path] = await readFile(new URL('./starter/' + path, import.meta.url));
}
if (JSON.parse(files['package.json']).dependencies.jielliuq !== 'file:' + vendor)
  throw Error('Update the starter dependency to match ' + vendor);
files[vendor] = await readFile(tgz);
await mkdir(dirname(resolve(target)), {recursive: true});
await writeFile(target, zipSync(files));
