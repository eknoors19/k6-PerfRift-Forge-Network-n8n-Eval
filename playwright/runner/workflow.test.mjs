import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const workflow=JSON.parse(fs.readFileSync(new URL('../orchestration/n8n/playwright-smoke.json',import.meta.url),'utf8'));
const node=(name)=>workflow.nodes.find(n=>n.name===name);
const input=(json)=>({first:()=>({json})});
test('workflow restricts local fixture profiles and routes to fixed authenticated runner',()=>{
  assert.equal(workflow.active,false);
  const code=new Function('$input',node('Validate fixture profile').parameters.jsCode);
  for(const [app,profile] of [['BlazeDemo','blazedemo-smoke'],['Sauce Demo','sauce-smoke'],['All','all-smoke']]) {
    assert.deepEqual(code(input({Application:app})),[{json:{profile}}]);
  }
  assert.throws(()=>code(input({Application:'constructor'})));
  assert.throws(()=>code(input({Application:'https://example.org'})));
  const run=node('Run Playwright').parameters;
  assert.equal(run.method,'POST');
  assert.equal(run.url,'http://127.0.0.1:8668/run');
  assert.equal(run.genericAuthType,'httpHeaderAuth');
  assert.equal(run.jsonBody,'={{ JSON.stringify($json) }}');
});
test('workflow displays authoritative result even if tests fail',()=>{
  const code=new Function('$input',node('Read Playwright result').parameters.jsCode);
  const example={status:'FAIL',target:'fixture',expectedTests:3,counts:{expected:2,unexpected:1,skipped:0,flaky:0},reports:{html:'report.html'}};
  const out=code(input(example))[0].json;
  assert.equal(out.status,'FAIL');
  assert.match(out.message,/Failed: 1/);
  assert.match(out.message,/Passed: 2 \/ 3/);
});
