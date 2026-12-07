/* Power To Tech V7.0 — Private Founder Control Center (/app/)
   Linear + Intercom + shadcn/ui Enterprise Architecture • 33 AI Employees • 19 Views • 14:00 Cairo Meeting */
(function () {
  const TOKEN_KEY = 'ptt_founder_token_session';
  const MEET_KEY = 'ptt_founder_meet_session';
  function normalizeMeetUrl(value) {
    try {
      const u = new URL(String(value || '').trim());
      if (u.protocol !== 'https:' || u.hostname !== 'meet.google.com' || u.port || u.username || u.password || !/^\/[a-z]{3}-[a-z]{4}-[a-z]{3}\/?$/.test(u.pathname)) return '';
      return u.origin + u.pathname.replace(/\/$/, '');
    } catch (_) { return ''; }
  }
  function getSavedMeetLink() {
    try { return normalizeMeetUrl(sessionStorage.getItem(MEET_KEY)); } catch (_) { return ''; }
  }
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
      { id: 'meetings', ico: 'mic', ar: 'الاجتماع الصوتي', en: 'Daily Meetings' },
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
    readStatus: {},
    salesFilter: 'all',
    marketingFilter: 'all',
    calendarWeek: '1',
    authRequired: true,
    authenticated: false,
    authError: '',
    loading: true,
    activeView: NAV_GROUPS.some(g => g.items.some(i => i.id === location.hash.slice(1))) ? location.hash.slice(1) : 'overview',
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
    meetingDraft: '', meetingNotice: '', meetingReplies: [], meetingActions: [], meetingPending: null, meetingOptionsOpen: false,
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
    if (!res.ok) { const error = new Error(data.detail || `HTTP ${res.status}`); error.status = res.status; throw error; }
    return data;
  }

  async function safeApi(path, fallback) {
    try { const result = await api(path); state.readStatus[path] = true; return result; }
    catch (_) { state.readStatus[path] = false; return fallback; }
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
      monitoring, metaHealth, contingencies, evaluations, inbox, controls, dailyOps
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
      safeApi('ops/daily-report', null),
    ]);

    state.overview = overview || {};
    state.employees = Array.isArray(empRes) ? empRes : (empRes?.employees || []);
    state.workers = empRes?.workers || [];
    state.dailyOps = dailyOps;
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
      <div class="p2-auth-shell" style="display:flex;flex-direction:column;">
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

            <h1 style="font-size:23px;margin-bottom:8px;">${en ? 'Founder Command Center' : 'تسجيل دخول مركز قيادة المؤسس'}</h1>
            <p class="small" style="margin-bottom:20px;">${en ? 'Sign in with your founder access token.' : 'أدخل رمز دخول المؤسس للوصول إلى لوحة القيادة.'}</p>
            ${state.authError ? `<div class="alert-banner alert-danger" style="margin-bottom:14px;" role="alert">${esc(state.authError)}</div>` : ''}
            <form id="founderLockForm">
              <div class="field">
                <label for="founderTokenInput">${en ? 'Founder Access Token' : 'رمز دخول المؤسس'}</label>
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

  const meetingOrb='<svg class="orbimg" viewBox="0 0 300 300" role="presentation" aria-hidden="true"><defs><radialGradient id="core" cx=".37" cy=".4" r=".61"><stop stop-color="#050915"/><stop offset=".55" stop-color="#070d28"/><stop offset=".84" stop-color="#172468"/><stop offset=".94" stop-color="#2062c5"/><stop offset="1" stop-color="#63c3fb"/></radialGradient><radialGradient id="blue" cx=".95" cy=".42" r=".8"><stop stop-color="#aaf0ff" stop-opacity=".93"/><stop offset=".38" stop-color="#268aff" stop-opacity=".53"/><stop offset=".75" stop-color="#2259ff" stop-opacity=".05"/><stop offset="1" stop-color="#061437" stop-opacity="0"/></radialGradient><linearGradient id="film" x1=".04" y1=".9" x2=".9" y2=".12" gradientUnits="objectBoundingBox"><stop stop-color="#beefff"/><stop offset=".17" stop-color="#925cff"/><stop offset=".36" stop-color="#1947e7"/><stop offset=".59" stop-color="#3c54db" stop-opacity=".2"/><stop offset=".79" stop-color="#78bcfa"/><stop offset="1" stop-color="#e1ffff"/></linearGradient><linearGradient id="ribbon" x1="0" x2="1"><stop stop-color="#e0faff"/><stop offset=".25" stop-color="#766bff" stop-opacity=".85"/><stop offset=".55" stop-color="#2f75ff" stop-opacity=".12"/><stop offset=".86" stop-color="#37bfff" stop-opacity=".56"/><stop offset="1" stop-color="#ecffff"/></linearGradient><filter id="soft"><feGaussianBlur stdDeviation="7"/></filter><filter id="blur"><feGaussianBlur stdDeviation="2.2"/></filter><clipPath id="planet"><circle cx="150" cy="151" r="99"/></clipPath></defs><circle cx="150" cy="151" r="101" fill="#326cff" opacity=".58" filter="url(#soft)"/><g clip-path="url(#planet)"><circle cx="150" cy="151" r="99" fill="url(#core)"/><circle cx="150" cy="151" r="99" fill="url(#blue)"/><path d="M55 134C102 139 136 105 156 79c23-31 53-24 71 5 56 91-88 142-120 157 50 25 124-9 143-68 18-51-8-102-44-120-42-23-97 6-129 44z" fill="url(#film)" opacity=".52" filter="url(#blur)"/><path d="M64 130C118 120 128 104 160 73c20-21 49-17 66 10 39 61-49 111-75 132-13 10-21 18-30 33m-16-14c21-21 66-35 97-47 41-17 59-38 54-66" fill="none" stroke="url(#ribbon)" stroke-width="6" filter="url(#soft)"/><path d="M64 132C114 121 129 108 158 75c20-22 50-20 68 8 37 62-46 109-75 130-14 10-26 21-27 32m-20-9c18-20 67-35 99-48 43-17 58-39 52-69" fill="none" stroke="url(#ribbon)" stroke-width="2.2"/><path d="M57 149c21-20 58-24 89-25 42-1 67-15 65-45M78 205c24-28 70-52 116-66" fill="none" stroke="#3448ba" stroke-width="1.1" opacity=".53"/></g><circle cx="150" cy="151" r="99" fill="none" stroke="url(#film)" stroke-width="1.7"/></svg>';
  function meetingPortrait(p){return '<span class="portrait"><svg viewBox="0 0 80 80" aria-hidden="true"><rect width="80" height="80" fill="'+p.bg+'"/><circle cx="51" cy="23" r="39" fill="#f7d9f1" opacity=".12"/><path d="M2 80c3-21 19-26 30-27h16c13 0 28 8 31 27z" fill="'+p.top+'"/><path d="M31 47v12l9 6 9-6V47z" fill="'+p.skin+'"/><path d="M22 31c0-17 8-23 20-23 11 0 20 7 20 22l-4 12-35 2z" fill="'+p.hair+'"/><path d="M28 26q5-3 14-9 3 8 13 11v10c0 11-7 19-15 19-9 0-16-8-16-19v-8z" fill="'+p.skin+'"/><path d="M28 33h5m13 0h5" stroke="'+p.hair+'" stroke-width="1.1" stroke-linecap="round"/><circle cx="32" cy="36" r="1.2" fill="#211c27"/><circle cx="48" cy="36" r="1.2" fill="#211c27"/><path d="M38 41l-1 4h4" stroke="#794e48" stroke-width=".7" fill="none"/><path d="M36 49q4 2 8 0" stroke="#7b4c4b" stroke-width=".8" fill="none"/>'+(p.style===2?'<path d="M25 40q8 14 15 14t15-14q1 18-15 20-15-2-15-20" fill="'+p.hair+'" opacity=".83"/>':p.style===3?'<path d="M20 27Q18 11 41 9q24 2 21 23l3 25-12-1q4-38-14-40-14 8-13 41l-9 1z" fill="'+p.hair+'"/>':p.style===1?'<path d="M26 34h11v6H27zm18 0h11l-1 6H44zm-7 0h7" fill="none" stroke="#172133" stroke-width="1"/>':'')+'</svg></span>'}

  const meetingPalette = [
    {bg:'#34447b',skin:'#c18361',hair:'#231a27',top:'#273a6d',style:0},
    {bg:'#1e5d75',skin:'#b87956',hair:'#211a26',top:'#1d4c65',style:0},
    {bg:'#605485',skin:'#d5a080',hair:'#30202c',top:'#4e3966',style:1},
    {bg:'#36516b',skin:'#ad704c',hair:'#201926',top:'#324760',style:2},
    {bg:'#535a9b',skin:'#e0a88c',hair:'#30243a',top:'#495384',style:3},
  ];
  function renderMeeting(en) {
    const m = state.activeMeeting;
    const active = m?.status === 'active';
    const list = Array.isArray(m?.transcript) ? m.transcript : Array.isArray(m?.transcript_json) ? m.transcript_json : [];
    const actions = Array.isArray(m?.action_items) ? m.action_items : [];
    const caption = state.meetingNotice || (active ? (en ? 'Type or dictate, then send.' : 'اكتب أو أملي سؤالك، وبعد المراجعة ابعته.') : (en ? 'Open a room when you are ready.' : 'ابدأ الجلسة لما تكون جاهز.'));
    const micSupported = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
    const meetUrl = normalizeMeetUrl(m?.google_meet_url || m?.meet_url || state.standup?.google_meet_url) || getSavedMeetLink();
    const label = e => en ? (e.name_en || e.name_ar) : (e.name_ar || e.name_en);
    const employees = state.employees.filter(e=>e && e.id);
    const participants = Array.isArray(m?.participants) ? m.participants.map(p=>typeof p==='string' ? p : p?.id || p?.employee_id) : [];
    const responders = state.meetingReplies.map(r=>r.speaker_id).filter(Boolean);
    const ids = [...new Set([...responders,...participants,state.speakingEmpId].filter(Boolean))];
    const cards = ids.map(id=>employees.find(emp=>emp.id===id)).filter(Boolean).slice(0,3);
    const available = employees.slice(0,4);
    const roster = [{id:'FOUNDER',name_ar:'أنت',name_en:'You',role:en?'Founder':'المؤسس'},...cards];
    const portrait=(employee,index)=>{const n=Number(String(employee.id||'').match(/[0-9]+$/)?.[0]);return meetingPortrait(meetingPalette[employee.id==='FOUNDER'?0:1+(Number.isFinite(n)?n:index)%4]);};
    const activeSpeaker = state.speakingEmpId;
    const ph=en?'Ask your team anything…':'اسأل فريقك عن أي حاجة…';
    return `
    <section class="p2m" aria-label="${en?'Executive meeting':'غرفة الاجتماع'}"><div class="shell">
      ${active ? `
        <div class="room">
          <div class="roomTitle"><div><small>P2Tech Voice · 14:00 Cairo</small><h1>${en?'Team room':'غرفة الفريق'}</h1></div><span class="state">${en?'Session open':'الجلسة مفتوحة'} · ${en?'AI room':'مساعدون آليون'}</span></div>
          <div class="tiles">
            ${roster.map((person,i)=>{const live=person.id==='FOUNDER' ? state.micState==='listening' : activeSpeaker===person.id;const ready=responders.includes(person.id);return `<article class="tile ${live?'speaking':ready?'selected':''}">${portrait(person,i)}<h3>${esc(label(person))}</h3><small>${esc(person.role)}</small><span class="chip">${live?(person.id==='FOUNDER'?(en?'Mic listening':'المايك يستمع'):(en?'Audio playing':'بيتكلم دلوقتي')):ready?(en?'Reply received':'رد وصل'):person.id==='FOUNDER'?(en?'Mic off':'المايك مقفول'):(en?'Session participant':'عضو في الجلسة')}</span></article>`}).join('')}
            ${Array.from({length:Math.max(0,4-roster.length)},()=>`<div class="tile vacant"><small>${en?'No participant yet':'مكان متاح'}</small></div>`).join('')}
          </div>
          ${state.liveCaption ? `<p class="targets">${esc(state.liveCaption)}</p>` : ''}
          ${state.meetingReplies.length || state.meetingActions.length ? `<div class="results" aria-label="${en?'Latest replies':'آخر الردود'}">${state.meetingReplies.map(r=>`<div><strong>${esc(r.speaker_name_ar || r.speaker_name || employees.find(p=>p.id===r.speaker_id)?.name_ar || (en?'Assistant':'مساعد'))}</strong><p>${esc(r.text_ar || r.text || '')}</p></div>`).join('')}${state.meetingActions.length?`<p>${en?'Internal actions recorded:':'إجراءات داخلية مسجّلة:'} ${state.meetingActions.length}</p>`:''}</div>` : ''}
        </div>` : `
        <div class="welcome">
          <div class="orbScene ${state.micState==='listening'?'listening':''}">${meetingOrb}${available.map((p,i)=>`<div class="orbitMember">${portrait(p,i+1)}<span>${esc(label(p))}</span></div>`).join('')}</div>
          <p class="kicker">${en?'Welcome to P2Tech Voice · 14:00 Cairo':'أهلًا بيك في غرفة P2Tech · ٢ ظهرًا القاهرة'}</p><h1>${en?'What would you like to review today?':'إيه اللي محتاج تراجعه النهارده؟'}</h1>
          <div class="welcomeActions"><button class="sample" type="button" id="startMeetingBtn" ${state.meetingBusy?'disabled':''}>${en?'Start meeting':'ابدأ الاجتماع'}</button>${meetUrl?`<a class="sample" href="${esc(meetUrl)}" target="_blank" rel="noopener noreferrer">Google Meet ↗</a>`:''}</div>
        </div>`}
      <div class="bottom">
        ${active?`<div class="dock">
          <button class="icon" type="button" id="p2mNotesButton" aria-label="${en?'Transcript':'نص الاجتماع'}" title="${en?'Transcript':'نص الاجتماع'}">${PTT.icon('message',17)}</button>
          <button class="icon" type="button" id="muteToggleBtn" aria-pressed="${state.meetingMuted}" aria-label="${en?'Mute replies':'اكتم صوت الردود'}" title="${en?'Mute replies':'اكتم صوت الردود'}">${PTT.icon(state.meetingMuted?'micOff':'activity',17)}</button>
          <button class="icon end" type="button" id="endMeetingBtn" aria-label="${en?'End meeting':'أنه الاجتماع'}" title="${en?'End meeting':'أنه الاجتماع'}" ${state.meetingBusy?'disabled':''}>${PTT.icon('x',17)}</button>
        </div>`:''}
        <form id="meetingTurnForm">
          <button id="micToggleBtn" type="button" aria-pressed="${state.micState==='listening'}" aria-label="${state.micState==='listening'?(en?'Stop dictation':'أوقف الإملاء'):(en?'Dictate':'أملي سؤالك')}" ${state.meetingBusy?'disabled':''}>${PTT.icon('mic',20)}</button>
          <label class="sr" for="meetingMsgInput">${en?'Your message':'رسالة الاجتماع'}</label><input id="meetingMsgInput" maxlength="3600" autocomplete="off" enterkeyhint="send" placeholder="${ph}" value="${esc(state.meetingDraft)}">
          <button id="p2mSend" type="submit" aria-label="${en?'Send message':'أرسل الرسالة'}" ${state.meetingBusy||state.micState==='listening'||state.micState==='starting'?'disabled':''}>${PTT.icon('send',20)}</button>
        </form>
        <p id="mbStatus" role="status" aria-live="polite">${esc(caption)}${!micSupported && !state.meetingNotice ? (en?' Browser dictation unavailable.':' الإملاء مش مدعوم هنا.') : ''}</p>
        <details id="p2mSettings" ${state.meetingOptionsOpen?'open':''}><summary>${en?'Meeting options':'خيارات الاجتماع'}</summary><div class="optionGrid">
          <label>${en?'Direct a question to':'وجّه السؤال إلى'} <select id="meetingEmpSelect" ${state.meetingBusy?'disabled':''}><option value="GROUP">${en?'Team or named agents':'الفريق أو الاسم في السؤال'}</option>${employees.map(e=>`<option value="${esc(e.id)}" ${state.meetingTargetEmp===e.id?'selected':''}>${esc(label(e))}</option>`).join('')}</select></label>
          ${meetUrl?`<a class="sample" href="${esc(meetUrl)}" target="_blank" rel="noopener noreferrer">Google Meet ↗</a>`:''}
          <form id="p2MeetLinkForm" class="optionGrid"><label for="p2MeetLinkInput">Google Meet</label><input id="p2MeetLinkInput" type="url" dir="ltr" autocomplete="off" placeholder="https://meet.google.com/…" /><button type="submit" class="sample">${en?'Save for this tab':'احفظ للتبويب ده'}</button><button id="p2MeetLinkRemove" type="button" class="sample" ${getSavedMeetLink()?'':'hidden'}>${en?'Remove saved link':'احذف الرابط المحفوظ'}</button></form>
          <details><summary>${en?'Meeting history':'الاجتماعات السابقة'}</summary>${state.meetings.slice(0,8).map(x=>`<button type="button" class="sample" data-load-meeting="${esc(x.id)}" ${state.meetingBusy?'disabled':''}>${esc(x.title_ar||x.title||x.id)}</button>`).join('') || '—'}</details>${!active && list.length?`<button type="button" class="sample" id="p2mNotesButton">${en?'Open transcript':'افتح نص الاجتماع'}</button>`:''}
        </div></details>
      </div>
    </div>
      <dialog id="p2mTranscript"><header><h2>${en?'Meeting transcript':'نص الاجتماع'}</h2><button class="icon" id="p2mCloseNotes" type="button" aria-label="${en?'Close transcript':'اقفل النص'}">${PTT.icon('x',17)}</button></header><section>${list.map(t=>`<p><strong>${esc(t.speaker_name_ar || t.speaker_name || t.speaker_id)}</strong><br>${esc(t.text_ar || t.text)}</p>`).join('') || '<p>—</p>'}</section>${actions.length?`<section><h3>${en?'Recorded actions':'القرارات المسجّلة'}</h3>${actions.map(a=>`<p>${esc(a.objective_ar || a.task_id)}</p>`).join('')}</section>`:''}</dialog>
    </section>`;
  }

  let playbackToken=0, finishPlayback=null;
  function stopMeetingAudio() {
    ++playbackToken;
    if(currentAudio){try{currentAudio.pause()}catch{}currentAudio=null;}
    if('speechSynthesis' in window){try{window.speechSynthesis.cancel()}catch{}}
    finishPlayback?.(false);
    state.speakingEmpId=null;
  }

  function abortMeetingMic() {
    const previous=recognition; recognition=null;
    if(previous){try{previous.abort()}catch{}}
    state.micState='idle';
  }
  function meetingMessage(en,ar){return isEn()?en:ar;}

  async function speakMeetingReplies(replies) {
    stopMeetingAudio();
    const token=playbackToken;
    const valid=()=>token===playbackToken && !state.meetingMuted && state.authenticated && state.activeView==='meetings';
    for(const r of replies) {
      const text=String(r.text_ar||r.text||'').slice(0,380);
      if(!valid()||!text)break;
      // Playback is best effort; the written reply always remains visible.
      let sound;
      const controller=new AbortController();
      const timeout=window.setTimeout(()=>controller.abort(),9000);
      try {sound=await api('voice/tts',{method:'POST',signal:controller.signal,body:JSON.stringify({text_ar:text,voice:r.voice_profile?.gemini_voice||'Charon'})});}
      catch(_){} finally{clearTimeout(timeout);}
      if(!valid())break;
      if(sound?.mode==='gemini_tts_live' && sound.audio_base64){
        const played=await new Promise(resolve=>{
          const media=currentAudio=new Audio('data:'+(sound.mime_type||'audio/wav')+';base64,'+sound.audio_base64);
          let timer,done=false;const end=ok=>{if(done)return;done=true;clearTimeout(timer);finishPlayback=null;if(currentAudio===media)currentAudio=null;state.speakingEmpId=null;resolve(ok);if(valid())render()};
          finishPlayback=end;
          media.onplaying=()=>{if(!valid())return;state.speakingEmpId=r.speaker_id||null;render()};
          media.onended=()=>end(true);media.onerror=()=>end(false);
          timer=setTimeout(()=>{try{media.pause()}catch{}end(false)},35000);
          try{Promise.resolve(media.play()).catch(()=>end(false));}catch{end(false);}
        });
        if(played||!valid())continue;
      }
      if('speechSynthesis' in window && valid()){
        await new Promise(resolve=>{
          const u=new SpeechSynthesisUtterance(text);
          u.lang=isEn()?'en-US':'ar-EG';
          let timer;let done=false;
          const end=(ok)=>{if(done)return;done=true;clearTimeout(timer);finishPlayback=null;state.speakingEmpId=null;resolve(ok);if(valid())render()};
          finishPlayback=end;
          u.onstart=()=>{if(valid()){state.speakingEmpId=r.speaker_id||null;render()}};
          u.onend=()=>end(true);u.onerror=()=>end(false);
          timer=setTimeout(()=>{try{window.speechSynthesis.cancel()}catch{}end(false)},35000);
          try{window.speechSynthesis.speak(u)}catch{end(false)}
        });
      }
    }
  }

  async function requireMeetingPilot() {
    try{
      const config=await api('meetings/pilot-status');
      if(config?.ready===true&&config.contract==='p2tech-meeting-v10')return;
    }catch(error){if(error.status===401)throw error;}
    throw new Error(meetingMessage('The meeting pilot is not ready. No message was sent.','غرفة الاجتماع الجديدة مش متاحة حاليًا. مفيش رسالة اتبعتت.'));
  }
  function meetingError(error) {
    if(error.status===401) {
      stopMeetingAudio();abortMeetingMic();state.authenticated=false;
      state.authError=meetingMessage('Sign in again to use meetings.','سجّل دخول تاني عشان تستخدم الاجتماعات.');
    }
    state.meetingNotice=error.message || meetingMessage('The request failed. Try again.','الطلب ما تمّش. جرّب تاني.');
  }
  async function openMeetingPilot(){
    if(state.activeMeeting?.status==='active')return state.activeMeeting;
    const m=await api('meetings/start',{method:'POST',headers:{'X-P2Tech-Meeting-Pilot':'p2tech-meeting-v10'},body:JSON.stringify({title_ar:'اجتماع 14:00 اليومي — Power To Tech',meeting_type:'daily_standup'})});
    if(!m?.id||m.status!=='active')throw new Error(meetingMessage('No active room was returned.','الخادم ما رجّعش غرفة مفتوحة.'));
    state.activeMeeting=m;state.meetings=[m,...state.meetings.filter(x=>x.id!==m.id)];
    return m;
  }
  const makeTurnId=()=>window.crypto?.randomUUID?.() || [...window.crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');

  function bindMeetingEvents() {
    const get=id=>document.getElementById(id);
    const prompt=get('meetingMsgInput');
    if(!prompt)return;
    prompt.addEventListener('input',()=>{state.meetingDraft=prompt.value});
    get('p2mSettings')?.addEventListener('toggle',e=>{state.meetingOptionsOpen=e.target.open;});
    get('p2mNotesButton')?.addEventListener('click',()=>get('p2mTranscript')?.showModal());
    get('p2mCloseNotes')?.addEventListener('click',()=>get('p2mTranscript')?.close());
    get('meetingEmpSelect')?.addEventListener('change',e=>{state.meetingTargetEmp=e.target.value;});
    get('muteToggleBtn')?.addEventListener('click',()=>{state.meetingMuted=!state.meetingMuted;if(state.meetingMuted)stopMeetingAudio();render();get('muteToggleBtn')?.focus();});
    get('startMeetingBtn')?.addEventListener('click',async()=>{
      if(state.meetingBusy||recognition)return;
      state.meetingBusy=true;render();
      try{await requireMeetingPilot();await openMeetingPilot();state.meetingNotice=meetingMessage('Room open.','الجلسة اتفتحت.');state.meetingReplies=[];state.meetingActions=[];}
      catch(error){meetingError(error);}
      finally{state.meetingBusy=false;render();get('meetingMsgInput')?.focus();}
    });
    get('endMeetingBtn')?.addEventListener('click',async()=>{
      if(state.meetingBusy||state.activeMeeting?.status!=='active')return;
      state.meetingBusy=true;abortMeetingMic();stopMeetingAudio();render();
      try{await requireMeetingPilot();const id=state.activeMeeting.id;state.activeMeeting=await api('meetings/'+encodeURIComponent(id)+'/end',{method:'POST'});state.meetingReplies=[];state.meetingActions=[];state.meetingPending=null;state.liveCaption='';state.meetingNotice=meetingMessage('Meeting ended.','الاجتماع انتهى.');}
      catch(error){meetingError(error);}
      finally{state.meetingBusy=false;render();get('meetingMsgInput')?.focus();}
    });
    root.querySelectorAll('[data-load-meeting]').forEach(b=>b.addEventListener('click',async()=>{
      if(state.meetingBusy)return;
      abortMeetingMic();stopMeetingAudio();state.meetingBusy=true;render();
      try{state.activeMeeting=await api('meetings/'+encodeURIComponent(b.dataset.loadMeeting));state.meetingReplies=[];state.meetingActions=[];state.meetingNotice='';state.liveCaption='';}
      catch(error){meetingError(error);} finally{state.meetingBusy=false;render();}
    }));
    get('meetingTurnForm')?.addEventListener('submit',async e=>{
      e.preventDefault();
      const raw=get('meetingMsgInput')?.value||'',text=raw.trim();
      if(!text||state.meetingBusy||recognition)return;
      state.meetingDraft=raw;state.meetingBusy=true;state.meetingNotice=meetingMessage('Sending…','جارٍ الإرسال…');
      stopMeetingAudio();render();
      let replies=[];
      try{
        await requireMeetingPilot();
        const m=await openMeetingPilot();
        const target=state.meetingTargetEmp==='GROUP'||/يا\s+\S+.*(?:[؟?،؛]\s*(?:و\s*)?يا\s+\S+|\sويا\s+\S+)/su.test(text)?null:state.meetingTargetEmp;
        const prior=state.meetingPending;
        const key=prior?.text===text && prior.target===target && prior.room===m.id?prior.key:makeTurnId();
        state.meetingPending={text,target,room:m.id,key};
        const body={text_ar:text,client_turn_id:key};if(target)body.target_employee_id=target;
        const res=await api('meetings/'+encodeURIComponent(m.id)+'/turn',{method:'POST',body:JSON.stringify(body)});
        state.activeMeeting=res.meeting || state.activeMeeting;
        replies=Array.isArray(res.replies)?res.replies:[];
        state.meetingReplies=replies;
        state.meetingActions=Array.isArray(res.action_items_created)?res.action_items_created:[];
        state.meetingNotice=res.state==='clarify' ? (res.detail || meetingMessage('Please clarify your request.','وضّح طلبك من فضلك.')) : meetingMessage('Replies are shown below.','الردود ظاهرة تحت.');
        if(res.state!=='clarify'&&state.meetingDraft===raw)state.meetingDraft='';
        state.meetingPending=null;
      }catch(error){meetingError(error);}
      finally{state.meetingBusy=false;render();if(state.activeView==='meetings')get('meetingMsgInput')?.focus();}
      if(replies.length)speakMeetingReplies(replies).catch(()=>{});
    });
    get('micToggleBtn')?.addEventListener('click',()=>{
      if(state.meetingBusy)return;
      if(recognition){try{if(state.micState==='starting')abortMeetingMic();else recognition.stop();}catch{abortMeetingMic();}render();get('micToggleBtn')?.focus();return;}
      const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
      if(!SR){state.micState='unsupported';state.meetingNotice=meetingMessage('Browser dictation is unavailable; type your question.','الإملاء مش مدعوم هنا؛ اكتب سؤالك.');render();get('micToggleBtn')?.focus();return;}
      stopMeetingAudio();
      try{
        const r=recognition=new SR();r.lang=isEn()?'en-US':'ar-EG';r.interimResults=false;
        state.micState='starting';state.meetingNotice=meetingMessage('Waiting for microphone permission…','مستني إذن المايك…');render();
        r.onstart=()=>{if(recognition!==r)return;state.micState='listening';state.meetingNotice=meetingMessage('Listening. Review the text before sending.','المايك يستمع. راجع النص قبل الإرسال.');render();get('micToggleBtn')?.focus();};
        r.onresult=e=>{if(recognition!==r)return;const dictated=Array.from(e.results).slice(e.resultIndex||0).filter(x=>x.isFinal).map(x=>x[0].transcript).join(' ').trim();if(dictated){state.meetingDraft=[state.meetingDraft.trim(),dictated].filter(Boolean).join(' ');const input=get('meetingMsgInput');if(input)input.value=state.meetingDraft;}};
        r.onerror=e=>{if(recognition!==r)return;state.micState='error';state.meetingNotice=e.error==='not-allowed'||e.error==='service-not-allowed'?meetingMessage('Microphone permission denied. You can type.','إذن المايك مرفوض. تقدر تكتب.'):meetingMessage('Dictation failed. You can type.','الإملاء ما اشتغلش. تقدر تكتب.');render();};
        r.onend=()=>{if(recognition!==r)return;recognition=null;if(state.micState!=='error'){state.micState='idle';state.meetingNotice=meetingMessage('Review your text, then press send.','راجع النص واضغط إرسال بنفسك.');}render();get('meetingMsgInput')?.focus();};
        r.start();
      }catch(error){abortMeetingMic();state.micState='error';state.meetingNotice=meetingMessage('Dictation could not start.','الإملاء ما فتحش.');render();get('meetingMsgInput')?.focus();}
    });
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

    const hasProof = task => task.result_stage === 'provider_receipt_recorded';
    if (state.activeView === 'overview') {
      const verified = state.tasks.filter(hasProof);
      const qualified = state.leads.filter((l) => ['qualified','contact eligible','contacted','interested','demo','proposal'].includes(String(l.stage || '').toLowerCase()));
      const rawRevenue = state.finance?.verified_collected_revenue_egp ?? state.finance?.collected_cash_egp;
      const fmt = new Intl.NumberFormat(en ? 'en-EG' : 'ar-EG');
      const amount = Number.isFinite(Number(rawRevenue)) && rawRevenue !== null && rawRevenue !== undefined ? fmt.format(Number(rawRevenue)) + (en ? ' EGP' : ' ج.م') : '—';
      const todayByDate = {};
      for (const task of verified) {
        const date = String(task.completed_at || task.updated_at || task.created_at || '').slice(0,10);
        if (/^\d{4}-\d{2}-\d{2}$/.test(date)) todayByDate[date] = (todayByDate[date] || 0) + 1;
      }
      const dayPoints = Object.entries(todayByDate).sort(([a],[b])=>a.localeCompare(b)).slice(-7);
      const maxTasks = Math.max(1,...dayPoints.map(([,value])=>value));
      const companyReport = state.dailyOps;
      const reportTile = `<section class="p2-workhome-panels"><div class="card" aria-live="polite">
        <h2>${en?'Operations today • Cairo':'تشغيل اليوم • القاهرة'}</h2>
        ${companyReport ? `<ul class="p2-timeline">
          <li><span>${en?'Website inquiries today':'طلبات الموقع اليوم'}</span><strong>${fmt.format(companyReport.website_requests_today)}</strong></li>
          <li><span>${en?'Internal follow-up drafts today':'مسودات المتابعة الداخلية اليوم'}</span><strong>${fmt.format(companyReport.internal_drafts_today)}</strong></li>
          <li><span>${en?'New inquiries awaiting follow-up for over 24h':'طلبات جديدة مستنية متابعة من ٢٤ ساعة'}</span><strong>${fmt.format(companyReport.followup_due)}</strong></li>
        </ul><p class="small">${en?'Drafts are not sent messages.':'المسودات مش رسائل مبعوتة.'}</p>
        <button type="button" class="btn btn-ghost btn-sm" data-view="crm">${en?'Open sales queue':'افتح قائمة المبيعات'}</button>`
        : `<p class="small">${en?'Operations data is not available yet.':'بيانات التشغيل مش متاحة دلوقتي.'}</p>`}
      </div></section>`;
      const kpis = [
        [en?'Collected revenue':'الإيراد المحصّل',amount,'creditCard'],
        [en?'Qualified opportunities':'الفرص المؤهلة',state.readStatus.leads ? fmt.format(qualified.length) : '—','briefcase'],
        [en?'Provider receipts recorded':'إيصالات تنفيذ من مزوّد القناة',state.readStatus.tasks ? fmt.format(verified.length) : '—','listChecks'],
        [en?'Customer conversations':'محادثات العملاء',state.readStatus.inbox ? fmt.format((state.inbox.conversations || []).length) : '—','inbox'],
      ];
      return `
        <div class="p2-workhome-intro">
          <div><h1>${en?'Company overview':'نظرة على الشركة'}</h1><p>${en?'Performance and decisions that need your attention.':'الأداء والقرارات اللي محتاجة متابعتك.'}</p></div>
          <button type="button" class="btn btn-primary" data-view="meetings">${PTT.icon('mic',18)} ${en?'Open executive meeting':'افتح اجتماع الإدارة'}</button>
        </div>
        ${state.controls?.emergency_stop ? `<div class="alert-banner alert-danger" role="alert">${PTT.icon('alert',18)} ${en?'Emergency stop is active.':'إيقاف الطوارئ مفعّل.'}</div>` : ''}
        <div class="kpi-grid p2-kpis">${kpis.map(([label,value,ico])=>`<article class="kpi-card"><div class="kpi-label">${esc(label)} ${PTT.icon(ico,16)}</div><div class="kpi-value" dir="auto">${esc(value)}</div></article>`).join('')}</div>
        ${reportTile}
        <div class="p2-workhome-panels">
          <section><h2>${en?'Recent activity':'آخر النشاط'}</h2>
            <ul class="p2-timeline">${state.events.slice(0,4).map((ev)=>`<li><div><strong>${esc(ev.event_type)}</strong><div class="small">${esc(state.employees.find(e=>e.id===ev.actor_id)?.[en?'name_en':'name_ar'] || ev.department || '')}</div></div><time class="small bidi-ltr">${esc(String(ev.created_at||'').slice(0,16))}</time></li>`).join('') || `<li class="small">${en?'No activity shown yet.':'مفيش نشاط ظاهر لسه.'}</li>`}</ul>
            <button type="button" class="btn btn-ghost btn-sm" data-view="activity">${en?'View activity':'فتح سجل النشاط'}</button>
          </section>
          <section><h2>${en?'Needs your attention':'محتاج متابعتك'}</h2>
            <ul class="p2-timeline"><li><span>${en?'Outreach approvals':'موافقات التواصل'}</span><strong>${state.readStatus.outreach ? pendingOutreach : '—'}</strong></li><li><span>${en?'Failed tasks':'مهام تعثرت'}</span><strong>${state.readStatus.tasks ? failedTasks : '—'}</strong></li></ul>
            <button type="button" class="btn btn-ghost btn-sm" data-view="marketing">${en?'Review approvals':'راجع الموافقات'}</button>
            <button type="button" class="btn btn-ghost btn-sm" data-view="tasks">${en?'Open tasks':'افتح المهام'}</button>
          </section>
        </div>
        ${dayPoints.length>1 ? `<section class="p2-chart"><h2>${en?'Verified work by day':'التنفيذ الموثّق حسب اليوم'}</h2><ul>${dayPoints.map(([day,value])=>`<li><time dir="ltr">${esc(day)}</time><meter min="0" max="${maxTasks}" value="${value}" aria-label="${esc(day)}">${value}</meter><strong>${value}</strong></li>`).join('')}</ul></section>` : ''}
        <details class="p2-record-details" ${state.lastCmdResult?'open':''}><summary>${en?'Send an employee an instruction':'وجّه أمر لموظف'}</summary>
          <form id="founderCmdForm" class="p2-command">
            <label for="founderCmdInput" class="small">${en?'Instruction':'التوجيه'}</label>
            <input id="founderCmdInput" class="input" required />
            <button type="submit" class="btn btn-primary" ${state.commandBusy?'disabled':''}>${state.commandBusy ? (en?'Executing…':'جارٍ التنفيذ…') : (en?'Execute':'تنفيذ')}</button>
          </form>
          ${state.lastCmdResult ? `<div class="result-panel">${esc(parseTaskSummary(state.lastCmdResult))}</div>` : ''}
        </details>
      `;
    }

    if (state.activeView === 'office' || state.activeView === 'employees') {
      const q = state.empSearch.trim().toLowerCase();
      const groups = new Map();
      for (const e of state.employees) {
        if (state.empDept !== 'ALL' && e.department_code !== state.empDept) continue;
        if (q && !`${e.id} ${e.name_ar} ${e.name_en} ${e.role} ${e.department}`.toLowerCase().includes(q)) continue;
        const group = e.department || e.department_code || (en?'Other':'أخرى');
        if (!groups.has(group)) groups.set(group,[]);
        groups.get(group).push(e);
      }
      return `
        <div class="p2-workhome-intro"><div><h1>${en?'Team directory':'دليل الفريق'}</h1><p>${en?'Browse by department or find someone by name.':'دور على موظف بالاسم أو افتح القسم اللي محتاجه.'}</p></div><button class="btn btn-secondary" type="button" data-view="departments">${en?'Departments':'الأقسام'}</button></div>
        <label class="small" for="empSearchInp">${en?'Search employees':'ابحث عن موظف'}</label>
        <input id="empSearchInp" class="input" style="margin-bottom:14px;" type="search" autocomplete="off" value="${esc(state.empSearch)}" placeholder="${en?'Name or role':'الاسم أو الوظيفة'}" />
        ${state.empDept!=='ALL'?`<button type="button" class="btn btn-secondary" data-dept="ALL">${en?'Show all departments':'اعرض كل الأقسام'}</button>`:''}
        ${[...groups].map(([group,items],i)=>`<details class="p2-directory-group" ${q||state.empDept!=='ALL'||i===0?'open':''}><summary><strong>${esc(group)}</strong> <span class="small">(${items.length})</span></summary><ul class="p2-directory-list">${items.map((e)=>{
          const tasks=state.tasks.filter(t=>t.assigned_employee_id===e.id);
          const current=tasks.find(t=>String(t.status||'').toLowerCase()==='in_progress');
          const last=tasks.find(hasProof);
          return `<li><button type="button" data-open-emp="${esc(e.id)}" class="p2-directory-row">${avatarHtml(e,34)}<span><strong>${esc(en?e.name_en:e.name_ar)}</strong><small>${esc(e.role)}</small></span><span class="p2-directory-task"><span>${esc(current?.objective || (en?'No active task recorded':'مفيش مهمة جارية مسجّلة'))}</span>${last ? `<small dir="auto">${en?'Last evidence:':'آخر دليل:'} ${esc(String(last.completed_at||last.updated_at||last.created_at||'').slice(0,16))}</small>` : ''}</span><span class="badge ${current?'badge-primary':'badge-neutral'}">${current?(en?'In progress':'قيد التنفيذ'):(en?'No active task':'مفيش مهمة جارية')}</span></button></li>`;
        }).join('')}</ul></details>`).join('') || `<div class="empty-state">${en?'No matching records.':'مفيش نتائج مطابقة.'}</div>`}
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

    if (state.activeView === 'meetings') return renderMeeting(en);

    if (state.activeView === 'crm') {
      const stageGroups = {
        qualified: ['Qualified','Contact Eligible'],
        active: ['Contacted','Interested','Demo'],
        proposal: ['Proposal'],
        won: ['Won'],
      };
      const tabs = [['all','الكل','All'],['qualified','مؤهلة','Qualified'],['active','محادثات نشطة','Active'],['proposal','عروض','Proposals'],['won','عملاء فعليون','Won']];
      const records = state.leads.filter((l) => state.salesFilter==='all' || stageGroups[state.salesFilter]?.includes(l.stage));
      return `
        <div class="p2-workhome-intro"><div><h1>${en?'Sales workspace':'مساحة المبيعات'}</h1><p>${en?'See the stage and contact eligibility before taking action.':'شوف مرحلة العميل وأهلية التواصل قبل ما تاخد خطوة.'}</p></div><button class="btn btn-secondary" type="button" data-view="pipeline">${en?'Full pipeline':'عرض المسار الكامل'}</button></div>
        <div class="p2-filter-row" aria-label="${en?'Sales filters':'فلاتر المبيعات'}">${tabs.map(([id,ar,eng])=>`<button type="button" class="tab-pill ${id===state.salesFilter?'active':''}" data-crm-filter="${id}" aria-pressed="${id===state.salesFilter}">${en?eng:ar}</button>`).join('')}</div>
        <section class="p2-record-stack" aria-label="${en?'Sales records':'سجلات المبيعات'}">
          ${records.map((l)=>`<details class="p2-record-details"><summary>
            <strong>${esc(l.business_name)}</strong><span class="small">${esc(l.stage || '—')} · ${esc(l.consent_status || (en?'Needs review':'تحتاج مراجعة'))}</span>
          </summary><div class="p2-record-body">
            <p>${esc(l.industry || '—')} · ${esc(l.city || '—')}</p>
            ${l.source_url || l.source_engine ? `<p class="small" dir="auto">${esc(l.source_url || l.source_engine)}</p>` : ''}
            <label class="small">${en?'Sales stage':'مرحلة البيع'}<select class="select" data-founder-stage="${esc(l.id)}">${CRM_STAGES.map((stage)=>`<option value="${stage}" ${l.stage===stage?'selected':''}>${stage}</option>`).join('')}</select></label>
            <button type="button" class="btn btn-secondary" data-gen-demo="${esc(l.id)}">${en?'Build demo':'بناء ديمو'}</button>
          </div></details>`).join('') || `<p class="empty-state">${en?'No opportunities in this view.':'مفيش فرص في الفلتر ده.'}</p>`}
        </section>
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
      const filters = [['all','الكل','All'],['draft','مسودة','Draft'],['ready','جاهز','Ready'],['scheduled','مجدول','Scheduled'],['published','منشور','Published'],['failed','تعذّر','Failed']];
      const classify = (value) => {
        const v = String(value || '').toLowerCase();
        if (v.includes('fail') || v.includes('error')) return 'failed';
        if (v.includes('publish') || v==='sent') return 'published';
        if (v.includes('schedule') || v.includes('queue')) return 'scheduled';
        if (v.includes('approved') || v.includes('ready') || v==='rendered') return 'ready';
        if (v.includes('draft') || v.includes('pending') || v.includes('review')) return 'draft';
        return 'other';
      };
      const media = [
        ...(state.calendar?.items || []).map(c => ({ title:c.title_ar, kind:en?'Content':'محتوى', status:c.status || c.founder_approval_status })),
        ...state.reels.map(r => ({ title:r.title_ar || r.title_en || r.id, kind:en?'Reel':'ريل', status:r.status, url:r.id ? '/reels/live/'+encodeURIComponent(r.id):'' })),
        ...state.socialPubs.map(o => ({ title:(o.title_ar || o.message_ar || '').slice(0,85), kind:en?'Facebook post':'منشور فيسبوك', status:o.status, url:o.published_url })),
      ].filter(x=>x.title && (state.marketingFilter==='all' || classify(x.status)===state.marketingFilter));
      const safePublication = value => {
        if (!value) return '';
        if (/^\/reels\/live\/[A-Za-z0-9_%.-]+$/.test(value)) return value;
        try { const u = new URL(value); return u.protocol==='https:' && ['www.facebook.com','facebook.com','fb.watch'].includes(u.hostname) ? u.href : ''; } catch (_) { return ''; }
      };
      return `
        <div class="p2-workhome-intro"><div><h1>${en?'Marketing studio':'استوديو التسويق'}</h1><p>${en?'Review work before it goes out.':'راجع الشغل قبل ما يطلع.'}</p></div><div class="p2-filter-row"><button class="btn btn-secondary" type="button" data-view="calendar">${en?'Content calendar':'تقويم المحتوى'}</button><button class="btn btn-secondary" type="button" data-view="video">${en?'Video & reels':'الفيديو والريلز'}</button></div></div>
        <div class="p2-filter-row" aria-label="${en?'Content status filters':'فلاتر حالة المحتوى'}">${filters.map(([id,ar,eng])=>`<button type="button" class="tab-pill ${id===state.marketingFilter?'active':''}" data-marketing-filter="${id}" aria-pressed="${id===state.marketingFilter}">${en?eng:ar}</button>`).join('')}</div>
        <div class="p2-record-stack p2-media-list" style="margin-bottom:16px;">${media.slice(0,18).map(item=>`<article class="p2-record-details"><span class="small">${esc(item.kind)}${item.status?' · '+esc(item.status):''}</span><h3>${esc(item.title)}</h3>${safePublication(item.url)?`<a class="p2-text-link" target="_blank" rel="noopener noreferrer" href="${esc(safePublication(item.url))}">${en?'Open preview':'افتح المعاينة'}</a>`:''}</article>`).join('')||`<p class="empty-state">${en?'No content in this filter.':'مفيش محتوى في الفلتر ده.'}</p>`}</div>
        <details class="p2-record-details"><summary><strong>${en ? 'Outreach approvals' : 'موافقات التواصل'} (${pendingOutreach})</strong></summary>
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
        </details><details class="p2-record-details"><summary><strong>${en ? 'Publishing history':'سجل النشر'} (${state.socialPubs.length})</strong></summary>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>ID</th><th>${en ? 'Status' : 'الحالة'}</th><th>${en ? 'Published URL' : 'رابط المنشور'}</th><th>${en ? 'Copy' : 'النص'}</th></tr></thead>
            <tbody>
              ${state.socialPubs.map((p) => `<tr><td class="bidi-ltr small">${esc(p.id)}</td><td><span class="badge badge-success">${esc(p.status)}</span></td><td>${p.published_url ? `<a href="${esc(p.published_url)}" target="_blank" rel="noopener" style="color:var(--ptt-primary);" class="bidi-ltr">Open Post</a>` : '—'}</td><td class="small">${esc(String(p.message_ar || '').slice(0, 120))}</td></tr>`).join('') || `<tr><td colspan="4" class="small">—</td></tr>`}
            </tbody>
          </table>
        </div>
        </details>
      `;
    }

    if (state.activeView === 'calendar') {
      const items = (state.calendar?.items || []).filter((item) => state.calendarWeek==='all' || Math.ceil(Number(item.day_number)/7)===Number(state.calendarWeek));
      return `
        <div class="p2-workhome-intro"><div><h1>${en?'Content calendar':'تقويم المحتوى'}</h1><p>${en?'Review one week at a time.':'راجع محتوى أسبوع واحد في كل مرة.'}</p></div><label class="small">${en?'Week':'الأسبوع'}<select class="select" id="p2CalendarWeek">${['1','2','3','4','5','all'].map(w=>`<option value="${w}" ${state.calendarWeek===w?'selected':''}>${w==='all'?(en?'Full plan':'الخطة كلها'):w}</option>`).join('')}</select></label></div>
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
        <div class="card" style="margin-bottom:20px;">
          <h3>${en ? 'Facebook draft test' : 'اختبار مسودة Facebook'}</h3>
          <p class="small">${en ? 'Creates one unpublished test draft for the current test run. Repeating reads the existing receipt.' : 'ينشئ مسودة اختبار واحدة غير منشورة. تكرار الطلب يعرض الإيصال الموجود.'}</p>
          <button type="button" class="btn btn-secondary" id="p2MetaDraftCreate">${en ? 'Create test draft' : 'إنشاء مسودة اختبار'}</button>
          <button type="button" class="btn btn-secondary" id="p2MetaDraftRead">${en ? 'Check draft' : 'فحص المسودة'}</button>
          <pre id="p2MetaDraftResult" style="white-space:pre-wrap" aria-live="polite"></pre>
          <h3>${en ? 'Reel draft test' : 'اختبار مسودة Reel'}</h3>
          <p class="small">${en ? 'Choose the approved review MP4; the server checks its hash before upload.' : 'اختر فيديو المراجعة المعتمد؛ الخادم يطابق بصمة الملف قبل الرفع.'}</p>
          <input id="p2MetaReelFile" type="file" accept="video/mp4" />
          <button type="button" class="btn btn-secondary" id="p2MetaReelCreate">${en ? 'Create Reel draft' : 'إنشاء مسودة Reel'}</button>
          <button type="button" class="btn btn-secondary" id="p2MetaReelRead">${en ? 'Check Reel' : 'فحص مسودة Reel'}</button>
          <pre id="p2MetaReelResult" style="white-space:pre-wrap" aria-live="polite"></pre>
          <h3>${en ? 'Messenger test inbox' : 'صندوق اختبار Messenger'}</h3>
          <p class="small">${en ? 'Shows only messages from the configured test account. Reading does not send a reply.' : 'يعرض رسائل حساب الاختبار المحدد فقط. الفحص لا يرسل ردًا.'}</p>
          <button type="button" class="btn btn-secondary" id="p2MessengerRead">${en ? 'Check test inbox' : 'فحص صندوق الاختبار'}</button>
          <pre id="p2MessengerResult" style="white-space:pre-wrap" aria-live="polite"></pre>
          <div id="p2MessengerMessages"></div>
          <h3>${en ? '2057 review render test' : 'اختبار رندر 2057 للمراجعة'}</h3>
          <p class="small">${en ? 'Requests one review render without publishing or messaging; check GitHub for completion.' : 'يطلب رندرًا واحدًا للمراجعة بدون نشر أو رسائل؛ راجع GitHub لتأكيد اكتماله.'}</p>
          <button type="button" class="btn btn-secondary" id="p2RenderCreate">${en ? 'Request test render' : 'طلب رندر تجريبي'}</button>
          <button type="button" class="btn btn-secondary" id="p2RenderRead">${en ? 'Check request' : 'فحص الطلب'}</button>
          <button type="button" class="btn btn-secondary" id="p2RenderDiagnose">${en ? 'Check GitHub connection' : 'فحص اتصال GitHub'}</button>
          <pre id="p2RenderResult" style="white-space:pre-wrap" aria-live="polite"></pre>
        </div>
        <div class="alert-banner alert-info" style="margin-bottom:20px;">${PTT.icon('video', 18)}<div><strong>${en ? 'Video review and interactive previews:' : 'فيديو للمراجعة ومعاينات تفاعلية:'}</strong> ${en ? 'GitHub 2057 renders MP4 files for review; the links below are interactive previews. Publication requires approval.' : 'GitHub 2057 بيجهز ملفات MP4 للمراجعة، والروابط أدناه معاينات تفاعلية. النشر يحتاج موافقة.'}</div></div>
        <div class="card" style="margin-bottom:20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
          <div><span class="badge badge-success">ARCHIVE</span><h3 style="margin-top:6px;">${en ? 'Historic reel on the previous page' : 'ريل تاريخي على الصفحة السابقة'}</h3></div>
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
          <div class="kpi-card"><div class="kpi-label">${en ? 'Real Followers' : 'المتابعون الحقيقيون'}</div><div class="kpi-value">${k.current_followers ?? '—'}</div><div class="kpi-sub">${en ? 'P2Tech Facebook Page' : 'صفحة P2Tech على Facebook'}</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Net Organic Growth' : 'صافي النمو العضوي'}</div><div class="kpi-value">${Number.isFinite(k.net_new_followers) ? new Intl.NumberFormat(en ? 'en-EG' : 'ar-EG', {signDisplay:'exceptZero'}).format(k.net_new_followers) : '—'}</div><div class="kpi-sub">${en ? 'Target: +100..300' : 'الهدف: +100..300'}</div></div>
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
    const oldMeetingFocus=document.activeElement?.closest('.p2m') ? document.activeElement : null;
    const oldFocusId=oldMeetingFocus?.id;
    const oldSelection=oldFocusId==='meetingMsgInput' ? [oldMeetingFocus.selectionStart,oldMeetingFocus.selectionEnd] : null;
    const transcriptOpen=Boolean(document.querySelector('#p2mTranscript[open]'));
    const items = NAV_GROUPS.flatMap((g) => g.items);
    const curNav = items.find((i) => i.id === state.activeView) || items[0];
    const primary = [
      ['overview','نظرة عامة','Overview'],['office','الفريق','Team'],['crm','المبيعات','Sales'],
      ['marketing','التسويق','Marketing'],['tasks','العمليات','Operations'],['meetings','الاجتماعات','Meetings'],
    ];
    const makeNav = (item, ar, enTitle) => `<button type="button" class="app-nav-item ${item.id === state.activeView ? 'active' : ''}" data-view="${item.id}" ${item.id === state.activeView ? 'aria-current="page"' : ''}><span class="app-nav-left">${PTT.icon(item.ico,16)}<span>${en ? enTitle : ar}</span></span></button>`;
    const secondary = items.filter((i) => !primary.some(([id]) => i.id===id));
    const bottom = [['overview','الرئيسية','Home'],['office','الفريق','Team'],['crm','المبيعات','Sales'],['activity','النشاط','Activity']];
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
            ${primary.map(([id,ar,eng]) => makeNav(items.find(i=>i.id===id),ar,eng)).join('')}
            <details class="p2-nav-group" ${secondary.some(i=>i.id===state.activeView)?'open':''}>
              <summary>${en?'More tools':'أدوات أخرى'}</summary>
              ${secondary.map(i=>makeNav(i,i.ar,i.en)).join('')}
            </details>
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
      <nav class="p2-bottom-nav" aria-label="${en?'Quick navigation':'تنقّل سريع'}">
        ${bottom.map(([id,ar,eng])=>`<button type="button" data-view="${id}" ${id===state.activeView?'aria-current="page"':''}>${PTT.icon(items.find(i=>i.id===id).ico,18)}<span>${en?eng:ar}</span></button>`).join('')}
        <button type="button" id="fBottomMore" aria-expanded="${state.sidebarOpen}">${PTT.icon('menu',18)}<span>${en?'More':'المزيد'}</span></button>
      </nav>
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
    if(transcriptOpen) document.getElementById('p2mTranscript')?.showModal();
    const nextFocus=oldFocusId&&document.getElementById(oldFocusId);
    if(nextFocus && !nextFocus.disabled){nextFocus.focus({preventScroll:true});if(oldSelection) nextFocus.setSelectionRange(...oldSelection);}
  }

  function bindAppEvents() {
    const metaDraftAction = async (kind, method, button) => {
      const result = document.getElementById(kind === 'post' ? 'p2MetaDraftResult' : 'p2MetaReelResult');
      const file = kind === 'reel' && method === 'POST' ? document.getElementById('p2MetaReelFile')?.files[0] : null;
      if (kind === 'reel' && method === 'POST' && !file) {
        result.textContent = isEn() ? 'Choose an approved MP4 first.' : 'اختر ملف MP4 المعتمد أولًا.';
        return;
      }
      button.disabled = true;
      result.textContent = isEn() ? 'Checking…' : 'جارٍ التحقق…';
      try {
        const response = await fetch(`/api/ops/meta/${kind}`, {
          method, headers: { 'X-Founder-Token': founderToken, ...(file ? { 'Content-Type': 'video/mp4' } : {}) },
          ...(file ? { body: file } : {}), redirect: 'error', signal: AbortSignal.timeout(file ? 90000 : 45000),
        });
        const body = await response.json().catch(() => ({}));
        result.textContent = `HTTP ${response.status}\n` + JSON.stringify(body, null, 2);
      } catch (err) {
        result.textContent = (isEn() ? 'Test unavailable: ' : 'الاختبار غير متاح: ') + err.message;
      } finally { button.disabled = false; }
    };
    document.getElementById('p2MetaDraftCreate')?.addEventListener('click', (e) => metaDraftAction('post', 'POST', e.currentTarget));
    document.getElementById('p2MetaDraftRead')?.addEventListener('click', (e) => metaDraftAction('post', 'GET', e.currentTarget));
    document.getElementById('p2MetaReelCreate')?.addEventListener('click', (e) => metaDraftAction('reel', 'POST', e.currentTarget));
    document.getElementById('p2MetaReelRead')?.addEventListener('click', (e) => metaDraftAction('reel', 'GET', e.currentTarget));
    const checkMessengerTest = async (button) => {
      const result = document.getElementById('p2MessengerResult');
      const container = document.getElementById('p2MessengerMessages');
      button.disabled = true;
      result.textContent = isEn() ? 'Checking…' : 'جارٍ التحقق…';
      try {
        const response = await fetch('/api/ops/messenger-test', {
          headers: { 'X-Founder-Token': founderToken }, redirect: 'error', signal: AbortSignal.timeout(15000),
        });
        const body = await response.json().catch(() => ({}));
        result.textContent = response.ok ? (isEn() ? `${body.messages.length} test messages` : `${body.messages.length} رسائل اختبار`) : `HTTP ${response.status}`;
        container.replaceChildren();
        for (const item of body.messages || []) {
          const card = document.createElement('section'); card.className = 'card';
          const info = document.createElement('p'); info.textContent = `${item.question || ''}\n${item.state || ''}\n${item.reply || ''}${item.outgoing_id ? `\n${item.outgoing_id}` : ''}`;
          card.append(info);
          const makeButton = (label, action) => {
            const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-secondary'; b.textContent = label;
            b.addEventListener('click', async () => {
              b.disabled = true;
              try {
                const res = await fetch('/api/ops/messenger-test', { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000),
                  headers: { 'X-Founder-Token': founderToken, 'Content-Type': 'application/json' },
                  body: JSON.stringify({ mid: item.mid, action, ...(action === 'approve_and_send' ? { approved_reply: item.reply } : {}) }) });
                const data = await res.json().catch(() => ({}));
                result.textContent = `HTTP ${res.status}\n` + JSON.stringify(data, null, 2);
                if (res.ok) await checkMessengerTest(button);
              } catch (err) { result.textContent = (isEn() ? 'Check the receipt: ' : 'افحص الإيصال: ') + err.message; }
              finally { b.disabled = false; }
            });
            return b;
          };
          if (item.state === 'received' || item.state === 'draft') card.append(makeButton(isEn() ? 'Prepare test reply' : 'جهّز رد اختبار', 'founder_test_draft'));
          if (item.state === 'draft' && item.reply) card.append(makeButton(isEn() ? 'Approve and send to tester' : 'وافق وأرسل للمختبر', 'approve_and_send'));
          container.append(card);
        }
      } catch (err) { result.textContent = (isEn() ? 'Test unavailable: ' : 'الاختبار غير متاح: ') + err.message; }
      finally { button.disabled = false; }
    };
    document.getElementById('p2MessengerRead')?.addEventListener('click', (e) => checkMessengerTest(e.currentTarget));
    const renderTestAction = async (method, button, diagnose = false) => {
      const result = document.getElementById('p2RenderResult');
      button.disabled = true;
      result.textContent = isEn() ? 'Checking…' : 'جارٍ التحقق…';
      try {
        const response = await fetch('/api/ops/render-test' + (diagnose ? '?diagnose=github' : ''), {
          method, headers: { 'X-Founder-Token': founderToken }, redirect: 'error', signal: AbortSignal.timeout(20000),
        });
        const body = await response.json().catch(() => ({}));
        result.textContent = `HTTP ${response.status}\n` + JSON.stringify(body, null, 2);
      } catch (err) { result.textContent = (isEn() ? 'Check the receipt before retrying: ' : 'افحص الإيصال قبل إعادة المحاولة: ') + err.message; }
      finally { button.disabled = false; }
    };
    document.getElementById('p2RenderCreate')?.addEventListener('click', (e) => renderTestAction('POST', e.currentTarget));
    document.getElementById('p2RenderRead')?.addEventListener('click', (e) => renderTestAction('GET', e.currentTarget));
    document.getElementById('p2RenderDiagnose')?.addEventListener('click', (e) => renderTestAction('GET', e.currentTarget, true));
    root.querySelectorAll('[data-marketing-filter]').forEach(b=>b.addEventListener('click',()=>{state.marketingFilter=b.dataset.marketingFilter;render();root.querySelector('[data-marketing-filter="'+state.marketingFilter+'"]')?.focus();}));
    document.getElementById('p2CalendarWeek')?.addEventListener('change',e=>{state.calendarWeek=e.target.value;render();document.getElementById('p2CalendarWeek')?.focus();});
    document.getElementById('p2MeetLinkForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('p2MeetLinkInput');
      const value = normalizeMeetUrl(input.value);
      if (!value) { input.setCustomValidity(isEn()?'Enter a valid Google Meet link.':'أدخل رابط Google Meet صحيح'); input.reportValidity(); return; }
      try { sessionStorage.setItem(MEET_KEY, value); render(); } catch (_) { PTT.toast(isEn()?'Link could not be saved.':'الرابط ما اتحفظش.'); }
    });
    document.getElementById('p2MeetLinkInput')?.addEventListener('input', (e) => e.target.setCustomValidity(''));
    document.getElementById('p2MeetLinkRemove')?.addEventListener('click', () => { try { sessionStorage.removeItem(MEET_KEY); } catch (_) {} render(); });

    root.querySelectorAll('[data-crm-filter]').forEach((button) => button.addEventListener('click', () => { state.salesFilter = button.dataset.crmFilter; render(); root.querySelector('[data-crm-filter="'+state.salesFilter+'"]')?.focus(); }));
    document.getElementById('fBottomMore')?.addEventListener('click', () => { state.sidebarOpen = true; render(); document.getElementById('closeFSide')?.focus(); });
    root.onkeydown = (e) => { if (e.key === 'Escape' && (state.selectedEmpId || state.sidebarOpen)) { state.selectedEmpId = null; state.sidebarOpen = false; render(); (document.getElementById('fBottomMore') || document.getElementById('openFSide'))?.focus(); } };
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
      b.addEventListener('click', () => { if(state.activeView==='meetings'&&b.dataset.view!=='meetings'){abortMeetingMic();stopMeetingAudio();} state.activeView = b.getAttribute('data-view'); state.sidebarOpen = false; history.replaceState(history.state, '', state.activeView === 'overview' ? location.pathname + location.search : '#'+state.activeView); render(); });
    });
    root.querySelectorAll('[data-open-emp]').forEach((el) => {
      el.addEventListener('click', () => { state.selectedEmpId = el.getAttribute('data-open-emp'); render(); document.getElementById('closeEmpDrawer')?.focus(); });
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
    document.getElementById('empSearchInp')?.addEventListener('input', (e) => { state.empSearch = e.target.value; render(); document.getElementById('empSearchInp')?.focus(); });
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
      stopMeetingAudio(); abortMeetingMic();
      state.meetingDraft=''; state.meetingPending=null; state.meetingReplies=[]; state.meetingActions=[]; state.meetingNotice=''; state.activeMeeting=null; state.liveCaption='';
      founderToken = '';
      try { sessionStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(MEET_KEY); } catch (_) {}
      state.authenticated = false;
      render();
    });

    bindMeetingEvents();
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
