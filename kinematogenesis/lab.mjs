// Root candidates share the official SDK and Lab. Historical CI checks out the alpha commit.
if(!process.argv[2]){
  const {execFileSync}=await import('node:child_process');
  execFileSync(process.execPath,['verification/spatial.mjs'],{stdio:'inherit'});
  process.exit(0);
}
import {strict as assert} from 'node:assert';
import {execSync} from 'node:child_process';
import {cpSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build,preview} from 'vite';
import {chromium} from '@playwright/test';

const dir=fileURLToPath(new URL('.',import.meta.url));
const dest=resolve(process.argv[2] || join(dir,'../release/alpha'));
const cwd=mkdtempSync(join(tmpdir(),'jielliuq-lab-'));
const site=join(dest,'lab');
const archive='jielliuq-0.7.0-alpha.1.tgz';
try{
  for(const folder of ['starter','lab'])cpSync(join(dir,folder),cwd,{recursive:true});
  cpSync(join(dest,archive),join(cwd,archive));
  execSync('npm ci --prefer-offline --no-audit --no-fund --ignore-scripts',{cwd,stdio:'inherit'});
  await build({root:cwd,base:'./',configFile:false,build:{outDir:site,emptyOutDir:false}});
  writeFileSync(join(site,'README.txt'),'Serve this extracted folder via local HTTP, for example python -m http.server 8800. Open http://localhost:8800/ in a WebGL2 browser.\n解压后执行 python -m http.server 8800，在支持 WebGL2 的浏览器打开 http://localhost:8800/ 。\n');
  for(const name of ['LICENSE','CREDITS.md'])cpSync(join(dir,'..',name),join(site,name));
}finally{
  rmSync(cwd,{recursive:true,force:true});
}
const server=await preview({configFile:false,build:{outDir:site},preview:{host:'127.0.0.1',port:0}});
try{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,
    args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:1100,height:760}});
    const url='http://127.0.0.1:'+server.httpServer.address().port;
    const report={browser:browser.version(),scenarios:[],errors:[]};
    page.on('pageerror',err=>report.errors.push(err.message));
    await page.goto(url);
    for(const [i,end] of [480,480,75,192].entries()){
      if(i===2)await page.setViewportSize({width:390,height:745});
      await page.selectOption('#preset',String(i));
      await page.locator('[data-tick="0"]').waitFor();
      await page.click('#step');
      await page.locator('[data-tick="1"]').waitFor();
      if(i===1)await page.click('#lang');
      if(i===0){
        await page.click('#info');
        await page.locator('dialog[open]').waitFor();
        await page.keyboard.press('Escape');
      }
      const name=await page.locator('#title').textContent();
      const start=await page.locator('#status').getAttribute('data-phase');
      assert.equal(start,i===0?'CAPTURING':'GLIDING');
      await page.click('#play');
      if(i<=1){
        await page.waitForFunction(()=>Number(document.querySelector('#status').dataset.tick)>165);
        assert.equal(await page.locator('#status').getAttribute('data-phase'),'GLIDING');
        await page.screenshot({path:join(dest,'scenario-'+i+'.png')});
      }
      await page.locator('[data-tick="'+end+'"][data-phase="'+(i===2?'BLOCKED':'FLIGHT')+'"]').waitFor();
      if(i>=2)await page.screenshot({path:join(dest,'scenario-'+i+'.png')});
      const status=await page.locator('#status').innerText();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.querySelector("#status").getBoundingClientRect().bottom<innerHeight));
      report.scenarios.push({name,start,status});
      console.log(name,start,status);
      await page.click('#reset');
      await page.locator('[data-tick="0"]').waitFor();
    }
    assert.deepEqual(report.errors,[]);
    writeFileSync(join(dest,'browser.json'),JSON.stringify(report,null,2)+'\n');
  }finally{await browser.close()}
}finally{await server.close()}
