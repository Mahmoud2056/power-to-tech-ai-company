import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWorkersFreeSubscriptionVerifier,combineWorkersFreePolicy} from '../functions/_workforce-v10-subscription-policy.js';
const accountId='a'.repeat(32),model='@cf/google/gemma-4-26b-a4b-it',req={accountId,model};
const clock=()=>Date.parse('2026-12-04T10:00:00Z');
const expectedPlanId='workers-free-fixture',billingReadToken='fixture_billing_read_only_0123456789';
const row={id:'b'.repeat(32),price:0,currency:'USD',state:'Provisioned',
 rate_plan:{id:expectedPlanId,public_name:'Workers Free',scope:'account',externally_managed:false,is_contract:false}};
const body=(result=[row],patch={})=>({success:true,errors:[],result,result_info:{page:1,count:result.length,total_count:result.length,per_page:100},...patch});
const verifier=payload=>createWorkersFreeSubscriptionVerifier({accountId,expectedPlanId,billingReadToken,clock,fetchImpl:async(url,r)=>{
 assert.equal(url,'https://api.cloudflare.com/client/v4/accounts/'+accountId+'/subscriptions?page=1&per_page=100');
 assert.equal(r.method,'GET');assert.equal(r.redirect,'error');assert.deepEqual(r.headers,{Authorization:'Bearer '+billingReadToken,Accept:'application/json'});
 return Response.json(payload);
}});
test('only exact free account subscription yields sanitized proof',async()=>{
 const proof=await verifier(body())(req);
 assert.deepEqual(Object.keys(proof).sort(),['accountId','attestedAt','billing','model','policyEvidenceId','verified']);
 assert.equal(proof.billing,'workers_free_only');
 for(const rows of [
  [{...row,price:1}],[{...row,state:'Paid'}],[{...row,state:'Trial'}],[{...row,rate_plan:{...row.rate_plan,id:'incorrect'}}],
  [{...row,rate_plan:{...row.rate_plan,scope:'zone'}}],[row,{...row,id:'c'.repeat(32)}],
  [row,{...row,id:'c'.repeat(32),state:'Paid',price:5,rate_plan:{...row.rate_plan,public_name:'Workers AI Paid'}}],
 ])assert.equal(await verifier(body(rows))(req),null);
 assert.equal(await verifier(body([row],{result_info:{page:1,count:1,total_count:2,per_page:1}}))(req),null);
 assert.equal(await verifier(body([row],{result_info:null}))(req),null);
 assert.equal(await verifier(body())({...req,accountId:'c'.repeat(32)}),null);
});
test('free plan alone is not deployment binding and measured quota evidence',async()=>{
 const verifySubscription=verifier(body());
 assert.equal(combineWorkersFreePolicy({verifySubscription,clock}),null);
 const fact={...req,verified:true,bindingVerified:true,remainingNeurons:100,quotaDay:'2026-12-04',evidenceId:'synthetic_worker_quota',observedAt:'2026-12-04T09:59:00Z'};
 const combined=u=>combineWorkersFreePolicy({verifySubscription,clock,inspectDeploymentQuota:async()=>u})(req);
 assert.equal((await combined(fact)).remainingNeurons,100);
 assert.equal(await combined({...fact,remainingNeurons:63}),null);
 assert.equal(await combined({...fact,bindingVerified:false}),null);
 assert.equal(await combined({...fact,observedAt:'2026-12-04T08:30:00Z'}),null);
});
