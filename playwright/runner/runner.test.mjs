import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, validate, classify } from './server.mjs';
const token='synthetic-test-token-only-with-24-chars';
test('allowlist rejects command injection and extra fields',()=>{
  assert.equal(validate({profile:'all-smoke'}).expected,3);
  for(const body of [{profile:'__proto__'},{profile:'all-smoke',command:'whoami'},{profile:'x;ls'},null,[]]) assert.equal(validate(body),null);
});
test('classify fails closed on missing or mismatched evidence',()=>{
  const stats={expected:3,unexpected:0,flaky:0,skipped:0};
  assert.equal(classify(0,stats,3),'PASS');
  assert.equal(classify(1,stats,3),'FAIL');
  assert.equal(classify(0,null,3),'INCOMPLETE');
  assert.equal(classify(0,{...stats,skipped:1},3),'INCOMPLETE');
  assert.equal(classify(0,{...stats,flaky:1},3),'FAIL');
  assert.equal(classify(0,stats,3,true),'RUNNER_ERROR');
});
test('HTTP token, body validation and busy lock',async()=>{
  let release;
  const gate=new Promise(resolve=>release=resolve);
  let calls=0;
  const server=createServer(token,async()=>{calls++;await gate;return {status:'PASS'};});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  const run=(body,key=token)=>fetch(base+'/run',{method:'POST',headers:{'x-playwright-token':key,'content-type':'application/json'},body:JSON.stringify(body)});
  try {
    assert.equal((await run({profile:'all-smoke'},'wrong')).status,401);
    assert.equal((await run({profile:'all-smoke',url:'https://example.org'})).status,400);
    const first=run({profile:'all-smoke'});
    while (!calls) await new Promise(resolve=>setTimeout(resolve,10));
    assert.equal((await run({profile:'all-smoke'})).status,409);
    release();
    assert.equal((await first).status,200);
    assert.equal(calls,1);
  } finally { release(); await new Promise(resolve=>server.close(resolve)); }
});
