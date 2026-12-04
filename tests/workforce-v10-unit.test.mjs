import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cairoSlot} from '../functions/_workforce-v10.js';
import {onRequest} from '../functions/api/ops/workforce-v10.js';
test('same UTC hour resolves to different Cairo slots in summer/winter using IANA',()=>{
 assert.deepEqual(cairoSlot(Date.parse('2026-07-04T09:30:00Z')),{cairo_day:'2026-07-04',slot:'2026-07-04/pm'});
 assert.deepEqual(cairoSlot(Date.parse('2026-12-04T09:30:00Z')),{cairo_day:'2026-12-04',slot:'2026-12-04/am'});
 assert.deepEqual(cairoSlot(Date.parse('2026-12-04T22:15:00Z')),{cairo_day:'2026-12-05',slot:'2026-12-05/am'});
});
test('disabled is founder-only, GET is nonmutating and no absent/invalid credential is allowed',async()=>{
 const token='synthetic-node-contract';
 const db={prepare(){assert.fail('The disabled route must never read D1');}};
 const url='https://unit-testing.invalid/api/ops/workforce-v10';
 const req=(method,authorization,env={FOUNDER_AUTH_TOKEN:token,DB:db})=>onRequest({env,request:new Request(url,{method,headers:authorization?{'Authorization':'Bearer '+authorization}:{}})});
 assert.equal((await req('GET',null)).status,401);
 assert.equal((await req('GET','a'.repeat(513))).status,401);
 assert.equal((await req('GET',token,{DB:db})).status,401);
 const res=await req('GET',token);assert.equal(res.status,200);assert.equal((await res.json()).state,'disabled');
 assert.equal((await req('POST',token)).status,404);
});
