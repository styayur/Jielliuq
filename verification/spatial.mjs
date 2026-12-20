import {chromium} from '@playwright/test';
import {mkdir,readFile} from 'node:fs/promises';
import {preview} from 'vite';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const server=await preview({configFile:false,build:{outDir:resolve('modelscope-upload')},preview:{port:0,host:'127.0.0.1'}});
const url='http://127.0.0.1:'+server.httpServer.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--enable-unsafe-swiftshader']});
const folder='release/screens/';
await mkdir(folder,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];
 page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
 const $=s=>page.locator(s), press=k=>page.keyboard.press(k);
 const shot=async n=>page.screenshot({path:folder+n+'.jpg',quality:91});
 page.setDefaultTimeout(14000);
 await page.goto(url+'/?lang=en');
 await $('#clock').getByText('0.00 s').waitFor();
 await shot('desktop');
 await press('b');await shot('library');await press('Escape');
 await press('x');await $('input[name=speed]').fill('54');await $('#apply').click();
 await page.waitForFunction(()=>location.href.includes('speed=54'));
 await press('.');await $('#diag').click();await shot('metrics');
 await press('x');const pending=page.waitForEvent('download');await $('#export').click();
 const replay=JSON.parse(await readFile(await (await pending).path(),'utf8'));
 assert.equal(replay.state.tick,1);
 await $('#record').setInputFiles({name:'flight.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(replay))});
 await page.getByText('Replay verified').waitFor();
 await page.setViewportSize({width:1280,height:720});
 for(const i of [0,1,2,3,4,5,6,7,8,10,11,12]){
   await press('b');await $('[data-i="'+i+'"]').click();
   await page.waitForFunction(n=>new URLSearchParams(location.search).get('experiment')===String(n),i);
   await page.evaluate(()=>{for(let j=0;j<4;j++)document.querySelector('#single').click()});
   assert.match(await $('#clock').innerText(),/0.03/);
   console.log('stepped',i,await $('#scene').innerText());
   if(i===7)await shot('crossing');
 }
 await $('#glb').setInputFiles('acceptance/confluence/issue96.glb');
 await page.getByText('Local GLB',{exact:true}).first().waitFor();
 await press('.');await shot('glb');
 await $('#glb').setInputFiles({name:'invalid.glb',mimeType:'model/gltf-binary',buffer:Buffer.from('bad')});
 await page.getByText(/Load or verification failed/).waitFor();
 await page.setViewportSize({width:390,height:844});
 await page.goto(url+'/?lang=zh&experiment=6');await page.getByText('多面接力',{exact:true}).waitFor();
 await shot('mobile');await press('i');await shot('help');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close()}
