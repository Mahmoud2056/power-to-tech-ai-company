import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readP2TechPageInsights,INSIGHTS_PAGE_ID} from '../functions/_meta-page-insights-v14.js';
const opts={pageId:INSIGHTS_PAGE_ID,token:'fixture_test_token_does_not_connect_to_Meta',since:'2026-12-01',until:'2026-12-03',clock:()=>Date.parse('2026-12-05T01:00:00Z')};
test('reject wrong page before reads and wrong Page token before Insights',async ()=>{
 let calls=0;const transport=async()=>{calls++;return Response.json({id:'146942974167044'});};
 assert.equal((await readP2TechPageInsights({...opts,pageId:'146942974167044',transport})).reason,'page_scope_mismatch');
 assert.equal(calls,0);
 assert.equal((await readP2TechPageInsights({...opts,transport})).reason,'page_credential_identity_mismatch');
 assert.equal(calls,1);
});
test('preserves actual zero and represents missing and permission errors as unavailable',async ()=>{
 const transport=async(raw,init)=>{
  const u=new URL(raw);
  assert.equal(u.host,'graph.facebook.com');assert.equal(u.searchParams.has('access_token'),false);
  assert.equal(init.method,'GET');assert.equal(init.redirect,'manual');
  if(u.pathname.endsWith('/me'))return Response.json({id:INSIGHTS_PAGE_ID});
  assert.equal(u.pathname,'/v27.0/'+INSIGHTS_PAGE_ID+'/insights');
  const metric=u.searchParams.get('metric');
  if(metric==='page_total_actions')return Response.json({error:{code:10,message:'not exposed'}},{status:403});
  if(metric==='page_post_engagements')return Response.json({data:[]});
  return Response.json({data:[{name:metric,period:'day',values:[{end_time:'2026-12-02T08:00:00+0000',value:0}]}]});
 };
 const r=await readP2TechPageInsights({...opts,transport});
 assert.equal(r.state,'partial');assert.equal(r.metrics.media_views.samples[0].value,0);
 assert.equal(r.metrics.cta_clicks.code,10);assert.equal(r.metrics.cta_clicks.samples,null);
 assert.equal(r.metrics.post_engagements.state,'unavailable');assert.doesNotMatch(JSON.stringify(r),/not exposed|fixture_test_token/);
});
test('rejects open windows and never follows redirects or pagination',async ()=>{
 assert.equal((await readP2TechPageInsights({...opts,until:'2026-12-06',transport:()=>assert.fail()})).state,'blocked');
 assert.equal((await readP2TechPageInsights({...opts,transport:async()=>new Response(null,{status:302,headers:{Location:'https://example.invalid'}})})).reason,'redirect_or_response_rejected');
 const paginated=await readP2TechPageInsights({...opts,transport:async(u)=>u.includes('/me?')?Response.json({id:INSIGHTS_PAGE_ID}):Response.json({data:[],paging:{next:'https://example.invalid/?access_token=fake'}})});
 assert.equal(paginated.state,'unavailable');assert.equal(paginated.metrics.media_views.reason,'incomplete_provider_series');
});
