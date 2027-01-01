import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const base='https://styayur.github.io/Jielliuq/'
const expected=JSON.parse(readFileSync('reference/release.json'))
const digest=s=>createHash('sha256').update(s).digest('hex')
const observed={},errors=[]
for(const name of ['index.html','source.html','release.json','archive/0.11.0/release.json',...readdirSync('reference/course',{recursive:true,withFileTypes:true}).filter(i=>i.isFile()).map(i=>i.parentPath.slice('reference/'.length)+'/'+i.name)]){
  const r=await fetch(base+name,{cache:'no-store'})
  assert.equal(r.status,200,name)
  observed[name]=digest(Buffer.from(await r.arrayBuffer()))
  assert.equal(observed[name],digest(readFileSync('reference/'+name)),name)
}
assert.equal(expected.version,'0.12.0')
mkdirSync('receipt')
const browser=await chromium.launch({channel:'chromium',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage({viewport:{width:1280,height:760},locale:'zh-CN'})
  page.setDefaultTimeout(120000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  await page.goto(base)
  await page.locator('#library').click()
  const nav=page.locator('#inside .port-course')
  await nav.click()
  await page.waitForURL(base+'course/')
  await page.locator('#focus').click()
  await page.screenshot({path:'receipt/contact.jpg',quality:88})
  async function report(file){
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#report').click()])
    const data=JSON.parse(readFileSync(await download.path()))
    assert.equal(data.format,'jielliuq-course-study/1')
    assert.equal(data.runs.length,2)
    assert.equal(data.runs[0].through,'CLEAR')
    assert.equal(data.runs[0].tail,'HIT')
    writeFileSync('receipt/'+file+'.json',JSON.stringify(data))
    console.log(file, data.runs.map(r=>[r.through,r.tail,r.passed]))
    return data
  }
  const before=await report('before')
  await page.locator('#respond').click()
  await page.waitForFunction(()=>document.getElementById('baseline').textContent.includes('B 为调整'))
  const after=await report('after')
  assert(after.proposal && after.runs[1].tail==='CLEAR')
  await page.setViewportSize({width:390,height:844})
  await page.locator('#atlas').setInputFiles('examples/course/highport.json')
  await page.waitForFunction(()=>!document.getElementById('baseline').textContent.includes('B 为调整')&&
    !document.getElementById('play').disabled)
  await page.locator('#play').click()
  await page.waitForFunction(()=>document.getElementById('seek').valueAsNumber>5)
  await page.locator('#play').click()
  await page.screenshot({path:'receipt/mobile.jpg',quality:90,fullPage:true})
  assert.deepEqual(errors,[])
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  writeFileSync('receipt/verified.json',JSON.stringify({base,files:observed,errors,simulatedPhone:true,
    hardware:false,source:expected.sourceCommit,initial:before.runs.map(r=>r.tail),adjusted:after.runs.map(r=>r.tail)},null,2))
}finally{await browser.close()}
