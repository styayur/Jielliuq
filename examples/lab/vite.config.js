import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {vendor, version} from './starter-files.js';

const workspaceFile = path => new URL('../../' + path, import.meta.url);
const previewFiles = new Map([
  ['/evidence/model.json', 'release/model.json'],
  ['/guide.md', 'docs/START.md'], ['/GEOMETRY.md', 'docs/GEOMETRY.md'],
  ['/ADAPTIVE.md', 'docs/ADAPTIVE.md'],
  ['/' + vendor, 'release/jielliuq-' + version + '.tgz'],
  ...['three', 'minimal', 'agent'].map(name => ['/starters/' + name + '.zip', 'release/jielliuq-' + name + '-' + version + '.zip'])
]);

export default {
  // The standalone starter installs the release. Its Lab preview uses the workspace engine.
  resolve: {alias: ['jielliuq/three', 'jielliuq'].map(name => ({
    find: new RegExp('^' + name + '$'),
    replacement: fileURLToPath(workspaceFile('dist/' + (name === 'jielliuq' ? 'index' : 'three') + '.js'))
  }))},
  plugins: [{
    name: 'lab-release-preview',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = previewFiles.get(req.url?.split('?')[0]);
        if (!path || req.method !== 'GET') return next();
        try {
          const bytes = await readFile(workspaceFile(path));
          res.setHeader('Content-Type', path.endsWith('.md') ? 'text/markdown; charset=utf-8' :
            path.endsWith('.json') ? 'application/json' : 'application/octet-stream');
          res.end(bytes);
        } catch { res.writeHead(404).end('Run npm run build:lab to prepare release downloads.'); }
      });
    }
  }]
};
