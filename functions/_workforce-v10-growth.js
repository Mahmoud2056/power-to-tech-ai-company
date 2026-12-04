// Only consume aggregate, receipt-verified counters, never raw customer records.
export const GROWTH_GOALS=Object.freeze({netOptIns:1000,netPaidPiastres:1_000_000});
const n=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const money=(a,b)=>a===null||b===null?null:a-b;
const difference=(a,b)=>a===null||b===null?null:a-b;
function read(source){
 if(source?.verified!==true)return {};
 return source.counts??{};
}
function counters(source){
 const s=read(source);
 return {ownedPublications:n(s.ownedPublications),netOptIns:n(s.netOptIns),demoRequests:n(s.demoRequests),
  heldDemos:n(s.heldDemos),netPaidPiastres:money(n(s.settledPiastres),n(s.refundedPiastres)),
  trackedVisits:n(s.trackedVisits),openInbound:n(s.openInbound)};
}
const weekOptIns=[100,250,550,1000],weekDemos=[5,15,30,60];
const ceilGoal=(days,marks)=>{
 const w=Math.min(3,Math.floor((days-1)/7)), start=w*7,end=w===3?30:start+7;
 const prev=marks[w-1]||0;
 return Math.ceil(prev+(marks[w]-prev)*(days-start)/(end-start));
};
const work=(owner,action,success)=>({owner,action,success});
export function decideOrganicGrowth({today,prior,daysElapsed}={}){
 const current=counters(today),previous=counters(prior);
 const delta=Object.fromEntries(Object.keys(current).map(k=>[k,difference(current[k],previous[k])]));
 const day=Number.isInteger(daysElapsed)&&daysElapsed>=1&&daysElapsed<=30?daysElapsed:null;
 const targets={optInsByToday:day?ceilGoal(day,weekOptIns):null,demosByToday:day?ceilGoal(day,weekDemos):null,...GROWTH_GOALS};
 const needed={optIns:current.netOptIns===null?null:Math.max(0,GROWTH_GOALS.netOptIns-current.netOptIns),
  paidPiastres:current.netPaidPiastres===null?null:Math.max(0,GROWTH_GOALS.netPaidPiastres-current.netPaidPiastres)};
 let next;
 if(current.openInbound>0)
  next=work('sales','triage_eligible_inbound','فرز الطلبات اللي بدأت من العميل وتسجيل خطوة تالية لكل طلب');
 else if(today?.verified!==true||Object.values(current).some(v=>v===null))
  next=work('analytics','restore_measurement','إيصالات سليمة للأرقام الناقصة من غير تخمين');
 else if((delta.heldDemos??0)>0&&delta.netPaidPiastres!==null&&delta.netPaidPiastres<=0)
  next=work('sales','review_demo_to_paid','سبب موثق لاعتراض واحد وتحسين واحد في العرض المعتمد');
 else if((delta.demoRequests??0)>=2&&delta.heldDemos===0)
  next=work('sales','fix_demo_handoff','اختبار واحد لمسار حجز الديمو من الموبايل');
 else if((delta.trackedVisits??0)>=20&&(delta.netOptIns??Infinity)<=0)
  next=work('growth','test_demo_cta','نسخة واحدة أوضح من دعوة تجربة الديمو ورابط قياس');
 else if(targets.optInsByToday!==null&&current.netOptIns<targets.optInsByToday)
  next=work('content','test_one_segment_demo','ديمو لقطاع واحد وقياس الطلبات المؤهلة، مش المشاهدات بس');
 else
  next=work('growth','repeat_best_verified_format','كرر أحسن قالب حسب طلبات الديمو المثبتة، أو اختبر قالب واحد لو مفيش بيانات كفاية');
 return {current,delta,targets,needed,next,externalAction:false};
}
