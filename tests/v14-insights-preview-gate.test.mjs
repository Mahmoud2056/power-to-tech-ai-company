import {test} from 'node:test';
import assert from 'node:assert/strict';
import {insightsPreview} from '../functions/_insights-preview-gate-v14.js';
const host='https://abc12345.power-to-tech-ai-company.pages.dev';
const s='synthetic_only_preview_employee_token_0123456789';
const b='synthetic_only_non_analytics_role_tok_0123456789';
const token='synthetic_only_Meta_Page_test_token_0123456789';
const key=async n=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(n))).toString('hex');
test('default off, immutable host, no shared credential, right role, and strictly read-only',async ()=>{
 let reads=0;const handler=insightsPreview({read:async(o)=>{reads++;assert.equal(o.pageId,'1476777775520022');assert.equal(o.token,token);return {state:'partial'};}});
 const env={P2TECH_INSIGHTS_V14_MODE:'page_read_preview',P2TECH_INSIGHTS_V14_ORIGIN:host,
  P2TECH_INSIGHTS_V14_KEY_HASHES:JSON.stringify({'EMP-003':await key(s),'EMP-027':await key(b)}),P2TECH_META_INSIGHTS_V14_PAGE_TOKEN:token};
 const make=(cred=s,e=env,h=host,method='GET',query='?since=2026-12-01&until=2026-12-03')=>handler({env:e,request:new Request(h+'/api/ops/meta-insights-v14'+query,{method,headers:{Authorization:'Bearer '+cred}})});
 assert.equal((await make(s,{})).status,404);
 assert.equal((await make(s,env,'https://power-to-tech-ai-company.pages.dev')).status,404);
 assert.equal((await make(s,env,host,'POST')).status,405);
 assert.equal((await make(token)).status,401);
 assert.equal((await make(b)).status,403);
 assert.equal((await make(s,env,host,'GET','?since=2026-12-01&since=2026-12-02')).status,400);
 assert.equal((await make(s,{...env,P2TECH_META_INSIGHTS_V14_PAGE_TOKEN:undefined})).status,503);
 assert.equal(reads,0);
 assert.equal((await make()).status,200);assert.equal(reads,1);
});
