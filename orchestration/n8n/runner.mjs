import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, statSync, realpathSync } from 'node:fs';
import { join, resolve, relative, isAbsolute, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Local-only learning runner. No arbitrary command, URL, VU count or duration input.
const root = fileURLToPath(new URL('../../', import.meta.url));
const reports = join(root, 'reports');
const port = 8667;
const token = process.env.PERFRIFT_RUNNER_TOKEN;
if (!token || token.length < 24) throw new Error('Set PERFRIFT_RUNNER_TOKEN to a random secret of at least 24 characters.');

const profiles = {
    "BlazeDemo|Browser|Smoke": {
        "app": "BlazeDemo",
        "type": "Browser",
        "entry": "test/testcases/blazedemo/browser/blazedemo-browser.js",
        "kind": "k6"
    },
    "BlazeDemo|Network|Smoke": {
        "app": "BlazeDemo",
        "type": "Network",
        "entry": "test/testcases/blazedemo/network/network-report.mjs",
        "kind": "node",
        "networkPrefix": "blazedemo"
    },
    "Restful Booker|API|Smoke": {
        "app": "Restful Booker",
        "type": "API",
        "entry": "test/testcases/restful-booker/api/restful-booker-api.js",
        "kind": "k6"
    },
    "Sauce Demo|Browser|Smoke": {
        "app": "Sauce Demo",
        "type": "Browser",
        "entry": "test/testcases/sauce-demo/browser/saucedemo-browser.js",
        "kind": "k6"
    },
    "Sauce Demo|Network|Smoke": {
        "app": "Sauce Demo",
        "type": "Network",
        "entry": "test/testcases/sauce-demo/network/network-report.mjs",
        "kind": "node",
        "networkPrefix": "saucedemo"
    }
};
function selectProfile(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
    if (Object.keys(input).some(key => !['application','testType','profile'].includes(key))) return null;
    if (![input.application,input.testType,input.profile].every(value => typeof value === 'string')) return null;
    const key = [input.application,input.testType,input.profile].join('|');
    return Object.prototype.hasOwnProperty.call(profiles,key) ? profiles[key] : null;
}
function authorized(value) {
    if (typeof value !== 'string') return false;
    const supplied = Buffer.from(value), expected = Buffer.from(token);
    return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}
function reply(res, status, payload) {
    res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store' });
    res.end(JSON.stringify(payload));
}
async function readInput(req) {
    let data = '';
    for await (const chunk of req) {
        data += chunk;
        if (Buffer.byteLength(data) > 4096) throw new Error('Input too large');
    }
    return JSON.parse(data);
}
function runProcess(executable, args, env) {
    return new Promise(resolveRun => {
        let output = '', errors = '', launchError = false, ended = false;
        const cap = 1024 * 1024;
        const child = spawn(executable,args,{cwd:root,env,windowsHide:true,shell:false,stdio:['ignore','pipe','pipe']});
        child.stdout.on('data', chunk => { output = (output + chunk).slice(-cap); });
        child.stderr.on('data', chunk => { errors = (errors + chunk).slice(-cap); });
        child.on('error', error => { launchError = true; errors += '\n' + error.message; });
        child.on('close',(code,signal) => {
            if (ended) return;
            ended = true;
            resolveRun({code,signal,output,errors,launchError});
        });
    });
}
function reportPath(file, extension) {
    if (!file) return null;
    try {
        const path = realpathSync(resolve(root,file));
        const rel = relative(realpathSync(reports),path);
        if (!rel || rel.startsWith('..') || isAbsolute(rel) || extname(path) !== extension || !statSync(path).isFile() || statSync(path).size === 0) return null;
        return path;
    } catch { return null; }
}
function checksFrom(output) {
    const match = output.match(/Checks passed:\s*(\d+)\s*\/\s*(\d+)/);
    const journeys = output.match(/Completed journeys:\s*(\d+)/);
    return { passed:match ? Number(match[1]) : null, total:match ? Number(match[2]) : null,
        journeys:journeys ? Number(journeys[1]) : null };
}
function assess(code, checks, raw, csvRequired, csv, launchError) {
    if (launchError || code === null) return 'RUNNER_ERROR';
    if (code !== 0) return 'FAIL';
    if (!raw || (csvRequired && !csv) || checks.total === null || checks.journeys === null) return 'INCOMPLETE';
    if (checks.total === 0 || checks.passed !== checks.total || checks.journeys !== 1) return 'FAIL';
    return 'PASS';
}
function networkCounts(raw,prefix) {
    if (!raw || !prefix) return null;
    try {
        let count = 0, pass = 0, fail = 0;
        for (const line of readFileSync(raw,'utf8').split(/\r?\n/)) {
            if (!line.trim()) continue;
            const point = JSON.parse(line);
            if (point.type !== 'Point') continue;
            if (point.metric === prefix + '_network_count') count += Number(point.data.value);
            if (point.metric === prefix + '_network_error_rate') {
                if (point.data.value === 1) fail++; else if (point.data.value === 0) pass++;
            }
        }
        return {count,pass,fail,reconciled:count===pass+fail};
    } catch { return null; }
}
async function execute(profile) {
    const startedUtc = new Date().toISOString();
    const runId = startedUtc.replace(/[:.]/g,'-') + '-' + randomUUID().slice(0,8);
    const runDir = join(reports,'n8n',runId);
    mkdirSync(runDir,{recursive:true});
    const rawOutput = join(runDir,'k6-metrics.json');
    const env = {...process.env};
    delete env.PERFRIFT_RUNNER_TOKEN;
    // Protect runner profiles from inherited k6 options that could change workload or output.
    for (const key of Object.keys(env)) if (key.startsWith('K6_') && !['K6_BROWSER_EXECUTABLE_PATH','K6_BROWSER_HEADLESS'].includes(key)) delete env[key];
    delete env.BASE_URL;
    env.RUN_MODE = 'iterations'; env.VUS = '1'; env.ITERATIONS = '1';
    env.NETWORK_RAW = '0'; env.NETWORK_TABLE = '0';
    const executable = profile.kind === 'node' ? process.execPath : 'k6';
    const args = profile.kind === 'node' ? [profile.entry]
        : ['run','-e','RUN_MODE=iterations','-e','VUS=1','-e','ITERATIONS=1','--out','json='+rawOutput,profile.entry];
    const result = await runProcess(executable,args,env);
    const combined = result.output + '\n' + result.errors;
    const checks = checksFrom(combined);
    const raw = profile.kind === 'node' ? reportPath(combined.match(/^Raw k6 metrics:\s*(.+)$/m)?.[1]?.trim(),'.json') : reportPath(rawOutput,'.json');
    const csv = profile.kind === 'node' ? reportPath(combined.match(/^CSV:\s*(.+)$/m)?.[1]?.trim(),'.csv') : null;
    let status = assess(result.code,checks,raw,profile.kind==='node',csv,result.launchError);
    const network = networkCounts(raw,profile.networkPrefix);
    if (status === 'PASS' && profile.networkPrefix && (!network || !network.reconciled || network.count === 0)) status = 'INCOMPLETE';
    const outcome = {runId,application:profile.app,testType:profile.type,profile:'Smoke',startedUtc,
        finishedUtc:new Date().toISOString(),status,exitCode:result.code,checks,network,
        rawReport:raw ? relative(root,raw) : null,csvReport:csv ? relative(root,csv) : null,
        summaryReport:relative(root,join(runDir,'summary.json'))};
    // Use synthetic demo data only. Logs stay local and are not returned by the API.
    writeFileSync(join(runDir,'console.log'),combined,'utf8');
    writeFileSync(join(runDir,'summary.json'),JSON.stringify(outcome,null,2)+'\n','utf8');
    return outcome;
}
let busy = false;
const server = createServer(async(req,res)=>{
    if (req.method === 'GET' && req.url === '/health') return reply(res,200,{status:'ready',busy});
    if (req.method !== 'POST' || req.url !== '/run') return reply(res,404,{error:'Not found'});
    if (!authorized(req.headers['x-perfrift-token'])) return reply(res,401,{error:'Unauthorized'});
    let input;
    try { input=await readInput(req); } catch { return reply(res,400,{error:'Invalid or oversized JSON'}); }
    const profile=selectProfile(input);
    if (!profile) return reply(res,400,{error:'Unsupported application/test/profile combination'});
    if (busy) return reply(res,409,{error:'One test is already running. Wait for completion.'});
    busy=true;
    try { reply(res,200,await execute(profile)); }
    catch (error) { console.error('Runner error:',error.message); reply(res,500,{error:'Runner failed; inspect local terminal'}); }
    finally { busy=false; }
});
server.requestTimeout=30000;
server.timeout=0;
server.listen(port,'127.0.0.1',()=>console.log('PerfRift runner listening on http://127.0.0.1:'+port+' (local only)'));
