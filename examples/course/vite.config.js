import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('./',import.meta.url))
const text=path=>readFileSync(root+path,'utf8')
const packages=[
  ['Jielliuq 0.12.0','node_modules/jielliuq/LICENSE','https://github.com/styayur/Jielliuq/tree/v0.12.0'],
  ['V2Wpro stream 0.15.0','node_modules/v2w-stream/LICENSE','https://github.com/styayur/V2Wpro/tree/27bc2b05be037c080b7af819d9d7372ed6c5e00e/stream'],
  ['Three.js 0.187.0','../../node_modules/three/LICENSE','https://github.com/mrdoob/three/tree/r187'],
  ['three-mesh-bvh 0.10.0','../../node_modules/three-mesh-bvh/LICENSE','https://github.com/gkjohnson/three-mesh-bvh/tree/v0.10.0'],
]
export default {
  root,base:'./',
  plugins:[{
    name:'course-source',
    generateBundle(){
      const publish=(fileName,source)=>this.emitFile({type:'asset',fileName,source})
      const licences=packages.map(([name,path,url],i)=>{
        publish('source/license-'+i+'.txt',text(path))
        return '<li><a href="'+url+'">'+name+'</a> · <a href="source/license-'+i+'.txt">License</a></li>'
      })
      const files=['README.md','package.json','highport.json','check.mjs','install.mjs','simulation.js',
        'course-worker.js','main.js','index.html','style.css','view.js','vite.config.js']
      files.push('../lab/style.css','../lab/starter/flight.css')
      const links=files.map(file=>{
        const name='source/'+file.replace('../lab/','lab/').replaceAll('/','-')+'.txt'
        publish(name,text(file))
        return '<li><a href="'+name+'">'+file+'</a></li>'
      })
      publish('source.html','<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">'+
        '<title>Course · Source</title><style>body{font:16px/1.7 system-ui;margin:4vh auto;padding:1rem;max-width:42rem}a{color:#145443}</style>'+
        '<a href="./">← 试飞</a><h1>港湾试飞 · Source</h1><p>AGPL-3.0-only · <a href="source/license-0.txt">License</a></p>'+
        '<ul>'+links.join('')+'</ul><h2>Dependencies</h2><ul>'+licences.join('')+'</ul>')
    },
  }],
}
