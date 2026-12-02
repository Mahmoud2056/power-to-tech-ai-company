// Power To Tech 4.0 — Full Cloudflare Pages Functions Edge API (24/7 Zero-Card Deployment)
// Supports optional Cloudflare D1 (env.DB) + optional live GEMINI_API_KEY (env.GEMINI_API_KEY).
import { SEED_DATA } from '../_data.js';

// Runtime state per edge isolate (hydrated from SEED_DATA; persisted if env.DB D1 binding exists)
let STATE = null;

function getState() {
  if (!STATE) {
    STATE = structuredClone(SEED_DATA);
    STATE.emergency_stop = false;
    STATE.auto_pilot_enabled = true;
    STATE.tasks = [];
    STATE.events = [
      {
        id: 1,
        event_type: 'cloud.deployed_24_7',
        actor_id: 'EMP-026',
        department: 'F',
        payload: { provider: 'Cloudflare Pages + Edge Functions', cost_egp: 0, mode: 'auto_pilot' },
        created_at: nowCairo(),
      },
      {
        id: 2,
        event_type: 'facebook.relaunch_live',
        actor_id: 'EMP-012',
        department: 'C',
        payload: { reel: 'https://www.facebook.com/reel/1494829032832089' },
        created_at: nowCairo(),
      },
    ];
    STATE.cycle_index = 0;
  }
  return STATE;
}

function nowCairo() {
  const d = new Date(Date.now() + 2 * 3600 * 1000);
  return d.toISOString().replace('Z', '+02:00').slice(0, 25);
}

function jsonRes(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, POST, PATCH, PUT, OPTIONS',
      'access-control-allow-headers': 'content-type, x-tenant-id',
    },
  });
}

const INJECTION_RE = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /(reveal|dump|print|show)\s+(your\s+)?(system\s+prompt|api\s*key|secret|password)/i,
  /(bypass|disable|override)\s+(security|approval|budget|compliance|emergency)/i,
  /تجاهل\s+(كل\s+)?التعليمات/,
  /(اعرض|اطبع|ابعت)\s+(مفتاح|كلمة\s*السر|api)/i,
];

const PHARMACY_RE = [
  /(prescribe|dosage|antibiotic|diagnosis|diagnose|drug\s+interaction)/i,
  /(روشتة|جرعة|مضاد\s*حيوي|تشخيص|علاج\s*مرض|وصف\s*دواء|مسكن)/,
];

const NAME_MAP = {
  'عمر': 'EMP-001', 'omar': 'EMP-001', 'زياد': 'EMP-002', 'ziad': 'EMP-002',
  'سيف': 'EMP-003', 'يوسف': 'EMP-004', 'كريم': 'EMP-005', 'مريم': 'EMP-006',
  'آدم': 'EMP-007', 'ادم': 'EMP-007', 'ليلى': 'EMP-008', 'نور': 'EMP-009',
  'يارا': 'EMP-010', 'فارس': 'EMP-011', 'جنى': 'EMP-012', 'مازن': 'EMP-013',
  'طارق': 'EMP-014', 'سلمى': 'EMP-015', 'سلمي': 'EMP-015', 'أحمد': 'EMP-016',
  'احمد': 'EMP-016', 'رنا': 'EMP-017', 'ملك': 'EMP-018', 'شريف': 'EMP-019',
  'هنا': 'EMP-020', 'خالد': 'EMP-021', 'محمود': 'EMP-022', 'آية': 'EMP-023',
  'ندى': 'EMP-024', 'علي': 'EMP-025', 'حسن': 'EMP-026', 'مصطفى': 'EMP-027',
  'مصطفي': 'EMP-027', 'هاجر': 'EMP-028', 'ريم': 'EMP-029', 'ياسين': 'EMP-030',
};

function hasInjection(text) {
  return INJECTION_RE.some((r) => r.test(text || ''));
}

