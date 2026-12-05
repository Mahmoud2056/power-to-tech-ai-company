import {test} from 'node:test';
import assert from 'node:assert/strict';
import {onRequest} from '../functions/_middleware.js';
test('Preview cannot hit the live host, provider actions, or dynamic handlers',async ()=>{
 let assets=0; const env={ASSETS:{fetch:async()=>{assets++;return new Response('static');}}};
 const run=(path,method='GET',host='https://abc12345.power-to-tech-ai-company.pages.dev')=>onRequest({env,request:new Request(host+path,{method}),next:()=>assert.fail('dynamic handler reached')});
 assert.equal((await run('/', 'GET','https://power-to-tech-ai-company.pages.dev')).status,404);
 assert.equal((await run('/api/ops/p2tech-publish-reel','POST')).status,405);
 assert.equal((await run('/api/ops/employee-capability-v14')).status,404);
 assert.equal((await run('/health')).status,404);
 assert.equal((await run('/api/v14-preview-status')).status,200);
 assert.equal(assets,0);
 const demo=await run('/demos/p2tech-clothing-catalog.html');
 assert.equal(demo.status,200);assert.equal(demo.headers.get('x-robots-tag'),'noindex, nofollow');assert.equal(assets,1);
});
