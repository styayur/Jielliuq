import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const [url,out]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--use-angle=swiftshader','--enable-webgl','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1160,height:740}});
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  const http=[];page.on('response',r=>{if(r.status()>=400)http.push([r.status(),r.url()]);});
  await page.clock.install();
  await page.goto(url);
  await page.waitForFunction(()=>document.querySelector('#phase').textContent==='FLIGHT');
  const phase=()=>page.locator('#phase').textContent();
  const ready=()=>page.waitForFunction(()=>document.querySelector('#phase').textContent==='FLIGHT');
  async function download(id){const file=page.waitForEvent('download');await page.locator(id).click();return JSON.parse(await readFile(await (await file).path(),'utf8'));}
  const results=[];
  for(const course of ['wall','gallery']){
    if(course==='gallery'){await Promise.all([page.waitForResponse(r=>r.url().endsWith('glide-gallery.glb')),page.locator('#course').selectOption(course)]);await page.waitForFunction(()=>document.querySelector('#course').value==='gallery' && document.querySelector('#telemetry').textContent.includes('66.00'));await ready();}
    await page.locator('#capture').click();
    if(course==='wall'){await page.locator('#play').click();await page.clock.runFor(1300);await page.locator('#play').click();}
    else await page.evaluate(()=>{for(let i=1;i<330;i++)document.querySelector('#step').click();});
    assert.equal(await phase(),'GLIDING',course);
    if(course==='gallery')await page.screenshot({path:out+'/lab.png'});
    await page.locator('#release').click();await page.evaluate(()=>{for(let i=0;i<45;i++)document.querySelector('#step').click();});
    assert.equal(await phase(),'FLIGHT');
    await page.locator('#step').click();
    const report=await download('#report'),record=await download('#record');
    assert.equal(report.version,'0.1.0');assert.equal(report.state.tick,record.replay.commands.at(-1).receipt.tick);
    await page.locator('#reset').click();
    await page.locator('#file').setInputFiles({name:'input.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(record))});
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('已核对'));
    assert.deepEqual((await download('#report')).state,report.state);
    results.push({course,tick:report.state.tick,events:report.events,source:report.source,world:record.replay.world});
  }
  await page.locator('#failure').click();assert.match(await page.locator('#status').textContent(),/NO_SURFACE/);
  await page.setViewportSize({width:390,height:800});await page.locator('#reset').click();
  await page.screenshot({path:out+'/lab-mobile.png'});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);assert.deepEqual(http,[]);
  await writeFile(out+'/lab.json',JSON.stringify({url,browser:browser.version(),results,errors,http},null,2)+'\n');
} finally {await browser.close();}
