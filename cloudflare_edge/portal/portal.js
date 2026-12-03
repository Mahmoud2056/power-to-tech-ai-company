/* Power To Tech V7.0 — Isolated Authenticated Customer Workspace (/portal/) */
(function () {
  const TOKEN_KEY = 'ptt_customer_token';
  const root = document.getElementById('portalRoot');

  const NAV = [
    { groupAr: 'مساحة مشروعي', groupEn: 'Workspace', items: [
      { id: 'overview', ico: 'layoutGrid', ar: 'نظرة عامة', en: 'Overview' },
      { id: 'business', ico: 'building', ar: 'بيانات مشروعي', en: 'My Business' },
      { id: 'channels', ico: 'plug', ar: 'القنوات المتصلة', en: 'Connected Channels' },
    ]},
    { groupAr: 'التسويق والتواصل', groupEn: 'Marketing & Inbox', items: [
      { id: 'calendar', ico: 'calendar', ar: 'تقويم المحتوى', en: 'Content Calendar' },
      { id: 'approvals', ico: 'listChecks', ar: 'موافقات المحتوى', en: 'Content Approvals' },
      { id: 'inbox', ico: 'inbox', ar: 'صندوق العملاء', en: 'Customer Inbox' },
      { id: 'leads', ico: 'users', ar: 'العملاء المحتملون', en: 'Leads' },
    ]},
    { groupAr: 'الأداء والحساب', groupEn: 'Insights & Account', items: [
      { id: 'reports', ico: 'barChart', ar: 'التقارير', en: 'Reports' },
      { id: 'billing', ico: 'creditCard', ar: 'الفوترة والاشتراك', en: 'Billing' },
      { id: 'settings', ico: 'settings', ar: 'الإعدادات', en: 'Settings' },
      { id: 'support', ico: 'lifeBuoy', ar: 'الدعم الفني', en: 'Support' },
    ]},
  ];

  let token = '';
  try { token = localStorage.getItem(TOKEN_KEY) || ''; } catch (_) {}
  let account = null;
  let ws = null;
  let activeView = 'overview';
  let activeThreadId = null;
  let authTab = new URLSearchParams(location.search).get('register') ? 'register' : 'login';
  let authError = '';
  let sidebarOpen = false;

  const isEn = () => PTT.getLang() === 'en';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  async function api(path, opts = {}) {
    const headers = { 'content-type': 'application/json', ...(opts.headers || {}) };
    if (token) headers['X-Customer-Token'] = token;
    const res = await fetch(`/api/customer/${path}`, { ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`);
    return data;
  }

  async function hydrateSession() {
    if (!token) { render(); return; }
    try {
      const data = await api('me');
      account = data.account;
      ws = data.workspace;
      activeThreadId = activeThreadId || ws?.inbox?.[0]?.id || null;
    } catch (_) {
      token = '';
      account = null;
      ws = null;
      try { localStorage.removeItem(TOKEN_KEY); } catch (_) {}
    }
    render();
  }

  function renderAuthScreen() {
    const en = isEn();
    const params = new URLSearchParams(location.search);
    const preBiz = params.get('business') || '';
    const prePlan = params.get('plan') || 'pkg_power_growth';

    root.innerHTML = `
      <div style="min-height:100vh;display:flex;flex-direction:column;background:var(--ptt-bg);">
        <header style="padding:14px 24px;border-bottom:1px solid var(--ptt-border);background:var(--ptt-surface);display:flex;align-items:center;justify-content:space-between;gap:12px;">
          <a href="/" class="ptt-brand">
            <span class="ptt-brand-mark">${PTT.LOGO_MARK}</span>
            <span>
              <span class="ptt-brand-name">P2<span style="color:var(--ptt-primary);">Tech</span></span>
              <span class="ptt-brand-sub">${en ? 'Customer Workspace • by Power To Tech' : 'بوابة مساحة العملاء • من Power To Tech'}</span>
            </span>
          </a>
          <div style="display:flex;align-items:center;gap:8px;">
            <button id="authLangBtn" class="icon-btn" type="button">${PTT.icon('globe', 16)}<span>${en ? 'عربي' : 'EN'}</span></button>
            <button id="authThemeBtn" class="icon-btn" type="button" aria-label="Toggle theme">${document.documentElement.getAttribute('data-theme') === 'dark' ? PTT.icon('sun', 17) : PTT.icon('moon', 17)}</button>
            <a href="/" class="btn btn-secondary btn-sm">${en ? 'Back to Website' : 'العودة للموقع'}</a>
          </div>
        </header>

        <main style="flex:1;display:grid;place-items:center;padding:32px 16px;">
          <div style="width:min(480px,100%);">
            <div class="card" style="padding:28px;">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;gap:8px;">
                <span class="badge badge-primary">${en ? 'Isolated Customer Environment' : 'مساحة عملاء معزولة وآمنة'}</span>
                <span class="badge badge-success">${PTT.icon('lock', 13)} SSL</span>
              </div>
              <h1 style="font-size:24px;margin-bottom:6px;">${authTab === 'register' ? (en ? 'Create Your Customer Workspace' : 'أنشئ مساحة عمل لمشروعك') : (en ? 'Sign in to Customer Workspace' : 'دخول مساحة العملاء')}</h1>
              <p class="small" style="margin-bottom:18px;">${en ? 'Manage your business catalog, content approvals, authorized inbox, leads, and billing.' : 'أدِر كتالوج مشروعك، موافقات المحتوى، صندوق المحادثات المتصلة، العملاء المحتملين، والفوترة.'}</p>

              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:20px;">
                <button type="button" class="tab-pill ${authTab === 'login' ? 'active' : ''}" id="tabLogin" style="justify-content:center;">${en ? 'Sign In' : 'تسجيل الدخول'}</button>
                <button type="button" class="tab-pill ${authTab === 'register' ? 'active' : ''}" id="tabRegister" style="justify-content:center;">${en ? 'Create Account' : 'حساب جديد'}</button>
              </div>

              ${authError ? `<div class="alert-banner alert-danger" style="margin-bottom:16px;" role="alert">${esc(authError)}</div>` : ''}

              ${authTab === 'login' ? `
                <form id="loginForm">
                  <div class="field">
                    <label for="lEmail">${en ? 'Work Email' : 'البريد الإلكتروني'}</label>
                    <input id="lEmail" type="email" dir="ltr" required placeholder="owner@business.eg" />
                  </div>
                  <div class="field">
                    <label for="lPass">${en ? 'Password' : 'كلمة المرور'}</label>
                    <input id="lPass" type="password" dir="ltr" required placeholder="••••••••" />
                  </div>
                  <button type="submit" class="btn btn-primary" style="width:100%;margin-top:4px;">${en ? 'Sign In to Workspace' : 'دخول مساحة العمل'}</button>
                </form>
                <div style="margin-top:16px;padding-top:16px;border-top:1px solid var(--ptt-border);">
                  <button type="button" id="demoLoginBtn" class="btn btn-secondary" style="width:100%;">
                    ${PTT.icon('play', 15)} ${en ? 'Explore Interactive Demo Account (DEMO)' : 'دخول مباشر لحساب تجربة (DEMO)'}
                  </button>
                  <p class="small" style="text-align:center;margin-top:8px;">${en ? 'Demo data is clearly labeled DEMO and completely separate from real customer records.' : 'بيانات التجربة موسومة بوضوح DEMO ومنفصلة تماماً عن حسابات العملاء الحقيقيين.'}</p>
                </div>
              ` : `
                <form id="registerForm">
                  <div class="form-grid">
                    <div class="field"><label for="rName">${en ? 'Your Name' : 'الاسم الكامل'}</label><input id="rName" required placeholder="${en ? 'Ahmed Hassan' : 'أحمد حسن'}" /></div>
                    <div class="field"><label for="rBiz">${en ? 'Business Name' : 'اسم المشروع'}</label><input id="rBiz" required value="${esc(preBiz)}" placeholder="${en ? 'Nile Store' : 'متجر النيل'}" /></div>
                  </div>
                  <div class="form-grid">
                    <div class="field">
                      <label for="rInd">${en ? 'Industry' : 'القطاع'}</label>
                      <select id="rInd">
                        <option value="supermarkets">${en ? 'Supermarket' : 'سوبر ماركت'}</option>
                        <option value="pharmacies">${en ? 'Pharmacy' : 'صيدلية'}</option>
                        <option value="restaurants">${en ? 'Restaurant / Cafe' : 'مطعم أو كافيه'}</option>
                        <option value="clothing" selected>${en ? 'Clothing Store' : 'ملابس وأزياء'}</option>
                        <option value="ecommerce">${en ? 'E-commerce' : 'متجر إلكتروني'}</option>
                        <option value="services">${en ? 'Local Services' : 'خدمات محلية'}</option>
                      </select>
                    </div>
                    <div class="field">
                      <label for="rPlan">${en ? 'Preferred Plan' : 'الباقة المفضلة'}</label>
                      <select id="rPlan">
                        <option value="pkg_power_start" ${prePlan === 'pkg_power_start' ? 'selected' : ''}>POWER START (999 EGP)</option>
                        <option value="pkg_power_growth" ${prePlan === 'pkg_power_growth' ? 'selected' : ''}>POWER GROWTH (1,999 EGP)</option>
                        <option value="pkg_power_sales" ${prePlan === 'pkg_power_sales' ? 'selected' : ''}>POWER SALES (2,999 EGP)</option>
                        <option value="pkg_power_autopilot" ${prePlan === 'pkg_power_autopilot' ? 'selected' : ''}>POWER AUTOPILOT (4,499 EGP)</option>
                      </select>
                    </div>
                  </div>
                  <div class="form-grid">
                    <div class="field"><label for="rEmail">${en ? 'Email' : 'البريد الإلكتروني'}</label><input id="rEmail" type="email" dir="ltr" required placeholder="owner@business.eg" /></div>
                    <div class="field"><label for="rPhone">${en ? 'Phone' : 'رقم الموبايل'}</label><input id="rPhone" dir="ltr" placeholder="010xxxxxxxx" /></div>
                  </div>
                  <div class="field"><label for="rPass">${en ? 'Password (6+ chars)' : 'كلمة المرور (6 أحرف على الأقل)'}</label><input id="rPass" type="password" dir="ltr" minlength="6" required placeholder="••••••••" /></div>
                  <button type="submit" class="btn btn-primary" style="width:100%;margin-top:4px;">${en ? 'Create Isolated Workspace' : 'إنشاء مساحة العمل الآن'}</button>
                </form>
              `}
            </div>
          </div>
        </main>
      </div>
    `;

    document.getElementById('authLangBtn').addEventListener('click', () => { PTT.toggleLang(); render(); });
    document.getElementById('authThemeBtn').addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      PTT.applyTheme(next, 'ptt_theme_public');
      render();
    });
    document.getElementById('tabLogin').addEventListener('click', () => { authTab = 'login'; authError = ''; render(); });
    document.getElementById('tabRegister').addEventListener('click', () => { authTab = 'register'; authError = ''; render(); });

    document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      authError = '';
      try {
        const res = await api('login', { method: 'POST', body: JSON.stringify({ email: document.getElementById('lEmail').value, password: document.getElementById('lPass').value }) });
        token = res.token; account = res.account; ws = res.workspace; activeThreadId = ws?.inbox?.[0]?.id || null;
        try { localStorage.setItem(TOKEN_KEY, token); } catch (_) {}
        PTT.toast(isEn() ? 'Signed in to Customer Workspace' : 'تم تسجيل الدخول إلى مساحة العملاء');
        render();
      } catch (err) { authError = err.message; render(); }
    });

    document.getElementById('demoLoginBtn')?.addEventListener('click', async () => {
      authError = '';
      try {
        const res = await api('login', { method: 'POST', body: JSON.stringify({ email: 'demo@business.eg', password: 'Demo@2026' }) });
        token = res.token; account = res.account; ws = res.workspace; activeThreadId = ws?.inbox?.[0]?.id || null;
        try { localStorage.setItem(TOKEN_KEY, token); } catch (_) {}
        PTT.toast(isEn() ? 'Demo Customer Workspace opened' : 'تم فتح مساحة التجربة للعملاء (DEMO)');
        render();
      } catch (err) { authError = err.message; render(); }
    });

    document.getElementById('registerForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      authError = '';
      try {
        const res = await api('register', {
          method: 'POST',
          body: JSON.stringify({
            full_name: document.getElementById('rName').value,
            business_name: document.getElementById('rBiz').value,
            industry: document.getElementById('rInd').value,
            plan_id: document.getElementById('rPlan').value,
            email: document.getElementById('rEmail').value,
            phone: document.getElementById('rPhone').value,
            password: document.getElementById('rPass').value,
          }),
        });
        token = res.token; account = res.account; ws = res.workspace; activeThreadId = ws?.inbox?.[0]?.id || null;
        try { localStorage.setItem(TOKEN_KEY, token); } catch (_) {}
        PTT.toast(isEn() ? 'Workspace created successfully!' : 'تم إنشاء مساحة عمل مشروعك بنجاح!');
        render();
      } catch (err) { authError = err.message; render(); }
    });
  }

  function statusBadge(st) {
    const en = isEn();
    const map = {
      connected: ['badge-success', en ? 'Connected' : 'متصل وشغال'],
      ready_to_connect: ['badge-primary', en ? 'Ready to Connect' : 'جاهز للربط'],
      unavailable_pending_meta: ['badge-warning', en ? 'Pending Meta Approval' : 'غير مفعل — بانتظار Meta'],
      approved_scheduled: ['badge-success', en ? 'Approved & Scheduled' : 'معتمد ومجدول'],
      pending_approval: ['badge-warning', en ? 'Pending Approval' : 'بانتظار الموافقة'],
      draft: ['', en ? 'Draft' : 'مسودة'],
      revision_requested: ['badge-danger', en ? 'Changes Requested' : 'مطلوب تعديل'],
      ai_active: ['badge-primary', en ? 'AI Handling' : 'رد المساعد الذكي'],
      escalated: ['badge-warning', en ? 'Human Escalated' : 'مُصعّد للبشري'],
      human_replied: ['badge-success', en ? 'Human Replied' : 'رد بشري'],
      resolved: ['badge-success', en ? 'Resolved' : 'مغلقة'],
    };
    const [cls, lbl] = map[st] || ['', st];
    return `<span class="badge ${cls}">${lbl}</span>`;
  }

  function renderViewBody() {
    const en = isEn();
    const connectedCh = (ws.channels || []).filter((c) => c.status === 'connected');
    const pendingApprovals = (ws.content || []).filter((c) => c.status === 'pending_approval' || c.status === 'draft');
    const openInbox = (ws.inbox || []).filter((t) => t.status !== 'resolved');

    if (activeView === 'overview') {
      return `
        ${account.is_demo ? `<div class="alert-banner alert-info" style="margin-bottom:20px;">${PTT.icon('alert', 18)}<div><strong>${en ? 'DEMO SANDBOX MODE' : 'وضع التجربة (DEMO)'}</strong> — ${en ? 'Sample workspace items are labeled DEMO. You can approve content, test AI/human handoff, and add leads freely.' : 'العناصر التجريبية موسومة بوضوح DEMO ويمكنك اختبار الموافقات وصندوق المحادثات والعملاء بحرية.'}</div></div>` : ''}
        <div class="kpi-grid">
          <div class="kpi-card"><div class="kpi-label">${en ? 'Connected Channels' : 'القنوات المتصلة'} ${PTT.icon('plug', 16)}</div><div class="kpi-value">${connectedCh.length} / ${(ws.channels || []).length}</div><div class="kpi-sub">${en ? 'Web Chat operational' : 'شات الموقع يعمل الآن'}</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Pending Approvals' : 'موافقات بانتظارك'} ${PTT.icon('listChecks', 16)}</div><div class="kpi-value">${pendingApprovals.length}</div><div class="kpi-sub">${en ? 'Review before publishing' : 'راجع قبل الجدولة والنشر'}</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Open Conversations' : 'محادثات مفتوحة'} ${PTT.icon('inbox', 16)}</div><div class="kpi-value">${openInbox.length}</div><div class="kpi-sub">${en ? 'Authorized channels only' : 'القنوات المعتمدة فقط'}</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'AI Quota Used' : 'استهلاك الردود الذكية'} ${PTT.icon('sparkles', 16)}</div><div class="kpi-value">${ws.billing?.ai_replies_used || 0} / ${ws.billing?.ai_replies_limit || 0}</div><div class="kpi-sub">${esc(ws.billing?.plan_name_en || '')}</div></div>
        </div>
        <div class="grid-2">
          <div class="card">
            <h3 style="margin-bottom:12px;">${en ? 'Quick Actions' : 'إجراءات سريعة'}</h3>
            <div style="display:flex;flex-wrap:wrap;gap:10px;">
              <button class="btn btn-primary btn-sm" data-goto="approvals">${en ? 'Review Content Approvals' : 'مراجعة موافقات المحتوى'}</button>
              <button class="btn btn-secondary btn-sm" data-goto="inbox">${en ? 'Open Customer Inbox' : 'فتح صندوق المحادثات'}</button>
              <button class="btn btn-secondary btn-sm" data-goto="business">${en ? 'Update Catalog Prices' : 'تحديث أسعار الكتالوج'}</button>
              <button class="btn btn-secondary btn-sm" data-goto="leads">${en ? 'Manage Leads' : 'متابعة العملاء'}</button>
            </div>
          </div>
          <div class="card">
            <h3 style="margin-bottom:12px;">${en ? 'Channel Readiness Summary' : 'ملخص جاهزية القنوات'}</h3>
            <div style="display:flex;flex-direction:column;gap:10px;">
              ${(ws.channels || []).map((c) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;"><span>${esc(en ? c.name_en : c.name_ar)}</span>${statusBadge(c.status)}</div>`).join('')}
            </div>
          </div>
        </div>
      `;
    }

    if (activeView === 'business') {
      const p = ws.profile || {};
      return `
        <div class="card" style="max-width:860px;">
          <h2 style="font-size:20px;margin-bottom:16px;">${en ? 'Business Profile & Verified Catalog' : 'بيانات مشروعي والكتالوج المعتمد'}</h2>
          <form id="bizProfileForm">
            <div class="form-grid">
              <div class="field"><label for="bpName">${en ? 'Business Name' : 'اسم المشروع'}</label><input id="bpName" value="${esc(p.business_name)}" required /></div>
              <div class="field"><label for="bpCity">${en ? 'City' : 'المدينة'}</label><input id="bpCity" value="${esc(p.city)}" /></div>
            </div>
            <div class="form-grid">
              <div class="field"><label for="bpHours">${en ? 'Working Hours' : 'مواعيد العمل'}</label><input id="bpHours" dir="ltr" value="${esc(p.working_hours)}" /></div>
              <div class="field"><label for="bpPage">${en ? 'Facebook Page / Website URL' : 'رابط الصفحة أو الموقع'}</label><input id="bpPage" dir="ltr" value="${esc(p.website_or_page)}" placeholder="https://facebook.com/yourpage" /></div>
            </div>
            <div class="field"><label for="bpTone">${en ? 'Assistant Communication Tone' : 'أسلوب الرد المطلوب على العملاء'}</label><textarea id="bpTone">${esc(p.tone_ar)}</textarea></div>
            <div style="margin:18px 0 10px;display:flex;justify-content:space-between;align-items:center;">
              <strong>${en ? 'Verified Catalog Prices (Used by AI Assistant)' : 'قائمة الأسعار المعتمدة (مصدر المساعد الذكي)'}</strong>
            </div>
            <div class="table-wrap" style="margin-bottom:16px;">
              <table class="data-table">
                <thead><tr><th>SKU</th><th>${en ? 'Product / Offer' : 'المنتج / العرض'}</th><th>${en ? 'Price (EGP)' : 'السعر (ج.م)'}</th></tr></thead>
                <tbody>
                  ${(p.catalog_items || []).map((c) => `<tr><td class="bidi-ltr">${esc(c.sku)}</td><td>${esc(en ? (c.name_en || c.name_ar) : c.name_ar)}</td><td class="num"><strong>${Number(c.price_egp || 0).toLocaleString('en-US')} EGP</strong></td></tr>`).join('')}
                </tbody>
              </table>
            </div>
            <div class="form-grid" style="background:var(--ptt-surface-subtle);padding:14px;border-radius:var(--r-md);margin-bottom:16px;">
              <div class="field" style="margin:0;"><label for="newItemName">${en ? 'Add Catalog Item Name' : 'إضافة منتج جديد للكتالوج'}</label><input id="newItemName" placeholder="${en ? 'Product name' : 'اسم المنتج أو الخدمة'}" /></div>
              <div class="field" style="margin:0;"><label for="newItemPrice">${en ? 'Verified EGP Price' : 'السعر المعتمد (ج.م)'}</label><input id="newItemPrice" type="number" min="1" placeholder="450" /></div>
            </div>
            <button type="submit" class="btn btn-primary">${en ? 'Save Business Settings' : 'حفظ بيانات المشروع والكتالوج'}</button>
          </form>
        </div>
      `;
    }

    if (activeView === 'channels') {
      return `
        <div class="alert-banner alert-warning" style="margin-bottom:20px;">${PTT.icon('alert', 18)}<div>${en ? 'Only officially authorized channels can be toggled active. WhatsApp Cloud API and Instagram DM remain locked until official Meta approval.' : 'يمكن تفعيل القنوات المعتمدة فقط. تظل قنوات WhatsApp Cloud API وInstagram DM مقيدة حتى اكتمال موافقة وتوثيق Meta الرسمي.'}</div></div>
        <div class="grid-2">
          ${(ws.channels || []).map((c) => `
            <article class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;">
              <div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
                  <h3 style="font-size:16.5px;">${esc(en ? c.name_en : c.name_ar)}</h3>
                  ${statusBadge(c.status)}
                </div>
                <p class="small">${esc(en ? c.note_en : c.note_ar)}</p>
              </div>
              <button type="button" class="btn ${c.status === 'connected' ? 'btn-secondary' : 'btn-primary'} btn-sm" data-toggle-ch="${esc(c.id)}" ${!c.eligible ? 'disabled' : ''}>
                ${!c.eligible ? (en ? 'Awaiting Official Meta Approval' : 'بانتظار اعتماد Meta الرسمي') : (c.status === 'connected' ? (en ? 'Disconnect Channel' : 'إيقاف الربط مؤقتاً') : (en ? 'Connect Channel' : 'تفعيل القناة الآن'))}
              </button>
            </article>
          `).join('')}
        </div>
      `;
    }

    if (activeView === 'calendar' || activeView === 'approvals') {
      const items = activeView === 'approvals'
        ? (ws.content || []).filter((c) => c.status === 'pending_approval' || c.status === 'draft' || c.status === 'revision_requested')
        : (ws.content || []);
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:18px;">
          <div>
            <h2 style="font-size:20px;">${activeView === 'approvals' ? (en ? 'Content Approval Queue' : 'قائمة موافقات المحتوى قبل النشر') : (en ? 'Content Calendar' : 'تقويم المحتوى والمنشورات')}</h2>
            <p class="small">${en ? 'Approve posts to move them directly into the scheduled publishing queue, or request edits with notes.' : 'وافق على المنشور لتحويله فوراً لقائمة الجدولة والنشر، أو اطلب تعديلاً مع توضيح ملاحظتك.'}</p>
          </div>
          <button type="button" id="openNewDraftBtn" class="btn btn-primary btn-sm">${PTT.icon('plus', 15)} ${en ? 'New Content Draft' : 'إضافة مسودة منشور'}</button>
        </div>

        <div id="newDraftBox" class="card" style="margin-bottom:20px;display:none;">
          <form id="newDraftForm">
            <div class="form-grid">
              <div class="field"><label for="ndTitle">${en ? 'Post Title' : 'عنوان المنشور'}</label><input id="ndTitle" required /></div>
              <div class="field"><label for="ndDate">${en ? 'Scheduled Date' : 'تاريخ النشر المقترح'}</label><input id="ndDate" type="date" dir="ltr" value="${new Date().toISOString().slice(0, 10)}" /></div>
            </div>
            <div class="field"><label for="ndCopy">${en ? 'Post Copy' : 'نص المنشور'}</label><textarea id="ndCopy" required></textarea></div>
            <div style="display:flex;gap:8px;">
              <button type="submit" class="btn btn-primary btn-sm">${en ? 'Save to Approval Queue' : 'حفظ في قائمة الموافقات'}</button>
              <button type="button" id="cancelDraftBtn" class="btn btn-secondary btn-sm">${en ? 'Cancel' : 'إلغاء'}</button>
            </div>
          </form>
        </div>

        ${!items.length ? `<div class="empty-state">${en ? 'All content items are reviewed and approved!' : 'تمت مراجعة واعتماد جميع المنشورات الحالية!'}</div>` : `
          <div style="display:flex;flex-direction:column;gap:14px;">
            ${items.map((c) => `
              <article class="card">
                <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span class="badge badge-demo">${esc(c.label || 'DRAFT')}</span>
                    <strong>${esc(en ? (c.title_en || c.title_ar) : c.title_ar)}</strong>
                  </div>
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span class="small bidi-ltr">${esc(c.scheduled_date)}</span>
                    ${statusBadge(c.status)}
                  </div>
                </div>
                <p class="muted" style="white-space:pre-line;font-size:14.5px;margin-bottom:12px;">${esc(en ? (c.copy_en || c.copy_ar) : c.copy_ar)}</p>
                ${c.revision_note ? `<div class="alert-banner alert-warning" style="margin-bottom:12px;padding:10px 12px;"><strong>${en ? 'Revision Note:' : 'ملاحظة التعديل:'}</strong> ${esc(c.revision_note)}</div>` : ''}
                <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
                  <button type="button" class="btn btn-success btn-sm" data-content-act="approve" data-cid="${esc(c.id)}">${PTT.icon('check', 15)} ${en ? 'Approve & Queue' : 'اعتماد وجدولة'}</button>
                  <button type="button" class="btn btn-secondary btn-sm" data-content-act="request_changes" data-cid="${esc(c.id)}">${en ? 'Request Changes' : 'طلب تعديل'}</button>
                </div>
              </article>
            `).join('')}
          </div>
        `}
      `;
    }

    if (activeView === 'inbox') {
      const threads = ws.inbox || [];
      const cur = threads.find((t) => t.id === activeThreadId) || threads[0];
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
          <div>
            <h2 style="font-size:20px;">${en ? 'Unified Customer Inbox' : 'صندوق محادثات العملاء'}</h2>
            <p class="small">${en ? 'Showing authorized connected channels only (Website AI Chat). WhatsApp & IG DM appear only after official Meta verification.' : 'يعرض القنوات المتصلة والمعتمدة فقط (شات الموقع). تظهر قنوات واتساب وإنستجرام فور اعتمادها رسمياً من Meta.'}</p>
          </div>
          <span class="badge badge-success"><span class="status-dot dot-success"></span>${en ? 'Web Chat Connected' : 'شات الموقع متصل'}</span>
        </div>
        <div class="inbox-grid">
          <div class="inbox-pane">
            <div style="padding:12px 14px;border-bottom:1px solid var(--ptt-border);font-weight:600;font-size:13.5px;">${en ? `Conversations (${threads.length})` : `المحادثات (${threads.length})`}</div>
            <div style="overflow-y:auto;flex:1;">
              ${threads.map((t) => `
                <button type="button" class="inbox-thread-item ${cur && cur.id === t.id ? 'active' : ''}" data-thread="${esc(t.id)}">
                  <div style="display:flex;justify-content:space-between;gap:6px;width:100%;">
                    <strong style="font-size:13.5px;">${esc(t.customer_name)}</strong>
                    ${statusBadge(t.status)}
                  </div>
                  <span class="small">${esc(t.channel_label_ar)}</span>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="inbox-pane">
            ${cur ? `
              <div style="padding:12px 16px;border-bottom:1px solid var(--ptt-border);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <div>
                  <strong>${esc(cur.customer_name)}</strong>
                  <span class="small" style="margin-inline-start:8px;">${esc(cur.channel_label_ar)}</span>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-secondary btn-sm" id="inboxAiBtn">${PTT.icon('sparkles', 14)} ${en ? 'AI Reply' : 'رد ذكي'}</button>
                  <button type="button" class="btn btn-secondary btn-sm" id="inboxEscBtn">${en ? 'Escalate Human' : 'تصعيد لبشري'}</button>
                  <button type="button" class="btn btn-success btn-sm" id="inboxResBtn">${en ? 'Resolve' : 'إغلاق'}</button>
                </div>
              </div>
              <div style="padding:16px;flex:1;overflow-y:auto;" class="chat-stack">
                ${(cur.messages || []).map((m) => {
                  if (m.sender === 'system_handoff') return `<div class="handoff-divider">${PTT.icon('users', 15)}<span>${esc(m.text)}</span></div>`;
                  const cls = m.sender === 'customer' ? 'chat-msg-customer' : (m.sender === 'ai' ? 'chat-msg-ai' : 'chat-msg-human');
                  const lbl = m.sender === 'customer' ? cur.customer_name : (m.sender === 'ai' ? (en ? 'AI Assistant (Disclosed)' : 'مساعد ذكي (مُفصح عنه)') : (en ? 'Human Agent' : 'فريق الدعم البشري'));
                  return `<div class="chat-msg ${cls}"><div class="chat-meta">${esc(lbl)}</div><div>${esc(m.text)}</div></div>`;
                }).join('')}
              </div>
              <form id="inboxReplyForm" style="padding:12px;border-top:1px solid var(--ptt-border);display:flex;gap:8px;">
                <input id="inboxReplyInput" class="input" placeholder="${en ? 'Write a human reply...' : 'اكتب رداً بشرياً مباشراً للعميل...'}" required />
                <button type="submit" class="btn btn-primary btn-sm">${PTT.icon('send', 15)} ${en ? 'Send' : 'إرسال'}</button>
              </form>
            ` : `<div class="empty-state">${en ? 'Select a conversation' : 'اختر محادثة للعرض'}</div>`}
          </div>

          <div class="inbox-pane inbox-context" style="padding:16px;gap:12px;">
            <strong style="font-size:14px;">${en ? 'Customer Context' : 'ملخص العميل والقناة'}</strong>
            ${cur ? `
              <div class="small"><strong>${en ? 'Name:' : 'الاسم:'}</strong> ${esc(cur.customer_name)}</div>
              <div class="small"><strong>${en ? 'Status:' : 'الحالة:'}</strong> ${statusBadge(cur.status)}</div>
              <div class="small"><strong>${en ? 'Label:' : 'التصنيف:'}</strong> <span class="badge badge-demo">${esc(cur.label || 'LIVE')}</span></div>
              ${cur.handoff_reason ? `<div class="alert-banner alert-warning" style="padding:10px;">${esc(cur.handoff_reason)}</div>` : ''}
            ` : ''}
          </div>
        </div>
      `;
    }

    if (activeView === 'leads') {
      return `
        <div class="card" style="margin-bottom:20px;">
          <h3 style="margin-bottom:12px;">${en ? 'Add Customer Lead' : 'تسجيل عميل محتمل جديد'}</h3>
          <form id="addCustLeadForm" class="form-grid">
            <div class="field" style="margin:0;"><label for="clName">${en ? 'Customer Name' : 'اسم العميل'}</label><input id="clName" required /></div>
            <div class="field" style="margin:0;"><label for="clPhone">${en ? 'Phone / Contact' : 'رقم التواصل'}</label><input id="clPhone" dir="ltr" /></div>
            <div class="field" style="margin:0;"><label for="clNext">${en ? 'Next Action' : 'الخطوة التالية'}</label><input id="clNext" placeholder="${en ? 'Send price offer' : 'إرسال عرض السعر'}" /></div>
            <div style="display:flex;align-items:flex-end;"><button type="submit" class="btn btn-primary" style="width:100%;">${en ? 'Save Lead' : 'حفظ العميل'}</button></div>
          </form>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>${en ? 'Lead' : 'العميل'}</th><th>${en ? 'Contact' : 'التواصل'}</th><th>${en ? 'Stage' : 'المرحلة'}</th><th>${en ? 'Next Action' : 'الخطوة التالية'}</th></tr></thead>
            <tbody>
              ${(ws.leads || []).map((l) => `
                <tr>
                  <td><strong>${esc(l.name)}</strong> <span class="badge badge-demo">${esc(l.label || 'LIVE')}</span></td>
                  <td class="bidi-ltr">${esc(l.phone || '—')}</td>
                  <td>
                    <select class="select" style="min-height:36px;padding:4px 8px;" data-lead-stage="${esc(l.id)}">
                      ${['Qualified', 'Interested', 'Demo', 'Proposal', 'Won', 'Lost'].map((st) => `<option value="${st}" ${l.stage === st ? 'selected' : ''}>${st}</option>`).join('')}
                    </select>
                  </td>
                  <td class="small">${esc(l.next_action)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    if (activeView === 'reports') {
      const totalC = (ws.content || []).length;
      const appC = (ws.content || []).filter((c) => c.status === 'approved_scheduled').length;
      const escInb = (ws.inbox || []).filter((t) => t.status === 'escalated').length;
      return `
        <div class="alert-banner alert-info" style="margin-bottom:20px;">${PTT.icon('barChart', 18)}<div>${en ? 'Factual Analytics: All numbers below are computed strictly from your live workspace records — zero estimated or fabricated figures.' : 'تقارير واقعية: جميع الأرقام أدناه محسوبة حصرياً من سجلات مساحتك الفعلية بدون أي أرقام تقديرية.'}</div></div>
        <div class="kpi-grid">
          <div class="kpi-card"><div class="kpi-label">${en ? 'Approved Content Rate' : 'نسبة اعتماد المحتوى'}</div><div class="kpi-value">${totalC ? Math.round((appC / totalC) * 100) : 0}%</div><div class="kpi-sub">${appC} / ${totalC}</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Human Escalations' : 'المحادثات المُصعّدة'}</div><div class="kpi-value">${escInb}</div><div class="kpi-sub">${en ? 'From total threads' : 'من إجمالي المحادثات'}</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'Total CRM Leads' : 'إجمالي العملاء المحتملين'}</div><div class="kpi-value">${(ws.leads || []).length}</div><div class="kpi-sub">${en ? 'In your workspace' : 'في سجل مشروعك'}</div></div>
          <div class="kpi-card"><div class="kpi-label">${en ? 'AI Replies Consumed' : 'الردود الذكية المستهلكة'}</div><div class="kpi-value">${ws.billing?.ai_replies_used || 0}</div><div class="kpi-sub">${en ? `Out of ${ws.billing?.ai_replies_limit || 0}` : `من أصل ${ws.billing?.ai_replies_limit || 0}`}</div></div>
        </div>
      `;
    }

    if (activeView === 'billing') {
      const b = ws.billing || {};
      const pct = b.ai_replies_limit ? Math.min(100, Math.round(((b.ai_replies_used || 0) / b.ai_replies_limit) * 100)) : 0;
      return `
        <div class="grid-2" style="margin-bottom:20px;">
          <div class="card">
            <span class="badge badge-primary" style="margin-bottom:10px;">${esc(b.plan_name_en || 'POWER GROWTH')}</span>
            <h3>${esc(en ? b.plan_name_en : b.plan_name_ar)}</h3>
            <div style="margin:12px 0;"><span class="price-amount">${Number(b.monthly_price_egp || 1999).toLocaleString('en-US')}</span> <span class="small">EGP / ${en ? 'month' : 'شهر'}</span></div>
            <p class="small">${en ? `Setup fee: ${b.setup_fee_egp || 0} EGP • Payment Status: ${b.payment_status}` : `رسوم التأسيس: ${b.setup_fee_egp || 0} ج.م • حالة التفعيل: ${b.payment_status}`}</p>
            <div style="margin-top:16px;"><a href="/pricing/" class="btn btn-secondary btn-sm">${en ? 'Compare & Upgrade Plans' : 'مقارنة وترقية الباقة'}</a></div>
          </div>
          <div class="card">
            <h3 style="margin-bottom:12px;">${en ? 'Monthly AI Reply Usage' : 'استهلاك باقة الردود الذكية'}</h3>
            <div style="display:flex;justify-content:space-between;margin-bottom:8px;" class="small"><span>${en ? 'Used this cycle' : 'المستهلك هذا الشهر'}</span><strong class="num">${b.ai_replies_used || 0} / ${b.ai_replies_limit || 0}</strong></div>
            <div style="height:10px;border-radius:99px;background:var(--ptt-surface-subtle);overflow:hidden;"><div style="height:100%;width:${pct}%;background:var(--ptt-primary);"></div></div>
            <p class="small" style="margin-top:14px;">${en ? 'No surprise overages — when your quota nears 100%, conversations gracefully route to human team members.' : 'لا توجد رسوم إضافية مفاجئة — عند الاقتراب من السقف تُحوّل المحادثات تلقائياً لفريقك البشري.'}</p>
          </div>
        </div>
        <div class="card">
          <h3 style="margin-bottom:12px;">${en ? 'Invoices History' : 'سجل الفواتير'}</h3>
          <div class="empty-state">${en ? 'No paid invoices recorded yet. Official invoices appear here after onboarding activation.' : 'لا توجد فواتير مدفوعة بعد — تظهر فواتيرك الرسمية هنا فور تأكيد تفعيل الاشتراك.'}</div>
        </div>
      `;
    }

    if (activeView === 'settings') {
      return `
        <div class="card" style="max-width:640px;">
          <h2 style="font-size:20px;margin-bottom:16px;">${en ? 'Account & Preferences' : 'إعدادات الحساب والواجهة'}</h2>
          <div style="display:flex;flex-direction:column;gap:14px;">
            <div class="small"><strong>${en ? 'Account Email:' : 'البريد المسجل:'}</strong> <span class="bidi-ltr">${esc(account.email)}</span></div>
            <div class="small"><strong>${en ? 'Customer ID:' : 'رقم المساحة:'}</strong> <span class="bidi-ltr">${esc(account.id)}</span></div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;padding-top:10px;border-top:1px solid var(--ptt-border);">
              <button type="button" class="btn btn-secondary btn-sm" id="setLangBtn">${PTT.icon('globe', 15)} ${en ? 'Switch to Arabic (RTL)' : 'التبديل للإنجليزية (LTR)'}</button>
              <button type="button" class="btn btn-secondary btn-sm" id="setThemeBtn">${en ? 'Toggle Light / Dark Theme' : 'تبديل الوضع الفاتح / الداكن'}</button>
              <button type="button" class="btn btn-danger btn-sm" id="setLogoutBtn">${PTT.icon('logOut', 15)} ${en ? 'Sign Out' : 'تسجيل الخروج'}</button>
            </div>
          </div>
        </div>
      `;
    }

    // Support
    return `
      <div class="grid-2">
        <div class="card">
          <h3 style="margin-bottom:12px;">${en ? 'Open Support Ticket' : 'فتح تذكرة دعم فني'}</h3>
          <form id="supportForm">
            <div class="field"><label for="supSub">${en ? 'Subject' : 'الموضوع'}</label><input id="supSub" required /></div>
            <div class="field"><label for="supMsg">${en ? 'How can we help?' : 'تفاصيل الطلب'}</label><textarea id="supMsg" required></textarea></div>
            <button type="submit" class="btn btn-primary">${en ? 'Submit Ticket' : 'إرسال التذكرة'}</button>
          </form>
        </div>
        <div class="card">
          <h3 style="margin-bottom:12px;">${en ? 'Your Tickets' : 'تذاكر الدعم السابقة'}</h3>
          ${!(ws.support_tickets || []).length ? `<div class="empty-state">${en ? 'No open tickets yet.' : 'لا توجد تذاكر دعم حالياً.'}</div>` : (ws.support_tickets || []).map((t) => `<div style="padding:12px 0;border-bottom:1px solid var(--ptt-border);"><div style="display:flex;justify-content:space-between;"><strong>${esc(t.subject)}</strong><span class="badge badge-primary">${esc(t.status)}</span></div><p class="small" style="margin-top:4px;">${esc(t.message)}</p></div>`).join('')}
        </div>
      </div>
    `;
  }

  function renderWorkspace() {
    const en = isEn();
    const curNav = NAV.flatMap((g) => g.items).find((i) => i.id === activeView) || NAV[0].items[0];
    root.innerHTML = `
      <div class="app-shell">
        <div id="portalBackdrop" class="ptt-drawer-backdrop ${sidebarOpen ? 'open' : ''}"></div>
        <aside class="app-sidebar ${sidebarOpen ? 'open' : ''}" aria-label="${en ? 'Customer Workspace Navigation' : 'قائمة مساحة العملاء'}">
          <div class="app-sidebar-head">
            <a href="/" class="ptt-brand" style="min-width:0;">
              <span class="ptt-brand-mark">${PTT.LOGO_MARK}</span>
              <span style="min-width:0;">
                <span class="ptt-brand-name" style="font-size:14.5px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(account.business_name)}</span>
                <span class="ptt-brand-sub">${account.is_demo ? 'DEMO WORKSPACE' : (en ? 'Customer Portal' : 'مساحة العميل')}</span>
              </span>
            </a>
            <button type="button" id="closeSideBtn" class="icon-btn app-mobile-menu" aria-label="Close menu">${PTT.icon('x', 18)}</button>
          </div>
          <nav class="app-sidebar-nav">
            ${NAV.map((g) => `
              <div>
                <div class="nav-group-label">${en ? g.groupEn : g.groupAr}</div>
                ${g.items.map((item) => `
                  <button type="button" class="app-nav-item ${item.id === activeView ? 'active' : ''}" data-nav="${item.id}">
                    <span class="app-nav-left">${PTT.icon(item.ico, 16)}<span>${en ? item.en : item.ar}</span></span>
                    ${item.id === 'approvals' ? `<span class="badge num">${(ws.content || []).filter((c) => c.status === 'pending_approval').length}</span>` : ''}
                  </button>
                `).join('')}
              </div>
            `).join('')}
          </nav>
          <div class="app-sidebar-foot">
            <button type="button" id="sideLogoutBtn" class="btn btn-secondary btn-sm" style="width:100%;">${PTT.icon('logOut', 15)} ${en ? 'Sign Out' : 'تسجيل الخروج'}</button>
          </div>
        </aside>

        <div class="app-main">
          <header class="app-topbar">
            <div style="display:flex;align-items:center;gap:10px;">
              <button type="button" id="openSideBtn" class="icon-btn app-mobile-menu" aria-label="Open menu">${PTT.icon('menu', 19)}</button>
              <strong style="font-size:16px;">${en ? curNav.en : curNav.ar}</strong>
              ${account.is_demo ? '<span class="badge badge-demo">DEMO</span>' : ''}
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" id="topLangBtn" class="icon-btn">${PTT.icon('globe', 16)}<span>${en ? 'عربي' : 'EN'}</span></button>
              <button type="button" id="topThemeBtn" class="icon-btn" aria-label="Toggle theme">${document.documentElement.getAttribute('data-theme') === 'dark' ? PTT.icon('sun', 17) : PTT.icon('moon', 17)}</button>
              <a href="/" class="btn btn-ghost btn-sm">${en ? 'Website' : 'الموقع'}</a>
            </div>
          </header>
          <main class="app-content">${renderViewBody()}</main>
        </div>
      </div>
    `;

    const doLogout = async () => {
      try { await api('logout', { method: 'POST' }); } catch (_) {}
      token = ''; account = null; ws = null;
      try { localStorage.removeItem(TOKEN_KEY); } catch (_) {}
      render();
    };

    document.getElementById('openSideBtn')?.addEventListener('click', () => { sidebarOpen = true; render(); });
    document.getElementById('closeSideBtn')?.addEventListener('click', () => { sidebarOpen = false; render(); });
    document.getElementById('portalBackdrop')?.addEventListener('click', () => { sidebarOpen = false; render(); });
    document.getElementById('topLangBtn')?.addEventListener('click', () => { PTT.toggleLang(); render(); });
    document.getElementById('topThemeBtn')?.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      PTT.applyTheme(next, 'ptt_theme_public');
      render();
    });
    document.getElementById('sideLogoutBtn')?.addEventListener('click', doLogout);
    document.getElementById('setLogoutBtn')?.addEventListener('click', doLogout);
    document.getElementById('setLangBtn')?.addEventListener('click', () => { PTT.toggleLang(); render(); });
    document.getElementById('setThemeBtn')?.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      PTT.applyTheme(next, 'ptt_theme_public');
      render();
    });

    root.querySelectorAll('[data-nav], [data-goto]').forEach((b) => {
      b.addEventListener('click', () => {
        activeView = b.getAttribute('data-nav') || b.getAttribute('data-goto');
        sidebarOpen = false;
        render();
      });
    });

    // Business save
    document.getElementById('bizProfileForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const items = [...(ws.profile.catalog_items || [])];
      const nn = document.getElementById('newItemName').value.trim();
      const np = Number(document.getElementById('newItemPrice').value || 0);
      if (nn && np > 0) items.push({ sku: `SKU-${items.length + 1}`, name_ar: nn, name_en: nn, price_egp: np });
      const res = await api('business', {
        method: 'PATCH',
        body: JSON.stringify({
          business_name: document.getElementById('bpName').value,
          city: document.getElementById('bpCity').value,
          working_hours: document.getElementById('bpHours').value,
          website_or_page: document.getElementById('bpPage').value,
          tone_ar: document.getElementById('bpTone').value,
          catalog_items: items,
        }),
      });
      ws.profile = res.profile;
      account.business_name = res.profile.business_name;
      PTT.toast(isEn() ? 'Business profile & catalog saved!' : 'تم حفظ بيانات المشروع والكتالوج بنجاح!');
      render();
    });

    // Channels toggle
    root.querySelectorAll('[data-toggle-ch]').forEach((b) => {
      b.addEventListener('click', async () => {
        try {
          const res = await api('channels/toggle', { method: 'POST', body: JSON.stringify({ channel_id: b.getAttribute('data-toggle-ch') }) });
          ws.channels = res.channels;
          PTT.toast(isEn() ? 'Channel updated' : 'تم تحديث حالة القناة');
          render();
        } catch (err) { PTT.toast(err.message); }
      });
    });

    // Content Drafts & Approvals (Flow C)
    document.getElementById('openNewDraftBtn')?.addEventListener('click', () => { document.getElementById('newDraftBox').style.display = 'block'; });
    document.getElementById('cancelDraftBtn')?.addEventListener('click', () => { document.getElementById('newDraftBox').style.display = 'none'; });
    document.getElementById('newDraftForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await api('content', { method: 'POST', body: JSON.stringify({ title_ar: document.getElementById('ndTitle').value, scheduled_date: document.getElementById('ndDate').value, copy_ar: document.getElementById('ndCopy').value }) });
      ws.content = res.content;
      PTT.toast(isEn() ? 'Draft added to approval queue' : 'تمت إضافة المسودة لقائمة الموافقات');
      render();
    });
    root.querySelectorAll('[data-content-act]').forEach((b) => {
      b.addEventListener('click', async () => {
        const act = b.getAttribute('data-content-act');
        const cid = b.getAttribute('data-cid');
        let note = '';
        if (act === 'request_changes') {
          note = window.prompt(isEn() ? 'Enter requested edit note:' : 'اكتب ملاحظة التعديل المطلوبة:') || '';
        }
        const res = await api(`content/${encodeURIComponent(cid)}/decision`, { method: 'POST', body: JSON.stringify({ action: act, note }) });
        ws.content = res.content;
        PTT.toast(act === 'approve' ? (isEn() ? 'Post approved & scheduled!' : 'تم اعتماد المنشور وإضافته للجدولة!') : (isEn() ? 'Revision requested' : 'تم تسجيل طلب التعديل'));
        render();
      });
    });

    // Inbox (Flow D)
    root.querySelectorAll('[data-thread]').forEach((b) => {
      b.addEventListener('click', () => { activeThreadId = b.getAttribute('data-thread'); render(); });
    });
    document.getElementById('inboxAiBtn')?.addEventListener('click', async () => {
      const res = await api(`inbox/${encodeURIComponent(activeThreadId)}/reply`, { method: 'POST', body: JSON.stringify({ mode: 'ai_suggest' }) });
      ws.inbox = res.inbox; ws.billing = res.billing;
      PTT.toast(isEn() ? 'Catalog-grounded AI reply sent' : 'تم إرسال رد المساعد الذكي المربوط بالكتالوج');
      render();
    });
    document.getElementById('inboxEscBtn')?.addEventListener('click', async () => {
      const res = await api(`inbox/${encodeURIComponent(activeThreadId)}/reply`, { method: 'POST', body: JSON.stringify({ mode: 'escalate', reason: isEn() ? 'Manual escalation by workspace owner' : 'تصعيد يدوي للمتابعة البشرية' }) });
      ws.inbox = res.inbox;
      PTT.toast(isEn() ? 'Conversation escalated to human support' : 'تم تصعيد المحادثة للدعم البشري');
      render();
    });
    document.getElementById('inboxResBtn')?.addEventListener('click', async () => {
      const res = await api(`inbox/${encodeURIComponent(activeThreadId)}/reply`, { method: 'POST', body: JSON.stringify({ mode: 'resolve' }) });
      ws.inbox = res.inbox;
      PTT.toast(isEn() ? 'Conversation marked resolved' : 'تم إغلاق المحادثة');
      render();
    });
    document.getElementById('inboxReplyForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const txt = document.getElementById('inboxReplyInput').value.trim();
      if (!txt) return;
      const res = await api(`inbox/${encodeURIComponent(activeThreadId)}/reply`, { method: 'POST', body: JSON.stringify({ mode: 'human', text: txt }) });
      ws.inbox = res.inbox;
      render();
    });

    // Leads
    document.getElementById('addCustLeadForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await api('leads', { method: 'POST', body: JSON.stringify({ name: document.getElementById('clName').value, phone: document.getElementById('clPhone').value, next_action: document.getElementById('clNext').value }) });
      ws.leads = res.leads;
      PTT.toast(isEn() ? 'Lead saved' : 'تم حفظ العميل المحتمل');
      render();
    });
    root.querySelectorAll('[data-lead-stage]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const res = await api('leads', { method: 'POST', body: JSON.stringify({ id: sel.getAttribute('data-lead-stage'), stage: sel.value }) });
        ws.leads = res.leads;
        PTT.toast(isEn() ? 'Stage updated' : 'تم تحديث مرحلة العميل');
      });
    });

    // Support
    document.getElementById('supportForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await api('support', { method: 'POST', body: JSON.stringify({ subject: document.getElementById('supSub').value, message: document.getElementById('supMsg').value }) });
      ws.support_tickets = res.support_tickets;
      PTT.toast(isEn() ? 'Support ticket submitted' : 'تم إرسال تذكرة الدعم الفني');
      render();
    });
  }

  function render() {
    document.documentElement.lang = PTT.getLang();
    document.documentElement.dir = PTT.getLang() === 'ar' ? 'rtl' : 'ltr';
    if (!account || !ws) renderAuthScreen();
    else renderWorkspace();
  }

  PTT.applyTheme(PTT.getTheme('light'), 'ptt_theme_public');
  hydrateSession();
})();
