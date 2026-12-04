export const normalizeArabic = s => s.normalize('NFKC').replace(/[\u064B-\u065F\u0670ـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').trim();
const letters='[\\p{L}\\p{N}_]';
const profiles={
 'EMP-013':{label:'المبيعات',objective:'جهّز ملخص داخلي عن سجلات مهام المبيعات وحالتها',scope:/المبيعات|مبيعات|فرص البيع|خط المبيعات/u,gate:'control_sales'},
 'EMP-002':{label:'الربط التقني',objective:'افحص سجلات مهام الربط التقني واعرض آخر حالة مصرّح بيها',scope:/ربط|تكامل|ميتا|meta|اتصال/u,gate:'control_research'},
};
const question=/[؟?]|(?:^|\s)(ايه|فين|ازاي|ليه|هل|امتي|امتى|كام|وريني|قوللي|قولي|عامل ايه|اخر وضع)(?:\s|$)/u;
const action=/^(?:لو سمحت\s+)?(?:راجع|افحص|جهز|اعمل|حلل|لخص|طلع)\s+/u;
const risky=/(?:^|\s)(?:ما|مش|متعملش|متراجعش|لا|بدون|بلاش)(?:\s|$)|نشر|انشر|ابع[تث]|ابعت|ارسال|راسل|رسائل|اكلم|كلم|احذف|امسح|ادفع|اعلان|ميزانيه|صرف|توكن|باسورد|password|token|https?:\/\/|\d{6}|[\u202A-\u202E\u2066-\u2069]/iu;
const already=/^(?:يا\s+)?(?:و\s*)?$/u;
const byId=(roster,id)=>roster.find(e=>e.id===id);
export function parseMeetingTurn(text,roster,target){
 const normalized=normalizeArabic(text);
 const labels=new Map();
 for(const e of roster){
   const n=normalizeArabic(String(e.name_ar||'')).split(/\s+/)[0];
   if(n) labels.set(n,[...(labels.get(n)||[]),e.id]);
 }
 const found=[];
 for(const [label,ids] of labels){
   if(!/^\p{L}+$/u.test(label)) continue;
   const re=new RegExp('(?<!'+letters+')(?:و\\s*)?يا\\s+'+label+'(?!'+letters+')','gu');
   for(const m of normalized.matchAll(re)) found.push({label,ids,start:m.index,end:m.index+m[0].length});
 }
 found.sort((a,b)=>a.start-b.start);
 if(found.length>5) return {problem:'اذكر خمس موظفين بالكتير في المداخلة الواحدة.'};
 const unknown=[...normalized.matchAll(/(?<!\p{L})يا\s+(\p{L}+)/gu)].some(m=>!labels.has(m[1]));
 if(unknown) return {problem:'في اسم مش موجود عندي في الدليل. اختار الموظف أو اكتب اسمه زي ما ظاهر.'};
 if(found.some(e=>e.ids.length!==1)) return {problem:'الاسم مش كفاية علشان أحدد الموظف. اختاره من الدليل.'};
 if(found.length&&target&&found.some(e=>e.ids[0]!==target)) return {problem:'الاسم المكتوب مختلف عن الموظف المختار. صحّح الاختيار علشان الطلب ما يروحش للشخص الغلط.'};
 if(!found.length&&(!target||!byId(roster,target))) return {problem:'مين تحب يرد؟ اكتب مثلا يا مازن أو يا زياد، أو اختاره من الدليل.'};
 if(found.length&&!already.test(normalized.slice(0,found[0].start).trim())&& !/^\s*[،,:\s]*$/u.test(normalized.slice(0,found[0].start))) return {problem:'ابدأ باسم الموظف وبعده الطلب أو السؤال عشان أفصل كل مداخلة صح.'};
 const inputs=found.length?found.map((e,i)=>({id:e.ids[0],body:normalized.slice(e.end,found[i+1]?.start).replace(/^[\s،,:]+|[\s،,:؛.!]+$/gu,'')})):[{id:target,body:normalized}];
 if(new Set(inputs.map(i=>i.id)).size!==inputs.length) return {problem:'خلّي لكل موظف طلب واحد واضح في المداخلة دي.'};
 if(inputs.some(i=>!i.body)) return {problem:'اكتب سؤال أو طلب بعد كل اسم.'};
 return {items:inputs.map(({id,body})=>{
   const spec=profiles[id], employee=byId(roster,id);
   const intent=risky.test(body)?'unsupported':!spec?.scope.test(body)?'clarify':question.test(body)?'question':action.test(body)?'action':'clarify';
   return {employee,spec,intent};
 })};
}
const publicReply=e=>({speaker_id:e.id,speaker_name_ar:e.name_ar,speaker_role:e.role,audio_url:null});
function evidenceText({n,latest}){
 return n===0?'ملقتش سجل مهام للموظف ده في قاعدة البيانات. ده مش معناه إن المبيعات أو الربط صفر.':`لقيت ${n} سجل مهام للموظف ده، وآخر تحديث ${latest||'مش متاح'}. السجلات دي مش إثبات بيع أو إن حالة الربط الخارجية سليمة.`;
}
export async function pilotTurn({db,meetingId,body,roster,now,hash,injection}){
 const txt=typeof body.text_ar==='string'?body.text_ar.trim():typeof body.message_ar==='string'?body.message_ar.trim():'';
 const target=body.target_employee_id==null?null:body.target_employee_id;
 const key=body.client_turn_id;
 if(!txt||txt.length>600||(target!==null && typeof target!=='string')||(target&&!byId(roster,target))||(key!=null&&(typeof key!=='string'||!/^[a-zA-Z0-9_-]{16,100}$/.test(key)))) return [400,{detail:'المداخلة أو معرفها مش صالح.'}];
 if(injection(txt)) return [403,{detail:'الطلب اتوقف عند فحص الأمان.'}];
 const q=(sql,...args)=>db.prepare(sql).bind(...args);
 const msgDigest=await hash(JSON.stringify([txt,target]));
 const turnId='TRN-'+(await hash(JSON.stringify([meetingId,key||msgDigest]))).slice(0,32);
 const mtg=await q('SELECT status,transcript_json FROM meetings WHERE id=?',meetingId).first();
 if(!mtg) return [404,{detail:'الاجتماع مش موجود.'}];
 const transcript=JSON.parse(mtg.transcript_json);
 const cached=transcript.find(x=>x.turn_id===turnId);
 if(cached) return cached.input_digest===msgDigest?[200,{...cached.receipt,replay:true}]:[409,{detail:'معرف المداخلة مستخدم مع طلب مختلف.'}];
 if(transcript.length>=150) return [409,{detail:'المداخلات وصلت الحد الآمن. افتح غرفة جديدة لو محتاج تكمل.'}];
 if(mtg.status!=='active') return [409,{detail:'الاجتماع مش مفتوح للمداخلات.'}];
 const parsed=parseMeetingTurn(txt,roster,target);
 if(parsed.problem) return [200,{meeting_id:meetingId,state:'clarify',detail:parsed.problem,replies:[],action_items_created:[]}];
 const replies=[],actions=[],statements=[];
 for(const {employee:e,spec,intent} of parsed.items){
   const item={...publicReply(e),turn_id:turnId+'-'+e.id,timestamp:now,intent};
   if(intent==='unsupported'||intent==='clarify'){
     item.text_ar=intent==='unsupported'?'الطلب ده بره الصلاحيات المسموح بيها في الاجتماع. ما نفذتش أي إجراء.':'الدور ده أو نوع الطلب لسه مش متوصل بدليل أقدر أراجعه هنا. وضّح المطلوب من غير طلب إجراء خارجي.';
     replies.push(item);continue;
   }
   const evidence=await q("SELECT COUNT(*) AS n, MAX(updated_at) AS latest FROM tasks WHERE assigned_employee_id=? AND requester_employee_id<>'FOUNDER_MEETING_V10'",e.id).first();
   item.evidence={source:'tasks_employee_aggregate',count:Number(evidence.n),latest:evidence.latest||null};
   item.text_ar=evidenceText({n:item.evidence.count,latest:item.evidence.latest});
   if(intent==='question'){replies.push(item);continue;}
   const gates=await q("SELECT key,value FROM system_controls WHERE key IN ('emergency_stop',?)",spec.gate).all();
   const policy=Object.fromEntries(gates.results.map(r=>[r.key,r.value]));
   if(policy.emergency_stop!=='false'||policy[spec.gate]!=='true'){
     item.text_ar='سجلت الرد بس ما فتحتش مهمة: الصلاحية الداخلية مقفولة أو مش مؤكدة.';
     item.state='blocked_policy';replies.push(item);continue;
   }
   const taskId='MT10-'+(await hash(turnId+e.id)).slice(0,32), actionId='ACT-'+taskId;
   const completion='Verified internal D1 task-history aggregate only; no customer, provider or sales outcome verified.';
   const output=JSON.stringify(item.evidence);
   statements.push(q(`INSERT INTO tasks(id,assigned_employee_id,requester_employee_id,department,worker_group,objective,output_json,completion_evidence,dependency_task_ids_json,status,created_at,updated_at)
     SELECT ?,?,'FOUNDER_MEETING_V10',?,?,?,?,?,'[]','completed',?,? FROM meetings m WHERE m.id=?
      AND EXISTS(SELECT 1 FROM json_each(m.transcript_json) j WHERE json_extract(j.value,'$.turn_id')=? AND json_extract(j.value,'$.input_digest')=?)
      ON CONFLICT(id) DO NOTHING`,taskId,e.id,e.department,e.worker_group,spec.objective,output,completion,now,now,meetingId,turnId,msgDigest));
   statements.push(q(`INSERT INTO meeting_action_items(id,meeting_id,task_id,responsible_employee_id,objective_ar,dependencies_json,budget_egp,acceptance_criteria,completion_evidence,status,created_at,updated_at)
      SELECT ?,?,?,?,?,'[]',0,'Durable internal aggregate only',?,'COMPLETED',?,? FROM tasks t WHERE t.id=? AND t.requester_employee_id='FOUNDER_MEETING_V10'
      ON CONFLICT(id) DO NOTHING`,actionId,meetingId,taskId,e.id,spec.objective,completion,now,now,taskId));
   actions.push({id:actionId,task_id:taskId,responsible_employee_id:e.id,objective_ar:spec.objective,status:'COMPLETED',execution_scope:'internal_d1_aggregate_only',gate:spec.gate});
   item.state='verified_internal_aggregate';item.text_ar+=' حفظت ملخص السجلات في مهمة داخلية. ما نفذتش إجراء خارجي.';
   replies.push(item);
 }
 const receipt={meeting_id:meetingId,primary_responder:replies[0]?.speaker_id,replies,action_items_created:actions.map(({gate,...a})=>a)};
 const marker={turn_id:turnId,speaker_id:'FOUNDER',speaker_name_ar:'المؤسس',text_ar:'مداخلة للمراجعة الداخلية. مش بنحتفظ بالنص الأصلي هنا.',input_digest:msgDigest,timestamp:now,receipt};
 const appendArgs=[marker,...replies].flatMap(x=>['$[#]',JSON.stringify(x)]);
 const participants=JSON.stringify(replies.map(r=>r.speaker_id));
 const gateNames=[...new Set(actions.map(a=>a.gate))];
 const extra=gateNames.length?` AND (SELECT value FROM system_controls WHERE key='emergency_stop')='false' ${gateNames.map(()=> "AND (SELECT value FROM system_controls WHERE key=?)='true'").join(' ')}`:'';
 const update=q(`UPDATE meetings SET transcript_json=json_insert(transcript_json,${[marker,...replies].map(()=> '?,json(?)').join(',')}),
    participants_json=(SELECT json_group_array(v) FROM (SELECT value v FROM json_each(participants_json) UNION SELECT value v FROM json_each(?)))
    WHERE id=? AND status='active' AND json_array_length(transcript_json)<150 AND NOT EXISTS(SELECT 1 FROM json_each(transcript_json) j WHERE json_extract(j.value,'$.turn_id')=?)`+extra,...appendArgs,participants,meetingId,turnId,...gateNames);
 await db.batch([update,...statements]);
 const saved=await q('SELECT transcript_json FROM meetings WHERE id=?',meetingId).first();
 const readback=JSON.parse(saved.transcript_json).find(x=>x.turn_id===turnId);
 if(!readback||readback.input_digest!==msgDigest) return [409,{detail:'السياسة أو الاجتماع اتغير وقت الحفظ. مفيش تنفيذ جديد مؤكد.'}];
 return [200,readback.receipt];
}
