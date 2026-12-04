import { SEED_DATA } from '../../_data.js';

function json(status, body = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function onRequest({ request, env }) {
  if (env.P2TECH_EMPLOYEE_PORTAL_MODE !== 'roster' || !env.DB || !env.P2TECH_EMPLOYEE_KEY_HASHES) return json(404);
  if (request.method !== 'GET') return json(405);
  const match = /^Bearer ([A-Za-z0-9_-]{32,128})$/.exec(request.headers.get('authorization') || '');
  if (!match) return json(401);

  try {
    const hashes = JSON.parse(env.P2TECH_EMPLOYEE_KEY_HASHES);
    const supplied = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(match[1])));
    const matches = SEED_DATA.employees.filter(employee => {
      const stored = hashes?.[employee.id];
      if (typeof stored !== 'string' || !/^[a-f0-9]{64}$/.test(stored)) return false;
      return supplied.reduce((difference, byte, index) =>
        difference | (byte ^ Number.parseInt(stored.slice(index * 2, index * 2 + 2), 16)), 0) === 0;
    });
    if (matches.length !== 1) return json(401);
    const employee = matches[0];
    const tasks = await env.DB.prepare(`SELECT id, objective, status, dependency_task_ids_json, updated_at
      FROM tasks WHERE assigned_employee_id = ? ORDER BY updated_at DESC LIMIT 30`).bind(employee.id).all();
    const work = tasks.results.map(({ dependency_task_ids_json, ...task }) => ({
      ...task,
      dependencies: JSON.parse(dependency_task_ids_json || '[]'),
    }));
    return json(200, { id: employee.id, role: employee.role, capabilities: ['task:read_own'], work });
  } catch {
    return json(503, { state: 'employee_work_unavailable' });
  }
}
