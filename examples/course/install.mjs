// Keep the published lab and the SDK release tree independent of this example.
// Resolve the two original public entry points in this directory only.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync, mkdirSync, mkdtempSync, renameSync, existsSync, readdirSync, rmSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const modules=fileURLToPath(new URL('./node_modules/', import.meta.url))
const packets=[
  ['jielliuq','0.12.0','29d9f5024ee3cad486e0992df67d9d6c1de303e12015414a3edf53e6c4e62f10'],
  ['v2w-stream','0.15.0','d3e5a68d71b99ba9bd092385718567021a058a4ab6af080fa392c0e361892ebc'],
]
assert.equal(process.argv.length,4,'node examples/course/install.mjs JIELLIUQ.tgz V2W_STREAM.tgz')
mkdirSync(modules,{recursive:true})
function contents(folder){
  return readdirSync(folder,{recursive:true,withFileTypes:true}).filter(d=>d.isFile()).map(entry=>{
    const path=join(entry.parentPath,entry.name)
    return path.slice(folder.length)+':'+createHash('sha256').update(readFileSync(path)).digest('hex')
  }).sort()
}
for(const [i,[name,version,expected]] of packets.entries()){
  const path=resolve(process.argv[i+2])
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),expected,name+' package checksum')
  const temp=mkdtempSync(join(modules,'.packet-'))
  try{
    execFileSync('tar',['-xzf',path,'-C',temp])
    const root=join(temp,'package'),target=join(modules,name)
    const pkg=JSON.parse(readFileSync(join(root,'package.json')))
    assert.equal(pkg.name,name)
    assert.equal(pkg.version,version)
    if(existsSync(target))assert.deepEqual(contents(target),contents(root),'Existing '+name+' files differ')
    else renameSync(root,target)
  }finally{rmSync(temp,{recursive:true})}
  console.log(name,version,expected)
}
