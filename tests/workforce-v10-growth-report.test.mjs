import {test} from 'node:test';
import assert from 'node:assert/strict';
import {onRequest} from '../functions/api/ops/daily-report.js';
const reports=async ({enabled='verified_website_only',token='test-only',fault=false}={})=>{
 const request=new Request('https://p2.example/api/ops/daily-report',{headers:{'x-founder-token':token}});
 const DB={prepare:sql=>({bind:()=>({first:async ()=>{
  if(fault)throw Error('not connected');
  return sql.includes('leads_runtime')?{received_today:9,awaiting_followup:3}:{n:2};
 }})})};
 const res=await onRequest({request,env:{FOUNDER_AUTH_TOKEN:'test-only',DB,P2TECH_WORKFORCE_GROWTH_REPORT_MODE:enabled}});
 return {status:res.status,body:await res.json()};
};
test('growth is private, disabled by default, and missing evidence is not zero',async ()=>{
 assert.equal((await reports({token:'wrong'})).status,401);
 assert.equal((await reports({enabled:'off'})).body.growth,undefined);
 assert.equal((await reports({fault:true})).status,503);
 const {body}=await reports();
 assert.equal(body.website_requests_today,9);assert.equal(body.growth.current.demoRequests,null);
 assert.equal(body.growth.current.netOptIns,null);assert.equal(body.growth.current.netPaidPiastres,null);
 assert.equal(body.growth.next.action,'triage_eligible_inbound');assert.equal(body.growth.action_executed,false);
});