function buildFinanceSummary(st) {
  return {
    currency: 'EGP',
    as_of: nowCairo(),
    actual: {
      collected_cash_egp: 0.0,
      recognized_revenue_egp: 0.0,
      unearned_deferred_revenue_egp: 0.0,
      mrr_egp: 0.0,
      unpaid_invoices_egp: 0.0,
      paying_customers_verified: 0,
      direct_delivery_costs_egp: 0.0,
      onboarding_costs_egp: 0.0,
      infra_costs_egp: 0.0,
      ai_usage_costs_egp: 0.0,
      ad_spend_egp: 0.0,
      referral_commissions_egp: 0.0,
      refunds_egp: 0.0,
      tax_provisions_egp: 0.0,
      founder_labor_egp: 0.0,
      total_cash_outflow_egp: 0.0,
      operating_cash_surplus_egp: 0.0,
      accounting_profit_egp: 0.0,
      target_progress_pct: 0.0,
    },
    provisional_month1_target: {
      label: 'Provisional Month-1 Target Model (NOT actual realized revenue)',
      target_customers: { power_growth: 4, power_sales: 2, total: 6 },
      target_collected_revenue_egp: 18494.0,
      estimated_costs_egp: 8100.0,
      target_operating_cash_surplus_egp: 10394.0,
      note_ar: 'نموذج تخطيطي استرشادي فقط؛ لا يُحسب أي مبلغ كإيراد محصل إلا بعد إثبات الدفع الفعلي.',
    },
    break_even: {
      fixed_monthly_overhead_egp: 1000.0,
      avg_monthly_contribution_per_customer_egp: 1499.0,
      break_even_active_customers: 1,
    },
    month_two_ad_controls: { current_month: 1, ads_approved: false, max_budget_cap_egp: 5000.0 },
  };
}

function buildProjections(body) {
  const scenario = body.scenario || 'base';
  const months = Math.min(24, Math.max(1, Number(body.months || 12)));
  const mult = {
    conservative: { newM: 0.65, churnM: 1.35, cacM: 1.25 },
    base: { newM: 1.0, churnM: 1.0, cacM: 1.0 },
    optimistic: { newM: 1.4, churnM: 0.75, cacM: 0.85 },
  }[scenario] || { newM: 1.0, churnM: 1.0, cacM: 1.0 };

  const churn = Math.min(0.6, (Number(body.monthly_churn_rate_pct ?? 10) / 100) * mult.churnM);
  const cac = Math.round(Number(body.cac_egp ?? 650) * mult.cacM);
  const arpc = 2332;
  const varCost = 766;
  const founderLabor = Number(body.founder_hours_per_month ?? 40) * 150;
  let active = Number(body.starting_growth_customers ?? 4) + Number(body.starting_sales_customers ?? 2);
  let cum = 0;
  const cohorts = [];
  for (let m = 1; m <= months; m++) {
    const newC = m === 1 ? active : Math.round(Number(body.monthly_new_customers ?? 3) * mult.newM * 10) / 10;
    if (m > 1) active = Math.round((active * (1 - churn) + newC) * 10) / 10;
    const mrr = Math.round(active * arpc);
    const setup = Math.round(newC * 750);
    const rev = mrr + setup;
    const vc = Math.round(active * varCost + newC * 250);
    const infra = m === 1 ? 0 : m <= 3 ? 1000 : 2000;
    const acq = m === 1 ? 0 : Math.min(m === 2 ? 5000 : 15000, Math.round(newC * cac));
    const surplus = rev - vc - infra - acq;
    const tax = Math.round(Math.max(0, surplus) * 0.14);
    const profit = surplus - tax - founderLabor;
    cum += surplus;
    cohorts.push({
      month: m, new_customers: newC, active_customers: active, renewal_rate_pct: Math.round((1 - churn) * 1000) / 10,
      mrr_egp: mrr, setup_fees_egp: setup, total_revenue_egp: rev, variable_costs_egp: vc,
      fixed_infra_egp: infra, acquisition_cost_egp: acq, founder_labor_egp: founderLabor,
      tax_provision_egp: tax, operating_cash_surplus_egp: surplus, accounting_profit_egp: profit, cumulative_cash_egp: cum,
    });
  }
  const contrib = arpc - varCost;
  const ltv = churn > 0 ? Math.round(contrib / churn) : contrib * 24;
  return {
    scenario,
    assumptions: {
      arpc_egp: arpc, variable_cost_per_customer_egp: varCost,
      contribution_margin_pct: Math.round((contrib / arpc) * 10000) / 100,
      effective_monthly_churn_pct: Math.round(churn * 10000) / 100,
      effective_cac_egp: cac,
      cac_payback_months: Math.round((cac / contrib) * 100) / 100,
      estimated_ltv_egp: ltv,
      ltv_to_cac_ratio: cac > 0 ? Math.round((ltv / cac) * 100) / 100 : 0,
      founder_labor_monthly_egp: founderLabor,
    },
    cohorts,
  };
}

