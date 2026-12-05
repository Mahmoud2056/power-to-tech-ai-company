import {runAutonomousTick} from '../worker.js';

// Never pass real bindings or provider credentials to the business Worker.
export async function runSyntheticAcceptance({SYNTHETIC_D1: db}={}) {
  try {
    const marker = await db.prepare(
      "SELECT COUNT(*) AS n FROM restore_probe WHERE (tenant='synthetic-a' AND marker='seed_ok') OR (tenant='synthetic-b' AND marker='untouched')"
    ).first();
    if(marker?.n!==2)return {state:'synthetic_database_required'};
    const result = await runAutonomousTick({DB:db}, 'v14_synthetic_acceptance', new Date('2026-12-03T01:17:00Z'));
    if(result.status!=='blocked_model'||result.execution_scope!=='attempt_only'||!result.id||!result.task_id)
      return {state:'unexpected_outcome'};
    const persisted = await db.prepare(`SELECT c.status AS cron_status, c.tasks_executed AS counted,
       t.status AS task_status, json_extract(e.payload_json,'$.externally_verified') AS external_proof
      FROM cron_executions c JOIN tasks t ON t.id=? JOIN events e
      ON e.event_type='cron.independent_execution' AND json_extract(e.payload_json,'$.cron_id')=c.id
      AND json_extract(e.payload_json,'$.task_id')=t.id WHERE c.id=?`).bind(result.task_id,result.id).first();
    if(persisted?.cron_status!=='blocked_model'||persisted.counted!==0||persisted.task_status!=='blocked'||persisted.external_proof!==0)
      return {state:'readback_mismatch'};
    return {state:'synthetic_readback_passed',run_id:result.id,task_id:result.task_id,counted:0,external_actions:false};
  }catch{return {state:'synthetic_database_required_or_unavailable'};}
}
export default {
  // No public trigger, provider secret, real-time cron slot or scheduled recurrence.
  async fetch(){return new Response('Not found',{status:404,headers:{'cache-control':'no-store'}});},
  async scheduled(_event, env, ctx){
    ctx.waitUntil(runSyntheticAcceptance(env).then(result=>{
      console.log('v14_synthetic_acceptance',JSON.stringify(result));
      if(result.state!=='synthetic_readback_passed')throw new Error(result.state);
    }));
  }
};
