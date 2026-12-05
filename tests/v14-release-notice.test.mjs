import {test} from 'node:test';
import assert from 'node:assert/strict';
import {preflightV14Notice} from '../functions/_v14-release-notice.js';
const sha='1'.repeat(40);
const source={healthy:true,origin:'https://power-to-tech-ai-company.pages.dev',version:'V14',sha,deployment_id:'deployment-synthetic-fixture',operator:'EMP-026'};
const options={releaseSha:sha,readVerifiedRelease:async()=>({...source,source:'cloudflare_production_readback'}),
 readVerifiedTest:async({id})=>({verified:true,test_id:id,sha,result:'pass',scope:'approved_isolated_acceptance',operator:'EMP-002',independent_reviewer:'EMP-030',evidence_id:'fixture-proof-'+id}),
 readFounderDestination:async()=>({channel:'telegram',chat_type:'private',owner_verified:true,transport_verified:true,chat_id:'111111111'})};
test('a preview or a stale production build does not authorize a V14 announcement',async ()=>{
 let read=0;
 assert.equal((await preflightV14Notice({...options,readVerifiedRelease:async()=>({...source,source:'preview'}),
  readVerifiedTest:async()=>{read++;}})).state,'production_not_verified');
 assert.equal(read,0);
});
test('requires separate verified evidence for all 19 tests, before resolving contact',async ()=>{
 let dest=0;const x=await preflightV14Notice({...options,
  readVerifiedTest:async r=>({...await options.readVerifiedTest(r),...(r.id==='T06'?{result:'fail'}:r.id==='T19'?{operator:'EMP-030'}:{})}),
  readFounderDestination:async()=>{dest++;}});
 assert.deepEqual(x.incomplete,['T06','T19']);assert.equal(dest,0);
});
test('the exact owner Telegram and route must be verified; success only creates a deduplicated internal plan',async ()=>{
 const group=await preflightV14Notice({...options,readFounderDestination:async()=>({...await options.readFounderDestination(),chat_type:'group'})});
 assert.equal(group.state,'telegram_destination_unverified');assert.equal(group.chat_id,undefined);
 const result=await preflightV14Notice(options);
 assert.equal(result.state,'eligible_not_sent');assert.match(result.dedupe_key,/deployment-synthetic-fixture$/);
});
