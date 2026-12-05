// Preflight only. Does not send Telegram or interact with production.
export const requiredV14Tests=Object.freeze(Array.from({length:19},(_,i)=>'T'+String(i+1).padStart(2,'0')));
const commit=/^[0-9a-f]{40}$/;
const ref=/^[A-Za-z0-9:_.-]{8,120}$/;
const production='https://power-to-tech-ai-company.pages.dev';
const roleId=/^EMP-(?:00[1-9]|0[12][0-9]|03[0-3])$/;
const rerunRoles=new Set(['EMP-002','EMP-026']);
const releaseReviewRoles=new Set(['EMP-028','EMP-029','EMP-030']);

export async function preflightV14Notice({releaseSha,readVerifiedRelease,readVerifiedTest,readFounderDestination}={}){
 if(!commit.test(releaseSha??'')||[readVerifiedRelease,readVerifiedTest,readFounderDestination].some(x=>typeof x!=='function'))
   return {state:'trusted_release_evidence_required'};
 let release,destination;
 try{release=await readVerifiedRelease(releaseSha);}catch{return {state:'trusted_release_evidence_required'};}
 if(release?.source!=='cloudflare_production_readback'||release.version!=='V14'||release.sha!==releaseSha||release.origin!==production||release.healthy!==true||
   !ref.test(release.deployment_id??'')||!rerunRoles.has(release.operator))
   return {state:'production_not_verified'};
 let checks;
 try{checks=await Promise.all(requiredV14Tests.map(id=>readVerifiedTest({id,sha:releaseSha})));}catch{return {state:'acceptance_unverified'};}
 const evidence=new Set();
 const incomplete=requiredV14Tests.filter((id,i)=>{
   const x=checks[i];
   if(x?.verified!==true||x.test_id!==id||x.sha!==releaseSha||x.result!=='pass'||!['production_readback','approved_isolated_acceptance'].includes(x.scope)||
      !roleId.test(x.operator??'')||x.operator===x.independent_reviewer||!releaseReviewRoles.has(x.independent_reviewer)||
      !ref.test(x.evidence_id??'')||evidence.has(x.evidence_id))return true;
   evidence.add(x.evidence_id);return false;
 });
 if(incomplete.length)return {state:'acceptance_unverified',incomplete};
 try{destination=await readFounderDestination();}catch{return {state:'telegram_destination_unverified'};}
 if(destination?.channel!=='telegram'||destination.owner_verified!==true||destination.chat_type!=='private'||destination.transport_verified!==true||
   !/^[1-9]\d{3,18}$/.test(destination.chat_id??''))
   return {state:'telegram_destination_unverified'};
 // Return only an internal plan, no raw credentials. A sender must bind this to an idempotent receipt and verify delivery separately.
 return {state:'eligible_not_sent',text:'P2Tech V14 اتنشر على الموقع الحي واتأكدت اختبارات القبول: '+production,
   dedupe_key:'p2tech-v14-release:'+releaseSha+':'+release.deployment_id,chat_id:destination.chat_id};
}
