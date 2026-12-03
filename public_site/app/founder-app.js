/* Power To Tech V7.0 — Private Founder Control Center (/app/)
   Linear + Intercom + shadcn/ui Enterprise Architecture • 33 AI Employees • 19 Views • 13:00 Voice Meeting */
(function () {
  const TOKEN_KEY = 'ptt_founder_token_session';
  const root = document.getElementById('founderRoot');

  const CRM_STAGES = ['Discovered', 'Qualified', 'Contact Eligible', 'Contacted', 'Interested', 'Demo', 'Proposal', 'Won', 'Lost'];

  const NAV_GROUPS = [
    { groupAr: 'القيادة والمكتب', groupEn: 'Command & Team', items: [
      { id: 'overview', ico: 'layoutGrid', ar: 'الرصد التنفيذي', en: 'Executive Overview' },
      { id: 'office', ico: 'building', ar: 'المكتب الحي (33)', en: 'Live Virtual Office' },
      { id: 'employees', ico: 'users', ar: 'كل الموظفين', en: 'All Employees' },
      { id: 'departments', ico: 'layers', ar: 'الأقسام والوحدات', en: 'Departments' },
    ]},
    { groupAr: 'التنفيذ والاجتماعات', groupEn: 'Operations & Voice', items: [
      { id: 'tasks', ico: 'listChecks', ar: 'إدارة المهام', en: 'Task Manager' },
      { id: 'activity', ico: 'activity', ar: 'سجل النشاط الحي', en: 'Activity Stream' },
      { id: 'meetings', ico: 'mic', ar: 'اجتماع 13:00 الصوتي', en: 'Daily Meetings' },
    ]},
    { groupAr: 'المبيعات والعملاء', groupEn: 'Sales & CRM', items: [
      { id: 'crm', ico: 'briefcase', ar: 'إدارة العملاء CRM', en: 'CRM' },
      { id: 'pipeline', ico: 'trendingUp', ar: 'خط المبيعات والفرص', en: 'Sales Pipeline' },
      { id: 'inbox', ico: 'inbox', ar: 'صندوق العملاء', en: 'Customer Inbox' },
      { id: 'partnerships', ico: 'store', ar: 'الشراكات والوكالات', en: 'Partnerships' },
    ]},
    { groupAr: 'التسويق والاستوديو', groupEn: 'Marketing & Studio', items: [
      { id: 'marketing', ico: 'sparkles', ar: 'استوديو التسويق', en: 'Marketing Studio' },
      { id: 'calendar', ico: 'calendar', ar: 'تقويم المحتوى', en: 'Content Calendar' },
      { id: 'video', ico: 'video', ar: 'استوديو الفيديو', en: 'Video Studio' },
      { id: 'audience', ico: 'barChart', ar: 'تحليلات الجمهور', en: 'Audience Analytics' },
    ]},
    { groupAr: 'المالية والسحابة', groupEn: 'Finance & Cloud', items: [
      { id: 'finance', ico: 'creditCard', ar: 'التقارير المالية', en: 'Financial Reports' },
      { id: 'integrations', ico: 'plug', ar: 'التكاملات والبديل', en: 'Integrations' },
      { id: 'health', ico: 'server', ar: 'صحة السحابة والكرون', en: 'System Health' },
      { id: 'settings', ico: 'settings', ar: 'الإعدادات والحوكمة', en: 'Settings' },
    ]},
  ];

  let founderToken = '';
  try { founderToken = sessionStorage.getItem(TOKEN_KEY) || ''; } catch (_) {}

  const state = {
    authRequired: true,
    authenticated: false,
    authError: '',
    loading: true,
    activeView: 'overview',
    sidebarOpen: false,
    empSearch: '',
    empDept: 'ALL',
    selectedEmpId: null,
    taskViewMode: 'list', // list | board | calendar
    commandBusy: false,
    lastCmdResult: null,
    confirmStopOpen: false,
    // Live backend payloads
    overview: {},
    employees: [],
    workers: [],
    tasks: [],
    events: [],
    leads: [],
    outreach: [],
    demos: [],
    calendar: { items: [] },
    finance: {},
    partners: [],
    schedule: { slots: [] },
    standup: {},
    audience: { kpis: {}, experiments: [], manual_action_queue: [] },
    integrations: {},
    meetings: [],
    cronRuns: [],
    reels: [],
    socialPubs: [],
    osmOpps: [],
    monitoring: {},
    metaHealth: {},
    contingencies: [],
    evaluations: { evaluations: [], dimensions: [], penalties: [] },
    inbox: { conversations: [], registered_customers: 0, channels: {} },
    controls: {},
    // Meeting room real state
    activeMeeting: null,
    meetingTargetEmp: 'GROUP',
    meetingMuted: false,
    micState: 'idle', // idle | listening | unsupported | error
    speakingEmpId: null,
    liveCaption: '',
    meetingBusy: false,
  };

  let recognition = null;
  let currentAudio = null;

  const isEn = () => PTT.getLang() === 'en';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  async function api(path, opts = {}) {
    const headers = { 'content-type': 'application/json', ...(opts.headers || {}) };
    if (founderToken) headers['X-Founder-Token'] = founderToken;
    const res = await fetch(`/api/${path}`, { ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`);
    return data;
  }

  async function safeApi(path, fallback) {
    try { return await api(path); } catch (_) { return fallback; }
  }

  async function checkAuthAndLoad() {
    state.loading = true;
    render();
    try {
      const auth = await api('auth/status');
      state.authRequired = Boolean(auth.auth_required);
      state.authenticated = Boolean(auth.authenticated);
      if (state.authRequired && !state.authenticated) {
        state.loading = false;
        render();
        return;
      }
      await loadAllData();
    } catch (err) {
      state.authError = err.message;
      state.loading = false;
      render();
    }
  }

  async function loadAllData() {
    const [
      overview, empRes, tasks, events, leads, outreach, demos,
      calendar, finance, partners, schedule, standup, audience,
      integrations, meetings, cronRuns, reels, socialPubs, osmOpps,
      monitoring, metaHealth, contingencies, evaluations, inbox, controls
    ] = await Promise.all([
      safeApi('overview', {}),
      safeApi('employees', { employees: [], workers: [] }),
      safeApi('tasks', []),
      safeApi('events', []),
      safeApi('leads', []),
      safeApi('outreach', []),
      safeApi('demos', []),
      safeApi('marketing/calendar', { items: [] }),
      safeApi('finance/summary', {}),
      safeApi('partners', []),
      safeApi('schedule', { slots: [] }),
      safeApi('standup', {}),
      safeApi('audience-growth', { kpis: {}, experiments: [], manual_action_queue: [] }),
      safeApi('integrations/status', {}),
      safeApi('meetings', []),
      safeApi('cron/executions', []),
      safeApi('reels', []),
      safeApi('social/publications', []),
      safeApi('acquisition/opportunities', []),
      safeApi('monitoring/live', {}),
      safeApi('integrations/meta/token-health', {}),
      safeApi('contingencies', []),
      safeApi('evaluations', { evaluations: [] }),
      safeApi('inbox', { conversations: [], registered_customers: 0, channels: {} }),
      safeApi('settings/controls', {}),
    ]);

    state.overview = overview || {};
    state.employees = Array.isArray(empRes) ? empRes : (empRes?.employees || []);
    state.workers = empRes?.workers || [];
    state.tasks = Array.isArray(tasks) ? tasks : [];
    state.events = Array.isArray(events) ? events : [];
    state.leads = Array.isArray(leads) ? leads : [];
    state.outreach = Array.isArray(outreach) ? outreach : [];
    state.demos = Array.isArray(demos) ? demos : [];
    state.calendar = calendar || { items: [] };
    state.finance = finance || {};
    state.partners = Array.isArray(partners) ? partners : [];
    state.schedule = schedule || { slots: [] };
    state.standup = standup || {};
    state.audience = audience || { kpis: {}, experiments: [], manual_action_queue: [] };
    state.integrations = integrations || {};
    state.meetings = Array.isArray(meetings) ? meetings : [];
    state.cronRuns = Array.isArray(cronRuns) ? cronRuns : [];
    state.reels = Array.isArray(reels) ? reels : [];
    state.socialPubs = Array.isArray(socialPubs) ? socialPubs : [];
    state.osmOpps = Array.isArray(osmOpps) ? osmOpps : [];
    state.monitoring = monitoring || {};
    state.metaHealth = metaHealth || {};
    state.contingencies = Array.isArray(contingencies) ? contingencies : [];
    state.evaluations = evaluations || { evaluations: [] };
    state.inbox = inbox || { conversations: [], registered_customers: 0, channels: {} };
    state.controls = controls || {};
    if (!state.activeMeeting && state.meetings.length) {
      const liveM = state.meetings.find((m) => m.status === 'active') || state.meetings[0];
      if (liveM?.id) state.activeMeeting = await safeApi(`meetings/${liveM.id}`, liveM);
    }
    state.loading = false;
    render();
  }

  function renderLockScreen() {
    const en = isEn();
    root.innerHTML = `
      <div style="min-height:100vh;display:flex;flex-direction:column;background:var(--ptt-bg);">
        <header style="padding:14px 24px;border-bottom:1px solid var(--ptt-border);display:flex;align-items:center;justify-content:space-between;">
          <a href="/" class="ptt-brand">
            <span class="ptt-brand-mark">${PTT.LOGO_MARK}</span>
            <span>
              <span class="ptt-brand-name">P2<span style="color:var(--ptt-primary);">Tech</span> Command</span>
              <span class="ptt-brand-sub">${en ? 'Private Founder Center • Power To Tech' : 'مركز قيادة المؤسس • Power To Tech'}</span>
            </span>
          </a>
          <div style="display:flex;gap:8px;">
            <button id="lockLang" class="icon-btn" type="button">${PTT.icon('globe', 16)}<span>${en ? 'عربي' : 'EN'}</span></button>
            <button id="lockTheme" class="icon-btn" type="button" aria-label="Theme">${document.documentElement.getAttribute('data-theme') === 'dark' ? PTT.icon('sun', 17) : PTT.icon('moon', 17)}</button>
            <a href="/" class="btn btn-secondary btn-sm">${en ? 'Public Site' : 'الموقع العام'}</a>
          </div>
        </header>
        <main style="flex:1;display:grid;place-items:center;padding:24px 16px;">
          <div class="card" style="width:min(440px,100%);padding:30px;">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">
              <div class="icon-box">${PTT.icon('shield', 22)}</div>
              <span class="badge badge-primary">FOUNDER AUTH</span>
            </div>
            <h1 style="font-size:23px;margin-bottom:8px;">${en ? 'Founder Command Center' : 'تسجيل دخول مركز قيادة المؤسس'}</h1>
            <p class="small" style="margin-bottom:20px;">${en ? 'Protected by server-side token authorization. Enter your Founder access token to manage all 33 AI employees and live operations.' : 'محمي بالتحقق من الخادم (Server-Side Token). أدخل رمز المؤسس للوصول للـ 33 موظف والعمليات الحية واجتماع 13:00.'}</p>
            ${state.authError ? `<div class="alert-banner alert-danger" style="margin-bottom:14px;" role="alert">${esc(state.authError)}</div>` : ''}
            <form id="founderLockForm">
              <div class="field">
                <label for="founderTokenInput">${en ? 'Founder Access Token' : 'رمز دخول المؤسس (FOUNDER_AUTH_TOKEN)'}</label>
                <input id="founderTokenInput" type="password" dir="ltr" required autocomplete="current-password" placeholder="PTT5-..." />
              </div>
              <button type="submit" class="btn btn-primary" style="width:100%;">${PTT.icon('lock', 16)} ${en ? 'Unlock Command Center' : 'فتح مركز القيادة'}</button>
            </form>
            <p class="small" style="margin-top:16px;text-align:center;">
              ${en ? 'Are you a Power To Tech customer?' : 'هل أنت عميل مشترك في المنصة؟'}
              <a href="/portal/" style="color:var(--ptt-primary);font-weight:600;">${en ? 'Go to Customer Workspace' : 'انتقل إلى مساحة العملاء'}</a>
            </p>
          </div>
        </main>
      </div>
    `;
    document.getElementById('lockLang').addEventListener('click', () => { PTT.toggleLang(); render(); });
    document.getElementById('lockTheme').addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      PTT.applyTheme(next, 'ptt_theme_app');
      render();
    });
    document.getElementById('founderLockForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      state.authError = '';
      const tok = document.getElementById('founderTokenInput').value.trim();
      try {
        const res = await fetch('/api/auth/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: tok }) });
        const d = await res.json().catch(() => ({}));
        if (!res.ok || !d.authenticated) throw new Error(d.detail || (isEn() ? 'Invalid founder token.' : 'رمز المؤسس غير صحيح.'));
        founderToken = tok;
        try { sessionStorage.setItem(TOKEN_KEY, tok); } catch (_) {}
        state.authenticated = true;
        await loadAllData();
      } catch (err) { state.authError = err.message; render(); }
    });
  }

  function avatarHtml(emp, size = 34) {
    const initials = (emp.name_en || emp.id || 'AI').slice(0, 2).toUpperCase();
    const bg = emp.avatar_color || '#315EF5';
    return `<span style="width:${size}px;height:${size}px;border-radius:10px;background:${esc(bg)};color:#fff;font-family:var(--font-en);font-weight:700;font-size:${Math.round(size * 0.36)}px;display:inline-grid;place-items:center;flex-shrink:0;">${esc(initials)}</span>`;
  }

  function parseTaskSummary(t) {
    try {
      const o = typeof t.output_json === 'string' ? JSON.parse(t.output_json) : (t.output || {});
      return o?.summary_ar || t.completion_evidence || t.objective || '';
    } catch (_) { return t.completion_evidence || t.objective || ''; }
  }

  async function speakText(text, voice = 'Charon', empId = null) {
    state.liveCaption = text;
    state.speakingEmpId = empId;
    render();
    if (state.meetingMuted || !text) return;
    if (currentAudio) { try { currentAudio.pause(); } catch (_) {} currentAudio = null; }
    try {
      const tts = await api('voice/tts', { method: 'POST', body: JSON.stringify({ text_ar: text.slice(0, 380), voice }) });
      if (tts.mode === 'gemini_tts_live' && tts.audio_base64) {
        currentAudio = new Audio(`data:${tts.mime_type || 'audio/wav'};base64,${tts.audio_base64}`);
        currentAudio.onended = () => { state.speakingEmpId = null; render(); };
        await currentAudio.play();
        return;
      }
    } catch (_) {}
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text.slice(0, 380));
        u.lang = PTT.getLang() === 'en' ? 'en-US' : 'ar-EG';
        u.onend = () => { state.speakingEmpId = null; render(); };
        window.speechSynthesis.speak(u);
        return;
      } catch (_) {}
    }
    setTimeout(() => { state.speakingEmpId = null; render(); }, 1800);
  }

  function renderMainView() {
    const en = isEn();
    const pendingOutreach = state.outreach.filter((o) => o.status === 'pending_founder_approval' || o.status === 'draft').length;
    const failedTasks = state.tasks.filter((t) => String(t.status || '').includes('fail')).length;
    const completedTasks = state.tasks.filter((t) => t.status === 'completed').length;
    const activeEmps = state.employees.filter((e) => e.status === 'working' || e.status === 'active').length;
    const collectedEgp = Number(state.finance?.verified_collected_revenue_egp ?? state.finance?.collected_cash_egp ?? 0);
    const expensesEgp = Number(state.finance?.actual_expenses_egp ?? 0);
    const netEgp = collectedEgp - expensesEgp;
    const followers = Number(state.audience?.kpis?.current_followers ?? 46);

    if (state.activeView === 'overview') {
      return `
        ${state.controls?.emergency_stop ? `<div class="alert-banner alert-danger" style="margin-bottom:20px;">${PTT.icon('alert', 18)}<strong>${en ? 'GLOBAL EMERGENCY STOP ACTIVE — Autonomous cycles are paused.' : 'إيقاف الطوارئ الشامل مفعل — تم تعليق الدورات التلقائية مؤقتاً.'}</strong></div>` : ''}

        <!-- Linear-Style Command Bar -->
        <div class="card" style="margin-bottom:20px;padding:18px;">
          <form id="founderCmdForm" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
            <span class="badge badge-primary">⌘K</span>
            <input id="founderCmdInput" class="input" style="flex:1;min-width:240px;" placeholder="${en ? 'Instruct any of the 33 AI employees (e.g., Omar status, Ziad contingency, Youssef OSM search)...' : 'وجّه أمراً مباشراً لأي من الـ 33 موظف (مثال: يا عمر خطة اليوم، يا زياد البديل التقني، يا مصطفى ابحث عن كافيهات)...'}" required />
            <button type="submit" class="btn btn-primary" ${state.commandBusy ? 'disabled' : ''}>${state.commandBusy ? (en ? 'Executing...' : 'جارٍ التنفيذ...') : (en ? 'Execute Command' : 'تنفيذ الأمر')}</button>
          </form>
          ${state.lastCmdResult ? `<div class="result-panel" style="margin-top:12px;"><strong>${esc(state.lastCmdResult.assigned_employee_id || 'EMP-001')} • ${esc(state.lastCmdResult.id || '')}</strong><div style="white-space:pre-line;margin-top:6px;">${esc(parseTaskSummary(state.lastCmdResult))}</div></div>` : ''}
        </div>

        <!-- 8 Live D1 KPIs (Zero Fabricated Numbers) -->
        <div class="kpi-grid">
          <div class="kpi-card"><div class="kpi-label">${en ? 'AI Workforce (33)' : 'الموظفون النشطون'} ${PTT.icon('users', 16)}</div><div class="kpi-value">${state.employees.length}</div><div class="kpi-sub">${en ? `${activeEmps} active now • 7 depts` : `${activeEmps} نشط الآن • 7 أقسام`}</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Completed / Failed Tasks' : 'المهام المكتملة / الفاشلة'} ${PTT.icon('listChecks', 16)}</div><div class="kpi-value">${completedTasks} / ${failedTasks}</div><div class="kpi-sub">${en ? `Total D1 log: ${state.tasks.length}` : `إجمالي سجل D1: ${state.tasks.length}`}</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Qualified Leads' : 'العملاء المؤهلون CRM'} ${PTT.icon('briefcase', 16)}</div><div class="kpi-value">${state.leads.length}</div><div class="kpi-sub">${en ? `Pending approvals: ${pendingOutreach}` : `موافقات معلقة: ${pendingOutreach}`}</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Collected Revenue' : 'الإيراد المحصل المؤكد'} ${PTT.icon('creditCard', 16)}</div><div class="kpi-value">${collectedEgp.toFixed(2)} EGP</div><div class="kpi-sub">${en ? `Expenses: ${expensesEgp.toFixed(2)} • Net: ${netEgp.toFixed(2)}` : `مصاريف: ${expensesEgp.toFixed(2)} • صافي: ${netEgp.toFixed(2)}`}</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Paying Customers' : 'العملاء الدافعون'}</div><div class="kpi-value">0 / 6</div><div class="kpi-sub">${en ? 'Month-1 target: 6' : 'هدف الشهر الأول: 6'}</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Conversations & Portals' : 'المحادثات وحسابات العملاء'}</div><div class="kpi-value">${(state.inbox.conversations || []).length} / ${state.inbox.registered_customers || 0}</div><div class="kpi-sub">${en ? 'Inbox threads / Portal users' : 'محادثات / مساحات عملاء'}</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Power2Tech Audience' : 'متابعو Power2Tech'}</div><div class="kpi-value">${followers}</div><div class="kpi-sub">${en ? `Net organic: <span class="bidi-ltr">+${state.audience?.kpis?.net_new_followers || 0}</span>` : `نمو عضوي صافي: <span class="bidi-ltr">+${state.audience?.kpis?.net_new_followers || 0}</span>`}</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Cloud Cron Cycles' : 'صحة السحابة والكرون'} ${PTT.icon('server', 16)}</div><div class="kpi-value">${state.cronRuns.length}</div><div class="kpi-sub">${en ? '96/day • 0 EGP Cloudflare D1' : '96 دورة/يوم • 0 ج.م Cloudflare'}</div></div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
              <h3>${en ? 'Recent Real Activity Stream' : 'آخر الأنشطة الفعلية في D1'}</h3>
              <button class="btn btn-ghost btn-sm" data-view="activity">${en ? 'View all' : 'عرض الكل'}</button>
            </div>
            <div style="display:flex;flex-direction:column;gap:10px;">
              ${state.events.slice(0, 6).map((ev) => `
                <div style="padding-bottom:10px;border-bottom:1px solid var(--ptt-border);display:flex;justify-content:space-between;gap:10px;">
                  <div><strong style="font-size:13.5px;">${esc(ev.event_type)}</strong><div class="small">${esc(ev.actor_id)} • Dept ${esc(ev.department)}</div></div>
                  <span class="small bidi-ltr">${esc(String(ev.created_at || '').slice(0, 16))}</span>
                </div>
              `).join('') || `<div class="empty-state">${en ? 'No events yet' : 'لا توجد أحداث بعد'}</div>`}
            </div>
          </div>
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
              <h3>${en ? 'Active Technical Contingency (Ziad EMP-002)' : 'البديل التقني النشط (زياد EMP-002)'}</h3>
              <button class="btn btn-secondary btn-sm" id="quickInventAltBtn">${en ? 'Run Ziad Audit' : 'فحص البديل الآن'}</button>
            </div>
            ${state.contingencies[0] ? `
              <span class="badge badge-success" style="margin-bottom:8px;">${esc(state.contingencies[0].id)} • ${esc(state.contingencies[0].created_at)}</span>
              <p class="small" style="white-space:pre-line;">${esc(String(state.contingencies[0].alternative_ar || '').slice(0, 420))}</p>
            ` : `<div class="empty-state">${en ? 'No active contingency logged yet.' : 'اضغط لفحص البديل التقني الفوري وتسجيله في D1.'}</div>`}
          </div>
        </div>
      `;
    }

    if (state.activeView === 'office' || state.activeView === 'employees') {
      const q = state.empSearch.trim().toLowerCase();
      const filtered = state.employees.filter((e) => {
        const deptOk = state.empDept === 'ALL' || e.department_code === state.empDept;
        const hay = `${e.id} ${e.name_ar} ${e.name_en} ${e.role} ${e.department}`.toLowerCase();
        return deptOk && (!q || hay.includes(q));
      });
      return `
        <div class="card" style="padding:14px;margin-bottom:18px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
          <input id="empSearchInp" class="input" style="flex:1;min-width:200px;" value="${esc(state.empSearch)}" placeholder="${en ? 'Search 33 employees by name, ID, or role...' : 'ابحث بالاسم أو الكود EMP-001..033 أو الوظيفة...'}" />
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${['ALL', 'A', 'B', 'C', 'D', 'E', 'F', 'G'].map((d) => `<button type="button" class="tab-pill ${state.empDept === d ? 'active' : ''}" data-dept="${d}">${d === 'ALL' ? (en ? `All (${state.employees.length})` : `الكل (${state.employees.length})`) : `Dept ${d}`}</button>`).join('')}
          </div>
        </div>
        ${state.activeView === 'office' ? `
          <div class="grid-3">
            ${filtered.map((e) => {
              const lastTask = state.tasks.find((t) => t.assigned_employee_id === e.id);
              return `
                <article class="card card-interactive" style="cursor:pointer;" data-open-emp="${esc(e.id)}">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;">
                    <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                      ${avatarHtml(e, 38)}
                      <div style="min-width:0;">
                        <strong style="display:block;font-size:15px;">${esc(en ? e.name_en : e.name_ar)} <span class="small bidi-ltr">${esc(e.id)}</span></strong>
                        <span class="small">${esc(e.role)}</span>
                      </div>
                    </div>
                    <span class="badge ${e.status === 'working' ? 'badge-primary' : 'badge-success'}">${esc(e.status || 'idle')}</span>
                  </div>
                  <p class="small" style="margin-bottom:10px;"><strong>${en ? 'Dept:' : 'القسم:'}</strong> ${esc(e.department)} • <strong>${en ? 'Mgr:' : 'المدير:'}</strong> <span class="bidi-ltr">${esc(e.manager_id)}</span></p>
                  <div style="padding:8px 10px;border-radius:var(--r-sm);background:var(--ptt-surface-subtle);font-size:12.5px;">
                    ${esc((lastTask?.objective || (e.daily_objectives || [])[0] || e.role).slice(0, 90))}
                  </div>
                  <div style="display:flex;justify-content:space-between;margin-top:10px;" class="small">
                    <span>${en ? 'Tasks:' : 'المهام:'} <strong class="num">${e.tasks_completed || 0}</strong></span>
                    <span class="bidi-ltr">${esc(String(e.updated_at || '').slice(0, 16))}</span>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        ` : `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>ID</th><th>${en ? 'Employee' : 'الموظف'}</th><th>${en ? 'Department' : 'القسم'}</th><th>${en ? 'Manager' : 'المدير'}</th><th>${en ? 'Status' : 'الحالة'}</th><th>${en ? 'Tasks' : 'المهام'}</th><th>${en ? 'Tokens' : 'التوكنز'}</th><th></th></tr></thead>
              <tbody>
                ${filtered.map((e) => `
                  <tr>
                    <td class="bidi-ltr"><strong>${esc(e.id)}</strong></td>
                    <td><div style="display:flex;align-items:center;gap:8px;">${avatarHtml(e, 28)}<div><strong>${esc(en ? e.name_en : e.name_ar)}</strong><div class="small">${esc(e.role)}</div></div></div></td>
                    <td class="small">${esc(e.department)} (${esc(e.department_code)})</td>
                    <td class="bidi-ltr small">${esc(e.manager_id)}</td>
                    <td><span class="badge badge-success">${esc(e.status || 'idle')}</span></td>
                    <td class="num"><strong>${e.tasks_completed || 0}</strong></td>
                    <td class="num small">${Number(e.tokens_used || 0).toLocaleString('en-US')}</td>
                    <td><button type="button" class="btn btn-secondary btn-sm" data-open-emp="${esc(e.id)}">${en ? 'Inspect' : 'تفاصيل'}</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      `;
    }

    if (state.activeView === 'departments') {
      const depts = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
      return `
        <div class="grid-3">
          ${depts.map((code) => {
            const members = state.employees.filter((e) => e.department_code === code);
            const totalT = members.reduce((s, e) => s + Number(e.tasks_completed || 0), 0);
            return `
              <article class="card">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                  <span class="badge badge-primary">Dept ${code}</span>
                  <strong class="num">${totalT} ${en ? 'tasks' : 'مهمة'}</strong>
                </div>
                <h3 style="font-size:17px;margin-bottom:10px;">${esc(members[0]?.department || `Department ${code}`)}</h3>
                <div style="display:flex;flex-direction:column;gap:6px;">
                  ${members.map((m) => `<button type="button" class="app-nav-item" style="padding:6px 8px;" data-open-emp="${esc(m.id)}"><span class="app-nav-left">${avatarHtml(m, 24)}<span>${esc(en ? m.name_en : m.name_ar)} (${esc(m.id)})</span></span><span class="num small">${m.tasks_completed || 0}</span></button>`).join('')}
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `;
    }

    if (state.activeView === 'tasks') {
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:18px;">
          <div style="display:flex;gap:6px;">
            <button type="button" class="tab-pill ${state.taskViewMode === 'list' ? 'active' : ''}" data-tmode="list">${en ? 'List View' : 'عرض القائمة'}</button>
            <button type="button" class="tab-pill ${state.taskViewMode === 'board' ? 'active' : ''}" data-tmode="board">${en ? 'Board View' : 'عرض اللوحة (Kanban)'}</button>
            <button type="button" class="tab-pill ${state.taskViewMode === 'calendar' ? 'active' : ''}" data-tmode="calendar">${en ? 'Calendar (19 Cairo Slots)' : 'الجدول اليومي (19 فترة)'}</button>
          </div>
          <form id="newTaskQuickForm" style="display:flex;gap:8px;flex-wrap:wrap;">
            <select id="ntEmp" class="select" style="width:auto;min-height:38px;">
              ${state.employees.map((e) => `<option value="${esc(e.id)}">${esc(e.id)} ${esc(en ? e.name_en : e.name_ar)}</option>`).join('')}
            </select>
            <input id="ntObj" class="input" style="min-width:220px;min-height:38px;" placeholder="${en ? 'New task objective...' : 'هدف مهمة جديدة للتنفيذ الفوري...'}" required />
            <button type="submit" class="btn btn-primary btn-sm">${PTT.icon('plus', 15)} ${en ? 'Assign Task' : 'إسناد مهمة'}</button>
          </form>
        </div>

        ${state.taskViewMode === 'list' ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>ID</th><th>${en ? 'Assignee' : 'المسؤول'}</th><th>${en ? 'Objective & Evidence' : 'المهمة والدليل'}</th><th>${en ? 'Status' : 'الحالة'}</th><th>${en ? 'Cairo Time' : 'التوقيت'}</th></tr></thead>
              <tbody>
                ${state.tasks.slice(0, 40).map((t) => `
                  <tr>
                    <td class="bidi-ltr small"><strong>${esc(t.id)}</strong></td>
                    <td><button type="button" class="btn btn-ghost btn-sm" data-open-emp="${esc(t.assigned_employee_id)}">${esc(t.assigned_employee_id)}</button></td>
                    <td><strong>${esc(t.objective)}</strong><div class="small" style="margin-top:3px;">${esc(String(parseTaskSummary(t)).slice(0, 140))}</div></td>
                    <td><span class="badge ${t.status === 'completed' ? 'badge-success' : 'badge-warning'}">${esc(t.status)}</span></td>
                    <td class="small bidi-ltr">${esc(String(t.created_at || '').slice(0, 16))}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : state.taskViewMode === 'board' ? `
          <div class="kanban-wrap">
            ${['QUEUED', 'in_progress', 'completed', 'failed'].map((st) => {
              const items = state.tasks.filter((t) => (t.status || 'completed').toLowerCase() === st.toLowerCase());
              return `
                <div class="kanban-col">
                  <div style="display:flex;justify-content:space-between;font-weight:700;font-size:13px;"><span>${st}</span><span class="badge num">${items.length}</span></div>
                  ${items.slice(0, 15).map((t) => `
                    <div class="kanban-card">
                      <div style="display:flex;justify-content:space-between;"><strong class="bidi-ltr small">${esc(t.id)}</strong><span class="badge">${esc(t.assigned_employee_id)}</span></div>
                      <div style="font-size:13px;font-weight:600;">${esc(String(t.objective || '').slice(0, 80))}</div>
                      <div class="small bidi-ltr">${esc(String(t.created_at || '').slice(0, 16))}</div>
                    </div>
                  `).join('') || `<div class="small" style="padding:12px;text-align:center;">—</div>`}
                </div>
              `;
            }).join('')}
          </div>
        ` : `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>${en ? 'Cairo Time' : 'توقيت القاهرة'}</th><th>${en ? 'Owner' : 'المسؤول'}</th><th>${en ? 'Scheduled Routine' : 'المهمة المجدولة'}</th><th>${en ? 'Run Now' : 'تشغيل فوري'}</th></tr></thead>
              <tbody>
                ${(state.schedule.slots || []).map((s) => `
                  <tr>
                    <td class="bidi-ltr"><strong>${esc(s.time_cairo)}</strong></td>
                    <td class="bidi-ltr">${esc(s.employee_id)}</td>
                    <td>${esc(s.title)}</td>
                    <td><button type="button" class="btn btn-secondary btn-sm" data-run-slot="${esc(s.time_cairo)}">${PTT.icon('play', 14)} ${en ? 'Trigger' : 'تشغيل'}</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      `;
    }

    if (state.activeView === 'activity') {
      return `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>${en ? 'Timestamp (Cairo)' : 'الوقت (القاهرة)'}</th><th>${en ? 'Actor' : 'المنفّذ'}</th><th>${en ? 'Event Type' : 'الحدث'}</th><th>${en ? 'Details' : 'التفاصيل'}</th></tr></thead>
            <tbody>
              ${state.events.slice(0, 60).map((ev) => `
                <tr>
                  <td class="small bidi-ltr">${esc(ev.created_at)}</td>
                  <td><button type="button" class="btn btn-ghost btn-sm" data-open-emp="${esc(ev.actor_id)}">${esc(ev.actor_id)}</button></td>
                  <td><strong>${esc(ev.event_type)}</strong></td>
                  <td class="small bidi-ltr">${esc(String(ev.payload_json || JSON.stringify(ev.payload || '')).slice(0, 150))}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    if (state.activeView === 'meetings') {
      const m = state.activeMeeting;
      const transcript = Array.isArray(m?.transcript) ? m.transcript : (Array.isArray(m?.transcript_json) ? m.transcript_json : []);
      const actions = Array.isArray(m?.action_items) ? m.action_items : [];
      const agenda = Array.isArray(m?.agenda) ? m.agenda : (state.standup?.agenda || ['مراجعة إنجازات الـ 33 موظف', 'فحص خط المبيعات والديموهات', 'حالة البديل التقني والقنوات', 'توزيع أولويات اليوم']);
      const speakerEmp = state.employees.find((e) => e.id === state.speakingEmpId);
      const micSupported = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
      return `
        <div class="grid-2" style="align-items:start;gap:20px;">
          <!-- Left: Live Voice Room Controls, Avatars & Real Captions -->
          <div style="display:flex;flex-direction:column;gap:16px;min-width:0;max-width:100%;">
            <div class="card" style="min-width:0;max-width:100%;overflow:hidden;">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
                <div style="min-width:0;">
                  <span class="badge badge-primary bidi-ltr">13:00 Africa/Cairo</span>
                  <h2 style="font-size:20px;margin-top:6px;">${en ? 'Daily Voice Meeting Room (33 AI Employees)' : 'غرفة الاجتماع الصوتي اليومي — 1:00 ظهراً'}</h2>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" id="startMeetingBtn" class="btn btn-primary btn-sm">${PTT.icon('play', 14)} ${en ? 'Start Live Meeting' : 'بدء اجتماع جديد'}</button>
                  ${m && m.status === 'active' ? `<button type="button" id="endMeetingBtn" class="btn btn-danger btn-sm">${en ? 'End Meeting' : 'إنهاء الاجتماع'}</button>` : ''}
                </div>
              </div>

              <!-- Real Connection & Microphone Status (Zero Fake Waveforms) -->
              <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px;">
                <span class="badge ${m ? 'badge-success' : 'badge-warning'}"><span class="status-dot ${m ? 'dot-success' : 'dot-warning'}"></span>${m ? `${en ? 'Session' : 'الجلسة'}: ${esc(m.id)} (${esc(m.status)})` : (en ? 'No active session — click Start' : 'اضغط بدء اجتماع جديد')}</span>
                <span class="badge ${state.micState === 'listening' ? 'badge-danger' : (micSupported ? 'badge-success' : 'badge-warning')}">
                  ${state.micState === 'listening' ? (en ? 'Mic: Listening Live' : 'الميكروفون: يستمع الآن') : (micSupported ? (en ? 'Mic: Browser Speech Ready' : 'الميكروفون: جاهز للتحدث') : (en ? 'Mic: Unsupported in Browser (Use Text)' : 'الميكروفون غير مدعوم هنا (استخدم الكتابة)'))}
                </span>
                ${speakerEmp ? `<span class="badge badge-primary">${en ? 'Active Speaker:' : 'المتحدث الآن:'} ${esc(en ? speakerEmp.name_en : speakerEmp.name_ar)} (${esc(speakerEmp.id)})</span>` : ''}
              </div>

              <!-- Active Speaker Strip -->
              <div style="display:flex;gap:10px;width:100%;max-width:100%;overflow-x:auto;padding:8px 2px 12px;margin-bottom:12px;-webkit-overflow-scrolling:touch;">
                ${state.employees.slice(0, 12).map((e) => {
                  const speaking = state.speakingEmpId === e.id;
                  return `
                    <button type="button" data-pick-speaker="${esc(e.id)}" style="background:none;border:2px solid ${speaking ? 'var(--ptt-primary)' : 'var(--ptt-border)'};border-radius:var(--r-md);padding:8px 10px;min-width:96px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;color:var(--ptt-text);">
                      ${avatarHtml(e, 36)}
                      <span style="font-size:12px;font-weight:600;white-space:nowrap;">${esc(en ? e.name_en : e.name_ar)}</span>
                      <span class="small" style="font-size:10.5px;">${speaking ? (en ? 'Speaking' : 'يتحدث الآن') : esc(e.id)}</span>
                    </button>
                  `;
                }).join('')}
              </div>

              <!-- Live Arabic Captions Box -->
              <div style="padding:14px;border-radius:var(--r-md);background:var(--ptt-surface-subtle);border:1px solid var(--ptt-border);margin-bottom:14px;">
                <div class="small" style="font-weight:700;margin-bottom:4px;">${en ? 'Live Captions' : 'الترجمة النصية الفورية (Live Captions)'}</div>
                <div style="font-size:15px;line-height:1.7;">${esc(state.liveCaption || (en ? 'Press the microphone or send a voice/text instruction to hear live employee reports.' : 'اضغط زر الميكروفون أو اكتب توجيهك للموظف لسماع الرد بالصوت المصري ومتابعة التنفيذ الفوري.'))}</div>
              </div>

              <!-- Voice & Text Controls -->
              <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px;align-items:center;">
                <button type="button" id="micToggleBtn" class="btn ${state.micState === 'listening' ? 'btn-danger' : 'btn-primary'}" ${!micSupported ? 'disabled' : ''}>
                  ${PTT.icon(state.micState === 'listening' ? 'micOff' : 'mic', 17)} ${state.micState === 'listening' ? (en ? 'Stop Listening' : 'إيقاف الاستماع') : (en ? 'Speak (Egyptian Arabic)' : 'تحدث بالمايكروفون')}
                </button>
                <button type="button" id="muteToggleBtn" class="btn btn-secondary">
                  ${state.meetingMuted ? (en ? 'Unmute Voice' : 'تشغيل الصوت') : (en ? 'Mute Voice' : 'كتم الصوت')}
                </button>
                <select id="meetingEmpSelect" class="select" style="width:100%;max-width:100%;min-width:0;flex:1 1 200px;">
                  <option value="GROUP" ${state.meetingTargetEmp === 'GROUP' ? 'selected' : ''}>${en ? 'Group Discussion (Panel)' : 'نقاش جماعي للفريق'}</option>
                  ${state.employees.map((e) => `<option value="${esc(e.id)}" ${state.meetingTargetEmp === e.id ? 'selected' : ''}>${esc(e.id)} — ${esc(en ? e.name_en : e.name_ar)} (${esc(e.role)})</option>`).join('')}
                </select>
              </div>

              <form id="meetingTurnForm" style="display:flex;gap:8px;flex-wrap:wrap;">
                <input id="meetingMsgInput" class="input" style="flex:1 1 200px;min-width:0;max-width:100%;" placeholder="${en ? 'Ask an employee or issue an executable task...' : 'وجّه سؤالاً أو قراراً تنفيذياً (يُحوّل تلقائياً لمهمة في D1)...'}" required />
                <button type="submit" class="btn btn-primary" ${state.meetingBusy ? 'disabled' : ''}>${PTT.icon('send', 15)} ${state.meetingBusy ? (en ? 'Sending...' : 'جارٍ الرد...') : (en ? 'Send' : 'إرسال')}</button>
              </form>
            </div>

            <!-- Live Transcript -->
            <div class="card">
              <h3 style="margin-bottom:12px;">${en ? 'Meeting Transcript' : 'نص الاجتماع المباشر'}</h3>
              <div class="chat-stack" style="max-height:360px;overflow-y:auto;">
                ${transcript.map((t) => `
                  <div class="chat-msg ${t.speaker_id === 'FOUNDER' ? 'chat-msg-human' : 'chat-msg-customer'}">
                    <div class="chat-meta">${esc(t.speaker_name || t.speaker_id)} • <span class="bidi-ltr">${esc(String(t.timestamp || '').slice(11, 19))}</span></div>
                    <div style="white-space:pre-line;">${esc(t.text_ar || t.text)}</div>
                  </div>
                `).join('') || `<div class="empty-state">${en ? 'Transcript appears here once the meeting starts.' : 'يظهر سجل الحوار هنا فور بدء الاجتماع.'}</div>`}
              </div>
            </div>
          </div>

          <!-- Right: Agenda, Action Items, Reports & History -->
          <div style="display:flex;flex-direction:column;gap:16px;min-width:0;max-width:100%;">
            <div class="card">
              <h3 style="margin-bottom:10px;">${en ? 'Meeting Agenda' : 'أجندة الاجتماع اليومي'}</h3>
              <ul class="feature-list" style="margin:0;">${agenda.map((a) => `<li>${PTT.icon('check', 15)}<span>${esc(typeof a === 'string' ? a : (a.title_ar || a.topic || JSON.stringify(a)))}</span></li>`).join('')}</ul>
            </div>
            <div class="card">
              <h3 style="margin-bottom:10px;">${en ? `Action Items & Decisions (${actions.length})` : `القرارات والمهام الصادرة (${actions.length})`}</h3>
              ${actions.length ? actions.map((a) => `<div style="padding:8px 0;border-bottom:1px solid var(--ptt-border);font-size:13.5px;"><strong>${esc(a.responsible_employee_id)} • ${esc(a.task_id)}</strong><div class="small">${esc(a.objective_ar)}</div></div>`).join('') : `<div class="small">${en ? 'Actionable founder instructions automatically generate D1 tasks here.' : 'أي توجيه تنفيذي في الاجتماع ينشئ مهمة حقيقية مسجلة هنا تلقائياً.'}</div>`}
            </div>
            <div class="card">
              <h3 style="margin-bottom:10px;">${en ? 'Meeting History' : 'سجل الاجتماعات السابقة'}</h3>
              <div style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;">
                ${state.meetings.slice(0, 8).map((mh) => `
                  <button type="button" class="app-nav-item ${m && m.id === mh.id ? 'active' : ''}" data-load-meeting="${esc(mh.id)}">
                    <span>${esc(mh.title_ar || mh.id)}</span>
                    <span class="small bidi-ltr">${esc(String(mh.created_at || '').slice(0, 10))}</span>
                  </button>
                `).join('') || `<div class="small">—</div>`}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    if (state.activeView === 'crm') {
      return `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>${en ? 'Business' : 'المشروع'}</th><th>${en ? 'Industry / City' : 'القطاع / المدينة'}</th><th>${en ? 'Consent & Eligibility' : 'الموافقة والأهلية'}</th><th>${en ? 'CRM Stage' : 'مرحلة البيع'}</th><th>${en ? 'Demo Action' : 'توليد ديمو'}</th></tr></thead>
            <tbody>
              ${state.leads.map((l) => `
                <tr>
                  <td><strong>${esc(l.business_name)}</strong><div class="small bidi-ltr">${esc(l.source_url || l.source_engine || '')}</div></td>
                  <td class="small">${esc(l.industry)} • ${esc(l.city)}</td>
                  <td><span class="badge ${l.consent_status === 'opted_in' ? 'badge-success' : 'badge-warning'}">${esc(l.consent_status || 'review')}</span></td>
                  <td>
                    <select class="select" style="min-height:36px;padding:4px 8px;" data-founder-stage="${esc(l.id)}">
                      ${CRM_STAGES.map((st) => `<option value="${st}" ${l.stage === st ? 'selected' : ''}>${st}</option>`).join('')}
                    </select>
                  </td>
                  <td><button type="button" class="btn btn-secondary btn-sm" data-gen-demo="${esc(l.id)}">${en ? 'Build Demo' : 'بناء ديمو'}</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    if (state.activeView === 'pipeline') {
      return `
        <h3 style="margin-bottom:12px;">${en ? '9-Stage Commercial Pipeline' : 'خط المبيعات (9 مراحل)'}</h3>
        <div class="kanban-wrap" style="margin-bottom:24px;">
          ${CRM_STAGES.map((st) => {
            const list = state.leads.filter((l) => (l.stage || 'Qualified') === st);
            return `
              <div class="kanban-col">
                <div style="display:flex;justify-content:space-between;font-weight:700;font-size:13px;"><span>${st}</span><span class="badge num">${list.length}</span></div>
                ${list.map((l) => `<div class="kanban-card"><strong>${esc(l.business_name)}</strong><div class="small">${esc(l.industry)} • ${esc(l.city)}</div><span class="badge">${esc(l.assigned_closer_id || 'EMP-016')}</span></div>`).join('') || `<div class="small" style="text-align:center;padding:12px;">—</div>`}
              </div>
            `;
          }).join('')}
        </div>
        <h3 style="margin-bottom:12px;">${en ? `Verified OpenStreetMap Opportunities (${state.osmOpps.length})` : `فرص OpenStreetMap الحقيقية المؤكدة (${state.osmOpps.length})`}</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>${en ? 'Business' : 'المشروع'}</th><th>${en ? 'Category / City' : 'التصنيف / المدينة'}</th><th>${en ? 'Verified Source URL' : 'الرابط الموثق'}</th></tr></thead>
            <tbody>
              ${state.osmOpps.slice(0, 20).map((o) => `<tr><td><strong>${esc(o.business_name)}</strong></td><td class="small">${esc(o.category)} • ${esc(o.city)}</td><td><a href="${esc(o.source_url)}" target="_blank" rel="noopener" class="bidi-ltr" style="color:var(--ptt-primary);">${esc(o.source_url)}</a></td></tr>`).join('') || `<tr><td colspan="3" class="small">${en ? 'Run 08:15 OSM discovery to fetch fresh opportunities.' : 'يتم صيد الفرص يومياً الساعة 08:15.'}</td></tr>`}
            </tbody>
          </table>
        </div>
      `;
    }

    if (state.activeView === 'inbox') {
      const convs = state.inbox.conversations || [];
      return `
        <div class="kpi-grid" style="margin-bottom:18px;">
          <div class="kpi-card"><div class="kpi-label">${en ? 'Inbound Conversations' : 'المحادثات المسجلة'}</div><div class="kpi-value">${convs.length}</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Registered Portal Customers' : 'حسابات بوابة العملاء'}</div><div class="kpi-value">${state.inbox.registered_customers || 0}</div></div>
          <div class="kpi-card"><div class="kpi-label">WhatsApp Cloud</div><div class="kpi-sub"><span class="badge badge-warning">${esc(state.inbox.channels?.whatsapp_cloud || 'blocked')}</span></div></div>
          <div class="kpi-card"><div class="kpi-label">Instagram DM</div><div class="kpi-sub"><span class="badge badge-warning">${esc(state.inbox.channels?.instagram_dm || 'pending')}</span></div></div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>${en ? 'Sender' : 'المرسل'}</th><th>${en ? 'Channel' : 'القناة'}</th><th>${en ? 'Message & Reply' : 'الرسالة والرد'}</th><th>${en ? 'Delivery' : 'الحالة'}</th></tr></thead>
            <tbody>
              ${convs.map((c) => `<tr><td><strong>${esc(c.sender_name)}</strong><div class="small bidi-ltr">${esc(c.wa_id)}</div></td><td>${esc(c.channel)}</td><td><div class="small">${esc(c.message_text)}</div><div style="margin-top:4px;font-size:13px;">${esc(c.reply_text)}</div></td><td><span class="badge">${esc(c.delivery_status)}</span></td></tr>`).join('') || `<tr><td colspan="4" class="empty-state">${en ? 'No inbound messaging conversations logged yet.' : 'لا توجد محادثات واردة مسجلة في D1 بعد.'}</td></tr>`}
            </tbody>
          </table>
        </div>
      `;
    }

    if (state.activeView === 'partnerships') {
      return `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>${en ? 'Partner / Agency' : 'الشريك / الوكالة'}</th><th>${en ? 'Type' : 'النوع'}</th><th>${en ? 'Status' : 'الحالة'}</th><th>${en ? 'Notes' : 'التفاصيل'}</th></tr></thead>
            <tbody>
              ${state.partners.map((p) => `<tr><td><strong>${esc(p.name || p.agency_name)}</strong></td><td>${esc(p.partner_type || p.type)}</td><td><span class="badge badge-primary">${esc(p.status)}</span></td><td class="small">${esc(p.notes_ar || p.notes || '—')}</td></tr>`).join('') || `<tr><td colspan="4" class="empty-state">—</td></tr>`}
            </tbody>
          </table>
        </div>
      `;
    }

    if (state.activeView === 'marketing') {
      return `
        <h3 style="margin-bottom:12px;">${en ? 'Outreach Approval Queue' : 'قائمة موافقات التواصل التسويقي'}</h3>
        <div class="table-wrap" style="margin-bottom:24px;">
          <table class="data-table">
            <thead><tr><th>${en ? 'Business' : 'المشروع'}</th><th>${en ? 'Message Draft' : 'نص الرسالة'}</th><th>${en ? 'Status' : 'الحالة'}</th><th>${en ? 'Action' : 'القرار'}</th></tr></thead>
            <tbody>
              ${state.outreach.map((o) => `
                <tr>
                  <td><strong>${esc(o.business_name || o.lead_id)}</strong></td>
                  <td class="small">${esc(String(o.message_ar || o.draft_message || '').slice(0, 140))}</td>
                  <td><span class="badge ${o.status === 'approved' ? 'badge-success' : 'badge-warning'}">${esc(o.status)}</span></td>
                  <td style="white-space:nowrap;">
                    <button type="button" class="btn btn-success btn-sm" data-outreach-dec="true" data-oid="${esc(o.id)}">${en ? 'Approve' : 'موافقة'}</button>
                    <button type="button" class="btn btn-secondary btn-sm" data-outreach-dec="false" data-oid="${esc(o.id)}">${en ? 'Reject' : 'رفض'}</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <h3 style="margin-bottom:12px;">${en ? `Facebook Social Publications (${state.socialPubs.length})` : `سجل النشر على فيسبوك (${state.socialPubs.length})`}</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>ID</th><th>${en ? 'Status' : 'الحالة'}</th><th>${en ? 'Published URL' : 'رابط المنشور'}</th><th>${en ? 'Copy' : 'النص'}</th></tr></thead>
            <tbody>
              ${state.socialPubs.map((p) => `<tr><td class="bidi-ltr small">${esc(p.id)}</td><td><span class="badge badge-success">${esc(p.status)}</span></td><td>${p.published_url ? `<a href="${esc(p.published_url)}" target="_blank" rel="noopener" style="color:var(--ptt-primary);" class="bidi-ltr">Open Post</a>` : '—'}</td><td class="small">${esc(String(p.message_ar || '').slice(0, 120))}</td></tr>`).join('') || `<tr><td colspan="4" class="small">—</td></tr>`}
            </tbody>
          </table>
        </div>
      `;
    }

    if (state.activeView === 'calendar') {
      const items = state.calendar?.items || [];
      return `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>${en ? 'Day' : 'اليوم'}</th><th>${en ? 'Title & Industry' : 'العنوان والقطاع'}</th><th>${en ? 'Status' : 'الحالة'}</th><th>${en ? 'Approval' : 'الموافقة'}</th></tr></thead>
            <tbody>
              ${items.map((c) => `
                <tr>
                  <td class="num"><strong>#${esc(c.day_number)}</strong></td>
                  <td><strong>${esc(c.title_ar)}</strong><div class="small">${esc(c.channel)} • ${esc(c.target_industry)}</div></td>
                  <td><span class="badge ${c.founder_approval_status === 'approved_by_founder' ? 'badge-success' : 'badge-warning'}">${esc(c.founder_approval_status || 'pending')}</span></td>
                  <td><button type="button" class="btn btn-primary btn-sm" data-cal-approve="${esc(c.id)}">${en ? 'Approve' : 'اعتماد'}</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    if (state.activeView === 'video') {
      return `
        <div class="alert-banner alert-info" style="margin-bottom:20px;">${PTT.icon('video', 18)}<div><strong>${en ? 'Autonomous Cloud MP4 vs Interactive Preview:' : 'التمييز الصادق بين الفيديو السحابي MP4 والمعاينة التفاعلية:'}</strong> ${en ? 'Full 1080x1920 30fps MP4 videos render autonomously on GitHub Actions daily at 18:00 Cairo (0 EGP). Interactive /reels/live/* links below are instant browser previews.' : 'فيديوهات MP4 الكاملة 1080×1920 30fps تُنتَج سحابياً تلقائياً عبر GitHub Actions يومياً الساعة 18:00 (0 ج.م)، بينما روابط /reels/live/* هي معاينات فورية بالصوت المصري.'}</div></div>
        <div class="card" style="margin-bottom:20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
          <div><span class="badge badge-success">LIVE FACEBOOK REEL</span><h3 style="margin-top:6px;">${en ? 'Published Launch Video (Power2Tech)' : 'فيديو الإطلاق المنشور لايف (Power2Tech)'}</h3></div>
          <a href="https://www.facebook.com/reel/1494829032832089" target="_blank" rel="noopener" class="btn btn-primary btn-sm">${en ? 'Watch on Facebook' : 'مشاهدة على فيسبوك'}</a>
        </div>
        <div class="grid-3">
          ${state.reels.map((r) => `<article class="card"><span class="badge badge-demo">PREVIEW</span><h3 style="font-size:16px;margin:8px 0;">${esc(r.title_ar || r.id)}</h3><a href="/reels/live/${esc(r.id)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">${en ? 'Open Preview' : 'فتح المعاينة'}</a></article>`).join('') || `<div class="empty-state">${en ? 'No interactive preview reels yet.' : 'لا توجد معاينات ريلز إضافية في D1 بعد.'}</div>`}
        </div>
      `;
    }

    if (state.activeView === 'audience') {
      const k = state.audience?.kpis || {};
      return `
        <div class="kpi-grid">
          <div class="kpi-card"><div class="kpi-label">${en ? 'Real Followers' : 'المتابعون الحقيقيون'}</div><div class="kpi-value">${k.current_followers ?? 46}</div><div class="kpi-sub">Power2Tech FB</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Net Organic Growth' : 'صافي النمو العضوي'}</div><div class="kpi-value">+${k.net_new_followers ?? 0}</div><div class="kpi-sub">${en ? 'Target: +100..300' : 'الهدف: +100..300'}</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Active Experiments' : 'تجارب النمو النشطة'}</div><div class="kpi-value">${(state.audience?.experiments || []).length}</div><div class="kpi-sub">EMP-031 Assem</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Manual Safe Queue' : 'قائمة التنفيذ اليدوي الآمن'}</div><div class="kpi-value">${(state.audience?.manual_action_queue || []).length}</div></div>
        </div>
        <div class="card">
          <h3 style="margin-bottom:12px;">${en ? 'Founder Safe Organic Action Queue' : 'قائمة الإجراءات العضوية الآمنة (بدون سبام)'}</h3>
          ${(state.audience?.manual_action_queue || []).map((q) => `<div style="padding:12px 0;border-bottom:1px solid var(--ptt-border);display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;"><div><strong>${esc(q.title_ar)}</strong><div class="small">${esc(q.instructions_ar)}</div></div><span class="badge">${esc(q.status)}</span></div>`).join('')}
        </div>
      `;
    }

    if (state.activeView === 'finance') {
      return `
        <div class="kpi-grid">
          <div class="kpi-card"><div class="kpi-label">${en ? 'Verified Cash Collected' : 'الكاش المحصل المؤكد'}</div><div class="kpi-value">${collectedEgp.toFixed(2)} EGP</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Month-1 Paid Ad Spend' : 'ميزانية إعلانات الشهر 1'}</div><div class="kpi-value">0.00 EGP</div><div class="kpi-sub">${en ? 'Hard-locked 0 EGP' : 'مقفول برمجياً 0 ج.م'}</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Month-1 Revenue Target' : 'هدف إيراد الشهر 1'}</div><div class="kpi-value">18,494 EGP</div><div class="kpi-sub">6 Customers</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Target Net Surplus' : 'هدف الفائض الصافي'}</div><div class="kpi-value">10,000+ EGP</div></div>
        </div>
        <div class="card"><pre style="margin:0;white-space:pre-wrap;font-family:var(--font-mono);font-size:12.5px;color:var(--ptt-text-secondary);">${esc(JSON.stringify(state.finance, null, 2))}</pre></div>
      `;
    }

    if (state.activeView === 'integrations') {
      return `
        <div class="grid-2" style="margin-bottom:20px;">
          <div class="card">
            <h3 style="margin-bottom:12px;">${en ? 'Meta Token & Channels Status' : 'صحة توكن Meta وحالة التكاملات'}</h3>
            <pre style="margin:0;white-space:pre-wrap;font-family:var(--font-mono);font-size:12px;color:var(--ptt-text-secondary);">${esc(JSON.stringify({ meta_token_health: state.metaHealth, integrations: state.integrations }, null, 2))}</pre>
          </div>
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
              <h3>${en ? 'Ziad (EMP-002) Technical Contingencies' : 'سجل البدائل التقنية (زياد EMP-002)'}</h3>
              <button type="button" class="btn btn-primary btn-sm" id="inventAltPageBtn">${en ? 'Invent Alternative Now' : 'ابتكار بديل تقني الآن'}</button>
            </div>
            ${state.contingencies.map((c) => `<div style="padding:10px 0;border-bottom:1px solid var(--ptt-border);"><span class="badge badge-success">${esc(c.id)} • ${esc(c.created_at)}</span><div class="small" style="margin-top:6px;white-space:pre-line;">${esc(String(c.alternative_ar || '').slice(0, 320))}</div></div>`).join('') || `<div class="empty-state">${en ? 'No contingencies yet.' : 'لا توجد خطط بديلة مسجلة بعد.'}</div>`}
          </div>
        </div>
      `;
    }

    if (state.activeView === 'health') {
      return `
        <div class="kpi-grid">
          <div class="kpi-card"><div class="kpi-label">${en ? 'Cron Schedule' : 'جدول الكرون'}</div><div class="kpi-value">96 / day</div><div class="kpi-sub">*/15 * * * * Africa/Cairo</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Recorded Cron Cycles' : 'الدورات المسجلة في D1'}</div><div class="kpi-value">${state.cronRuns.length}</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Infrastructure Cost' : 'التكلفة السحابية'}</div><div class="kpi-value">0.00 EGP</div><div class="kpi-sub">Cloudflare Free Tier</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Operation Mode' : 'وضع التشغيل'}</div><div class="kpi-value" style="font-size:18px;">${esc(state.controls.operation_mode || 'AUTOPILOT')}</div></div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>ID</th><th>${en ? 'Cairo Time' : 'توقيت القاهرة'}</th><th>${en ? 'Slot' : 'الفترة'}</th><th>${en ? 'Summary' : 'الملخص'}</th><th>${en ? 'Status' : 'الحالة'}</th></tr></thead>
            <tbody>
              ${state.cronRuns.map((r) => `<tr><td class="bidi-ltr small">${esc(r.id)}</td><td class="bidi-ltr small">${esc(r.cairo_time)}</td><td>${esc(r.matched_slot)}</td><td class="small">${esc(r.summary_ar)}</td><td><span class="badge badge-success">${esc(r.status)}</span></td></tr>`).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    // Settings
    return `
      <div class="card" style="max-width:720px;">
        <h2 style="font-size:20px;margin-bottom:16px;">${en ? 'Governance Controls & Global Emergency Stop' : 'إعدادات الحوكمة وإيقاف الطوارئ الشامل'}</h2>
        <div style="display:flex;flex-direction:column;gap:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <span><strong>${en ? 'Autonomous Operation Mode' : 'وضع التشغيل الذاتي'}</strong></span>
            <select id="govModeSel" class="select" style="width:auto;">
              ${['AUTOPILOT', 'SEMI_AUTONOMOUS', 'MANUAL'].map((m) => `<option value="${m}" ${state.controls.operation_mode === m ? 'selected' : ''}>${m}</option>`).join('')}
            </select>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;padding-top:12px;border-top:1px solid var(--ptt-border);">
            <button type="button" id="openStopModalBtn" class="btn btn-danger">${PTT.icon('alert', 16)} ${state.controls.emergency_stop ? (en ? 'Disable Emergency Stop' : 'إلغاء إيقاف الطوارئ') : (en ? 'Trigger Global Emergency Stop' : 'تفعيل إيقاف الطوارئ الشامل')}</button>
            <button type="button" id="founderLogoutBtn" class="btn btn-secondary">${PTT.icon('logOut', 16)} ${en ? 'Lock & Sign Out' : 'قفل وتسجيل الخروج'}</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderEmpDrawer() {
    if (!state.selectedEmpId) return '';
    const en = isEn();
    const emp = state.employees.find((e) => e.id === state.selectedEmpId);
    if (!emp) return '';
    const empTasks = state.tasks.filter((t) => t.assigned_employee_id === emp.id);
    return `
      <div class="drawer-overlay open" id="empDrawerBg"></div>
      <aside id="empDrawer" class="detail-drawer open" aria-label="${esc(emp.name_en)} details">
        <div style="padding:18px 20px;border-bottom:1px solid var(--ptt-border);display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <div style="display:flex;align-items:center;gap:12px;">
            ${avatarHtml(emp, 42)}
            <div>
              <strong>${esc(en ? emp.name_en : emp.name_ar)} <span class="bidi-ltr small">${esc(emp.id)}</span></strong>
              <div class="small">${esc(emp.role)} • ${esc(emp.department)}</div>
            </div>
          </div>
          <button type="button" id="closeEmpDrawer" class="icon-btn" aria-label="Close drawer">${PTT.icon('x', 18)}</button>
        </div>
        <div style="padding:20px;overflow-y:auto;flex:1;display:flex;flex-direction:column;gap:16px;">
          <div class="grid-2" style="gap:10px;">
            <div class="kpi-card" style="padding:12px;"><div class="kpi-label">${en ? 'Completed Tasks' : 'المهام المكتملة'}</div><div class="kpi-value" style="font-size:20px;">${emp.tasks_completed || 0}</div></div>
            <div class="kpi-card" style="padding:12px;"><div class="kpi-label">${en ? 'Tokens / Cost' : 'التوكنز / التكلفة'}</div><div class="kpi-value" style="font-size:18px;">${Number(emp.tokens_used || 0).toLocaleString('en-US')}</div><div class="kpi-sub"><span class="bidi-ltr">${Number(emp.ai_cost_egp || 0).toFixed(4)} EGP</span></div></div>
          </div>
          <div>
            <strong style="font-size:13.5px;">${en ? 'Manager & Daily Objectives' : 'المدير المباشر والأهداف اليومية'}</strong>
            <p class="small" style="margin-top:4px;">${en ? 'Reports to:' : 'المدير:'} <span class="bidi-ltr">${esc(emp.manager_id)}</span></p>
            <ul class="feature-list" style="margin-top:8px;">${(emp.daily_objectives || []).map((o) => `<li>${PTT.icon('check', 15)}<span>${esc(o)}</span></li>`).join('')}</ul>
          </div>
          <form id="drawerAssignForm" style="display:flex;gap:8px;">
            <input id="drawerTaskObj" class="input" placeholder="${en ? `Assign task directly to ${emp.name_en}...` : `اسند مهمة مباشرة إلى ${emp.name_ar}...`}" required />
            <button type="submit" class="btn btn-primary btn-sm">${en ? 'Run' : 'تنفيذ'}</button>
          </form>
          <div class="card" style="padding:12px;box-shadow:none;background:var(--ptt-surface-subtle);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <strong style="font-size:13px;">${en ? 'Genius Professionalism Layer Score' : 'تقييم طبقة الاحترافية الاستباقية'}</strong>
              <span class="badge badge-primary">0-100</span>
            </div>
            <form id="drawerEvalForm" style="display:flex;flex-wrap:wrap;gap:6px;">
              <input id="evalScoreInp" type="number" min="0" max="100" value="92" class="input" style="width:76px;min-height:36px;padding:4px 8px;" aria-label="Score" />
              <input id="evalNoteInp" class="input" style="flex:1;min-width:160px;min-height:36px;padding:4px 8px;" placeholder="${en ? 'Verification / initiative note...' : 'ملاحظة التقييم أو الدليل أو الجزاء...'}" required />
              <button type="submit" class="btn btn-secondary btn-sm">${en ? 'Log Score' : 'حفظ التقييم'}</button>
            </form>
            ${(state.evaluations?.evaluations || []).filter((ev) => ev.employee_id === emp.id).slice(0, 3).map((ev) => `<div class="small" style="margin-top:6px;">• <strong class="num">${ev.score}/100</strong> (${esc(ev.evaluator_id)}): ${esc(ev.notes_ar)}</div>`).join('')}
          </div>
          <div>
            <strong style="font-size:13.5px;">${en ? `Actual Execution Logs & Deliverables (${empTasks.length})` : `سجل التنفيذ والمخرجات الفعلية (${empTasks.length})`}</strong>
            <div style="display:flex;flex-direction:column;gap:10px;margin-top:10px;">
              ${empTasks.slice(0, 12).map((t) => `
                <div class="card" style="padding:12px;box-shadow:none;">
                  <div style="display:flex;justify-content:space-between;gap:6px;"><strong class="bidi-ltr small">${esc(t.id)}</strong><span class="small bidi-ltr">${esc(String(t.created_at || '').slice(0, 16))}</span></div>
                  <div style="font-size:13.5px;font-weight:600;margin:4px 0;">${esc(t.objective)}</div>
                  <p class="small" style="white-space:pre-line;">${esc(String(parseTaskSummary(t)).slice(0, 260))}</p>
                </div>
              `).join('') || `<div class="empty-state">${en ? 'No D1 tasks recorded for this employee yet.' : 'لا توجد مهام مسجلة في D1 لهذا الموظف بعد.'}</div>`}
            </div>
          </div>
        </div>
      </aside>
    `;
  }

  function renderApp() {
    const en = isEn();
    const curNav = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === state.activeView) || NAV_GROUPS[0].items[0];
    root.innerHTML = `
      <div class="app-shell">
        <div id="founderBackdrop" class="ptt-drawer-backdrop ${state.sidebarOpen ? 'open' : ''}"></div>
        <aside class="app-sidebar ${state.sidebarOpen ? 'open' : ''}" aria-label="${en ? 'Founder Command Navigation' : 'قائمة مركز القيادة'}">
          <div class="app-sidebar-head">
            <div class="ptt-brand">
              <span class="ptt-brand-mark">${PTT.LOGO_MARK}</span>
              <span>
                <span class="ptt-brand-name" style="font-size:15px;">P2<span style="color:var(--ptt-primary);">Tech</span></span>
                <span class="ptt-brand-sub">${en ? 'Proactive Command • Power To Tech' : 'قيادة استباقية • Power To Tech'}</span>
              </span>
            </div>
            <button type="button" id="closeFSide" class="icon-btn app-mobile-menu" aria-label="Close">${PTT.icon('x', 18)}</button>
          </div>
          <nav class="app-sidebar-nav">
            ${NAV_GROUPS.map((g) => `
              <div>
                <div class="nav-group-label">${en ? g.groupEn : g.groupAr}</div>
                ${g.items.map((item) => `
                  <button type="button" class="app-nav-item ${item.id === state.activeView ? 'active' : ''}" data-view="${item.id}">
                    <span class="app-nav-left">${PTT.icon(item.ico, 15)}<span>${en ? item.en : item.ar}</span></span>
                  </button>
                `).join('')}
              </div>
            `).join('')}
          </nav>
          <div class="app-sidebar-foot">
            <button type="button" id="sideStopBtn" class="btn btn-danger btn-sm" style="width:100%;">${PTT.icon('alert', 14)} ${state.controls.emergency_stop ? (en ? 'Resume Ops' : 'استئناف التشغيل') : (en ? 'Emergency Stop' : 'إيقاف طوارئ')}</button>
          </div>
        </aside>

        <div class="app-main">
          <header class="app-topbar">
            <div style="display:flex;align-items:center;gap:10px;">
              <button type="button" id="openFSide" class="icon-btn app-mobile-menu" aria-label="Open menu">${PTT.icon('menu', 19)}</button>
              <strong style="font-size:16px;">${en ? curNav.en : curNav.ar}</strong>
              <span class="badge badge-success"><span class="status-dot dot-success"></span><span class="bidi-ltr">33 AI • Live D1</span></span>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" id="refreshBtn" class="icon-btn" title="${en ? 'Refresh live data' : 'تحديث البيانات'}">${PTT.icon('activity', 16)}</button>
              <button type="button" id="fLangBtn" class="icon-btn">${PTT.icon('globe', 16)}<span>${en ? 'عربي' : 'EN'}</span></button>
              <button type="button" id="fThemeBtn" class="icon-btn" aria-label="Theme">${document.documentElement.getAttribute('data-theme') === 'dark' ? PTT.icon('sun', 17) : PTT.icon('moon', 17)}</button>
              <a href="/" class="btn btn-ghost btn-sm">${en ? 'Public Site' : 'الموقع'}</a>
            </div>
          </header>
          <main class="app-content">${state.loading ? `<div class="empty-state">${en ? 'Loading real D1 telemetry...' : 'جارٍ تحميل البيانات الحية من Cloudflare D1...'}</div>` : renderMainView()}</main>
        </div>
      </div>
      ${renderEmpDrawer()}
      <div class="modal-backdrop ${state.confirmStopOpen ? 'open' : ''}" id="stopModal">
        <div class="modal-box">
          <h3 style="margin-bottom:8px;">${state.controls.emergency_stop ? (en ? 'Resume Autonomous Operations?' : 'استئناف التشغيل التلقائي؟') : (en ? 'Confirm Global Emergency Stop?' : 'تأكيد إيقاف الطوارئ الشامل؟')}</h3>
          <p class="small" style="margin-bottom:18px;">${en ? 'This toggles the system-wide emergency_stop flag in Cloudflare D1 immediately.' : 'سيتم تحديث علم إيقاف الطوارئ emergency_stop فوراً في قاعدة بيانات D1 لجميع الدورات التلقائية.'}</p>
          <div style="display:flex;justify-content:flex-end;gap:10px;">
            <button type="button" id="cancelStopBtn" class="btn btn-secondary btn-sm">${en ? 'Cancel' : 'إلغاء'}</button>
            <button type="button" id="confirmStopBtn" class="btn btn-danger btn-sm">${en ? 'Confirm' : 'تأكيد الآن'}</button>
          </div>
        </div>
      </div>
    `;

    bindAppEvents();
  }

  function bindAppEvents() {
    document.getElementById('openFSide')?.addEventListener('click', () => { state.sidebarOpen = true; render(); });
    document.getElementById('closeFSide')?.addEventListener('click', () => { state.sidebarOpen = false; render(); });
    document.getElementById('founderBackdrop')?.addEventListener('click', () => { state.sidebarOpen = false; render(); });
    document.getElementById('refreshBtn')?.addEventListener('click', () => { loadAllData(); PTT.toast(isEn() ? 'Synced live D1 data' : 'تم تحديث البيانات من D1'); });
    document.getElementById('fLangBtn')?.addEventListener('click', () => { PTT.toggleLang(); render(); });
    document.getElementById('fThemeBtn')?.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      PTT.applyTheme(next, 'ptt_theme_app');
      render();
    });

    root.querySelectorAll('[data-view]').forEach((b) => {
      b.addEventListener('click', () => { state.activeView = b.getAttribute('data-view'); state.sidebarOpen = false; render(); });
    });
    root.querySelectorAll('[data-open-emp]').forEach((el) => {
      el.addEventListener('click', () => { state.selectedEmpId = el.getAttribute('data-open-emp'); render(); });
    });
    document.getElementById('closeEmpDrawer')?.addEventListener('click', () => { state.selectedEmpId = null; render(); });
    document.getElementById('empDrawerBg')?.addEventListener('click', () => { state.selectedEmpId = null; render(); });

    // Emergency Stop Confirmation Modal
    const openStop = () => { state.confirmStopOpen = true; render(); };
    document.getElementById('sideStopBtn')?.addEventListener('click', openStop);
    document.getElementById('openStopModalBtn')?.addEventListener('click', openStop);
    document.getElementById('cancelStopBtn')?.addEventListener('click', () => { state.confirmStopOpen = false; render(); });
    document.getElementById('confirmStopBtn')?.addEventListener('click', async () => {
      const next = !state.controls.emergency_stop;
      await api('settings/emergency-stop', { method: 'POST', body: JSON.stringify({ enabled: next }) });
      state.controls.emergency_stop = next;
      state.confirmStopOpen = false;
      PTT.toast(next ? (isEn() ? 'Emergency Stop ENABLED' : 'تم تفعيل إيقاف الطوارئ') : (isEn() ? 'Operations RESUMED' : 'تم استئناف التشغيل'));
      render();
    });

    // Founder Command Bar
    document.getElementById('founderCmdForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const cmd = document.getElementById('founderCmdInput').value.trim();
      if (!cmd) return;
      state.commandBusy = true; render();
      try {
        const res = await api('founder/command', { method: 'POST', body: JSON.stringify({ command_ar: cmd }) });
        state.lastCmdResult = res;
        state.tasks.unshift(res);
        PTT.toast(isEn() ? `Executed by ${res.assigned_employee_id}` : `تم التنفيذ عبر ${res.assigned_employee_id}`);
      } catch (err) { PTT.toast(err.message); }
      state.commandBusy = false; render();
    });

    // Ziad Contingency trigger
    const runAlt = async () => {
      PTT.toast(isEn() ? 'Ziad (EMP-002) auditing blockers...' : 'زياد (EMP-002) يفحص البدائل التقنية...');
      const res = await api('contingencies/invent', { method: 'POST', body: JSON.stringify({ notify_telegram: false }) });
      state.contingencies.unshift(res);
      PTT.toast(isEn() ? `Contingency ${res.id} saved` : `تم تسجيل البديل التقني ${res.id}`);
      render();
    };
    document.getElementById('quickInventAltBtn')?.addEventListener('click', runAlt);
    document.getElementById('inventAltPageBtn')?.addEventListener('click', runAlt);

    // Employee filter
    document.getElementById('empSearchInp')?.addEventListener('input', (e) => { state.empSearch = e.target.value; render(); });
    root.querySelectorAll('[data-dept]').forEach((b) => { b.addEventListener('click', () => { state.empDept = b.getAttribute('data-dept'); render(); }); });

    // Drawer quick task & professionalism evaluation
    document.getElementById('drawerAssignForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const obj = document.getElementById('drawerTaskObj').value.trim();
      if (!obj) return;
      const t = await api('tasks', { method: 'POST', body: JSON.stringify({ assigned_employee_id: state.selectedEmpId, objective: obj }) });
      state.tasks.unshift(t);
      PTT.toast(isEn() ? `Task ${t.id} completed` : `تم تنفيذ المهمة ${t.id}`);
      render();
    });
    document.getElementById('drawerEvalForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const score = Number(document.getElementById('evalScoreInp').value || 90);
      const notes = document.getElementById('evalNoteInp').value.trim();
      if (!notes) return;
      const ev = await api('evaluations', { method: 'POST', body: JSON.stringify({ employee_id: state.selectedEmpId, evaluator_id: 'FOUNDER', score, notes_ar: notes }) });
      state.evaluations.evaluations = [ev, ...(state.evaluations.evaluations || [])];
      PTT.toast(isEn() ? `Evaluation ${ev.score}/100 saved to D1` : `تم حفظ تقييم الاحترافية ${ev.score}/100 في D1`);
      render();
    });

    // Tasks Manager controls
    root.querySelectorAll('[data-tmode]').forEach((b) => { b.addEventListener('click', () => { state.taskViewMode = b.getAttribute('data-tmode'); render(); }); });
    document.getElementById('newTaskQuickForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const t = await api('tasks', { method: 'POST', body: JSON.stringify({ assigned_employee_id: document.getElementById('ntEmp').value, objective: document.getElementById('ntObj').value }) });
      state.tasks.unshift(t);
      PTT.toast(isEn() ? `Task ${t.id} executed` : `تم تنفيذ المهمة ${t.id}`);
      render();
    });
    root.querySelectorAll('[data-run-slot]').forEach((b) => {
      b.addEventListener('click', async () => {
        const slot = b.getAttribute('data-run-slot');
        PTT.toast(isEn() ? `Triggering ${slot} Cairo slot...` : `جارٍ تشغيل فترة ${slot} بتوقيت القاهرة...`);
        await api(`schedule/run/${encodeURIComponent(slot)}`, { method: 'POST', body: JSON.stringify({ notify_telegram: false }) });
        await loadAllData();
      });
    });

    // CRM stage & demo
    root.querySelectorAll('[data-founder-stage]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const lid = sel.getAttribute('data-founder-stage');
        await api(`leads/${encodeURIComponent(lid)}/stage`, { method: 'PATCH', body: JSON.stringify({ stage: sel.value }) });
        const lead = state.leads.find((l) => l.id === lid);
        if (lead) lead.stage = sel.value;
        PTT.toast(isEn() ? 'Lead stage updated in D1' : 'تم تحديث مرحلة العميل في D1');
      });
    });
    root.querySelectorAll('[data-gen-demo]').forEach((b) => {
      b.addEventListener('click', async () => {
        const lid = b.getAttribute('data-gen-demo');
        const res = await api(`leads/${encodeURIComponent(lid)}/collaborate`, { method: 'POST' });
        PTT.toast(isEn() ? `Demo ${res.demo?.id} created` : `تم إنشاء الديمو الخاص ${res.demo?.id}`);
      });
    });

    // Marketing & Calendar approvals
    root.querySelectorAll('[data-outreach-dec]').forEach((b) => {
      b.addEventListener('click', async () => {
        const oid = b.getAttribute('data-oid');
        const app = b.getAttribute('data-outreach-dec');
        const res = await api(`outreach/${encodeURIComponent(oid)}/decision?approve=${app}`, { method: 'POST' });
        const ex = state.outreach.find((o) => o.id === oid);
        if (ex) ex.status = res.status;
        render();
      });
    });
    root.querySelectorAll('[data-cal-approve]').forEach((b) => {
      b.addEventListener('click', async () => {
        const cid = b.getAttribute('data-cal-approve');
        const res = await api(`marketing/calendar/${encodeURIComponent(cid)}/approve?approve=true`, { method: 'POST' });
        const ex = (state.calendar.items || []).find((c) => c.id === cid);
        if (ex) ex.founder_approval_status = res.founder_approval_status;
        render();
      });
    });

    // Settings
    document.getElementById('govModeSel')?.addEventListener('change', async (e) => {
      state.controls = await api('settings/controls', { method: 'POST', body: JSON.stringify({ operation_mode: e.target.value }) });
      PTT.toast(isEn() ? 'Operation mode updated' : 'تم تحديث وضع التشغيل');
      render();
    });
    document.getElementById('founderLogoutBtn')?.addEventListener('click', () => {
      founderToken = '';
      try { sessionStorage.removeItem(TOKEN_KEY); } catch (_) {}
      state.authenticated = false;
      render();
    });

    // 13:00 Voice Meeting Room Controls
    document.getElementById('startMeetingBtn')?.addEventListener('click', async () => {
      const m = await api('meetings/start', { method: 'POST', body: JSON.stringify({ title_ar: 'اجتماع 13:00 اليومي — Power To Tech (33 موظف)', meeting_type: 'daily_standup' }) });
      state.activeMeeting = m;
      state.meetings.unshift(m);
      const firstLine = (m.transcript || [])[0]?.text_ar || 'أهلاً بك يا فندم في اجتماع 13:00 اليومي.';
      await speakText(firstLine, 'Charon', 'EMP-001');
    });
    document.getElementById('endMeetingBtn')?.addEventListener('click', async () => {
      if (!state.activeMeeting?.id) return;
      state.activeMeeting = await api(`meetings/${state.activeMeeting.id}/end`, { method: 'POST' });
      PTT.toast(isEn() ? 'Meeting ended & saved to D1' : 'تم إنهاء وحفظ محضر الاجتماع في D1');
      render();
    });
    document.getElementById('muteToggleBtn')?.addEventListener('click', () => {
      state.meetingMuted = !state.meetingMuted;
      if (state.meetingMuted && currentAudio) { try { currentAudio.pause(); } catch (_) {} }
      if (state.meetingMuted && 'speechSynthesis' in window) window.speechSynthesis.cancel();
      render();
    });
    document.getElementById('meetingEmpSelect')?.addEventListener('change', (e) => { state.meetingTargetEmp = e.target.value; });
    root.querySelectorAll('[data-pick-speaker]').forEach((b) => {
      b.addEventListener('click', () => { state.meetingTargetEmp = b.getAttribute('data-pick-speaker'); render(); });
    });
    root.querySelectorAll('[data-load-meeting]').forEach((b) => {
      b.addEventListener('click', async () => {
        state.activeMeeting = await api(`meetings/${b.getAttribute('data-load-meeting')}`);
        render();
      });
    });

    const sendMeetingTurn = async (text) => {
      if (!text) return;
      state.meetingBusy = true; render();
      try {
        if (!state.activeMeeting?.id || state.activeMeeting.status !== 'active') {
          state.activeMeeting = await api('meetings/start', { method: 'POST', body: JSON.stringify({ title_ar: 'اجتماع 13:00 اليومي — Power To Tech' }) });
        }
        const payload = { text_ar: text, target_employee_id: state.meetingTargetEmp === 'GROUP' ? null : state.meetingTargetEmp, group_discussion: state.meetingTargetEmp === 'GROUP' };
        const res = await api(`meetings/${state.activeMeeting.id}/turn`, { method: 'POST', body: JSON.stringify(payload) });
        state.activeMeeting = res.meeting || await api(`meetings/${state.activeMeeting.id}`);
        const replies = res.replies || [];
        if (replies.length) {
          await speakText(replies[0].text_ar, 'Charon', replies[0].speaker_id);
        }
      } catch (err) { PTT.toast(err.message); }
      state.meetingBusy = false; render();
    };

    document.getElementById('meetingTurnForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const inp = document.getElementById('meetingMsgInput');
      const txt = inp.value.trim();
      inp.value = '';
      await sendMeetingTurn(txt);
    });

    document.getElementById('micToggleBtn')?.addEventListener('click', () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { state.micState = 'unsupported'; render(); return; }
      if (state.micState === 'listening' && recognition) {
        recognition.stop();
        state.micState = 'idle';
        render();
        return;
      }
      recognition = new SR();
      recognition.lang = PTT.getLang() === 'en' ? 'en-US' : 'ar-EG';
      recognition.interimResults = true;
      recognition.onstart = () => { state.micState = 'listening'; render(); };
      recognition.onerror = () => { state.micState = 'error'; render(); };
      recognition.onend = () => { if (state.micState === 'listening') state.micState = 'idle'; render(); };
      recognition.onresult = (ev) => {
        let finalTxt = '';
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          if (ev.results[i].isFinal) finalTxt += ev.results[i][0].transcript;
          else interim += ev.results[i][0].transcript;
        }
        state.liveCaption = finalTxt || interim;
        if (finalTxt.trim()) sendMeetingTurn(finalTxt.trim());
        else render();
      };
      recognition.start();
    });
  }

  function render() {
    document.documentElement.lang = PTT.getLang();
    document.documentElement.dir = PTT.getLang() === 'ar' ? 'rtl' : 'ltr';
    if (state.authRequired && !state.authenticated) renderLockScreen();
    else renderApp();
  }

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      const inp = document.getElementById('founderCmdInput');
      if (inp) { e.preventDefault(); inp.focus(); }
    }
    if (e.key === 'Escape') {
      if (state.selectedEmpId || state.confirmStopOpen) {
        state.selectedEmpId = null;
        state.confirmStopOpen = false;
        render();
      }
    }
  });

  PTT.applyTheme(PTT.getTheme('dark'), 'ptt_theme_app');
  checkAuthAndLoad();
})();
