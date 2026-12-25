import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Aggregate raw k6 points by transaction, method, normalized URL and resource type.
function aggregate(points) {
    const grouped = new Map();
    const metrics = new Set(['blazedemo_network_count','blazedemo_network_duration','blazedemo_network_error_rate']);
    for (const point of points) {
        if (point.type !== 'Point' || !metrics.has(point.metric)) continue;
        const tags = point.data?.tags || {};
        if (!tags.transaction || !tags.endpoint || !tags.method) continue;
        const key = JSON.stringify([tags.transaction,tags.method,tags.endpoint,tags.resource_type || 'Unknown']);
        if (!grouped.has(key)) {
            const host = (String(tags.endpoint).match(/^https?:\/\/([^/:?#]+)(?::\d+)?(?:[/?#]|$)/i)?.[1] || '').toLowerCase();
            grouped.set(key,{transaction:tags.transaction,method:tags.method,endpoint:tags.endpoint,
                type:tags.resource_type || 'Unknown',
                party:host === 'blazedemo.com' || host.endsWith('.blazedemo.com') ? 'First-party' : host ? 'Third-party' : 'Unknown',
                count:0,pass:0,fail:0,durations:[],statuses:new Map(),native:0,approx:0});
        }
        const row = grouped.get(key), value = Number(point.data.value);
        if (point.metric === 'blazedemo_network_count') {
            row.count += value;
            const status = tags.http_status || 'Unknown';
            row.statuses.set(status,(row.statuses.get(status)||0)+value);
        } else if (point.metric === 'blazedemo_network_error_rate') {
            if (value === 1) row.fail++; else if (value === 0) row.pass++;
        } else if (Number.isFinite(value) && value >= 0) {
            row.durations.push(value);
            if (tags.timing_source === 'Native') row.native++;
            if (tags.timing_source === 'Approx') row.approx++;
        }
    }
    function percentile(values,p) {
        if (!values.length) return null;
        const i=(values.length-1)*p,lo=Math.floor(i),hi=Math.ceil(i);
        return values[lo]+(values[hi]-values[lo])*(i-lo);
    }
    const seconds = ms => ms === null ? '' : (ms/1000).toFixed(3);
    return [...grouped.values()].sort((a,b)=>a.transaction.localeCompare(b.transaction)||a.endpoint.localeCompare(b.endpoint)||a.method.localeCompare(b.method)||a.type.localeCompare(b.type))
        .map(r=>{
            const d=r.durations.sort((a,b)=>a-b);
            return [r.transaction,r.method,r.endpoint,r.type,r.party,
                [...r.statuses.entries()].sort().map(([status,n])=>status+':'+n).join('; '),
                seconds(d.length?d.reduce((a,b)=>a+b,0)/d.length:null),
                seconds(percentile(d,.5)),seconds(percentile(d,.9)),seconds(percentile(d,.95)),
                d.length,r.count,r.pass,r.fail,r.native,r.approx];
        });
}
const columns=['Transaction','Method','URL','Type','Party','Status counts','Avg (s)','p50 (s)','p90 (s)','p95 (s)','Timed','Count','Pass','Fail','Native','Approx'];
function csvLine(row) {
    return row.map(value=>'"'+String(value).replace(/"/g,'""')+'"').join(',');
}
function table(rows) {
    const lines=[columns,...rows.map(row=>row.map(value=>value===''?'-':String(value)))];
    const sizes=columns.map((_,i)=>Math.max(...lines.map(row=>String(row[i]).length)));
    const format=row=>row.map((value,i)=>String(value).padEnd(sizes[i])).join(' | ');
    return [format(lines[0]),sizes.map(n=>'-'.repeat(n)).join('-+-'),...lines.slice(1).map(format)].join('\n');
}


// Run exactly one public demo journey, then print a clean flat table and export CSV.
const root = fileURLToPath(new URL('../../../../',import.meta.url));
const start = new Date().toISOString();
const runId = start.replace(/[:.]/g,'-') + '-' + process.pid;
const reports = join(root,'reports');
mkdirSync(reports,{recursive:true});
const rawPath = join(reports,'network-' + runId + '.json');
const csvPath = join(reports,'network-' + runId + '.csv');
const entry = join(root,'test','testcases','blazedemo','network','blazedemo-network.js');

const result = spawnSync('k6', ['run','-e','RUN_MODE=iterations','-e','VUS=1','-e','ITERATIONS=1',
    '-e','NETWORK_TABLE=0','-e','NETWORK_RAW=0','--out','json=' + rawPath,entry],
    {cwd:root,stdio:'inherit'});
if (result.error) {
    console.error('Could not execute k6: ' + result.error.message);
    process.exitCode = 1;
} else {
    // Preserve failing k6 exit status even if a partial report can be produced.
    process.exitCode = result.status ?? 1;
    try {
        const points = readFileSync(rawPath,'utf8').split(/\r?\n/).filter(line=>line.trim()).map(line=>JSON.parse(line));
        const rows = aggregate(points);
        console.log('\nBLAZEDEMO NETWORK SUMMARY - seconds');
        console.log(rows.length ? table(rows) : 'No network request metric points captured.');
        const data = [csvLine(['RunId','RunStartUtc','K6ExitCode',...columns]),
            ...rows.map(row=>csvLine([runId,start,result.status ?? 1,...row]))].join('\r\n') + '\r\n';
        writeFileSync(csvPath,data,'utf8');
        console.log('\nCSV: ' + csvPath);
        console.log('Raw k6 metrics: ' + rawPath);
        console.log('Count/Pass/Fail apply to observed requests. Status >=400, unknown status or failed request counts as failure.');
        console.log('Timed = available duration samples; Native and Approx count timing sources. Untimed requests have blank timing cells.');
        console.log('Percentiles are interpolated over captured durations only. Cached assets and event-based estimates can appear near zero.');
        if (rows.some(row=>row[11]!==row[12]+row[13])) console.warn('Warning: some counts do not reconcile; capture may be incomplete.');
        if (!rows.length) process.exitCode = process.exitCode || 1;
    } catch (error) {
        console.error('Network summary could not be produced: ' + error.message);
        process.exitCode = process.exitCode || 1;
    }
}
