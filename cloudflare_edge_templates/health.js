// Power To Tech 4.0 — Cloudflare Pages Edge Health Endpoint (24/7 Global Edge)
import { SEED_DATA } from './_data.js';

export async function onRequestGet() {
  return new Response(
    JSON.stringify({
      status: 'ok',
      company: SEED_DATA.company.name,
      runtime: 'cloudflare_pages_functions_24_7',
      employees_registered: SEED_DATA.employees.length,
      lightweight_workers: SEED_DATA.workers.length,
      auto_pilot_enabled: true,
      emergency_stop: false,
      launch_reel_url: 'https://www.facebook.com/reel/1494829032832089',
      timestamp_utc: new Date().toISOString(),
    }),
    { headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' } }
  );
}
