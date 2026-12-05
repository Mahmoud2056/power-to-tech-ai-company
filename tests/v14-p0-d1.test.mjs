import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
let fixtureNumber=0;
import {digestHex} from '../functions/_customer-auth.js';
import {canReplyToSignedInquiry,recordSignedInquiry,claimFounderApproval,recordFounderApproval} from '../functions/_channel-authorization.js';
const require=createRequire(import.meta.url);
const {Miniflare}=require(process.env.MINIFLARE_PACKAGE||'miniflare');
const testHost='https://isolated-p2tech.example';
async function local(t){
 const {onRequest}=await import('../functions/api/[[path]].js?standalone='+String(++fixtureNumber));
 const m=new Miniflare({modules:true,script:'export default { fetch(){ return new Response("fixture"); } };',d1Databases:['DB'],compatibilityDate:'2025-03-01'});
 t.after(()=>m.dispose());
 const DB=await m.getD1Database('DB');
 const env={DB,FOUNDER_AUTH_TOKEN:'local-only-founder-test-token'};
 function api(path,{method='GET',founder=false,cookie,body,origin=testHost}={}){
  const headers={origin,'cf-connecting-ip':'192.0.2.7'};
  if(founder)headers['x-founder-token']=env.FOUNDER_AUTH_TOKEN;
  if(cookie)headers.cookie=cookie;
  if(body)headers['content-type']='application/json';
  return onRequest({env,request:new Request(testHost+'/api/'+path,{method,headers,body:body?JSON.stringify(body):undefined})});
 }
 await api('overview',{founder:true});
 for(const f of ['0001_financial_receipts','0002_customer_sessions','0003_channel_authorization','0004_financial_reconciliation']){
  const sql=await readFile(new URL('../migrations/'+f+'.sql',import.meta.url),'utf8');
  await DB.batch(sql.split(';').map(s=>s.trim()).filter(Boolean).map(s=>DB.prepare(s)));
 }
 return {api,DB};
}
test('portal role isolation, lazy password migration, expired and revoked sessions',async t=>{
 const {api,DB}=await local(t);
 const a='legacy@p2tech.example',b='second@p2tech.example',pass='synthetic-password-01';
 const legacyHash=await digestHex('ptt-v7:'+a+':'+pass);
 await DB.prepare(`INSERT INTO customer_accounts
  (id,email,password_hash,full_name,business_name,industry,phone,plan_id,is_demo,session_token,created_at,updated_at)
  VALUES('tenant-a',?,?,'Legacy','Tenant A','retail','','pkg_power_growth',0,'legacy-token','2026-12-05','2026-12-05')`).bind(a,legacyHash).run();
 assert.equal((await api('customer/me',{cookie:'__Secure-p2tech_customer=legacy-token'})).status,401);
 const login=await api('customer/login',{method:'POST',body:{email:a,password:pass}});
 assert.equal(login.status,200);
 const first=login.headers.get('set-cookie');assert.match(first,/Secure; HttpOnly; SameSite=Strict/);
 const digest=await DB.prepare("SELECT password_hash,session_token FROM customer_accounts WHERE id='tenant-a'").first();
 assert.match(digest.password_hash,/^pbkdf2-sha512\$220000\$/);assert.equal(digest.session_token,'');
 const reg=await api('customer/register',{method:'POST',body:{email:b,password:pass,business_name:'Tenant B'}});
 assert.equal(reg.status,201);
 const second=reg.headers.get('set-cookie').split(';')[0],cookie=first.split(';')[0];
 assert.equal((await api('customer/business',{method:'PATCH',cookie,origin:'https://untrusted.example',body:{business_name:'bad'}})).status,403);
 assert.equal((await api('customer/business',{method:'PATCH',cookie,body:{business_name:'A only'}})).status,200);
 const me=await (await api('customer/me',{cookie:second})).json();
 assert.equal(me.account.business_name,'Tenant B');
 assert.equal((await api('finance/summary',{cookie:second})).status,401);
 assert.equal((await api('customer/logout',{method:'POST',cookie:second})).status,200);
 assert.equal((await api('customer/me',{cookie:second})).status,401);
 await DB.prepare("UPDATE customer_sessions SET expires_at=0 WHERE account_id='tenant-a'").run();
 assert.equal((await api('customer/me',{cookie})).status,401);
});
test('receipt ledger counts actual cash and rejects incorrect founder reconciliation',async t=>{
 const {api}=await local(t);
 const post=(path,body,founder=true)=>api(path,{method:'POST',body,founder});
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).format();
 const period=today.slice(0,7);
 const base={source_ref:'synthetic/paid',case_id:'CASE-FIXTURE',kind:'payment',amount_piastre:100000,occurred_on:today};
 assert.equal((await post('finance/reconcile',{period},false)).status,401);
 assert.equal((await post('finance/receipts',base,false)).status,401);
 assert.equal((await post('finance/receipts',base)).status,201);
 assert.equal((await post('finance/receipts',base)).status,200);
 assert.equal((await post('finance/receipts',{...base,amount_piastre:200000})).status,409);
 assert.equal((await post('finance/receipts',{...base,source_ref:'synthetic/refund',kind:'refund',amount_piastre:20000})).status,201);
 const review={source_ref:'synthetic/bank-review',period,cash_received:100000,refunds:20000,recorded_costs:0};
 assert.equal((await post('finance/reconcile',{...review,cash_received:500000})).status,409);
 assert.equal((await post('finance/reconcile',review)).status,200);
 const summary=await (await api('finance/summary',{founder:true})).json();
 assert.equal(summary.ledger_status,'FOUNDER_RECONCILED');assert.equal(summary.actual.collected_cash_egp,1000);
 assert.equal((await post('finance/receipts',{...base,source_ref:'synthetic/cost',kind:'direct_cost',amount_piastre:10000})).status,201);
 const revised=await (await api('finance/summary',{founder:true})).json();
 assert.equal(revised.ledger_status,'RECORDED_UNRECONCILED');
});
test('signed inbound eligibility is scoped, replay cannot undo opt-out, approval binds exact action and is consumed once',async t=>{
 const {DB}=await local(t);
 const now=Date.now(), event={channel:'messenger',assetId:'123456789',recipientId:'1111122222',inboundId:'synthetic-event',inboundMs:now-1000};
 assert.equal(await canReplyToSignedInquiry(DB,event,now),false);
 assert.equal(await recordSignedInquiry(DB,event,now),true);
 assert.equal(await canReplyToSignedInquiry(DB,event,now),true);
 assert.equal(await canReplyToSignedInquiry(DB,{...event,channel:'whatsapp'},now),false);
 assert.equal(await canReplyToSignedInquiry(DB,{...event,recipientId:'4444455555'},now),false);
 assert.equal(await canReplyToSignedInquiry(DB,event,now+86400000),false);
 await recordSignedInquiry(DB,{...event,optedOut:true},now);
 await recordSignedInquiry(DB,{...event,inboundMs:now,inboundId:'later'},now);
 assert.equal(await canReplyToSignedInquiry(DB,{...event,inboundId:'later'},now),false);
 const action={operation:'facebook_publish',assetId:'123456789',subjectId:'synthetic-draft',payload:'canonical test payload'};
 await DB.prepare("INSERT OR REPLACE INTO system_controls(key,value,updated_at) VALUES ('emergency_stop','false','fixture'),('control_publishing','false','fixture')").run();
 assert.ok(await recordFounderApproval(DB,action,now));
 assert.equal(await claimFounderApproval(DB,action,now),false);
 await DB.prepare("UPDATE system_controls SET value='true' WHERE key='control_publishing'").run();
 assert.equal(await claimFounderApproval(DB,{...action,payload:'wrong'},now),false);
 assert.equal(await claimFounderApproval(DB,{...action,operation:'unknown_publish'},now),false);
 assert.equal(await claimFounderApproval(DB,action,now+600000),false);
 await DB.prepare("UPDATE system_controls SET value='true' WHERE key='emergency_stop'").run();
 assert.equal(await claimFounderApproval(DB,action,now),false);
 await DB.prepare("UPDATE system_controls SET value='false' WHERE key='emergency_stop'").run();
 const won=await Promise.all([claimFounderApproval(DB,action,now),claimFounderApproval(DB,action,now)]);
 assert.deepEqual(won.sort(),[false,true]);
 const recipient={...event,recipientId:'4444455555'};
 const reply={...action,operation:'messenger_reply',subjectId:'synthetic-reply',
   reply:{recipientId:recipient.recipientId,inboundId:recipient.inboundId}};
 await DB.prepare("INSERT OR REPLACE INTO system_controls(key,value,updated_at) VALUES ('control_external_communication','true','fixture')").run();
 assert.ok(await recordFounderApproval(DB,reply,now));
 assert.equal(await claimFounderApproval(DB,reply,now),false);
 await recordSignedInquiry(DB,recipient,now);
 const other={...recipient,recipientId:'9999911111'};
 await recordSignedInquiry(DB,other,now);
 assert.equal(await claimFounderApproval(DB,{...reply,reply:{...reply.reply,recipientId:other.recipientId}},now),false);
 assert.equal(await claimFounderApproval(DB,{...reply,reply:{...reply.reply,inboundId:'different'}},now),false);
 assert.equal(await claimFounderApproval(DB,reply,now),true);
 assert.equal(await claimFounderApproval(DB,reply,now),false);
});
