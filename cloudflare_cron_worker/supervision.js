const HOUR = 60 * 60 * 1000;
export const hourStart = epoch => Math.floor(epoch / HOUR) * HOUR;

export async function runHourlySupervision(db, scheduledTime, now = Date.now()) {
  if (!db || !Number.isSafeInteger(scheduledTime)) return 'unavailable';
  const hour = hourStart(scheduledTime);
  const started = await db.prepare(`INSERT INTO p2tech_supervision_cycles
    (hour_start,started_at,status) VALUES (?,?,'running')
    ON CONFLICT(hour_start) DO NOTHING RETURNING hour_start`).bind(hour, now).first();
  if (!started) return 'already_claimed';
  try {
    const stopped = await db.prepare("SELECT value FROM system_controls WHERE key='emergency_stop'").first();
    if (stopped?.value !== 'false') {
      await finishCycle(db, hour, now, 'paused', {});
      return 'paused';
    }
    const invalid = await db.prepare(`SELECT id FROM tasks
      WHERE lower(status) IN ('completed','verified_done')
        AND CASE WHEN json_valid(output_json) THEN json_extract(output_json,'$.qa_gate_passed') END = 0
      ORDER BY updated_at DESC, id LIMIT 10`).all();
    const reviewIds = [];
    for (const row of invalid.results) {
      const id = 'SUP-QA-' + row.id;
      const updatedAt = new Date(now).toISOString();
      await db.prepare(`INSERT OR IGNORE INTO tasks
        (id,assigned_employee_id,requester_employee_id,department,worker_group,objective,output_json,completion_evidence,
         dependency_task_ids_json,status,created_at,updated_at)
        VALUES (?,'EMP-030','EMP-001','Audit & QA','worker_quality',?,?,?,'[]','QUEUED',?,?)`)
        .bind(id, `راجع سبب إغلاق المهمة ${row.id} وهي راسبة جودة. اثبت النتيجة من السجل وحدد المطلوب.`,
          JSON.stringify({ execution_scope: 'internal_supervision', observed_failed_task_id: row.id }),
          `Evidence from D1: closed status and failed QA on ${row.id}`, updatedAt, updatedAt).run();
      reviewIds.push(id);
    }
    await finishCycle(db, hour, now, 'completed', { review_tasks: reviewIds });
    return 'completed';
  } catch {
    await finishCycle(db, hour, now, 'failed', { error: 'inspection_unavailable' });
    return 'failed';
  }
}

function finishCycle(db, hour, now, status, details) {
  return db.prepare('UPDATE p2tech_supervision_cycles SET status=?,completed_at=?,details_json=? WHERE hour_start=?')
    .bind(status, now, JSON.stringify(details), hour).run();
}

export async function supervisionCoverage(db, now = Date.now()) {
  const end = hourStart(now);
  const rows = await db.prepare(`SELECT hour_start,started_at,completed_at,status FROM p2tech_supervision_cycles
    WHERE hour_start >= ? AND hour_start < ? ORDER BY hour_start`).bind(end - 24 * HOUR, end).all();
  const byHour = new Map(rows.results.map(row => [row.hour_start, row]));
  const slots = Array.from({ length: 24 }, (_, index) => {
    const time = end - (24 - index) * HOUR;
    const row = byHour.get(time);
    return {
      hour_utc: new Date(time).toISOString(),
      status: row?.status || 'missed',
      delayed: row ? row.started_at >= time + 20 * 60 * 1000 : null,
    };
  });
  return { slots, fully_verified: slots.every(slot => slot.status === 'completed') };
}
