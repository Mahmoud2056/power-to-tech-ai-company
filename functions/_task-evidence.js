function safeParse(value, fallback) {
  try { return value ? JSON.parse(value) : fallback; } catch { return fallback; }
}

const internalStages = new Map([
  ['analysis_only', 'internal_analysis'],
  ['draft_only', 'internal_draft'],
  ['internal_triage', 'internal_triage'],
  ['internal_d1_aggregate_only', 'internal_aggregate'],
  ['read_only', 'internal_read'],
]);

export function taskWithEvidence(row, receipt) {
  const output = row.output ?? safeParse(row.output_json, null);
  const deps = row.dependency_task_ids ?? safeParse(row.dependency_task_ids_json, []);
  let resultStage = 'pending_or_blocked';
  if (output?.qa_gate_passed === false) {
    resultStage = 'qa_rejected';
  } else if (String(row.status).toLowerCase() === 'completed') {
    if (receipt) resultStage = 'provider_receipt_recorded';
    else if (output?.is_simulation === true) resultStage = 'simulated_draft';
    else if (output?.inbox_id) resultStage = 'internal_draft';
    else resultStage = internalStages.get(output?.execution_scope) || 'unclassified_completion';
  }
  return { ...row, output, dependency_task_ids:Array.isArray(deps) ? deps : [],
    result_stage:resultStage,
    ...(resultStage === 'provider_receipt_recorded' ? { provider_receipt:receipt } : {}),
  };
}