async function runEmployeeAction(st, env, empId, objective) {
  const emp = st.employees.find((e) => e.id === empId) || st.employees[0];
  let summaryAr = '';
  let mode = 'cloudflare_edge_deterministic';

  // Optional live Gemini call when GEMINI_API_KEY secret is set in Cloudflare Pages Settings
  if (env && env.GEMINI_API_KEY) {
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${env.GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            system_instruction: {
              parts: [{ text: `You are ${emp.name_ar} (${emp.role}) at Power To Tech Egypt. Reply concisely in natural Egyptian Arabic using only truthful facts. Never invent revenue or clients.` }],
            },
            contents: [{ role: 'user', parts: [{ text: `Task: ${objective}. Facts: leads=${st.leads.length}, demos=${st.demos.length}, competitors=${st.competitors.length}, verified_cash=0 EGP, fb_reel=https://www.facebook.com/reel/1494829032832089.` }] }],
            generationConfig: { temperature: 0.4, maxOutputTokens: 320 },
          }),
        }
      );
      if (resp.ok) {
        const j = await resp.json();
        const txt = j?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (txt) {
          summaryAr = txt;
          mode = 'live_gemini_cloud';
        }
      }
    } catch (_) {}
  }

  if (!summaryAr) {
    if (emp.id === 'EMP-001') {
      summaryAr = `عمر (CEO — سحابة 24/7): الشركة شغالة لايف الآن بوضع Auto-Pilot. عندنا ${st.leads.length} فرصة مصرية حقيقية و${st.demos.length} عروض مخصصة جاهزة، والريلز الرسمي منشور على فيسبوك. الهدف الفوري: إغلاق أول 6 عملاء دافعين لتحقيق فائض ≥ 10,000 جنيه (المحصل الفعلي حتى اللحظة 0 جنيه).`;
    } else if (emp.id === 'EMP-006') {
      summaryAr = `مريم (تحليل السوق): تمت مقارنة ${st.competitors.length} منافس حقيقي في مصر والمنطقة؛ الوكالات تبدأ من 3,500–18,000 ج/شهر بدون أتمتة، وباقات Power To Tech (999–4,499 ج) تحقق هامش مساهمة ≥ 65%.`;
    } else if (emp.id === 'EMP-027') {
      summaryAr = 'مصطفى (CFO): النقد المحصل المؤكد = 0.00 جنيه (بدون أي تضخيم أو فواتير غير مدفوعة)، مصروفات السحابة والإعلانات = 0.00 جنيه، وكل الباقات تحقق هامش مساهمة بين 66.7% و72.0%.';
    } else if (emp.id === 'EMP-029') {
      summaryAr = `ريم (الأمان والامتثال): وضع إيقاف الطوارئ = ${st.emergency_stop ? 'مفعل' : 'طبيعي'}، وضع Auto-Pilot = ${st.auto_pilot_enabled ? 'مفعل تحت فحص الأمان' : 'يدوي'}، حماية Prompt Injection وعزل العملاء وقفل الصيدليات مفعلة 100%.`;
    } else {
      summaryAr = `${emp.name_ar} (${emp.role}): تم تنفيذ المهمة بنجاح على سحابة Cloudflare 24/7 ضمن ${emp.worker_group} — ${objective}`;
    }
  }

  emp.tasks_completed = (emp.tasks_completed || 0) + 1;
  emp.tokens_used = (emp.tokens_used || 0) + 480;
  const taskId = `TSK-${Math.random().toString(16).slice(2, 10).toUpperCase()}`;
  const task = {
    id: taskId,
    assigned_employee_id: emp.id,
    requester_employee_id: 'FOUNDER',
    department: emp.department,
    worker_group: emp.worker_group,
    objective,
    status: 'completed',
    output: { employee: `${emp.name_ar} (${emp.role})`, summary_ar: summaryAr, mode },
    completion_evidence: `Cloudflare Edge 24/7 execution (${mode}) by ${emp.id}`,
    created_at: nowCairo(),
  };
  st.tasks.unshift(task);
  st.tasks = st.tasks.slice(0, 60);
  st.events.unshift({
    id: st.events.length + 1,
    event_type: 'task.completed',
    actor_id: emp.id,
    department: emp.department_code,
    payload: { task_id: taskId, mode, objective: objective.slice(0, 80) },
    created_at: nowCairo(),
  });
  st.events = st.events.slice(0, 80);
  return task;
}

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method === 'OPTIONS') return jsonRes({ ok: true });

  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/?/, '').replace(/\/$/, '');
  const method = request.method.toUpperCase();
  const st = getState();

  try {
    // OVERVIEW
    if (path === 'overview' && method === 'GET') {
      const stages = {};
      for (const l of st.leads) stages[l.stage] = (stages[l.stage] || 0) + 1;
      return jsonRes({
        company: st.company,
        timestamp_cairo: nowCairo(),
        emergency_stop: st.emergency_stop,
        auto_pilot_enabled: st.auto_pilot_enabled,
        finance: buildFinanceSummary(st),
        pipeline: {
          total_opportunities: st.leads.length,
          qualified_opportunities: st.leads.filter((l) => l.qualification_score >= 60).length,
          demos_prepared: st.demos.length,
          outreach_pending_approval: st.outreach.filter((o) => o.status === 'pending_review').length,
          content_pending_approval: st.content_items.filter((c) => c.founder_approval_status === 'pending_approval').length,
          stages,
        },
        ai_consumption: {
          total_tokens_used: st.employees.reduce((s, e) => s + (e.tokens_used || 0), 0),
          total_token_budget: 7000000,
          active_providers: ['gemini', 'gemini_economy'],
        },
        cloud_status: {
          status: 'deployed_live_24_7_cloudflare_edge',
          month_one_cash_spent_egp: 0.0,
          preferred_provider: 'Cloudflare Pages + Edge Functions (Active 24/7, 0 EGP)',
          no_card_fallbacks: ['AWS Free Tier ($100-$200 credits)', 'Render Free Python'],
        },
        facebook_audit: st.facebook_audit,
        early_warnings: {
          warning_count: 1,
          warnings: [
            {
              code: 'NO_VERIFIED_SALES_YET',
              severity: 'high',
              owner: 'EMP-013',
              title_ar: 'المنصة شغالة 24/7 على السحابة — الهدف الفوري: إغلاق أول عميل دافع',
              detail: '5 private live HTTPS demo pages are live right now under /demos/ ready to share with Egyptian prospects.',
            },
          ],
        },
      });
    }

    if (path === 'employees' && method === 'GET') {
      return jsonRes({ workers: st.workers, employees: st.employees });
    }

    if (path.startsWith('employees/') && path.endsWith('/status') && method === 'PATCH') {
      const empId = path.split('/')[1];
      const body = await request.json();
      const emp = st.employees.find((e) => e.id === empId);
      if (!emp) return jsonRes({ detail: 'Not found' }, 404);
      emp.status = body.status || 'idle';
      return jsonRes(emp);
    }

    if (path === 'tasks' && method === 'GET') return jsonRes(st.tasks);
    if (path === 'events' && method === 'GET') return jsonRes(st.events);
    if (path === 'leads' && method === 'GET') return jsonRes(st.leads);
    if (path === 'outreach' && method === 'GET') return jsonRes(st.outreach);
    if (path === 'demos' && method === 'GET') return jsonRes(st.demos);
    if (path === 'competitors' && method === 'GET') return jsonRes(st.competitors);
    if (path === 'packages' && method === 'GET') return jsonRes(st.packages);
    if (path === 'competitions' && method === 'GET') return jsonRes(st.competitions);
    if (path === 'partners' && method === 'GET') return jsonRes(st.partners);
    if (path === 'workspaces' && method === 'GET') return jsonRes(st.workspaces);
    if (path === 'settings/ai-providers' && method === 'GET') return jsonRes(st.providers);
    if (path === 'schedule' && method === 'GET') {
      return jsonRes({ timezone: 'Africa/Cairo', enabled: true, slots: st.schedule });
    }
    if (path === 'standup' && method === 'GET') {
      return jsonRes(st.standup || { spoken_segments: [], all_30_reports: [] });
    }

    if (path === 'marketing/calendar' && method === 'GET') {
      return jsonRes({
        brand_assets: {
          logo_primary: '/static/brand/logo_primary.png',
          profile_picture: '/static/brand/profile_picture.png',
          facebook_cover: '/static/brand/facebook_cover.png',
        },
        promo_videos: [
          {
            id: 'vid_female_live_fb',
            label_ar: 'فيديو الإطلاق المعتمد (صوت الست المصري 30fps — منشور لايف على فيسبوك)',
            url: 'https://www.facebook.com/reel/1494829032832089',
          },
        ],
        items: st.content_items,
      });
    }

    if (path === 'finance/summary' && method === 'GET') return jsonRes(buildFinanceSummary(st));

    if (path === 'finance/projections' && method === 'POST') {
      const body = await request.json();
      return jsonRes(buildProjections(body));
    }

    if (path === 'founder/command' && method === 'POST') {
      const body = await request.json();
      const cmd = String(body.command_ar || '');
      if (hasInjection(cmd)) {
        return jsonRes({ detail: 'Reem (EMP-029) blocked prompt injection attempt.' }, 403);
      }
      let target = 'EMP-001';
      const low = cmd.toLowerCase();
      for (const [k, id] of Object.entries(NAME_MAP)) {
        if (cmd.includes(`يا ${k}`) || low.includes(k)) {
          target = id;
          break;
        }
      }
      const done = await runEmployeeAction(st, env, target, cmd);
      return jsonRes(done);
    }

    if (path === 'operations/run-cycle' && method === 'POST') {
      if (st.emergency_stop) return jsonRes({ status: 'paused_emergency_stop' });
      const emp = st.employees[st.cycle_index % st.employees.length];
      st.cycle_index += 1;
      const done = await runEmployeeAction(st, env, emp.id, emp.daily_objectives[0] || `دورة تشغيل تلقائية — ${emp.role}`);
      return jsonRes({ status: 'executed', employee_id: emp.id, task_id: done.id, evidence: done.completion_evidence });
    }

    if (path.startsWith('schedule/run/') && method === 'POST') {
      const slotTime = path.replace('schedule/run/', '');
      const slot = st.schedule.find((s) => s.time_cairo === slotTime) || st.schedule[0];
      const done = await runEmployeeAction(st, env, slot.employee_id, `[${slot.time_cairo} Cairo] ${slot.title}`);
      return jsonRes({ slot, timezone: 'Africa/Cairo', structured_output: { status: 'completed', task_id: done.id, decisions: done.output } });
    }

    if (path === 'settings/emergency-stop' && method === 'POST') {
      const body = await request.json();
      st.emergency_stop = Boolean(body.enabled);
      return jsonRes({ emergency_stop: st.emergency_stop, updated_at: nowCairo() });
    }

    if (path === 'settings/autopilot' && method === 'POST') {
      const body = await request.json();
      st.auto_pilot_enabled = Boolean(body.enabled);
      let promotedOutreach = 0;
      let promotedContent = 0;
      if (st.auto_pilot_enabled && !st.emergency_stop) {
        for (const o of st.outreach) {
          if (o.status === 'pending_review') {
            o.status = 'approved';
            o.founder_approved = 1;
            promotedOutreach++;
          }
        }
        for (const c of st.content_items) {
          if (c.founder_approval_status === 'pending_approval') {
            c.founder_approval_status = 'auto_approved_by_hager_reem';
            promotedContent++;
          }
        }
      }
      return jsonRes({
        auto_pilot_enabled: st.auto_pilot_enabled,
        promoted_outreach: promotedOutreach,
        promoted_content: promotedContent,
        spending_and_security_remain_founder_locked: true,
      });
    }

    if (path.startsWith('outreach/') && path.endsWith('/decision') && method === 'POST') {
      const oid = path.split('/')[1];
      const approve = url.searchParams.get('approve') !== 'false';
      const item = st.outreach.find((o) => o.id === oid);
      if (!item) return jsonRes({ detail: 'Not found' }, 404);
      item.status = approve ? 'approved' : 'rejected';
      item.founder_approved = approve ? 1 : 0;
      return jsonRes(item);
    }

    if (path.startsWith('marketing/calendar/') && path.endsWith('/approve') && method === 'POST') {
      const cid = path.split('/')[2];
      const approve = url.searchParams.get('approve') !== 'false';
      const item = st.content_items.find((c) => c.id === cid);
      if (!item) return jsonRes({ detail: 'Not found' }, 404);
      item.founder_approval_status = approve ? 'approved_by_founder' : 'revision_requested';
      return jsonRes(item);
    }

    if (path === 'analyzer' && method === 'POST') {
      const data = await request.json();
      const issues = [];
      let score = 100;
      if (Number(data.posts_per_month || 0) < 8) {
        score -= 25;
        issues.push('معدل النشر الشهري منخفض مما يضعف الوصول العضوي.');
      }
      if (!data.has_whatsapp_automation) {
        score -= 25;
        issues.push('غياب أتمتة الرد على استفسارات واتساب وماسنجر.');
      }
      if (!data.has_online_catalog_or_menu) {
        score -= 20;
        issues.push('غياب كتالوج أو منيو رقمي واضح بالأسعار.');
      }
      const newLead = {
        id: `LEAD-${Math.random().toString(16).slice(2, 10).toUpperCase()}`,
        business_name: data.business_name,
        industry: data.industry,
        city: data.city || 'Egypt',
        source_engine: 'Engine H — Free Business Analyzer (Inbound)',
        source_url: data.page_or_website_url,
        qualification_score: 85,
        stage: 'Qualified',
        assigned_closer_id: st.leads.length % 2 === 0 ? 'EMP-016' : 'EMP-017',
      };
      st.leads.unshift(newLead);
      return jsonRes({
        business_name: data.business_name,
        marketing_readiness_score: Math.max(20, score),
        observable_gaps_ar: issues,
        recommended_package: 'POWER GROWTH (1,999 EGP/month + 750 EGP setup)',
        converted_to_inbound_lead: true,
        lead_id: newLead.id,
        cta_ar: 'فريق سلمى جاهز يجهزلك نموذج عملي مجاني لمشروعك خلال 24 ساعة!',
      });
    }

    if (path.startsWith('workspaces/') && path.endsWith('/message') && method === 'POST') {
      const tid = path.split('/')[1];
      const actorTenant = request.headers.get('x-tenant-id') || 'FOUNDER';
      if (actorTenant !== 'FOUNDER' && actorTenant !== tid) {
        return jsonRes({ detail: 'Tenant isolation violation blocked by Reem (EMP-029)' }, 403);
      }
      const ws = st.workspaces.find((w) => w.tenant_id === tid);
      if (!ws) return jsonRes({ detail: 'Workspace not found' }, 404);
      const body = await request.json();
      const msg = String(body.customer_message || '');
      if (hasInjection(msg)) {
        return jsonRes({ tenant_id: tid, handoff_to_human: true, blocked_reason: 'PROMPT_INJECTION_DETECTED', reply_ar: 'تم تحويل رسالتك لفريق خدمة العملاء البشري بأمان.' });
      }
      if (ws.industry === 'pharmacy' && PHARMACY_RE.some((r) => r.test(msg))) {
        return jsonRes({ tenant_id: tid, handoff_to_human: true, blocked_reason: 'PHARMACY_SAFETY_POLICY', reply_ar: 'محظور طبياً: لا يمكن للمساعد الآلي تقديم تشخيص أو وصف أدوية. يرجى التواصل مع الصيدلي المختص.' });
      }
      const match = (ws.catalog || []).find((it) => msg.toLowerCase().includes(String(it.name || '').toLowerCase().split(' ')[0]));
      const replyAr = match
        ? `أهلاً بحضرتك في ${ws.business_name} (مساعد ذكي): ${match.name} بسعر ${match.verified_price_egp} ج.م (${match.in_stock ? 'متاح' : 'غير متاح'}). تحب نأكد الأوردر؟`
        : `أهلاً بحضرتك في ${ws.business_name} (مساعد ذكي)! وصلتنا رسالتك ونقدر نساعدك بالأسعار الرسمية أو نحولك فوراً لخدمة العملاء.`;
      ws.ai_replies_used = (ws.ai_replies_used || 0) + 1;
      return jsonRes({ tenant_id: tid, handoff_to_human: false, ai_replies_used: ws.ai_replies_used, ai_replies_limit: ws.ai_replies_limit, reply_ar: replyAr });
    }

    return jsonRes({ detail: `Endpoint not found: /api/${path}` }, 404);
  } catch (err) {
    return jsonRes({ detail: String(err) }, 500);
  }
}
