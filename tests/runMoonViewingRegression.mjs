import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const profile=await mkdtemp(join(tmpdir(),'moon-viewing-regression-'));
let complete;
const result=new Promise(resolveResult=>{complete=resolveResult;});
const server=await createServer({
  configFile:false,
  server:{host:'127.0.0.1',port:5198,strictPort:true},
  optimizeDeps:{noDiscovery:true,include:['dexie','astronomy-engine']},
  plugins:[{
    name:'isolated-moon-viewing-tests',
    enforce:'pre',
    resolveId(source,importer){
      if(source==='../../db/index.js' && importer?.replaceAll('\\','/').includes('/moonViewing/moonKeepsakeService.js'))
        return resolve('tests/moonViewingTestDb.js');
    },
    configureServer(vite){
      vite.middlewares.use('/test-result',(req,res)=>{
        let body='';req.on('data',chunk=>{body+=chunk;});
        req.on('end',()=>{res.end('ok');complete(body);});
      });
    },
  }],
});
await server.listen();
const port=server.httpServer.address().port;
const browser=spawn(process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',[
  '--headless','--disable-gpu','--no-first-run','--disable-background-networking',
  '--user-data-dir='+profile,'http://127.0.0.1:'+port+'/tests/moonViewingRegression.html',
],{stdio:'ignore',windowsHide:true});
browser.on('error',error=>complete('FAIL '+error.message));
browser.on('exit',code=>{if(code)complete('FAIL browser exited '+code);});
const timer=setTimeout(()=>complete('FAIL regression timed out'),30000);
try{
  const outcome=await result;console.log(outcome);
  if(!outcome.startsWith('PASS '))process.exitCode=1;
}finally{clearTimeout(timer);browser.kill();await server.close();}