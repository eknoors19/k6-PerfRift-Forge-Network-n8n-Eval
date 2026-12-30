import http from 'node:http';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs/promises';
import { createWriteStream } from 'node:fs';

const root = fileURLToPath(new URL('../', import.meta.url));
export const profiles = Object.freeze({
  'blazedemo-smoke': { application:'BlazeDemo', files:['tests/blazedemo.spec.ts'], expected:1 },
  'sauce-smoke': { application:'Sauce Demo', files:['tests/sauce-demo.spec.js'], expected:2 },
  'all-smoke': { application:'All', files:['tests/blazedemo.spec.ts','tests/sauce-demo.spec.js'], expected:3 }
});
export function validate(input) {
  if (!input || Array.isArray(input) || typeof input !== 'object' ||
      Object.keys(input).length!==1 || typeof input.profile!=='string' || !Object.hasOwn(profiles,input.profile)) return null;
  return profiles[input.profile];
}
export function classify(exitCode, stats, expected, timedOut=false, errors=[]) {
  if (timedOut) return 'RUNNER_ERROR';
  if (exitCode!==0) return 'FAIL';
  const keys = ['expected','unexpected','flaky','skipped'];
  if (!stats || !keys.every(k=>Number.isInteger(stats[k])&&stats[k]>=0)) return 'INCOMPLETE';
  if (stats.unexpected || stats.flaky || errors.length) return 'FAIL';
  if (stats.expected!==expected || stats.skipped!==0) return 'INCOMPLETE';
  return 'PASS';
}
const auth = (given, token) => {
  if (typeof given!=='string') return false;
  const a=Buffer.from(given), b=Buffer.from(token);
  return a.length===b.length && timingSafeEqual(a,b);
};
const json = (res,status,body) => { res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'}); res.end(JSON.stringify(body)); };
async function run(profileName, profile) {
  const runId = randomUUID(), start = new Date().toISOString();
  const output = path.join(root,'reports','n8n',runId);
  await fs.mkdir(output,{recursive:true});
  const log = createWriteStream(path.join(output,'console.log'));
  let exitCode=null, timedOut=false, launchError=false;
  try {
    const env={...process.env,PW_TARGET:'fixture',PW_REPORT_DIR:output,PLAYWRIGHT_HTML_OPEN:'never'};
    delete env.PW_RUNNER_TOKEN;
    delete env.SAUCE_USER;
    delete env.SAUCE_PASSWORD;
    const child = spawn(process.execPath,[
      path.join(root,'node_modules','@playwright','test','cli.js'),'test',...profile.files,
      '--workers=1','--retries=0','--repeat-each=1'
    ],{cwd:root,stdio:['ignore','pipe','pipe'],env,windowsHide:true});
    // Logs contain only synthetic fixture data; no request token or arbitrary environment sent to reporters.
    child.stdout.pipe(log,{end:false}); child.stderr.pipe(log,{end:false});
    const timer=setTimeout(()=>{timedOut=true; child.kill('SIGTERM');},150_000);
    exitCode=await new Promise(resolve=>{
      child.once('error',()=>{launchError=true; resolve(null);});
      child.once('close',code=>resolve(code));
    });
    clearTimeout(timer);
  } finally { await new Promise(resolve=>log.end(resolve)); }
  let results=null;
  try { results=JSON.parse(await fs.readFile(path.join(output,'results.json'),'utf8')); } catch {}
  const reports={json:null,html:null,junit:null,console:path.relative(root,path.join(output,'console.log')).split(path.sep).join('/')};
  for (const [k,p] of Object.entries({json:'results.json',html:'html/index.html',junit:'junit.xml'})) {
    try { await fs.access(path.join(output,p)); reports[k]=path.relative(root,path.join(output,p)).split(path.sep).join('/'); } catch {}
  }
  let status=launchError||exitCode===null?'RUNNER_ERROR':classify(exitCode,results?.stats,profile.expected,timedOut,results?.errors);
  if (status==='PASS' && (!reports.json||!reports.html||!reports.junit)) status='INCOMPLETE';
  const summary={status,runId,profile:profileName,application:profile.application,target:'synthetic local fixture',start,end:new Date().toISOString(),exitCode,expectedTests:profile.expected,counts:results?.stats??null,reports};
  await fs.writeFile(path.join(output,'summary.json'),JSON.stringify(summary,null,2));
  return summary;
}
export function createServer(token, execute=run) {
  if (typeof token!=='string'||token.length<24) throw new Error('Set PW_RUNNER_TOKEN to a random value at least 24 characters long');
  let busy=false;
  return http.createServer(async(req,res)=>{
    if (req.method==='GET'&&req.url==='/health') return json(res,200,{status:busy?'busy':'ready',target:'fixture'});
    if (req.method!=='POST'||req.url!=='/run') return json(res,404,{status:'NOT_FOUND'});
    if (!auth(req.headers['x-playwright-token'],token)) return json(res,401,{status:'UNAUTHORIZED'});
    if (!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')) return json(res,415,{status:'INVALID_CONTENT_TYPE'});
    let raw='';
    try {
      for await (const c of req) { raw+=c; if (raw.length>2048) return json(res,413,{status:'TOO_LARGE'}); }
      let parsed;
      try { parsed=JSON.parse(raw); } catch { return json(res,400,{status:'INVALID_JSON'}); }
      const profile=validate(parsed);
      if (!profile) return json(res,400,{status:'INVALID_PROFILE'});
      if (busy) return json(res,409,{status:'BUSY'});
      busy=true;
      try { return json(res,200,await execute(parsed.profile,profile)); }
      catch { return json(res,500,{status:'RUNNER_ERROR'}); }
      finally { busy=false; }
    } catch { if(!res.headersSent) json(res,400,{status:'INVALID_REQUEST'}); }
  });
}
if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const server=createServer(process.env.PW_RUNNER_TOKEN);
  server.requestTimeout=10_000;
  server.listen(8668,'127.0.0.1',()=>console.log('Playwright fixture runner listening on http://127.0.0.1:8668'));
}
