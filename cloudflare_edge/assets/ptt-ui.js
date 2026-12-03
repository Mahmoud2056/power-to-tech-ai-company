/* Power To Tech V7.0 — Shared Bilingual RTL/LTR Engine, Lucide Icons, Chrome & Live API Helpers */
(function () {
  const ICONS = {
    arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    checkCircle: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    menu: '<line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="18" y2="18"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/>',
    inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    barChart: '<line x1="12" x2="12" y1="20" y2="10"/><line x1="18" x2="18" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="16"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    sparkles: '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    creditCard: '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>',
    micOff: '<line x1="2" x2="22" y1="2" y2="22"/><path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><line x1="12" x2="12" y1="19" y2="22"/>',
    video: '<path d="m22 8-6 4 6 4V8Z"/><rect width="14" height="12" x="2" y="6" rx="2"/>',
    activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    briefcase: '<rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    store: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/>',
    pill: '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>',
    utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
    shirt: '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23Z"/>',
    send: '<line x1="22" x2="11" y1="2" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
    lifeBuoy: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><line x1="4.93" x2="9.17" y1="4.93" y2="9.17"/><line x1="14.83" x2="19.07" y1="14.83" y2="19.07"/><line x1="14.83" x2="19.07" y1="9.17" y2="4.93"/><line x1="4.93" x2="9.17" y1="19.07" y2="14.83"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    logOut: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    play: '<polygon points="5 3 19 12 5 21 5 3"/>',
    plug: '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
    layoutGrid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    listChecks: '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
    building: '<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M12 6h.01"/><path d="M12 10h.01"/><path d="M12 14h.01"/><path d="M16 10h.01"/><path d="M16 14h.01"/><path d="M8 10h.01"/><path d="M8 14h.01"/>',
    trendingUp: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
    server: '<rect width="20" height="8" x="2" y="2" rx="2"/><rect width="20" height="8" x="2" y="14" rx="2"/><line x1="6" x2="6.01" y1="6" y2="6"/><line x1="6" x2="6.01" y1="18" y2="18"/>',
  };

  function icon(name, size = 18, extraClass = '') {
    const body = ICONS[name] || ICONS.layers;
    const flip = (name === 'arrowRight' || name === 'chevronRight' || name === 'send') ? 'icon-flip-rtl' : '';
    const cls = [flip, extraClass].filter(Boolean).join(' ');
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${cls ? `class="${cls}"` : ''}>${body}</svg>`;
  }

  const LOGO_MARK = `<svg width="24" height="24" viewBox="0 0 128 128" fill="none" aria-hidden="true"><path d="M26 24 H66 C83.5 24 94 34.2 94 49.5 C94 64.8 83.5 75 66 75 H43 V104 H26 V24 Z M43 39 V60 H64 C72.2 60 77 56 77 49.5 C77 43 72.2 39 64 39 H43 Z" fill="#FFFFFF"/><path d="M62 81 H89 C97.5 81 103 85.8 103 92.5 C103 97.4 99.8 100.8 93.8 103 L82.5 107 H104 V117 H59 V106.5 L83.5 97.2 C86.5 96.1 87.8 94.9 87.8 93 C87.8 90.8 86 89.5 83 89.5 H62 V81 Z" fill="#4E78FF"/><rect x="94" y="24" width="12" height="12" rx="3.5" fill="#7BA0FF"/></svg>`;

  const NAV_ITEMS = [
    { href: '/', key: 'home', ar: 'الرئيسية', en: 'Home' },
    { href: '/services/', key: 'services', ar: 'الحلول', en: 'Solutions' },
    { href: '/industries/', key: 'industries', ar: 'القطاعات', en: 'Industries' },
    { href: '/pricing/', key: 'pricing', ar: 'الأسعار', en: 'Pricing' },
    { href: '/free-tools/', key: 'tools', ar: 'الأدوات المجانية', en: 'Free Tools' },
    { href: '/how-it-works/', key: 'how', ar: 'كيف يعمل؟', en: 'How It Works' },
    { href: '/portal/', key: 'portal', ar: 'دخول العملاء', en: 'Customer Login' },
  ];

  const FALLBACK_PACKAGES = [
    {
      id: 'pkg_power_start', name_en: 'POWER START', name_ar: 'باقة البداية الذكية',
      category: 'monthly_saas', monthly_price_egp: 999, setup_fee_egp: 0,
      ai_replies_limit: 0, delivery_sla_days: 5, revision_limit: 2,
      support_ar: 'دعم عبر التذاكر (24 ساعة)', support_en: 'Ticket Support (24h)',
      included_ar: ['8 بوستات وتصاميم شهرية', 'كتابة محتوى مصري واضح', 'خطة محتوى شهرية وموافقات', 'إدارة صفحة فيسبوك واحدة', 'جدولة نشر معتمدة وتقرير شهري'],
      included_en: ['8 social posts & designs / month', 'Egyptian Arabic & EN copywriting', 'Monthly calendar & approvals', '1 Facebook Page management', 'Approved scheduling & monthly report'],
      excluded_ar: ['ميزانية الإعلانات الممولة', 'ردود الذكاء الاصطناعي الآلية', 'التصوير الميداني'],
      excluded_en: ['Paid ad media spend', 'Automated AI inbox replies', 'On-site photography'],
    },
    {
      id: 'pkg_power_growth', name_en: 'POWER GROWTH', name_ar: 'باقة النمو الذكي',
      category: 'monthly_saas', monthly_price_egp: 1999, setup_fee_egp: 750,
      ai_replies_limit: 500, delivery_sla_days: 5, revision_limit: 2, featured: true,
      support_ar: 'دعم مباشر وأولوية التجهيز', support_en: 'Priority Onboarding Support',
      included_ar: ['12 بوست وتصميم شهرياً + 2 ريلز', 'إدارة فيسبوك وإنستجرام (نشر مجدول)', 'مساعد موقع ذكي (حتى 500 رد/شهر)', 'مساحة عملاء معزولة للموافقات والكتالوج', 'تحليل منافسين شهري وتقرير أداء'],
      included_en: ['12 monthly posts + 2 short reels', 'Facebook & Instagram scheduled publishing', 'Website AI assistant (up to 500 replies/mo)', 'Isolated customer workspace & approvals', 'Monthly competitor audit & report'],
      excluded_ar: ['ميزانية الإعلانات الممولة', 'رسوم Meta WhatsApp API (بانتظار التفعيل الرسمي)', 'التصوير الميداني'],
      excluded_en: ['Paid media spend', 'Meta WhatsApp API fees (pending Meta approval)', 'On-site filming'],
    },
    {
      id: 'pkg_power_sales', name_en: 'POWER SALES', name_ar: 'باقة المبيعات الذكية',
      category: 'monthly_saas', monthly_price_egp: 2999, setup_fee_egp: 750,
      ai_replies_limit: 1500, delivery_sla_days: 5, revision_limit: 3,
      support_ar: 'مدير حساب ودعم أولوية', support_en: 'Account Support & Priority SLA',
      included_ar: ['20 بوست وتصميم + 4 ريلز شهرياً', 'حتى 1,500 رد ذكي/شهر بكتالوجك المعتمد', 'CRM مبيعات وإدارة طلبات العملاء', 'تصعيد بشري فوري (Human Handoff)', 'تقارير أداء أسبوعية'],
      included_en: ['20 monthly posts + 4 reels', 'Up to 1,500 catalog-grounded AI replies/mo', 'Sales CRM & order lead tracking', 'Instant human handoff escalation', 'Weekly performance reports'],
      excluded_ar: ['ميزانية الإعلانات', 'قنوات WhatsApp/IG DM حتى تفعيل Meta الرسمي', 'تكامل ERP مخصص'],
      excluded_en: ['Paid ad spend', 'WhatsApp/IG DM until official Meta approval', 'Custom ERP integrations'],
    },
    {
      id: 'pkg_power_autopilot', name_en: 'POWER AUTOPILOT', name_ar: 'باقة الأتمتة الشاملة',
      category: 'monthly_saas', monthly_price_egp: 4499, setup_fee_egp: 750,
      ai_replies_limit: 3000, delivery_sla_days: 7, revision_limit: 3,
      support_ar: 'أولوية قصوى ومراجعة أسبوعية', support_en: 'Dedicated Priority Support',
      included_ar: ['30 بوست وتصميم + 6 فيديوهات قصيرة', 'حتى 3,000 رد ذكي/شهر مع أتمتة متقدمة', 'تحليل منافسين أسبوعي ولوحة مؤشرات', 'تجهيز ديمو مخصص وتكاملات أساسية', 'إدارة حملات ضمن النطاق المعتمد'],
      included_en: ['30 monthly posts + 6 short videos', 'Up to 3,000 AI replies/mo & workflows', 'Weekly competitor insights & analytics', 'Custom product demo & basic integrations', 'Campaign management within approved scope'],
      excluded_ar: ['ميزانية الإعلانات الممولة', 'رسوم محادثات Meta الرسمية', 'تكاملات Enterprise مخصصة'],
      excluded_en: ['Media ad budget', 'Official Meta conversation charges', 'Custom enterprise integrations'],
    },
  ];

  const langListeners = [];
  let currentActiveKey = 'home';

  function getLang() {
    try {
      const q = new URLSearchParams(window.location.search).get('lang');
      if (q === 'en' || q === 'ar') { localStorage.setItem('ptt_lang', q); return q; }
      return localStorage.getItem('ptt_lang') === 'en' ? 'en' : 'ar';
    } catch (_) { return 'ar'; }
  }

  function applyLang(lang) {
    const l = lang === 'en' ? 'en' : 'ar';
    document.documentElement.lang = l;
    document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
    try { localStorage.setItem('ptt_lang', l); } catch (_) {}

    document.querySelectorAll('[data-i18n-ar]').forEach((el) => {
      const val = l === 'en' ? (el.getAttribute('data-i18n-en') || el.getAttribute('data-i18n-ar')) : el.getAttribute('data-i18n-ar');
      if (el.hasAttribute('data-i18n-html')) el.innerHTML = val;
      else el.textContent = val;
    });
    document.querySelectorAll('[data-placeholder-ar]').forEach((el) => {
      el.setAttribute('placeholder', l === 'en' ? (el.getAttribute('data-placeholder-en') || el.getAttribute('data-placeholder-ar')) : el.getAttribute('data-placeholder-ar'));
    });
    document.querySelectorAll('[data-aria-ar]').forEach((el) => {
      el.setAttribute('aria-label', l === 'en' ? (el.getAttribute('data-aria-en') || el.getAttribute('data-aria-ar')) : el.getAttribute('data-aria-ar'));
    });

    renderChrome(currentActiveKey);
    langListeners.forEach((fn) => { try { fn(l); } catch (_) {} });
  }

  function toggleLang() {
    const next = getLang() === 'ar' ? 'en' : 'ar';
    const url = new URL(window.location.href);
    if (url.searchParams.has('lang')) {
      url.searchParams.set('lang', next);
      window.history.replaceState(window.history.state, '', url);
    }
    applyLang(next);
  }

  function onLangChange(fn) {
    if (typeof fn === 'function') langListeners.push(fn);
  }

  function getTheme(defaultTheme = 'light') {
    try {
      const key = defaultTheme === 'dark' ? 'ptt_theme_app' : 'ptt_theme_public';
      return localStorage.getItem(key) || defaultTheme;
    } catch (_) { return defaultTheme; }
  }

  function applyTheme(theme, storageKey = 'ptt_theme_public') {
    const t = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem(storageKey, t); } catch (_) {}
    const btn = document.getElementById('pttThemeBtn');
    if (btn) {
      btn.innerHTML = t === 'dark' ? icon('sun', 17) : icon('moon', 17);
      const isEn = getLang() === 'en';
      btn.setAttribute('aria-label', t === 'dark' ? (isEn ? 'Switch to light mode' : 'التبديل للوضع الفاتح') : (isEn ? 'Switch to dark mode' : 'التبديل للوضع الداكن'));
    }
  }

  function toast(message, duration = 3400) {
    let stack = document.getElementById('pttToastStack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'pttToastStack';
      stack.className = 'toast-stack';
      stack.setAttribute('role', 'status');
      stack.setAttribute('aria-live', 'polite');
      document.body.appendChild(stack);
    }
    const item = document.createElement('div');
    item.className = 'toast-item';
    item.textContent = message;
    stack.appendChild(item);
    setTimeout(() => { item.remove(); }, duration);
  }

  function renderChrome(activeKey) {
    currentActiveKey = activeKey || currentActiveKey;
    const lang = getLang();
    const isEn = lang === 'en';
    const header = document.getElementById('pttHeader');
    if (header) {
      const linksHtml = NAV_ITEMS.map((n) => `<li><a href="${n.href}" ${n.key === activeKey ? 'aria-current="page"' : ''}>${isEn ? n.en : n.ar}</a></li>`).join('');
      const drawerHtml = NAV_ITEMS.map((n) => `<a href="${n.href}" ${n.key === activeKey ? 'aria-current="page"' : ''}><span>${isEn ? n.en : n.ar}</span>${icon('chevronRight', 16)}</a>`).join('');
      const referenceHome = document.body.classList.contains('p2-reference-home');
      header.className = 'ptt-header';
      const localeControls = `
            <button id="pttLangBtn" class="icon-btn" type="button" aria-label="${isEn ? 'Switch to Arabic' : 'التبديل إلى الإنجليزية'}">
              ${icon('globe', 16)}<span>${isEn ? 'عربي' : 'EN'}</span>
            </button>
            <button id="pttThemeBtn" class="icon-btn" type="button" aria-label="${isEn ? 'Toggle theme' : 'تبديل المظهر'}">${document.documentElement.getAttribute('data-theme') === 'dark' ? icon('sun', 17) : icon('moon', 17)}</button>
      `;
      header.innerHTML = `
        <a class="skip-link" href="#mainContent">${isEn ? 'Skip to main content' : 'الانتقال مباشرة للمحتوى الرئيسي'}</a>
        <div class="container ptt-nav-inner">
          <a class="ptt-brand" href="/" aria-label="P2Tech by Power To Tech">
            <span class="ptt-brand-mark">${LOGO_MARK}</span>
            <span>
              <span class="ptt-brand-name">P2<span style="color:var(--ptt-primary);">Tech</span></span>
              <span class="ptt-brand-sub">${isEn ? 'by Power To Tech • AI SaaS' : 'من Power To Tech • تسويق وأتمتة ذكية'}</span>
            </span>
          </a>
          <nav aria-label="${isEn ? 'Primary Navigation' : 'القائمة الرئيسية'}">
            <ul class="ptt-nav-links">${linksHtml}</ul>
          </nav>
          <div class="ptt-nav-actions">
            ${referenceHome ? '' : localeControls}
            <a href="/#free-audit" class="btn btn-primary ptt-nav-cta-desktop">${isEn ? 'Analyze Free' : 'حلّل مشروعك مجانًا'}</a>
            <button id="pttMenuBtn" class="icon-btn ptt-mobile-toggle" type="button" aria-label="${isEn ? 'Open navigation menu' : 'فتح القائمة'}" aria-expanded="false" aria-controls="pttMobileDrawer">${referenceHome ? '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><path d="M4 8h16M4 16h10"/></svg>' : icon('menu', 20)}</button>
          </div>
        </div>
        <div id="pttDrawerBackdrop" class="ptt-drawer-backdrop"></div>
        <aside id="pttMobileDrawer" class="ptt-mobile-drawer" inert aria-hidden="true" aria-label="${isEn ? 'Mobile navigation' : 'قائمة الجوال'}">
          <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:12px;border-bottom:1px solid var(--ptt-border);">
            <strong style="font-family:var(--font-en);">P2<span style="color:var(--ptt-primary);">Tech</span></strong>
            <button id="pttDrawerClose" class="icon-btn" type="button" aria-label="${isEn ? 'Close menu' : 'إغلاق القائمة'}">${icon('x', 18)}</button>
          </div>
          <div class="ptt-drawer-links">${drawerHtml}</div>
          ${referenceHome ? `<div style="display:flex;gap:8px;">${localeControls}</div>` : ''}
          <div style="margin-top:auto;display:flex;flex-direction:column;gap:10px;padding-top:16px;border-top:1px solid var(--ptt-border);">
            <a href="/#free-audit" class="btn btn-primary">${isEn ? 'Analyze Your Business Free' : 'حلّل مشروعك مجانًا'}</a>
            <a href="/contact/" class="btn btn-secondary">${isEn ? 'Contact Sales' : 'تواصل مع المبيعات'}</a>
          </div>
        </aside>
      `;

      document.getElementById('pttLangBtn')?.addEventListener('click', () => {
        toggleLang();
        if (referenceHome) document.getElementById('pttMenuBtn')?.focus();
      });
      document.getElementById('pttThemeBtn')?.addEventListener('click', () => {
        const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        applyTheme(next, 'ptt_theme_public');
      });

      const menuBtn = document.getElementById('pttMenuBtn');
      const drawer = document.getElementById('pttMobileDrawer');
      const backdrop = document.getElementById('pttDrawerBackdrop');
      const closeBtn = document.getElementById('pttDrawerClose');
      const setDrawer = (open) => {
        const changed = drawer?.classList.contains('open') !== open;
        if (changed && !open && drawer?.contains(document.activeElement)) menuBtn?.focus();
        drawer?.classList.toggle('open', open);
        backdrop?.classList.toggle('open', open);
        menuBtn?.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (drawer) {
          drawer.inert = !open;
          drawer.setAttribute('aria-hidden', String(!open));
          if (changed && open) closeBtn?.focus();
        }
      };
      menuBtn?.addEventListener('click', () => setDrawer(!drawer.classList.contains('open')));
      backdrop?.addEventListener('click', () => setDrawer(false));
      closeBtn?.addEventListener('click', () => setDrawer(false));
      drawer?.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setDrawer(false)));
      header.onkeydown = (event) => {
        if (!drawer?.classList.contains('open')) return;
        if (event.key === 'Escape') { event.preventDefault(); setDrawer(false); return; }
        if (event.key !== 'Tab') return;
        const focusable = Array.from(drawer.querySelectorAll('a[href],button:not([disabled])'));
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      };
    }

    const footer = document.getElementById('pttFooter');
    if (footer) {
      footer.className = 'ptt-footer';
      footer.innerHTML = `
        <div class="container">
          <div class="footer-grid">
            <div>
              <a class="ptt-brand" href="/">
                <span class="ptt-brand-mark">${LOGO_MARK}</span>
                <span>
                  <span class="ptt-brand-name">P2<span style="color:var(--ptt-primary);">Tech</span></span>
                  <span class="ptt-brand-sub">${isEn ? 'by Power To Tech • Marketing & Automation' : 'من Power To Tech • شريك نمو مشروعك'}</span>
                </span>
              </a>
              <p class="small" style="margin-top:14px;max-width:340px;">
                ${isEn
                  ? 'P2Tech (by Power To Tech) — AI-powered business marketing, automation, and structured customer communication tailored for Egyptian SMBs with transparent EGP pricing.'
                  : 'P2Tech (من شركة Power To Tech) — منصة تسويق وأتمتة وتواصل عملاء ذكي للمشاريع في مصر بأسعار واضحة بالجنيه المصري وشفافية كاملة في حالة كل قناة قبل الاشتراك.'}
              </p>
            </div>
            <div class="footer-col">
              <h4>${isEn ? 'Platform' : 'المنصة'}</h4>
              <ul>
                <li><a href="/services/">${isEn ? 'Solutions' : 'الحلول والخدمات'}</a></li>
                <li><a href="/industries/">${isEn ? 'Industry Solutions' : 'حلول القطاعات'}</a></li>
                <li><a href="/demonstrations/">${isEn ? 'Product Demonstrations' : 'التجارب والنماذج الحية'}</a></li>
                <li><a href="/how-it-works/">${isEn ? 'How It Works' : 'كيف يعمل النظام؟'}</a></li>
                <li><a href="/free-tools/">${isEn ? 'Free Tools Hub' : 'مركز الأدوات المجانية'}</a></li>
              </ul>
            </div>
            <div class="footer-col">
              <h4>${isEn ? 'Plans & Access' : 'الباقات والحسابات'}</h4>
              <ul>
                <li><a href="/pricing/">${isEn ? 'Pricing & Comparison' : 'الأسعار ومقارنة الباقات'}</a></li>
                <li><a href="/portal/">${isEn ? 'Customer Workspace' : 'مساحة العملاء'}</a></li>
                <li><a href="/contact/">${isEn ? 'Request Demo / Contact' : 'طلب ديمو والتواصل'}</a></li>
                <li><a href="https://www.facebook.com/profile.php?id=100071362991372" target="_blank" rel="noopener">${isEn ? 'Power2Tech Facebook Page' : 'صفحة Power2Tech على فيسبوك'}</a></li>
              </ul>
            </div>
            <div class="footer-col">
              <h4>${isEn ? 'Trust & Legal' : 'الثقة والسياسات'}</h4>
              <ul>
                <li><a href="/privacy/">${isEn ? 'Privacy Policy' : 'سياسة الخصوصية'}</a></li>
                <li><a href="/terms/">${isEn ? 'Terms of Service' : 'شروط الاستخدام'}</a></li>
                <li><a href="/pricing/#integration-status">${isEn ? 'Integration Availability' : 'حالة التكاملات والقنوات'}</a></li>
              </ul>
            </div>
          </div>
          <div class="footer-bottom">
            <span>© 2026 P2Tech (Power To Tech Egypt) — ${isEn ? 'All prices in EGP. No hidden fees.' : 'جميع الأسعار بالجنيه المصري بدون مصاريف خفية.'}</span>
            <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
              <span class="badge badge-success"><span class="status-dot dot-success"></span>${isEn ? 'Web & Facebook Live' : 'الموقع وفيسبوك يعملان'}</span>
              <a href="/app/" style="color:var(--ptt-text-muted);text-decoration:none;font-size:12px;">${isEn ? 'Internal Operations' : 'دخول الإدارة'}</a>
            </div>
          </div>
        </div>
      `;
    }
  }

  function renderIntegrationNotice(containerId) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const isEn = getLang() === 'en';
    el.innerHTML = `
      <div class="alert-banner alert-warning" id="integration-status">
        <span style="flex-shrink:0;margin-top:2px;">${icon('alert', 19)}</span>
        <div>
          <strong style="display:block;margin-bottom:4px;">${isEn ? 'Channel Transparency Before You Subscribe' : 'شفافية حالة القنوات والتكاملات قبل الاشتراك'}</strong>
          <div style="margin-bottom:10px;">
            ${isEn
              ? 'We only advertise channels that are verified and operational. Website AI Assistant, Customer Workspace Approvals, Content Creation, and Facebook Page Publishing are active today. WhatsApp Cloud API outbound messaging and Instagram DM automation require official Meta Business verification/approvals and are NOT active yet.'
              : 'نلتزم بالشفافية الكاملة قبل الاشتراك: مساعد الموقع الذكي، مساحة العملاء للموافقات، إنتاج المحتوى، والنشر الرسمي على فيسبوك شغالة فعلياً اليوم. أما رسائل واتساب السحابية الصادرة (WhatsApp Cloud API) وأتمتة رسائل إنستجرام (Instagram DM) فهي غير مفعلة حالياً وتنتظر موافقات وتوثيق Meta الرسمي.'}
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <span class="badge badge-success">${icon('check', 13)} ${isEn ? 'Website AI & Tools: Operational' : 'أدوات وشات الموقع: مفعل'}</span>
            <span class="badge badge-success">${icon('check', 13)} ${isEn ? 'Facebook Publishing: Operational' : 'النشر على فيسبوك: مفعل'}</span>
            <span class="badge badge-warning">${icon('clock', 13)} ${isEn ? 'WhatsApp Cloud API: Pending Meta Verification' : 'واتساب بزنس API: بانتظار توثيق Meta'}</span>
            <span class="badge badge-warning">${icon('clock', 13)} ${isEn ? 'Instagram DM: Pending IG Linking' : 'رسائل إنستجرام: بانتظار ربط IG الرسمي'}</span>
          </div>
        </div>
      </div>
    `;
  }

  async function renderPricing(containerId, opts = {}) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const isEn = getLang() === 'en';
    let pkgs = FALLBACK_PACKAGES;
    try {
      const r = await fetch('/api/packages');
      if (r.ok) {
        const live = await r.json();
        const monthly = (live || []).filter((p) => p.category === 'monthly_saas');
        if (monthly.length >= 3) {
          pkgs = monthly.map((lp) => {
            const fb = FALLBACK_PACKAGES.find((f) => f.id === lp.id) || {};
            return { ...fb, ...lp, featured: lp.id === 'pkg_power_growth' };
          });
        }
      }
    } catch (_) {}

    const cardsHtml = pkgs.map((p) => {
      const inc = isEn ? (p.included_en || p.included_items || []) : (p.included_ar || p.included_items || []);
      const exc = isEn ? (p.excluded_en || p.excluded_items || []) : (p.excluded_ar || p.excluded_items || []);
      const setup = Number(p.setup_fee_egp || 0);
      const aiLim = Number(p.ai_replies_limit || 0);
      return `
        <article class="card ${p.featured ? 'card-featured' : 'card-interactive'}" style="display:flex;flex-direction:column;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
            <span class="badge ${p.featured ? 'badge-primary' : ''}" style="font-family:var(--font-en);">${p.name_en}</span>
            ${p.featured ? `<span class="badge badge-success">${isEn ? 'Recommended' : 'الأكثر ملاءمة'}</span>` : ''}
          </div>
          <h3 style="margin-bottom:6px;">${isEn ? p.name_en : p.name_ar}</h3>
          <div style="display:flex;align-items:baseline;gap:6px;margin:12px 0 6px;">
            <span class="price-amount">${Number(p.monthly_price_egp).toLocaleString('en-US')}</span>
            <span class="small">${isEn ? 'EGP / month' : 'ج.م / شهرياً'}</span>
          </div>
          <p class="small" style="min-height:38px;">
            ${setup > 0
              ? (isEn ? `+ ${setup.toLocaleString('en-US')} EGP one-time setup • ${p.delivery_sla_days || 5}d onboarding` : `+ ${setup.toLocaleString('en-US')} ج.م تأسيس لمرة واحدة • تسليم ${p.delivery_sla_days || 5} أيام`)
              : (isEn ? `0 EGP setup fee • ${p.delivery_sla_days || 5} business days onboarding` : `بدون رسوم تأسيس (0 ج.م) • تسليم ${p.delivery_sla_days || 5} أيام`)}
          </p>
          <div style="margin-top:10px;padding:8px 10px;border-radius:var(--r-sm);background:var(--ptt-surface-subtle);font-size:12.5px;display:flex;justify-content:space-between;gap:8px;">
            <span>${isEn ? 'AI Reply Quota' : 'سقف الردود الذكية'}</span>
            <strong class="num">${aiLim > 0 ? `${aiLim.toLocaleString('en-US')} / ${isEn ? 'mo' : 'شهر'}` : (isEn ? 'Not included' : 'غير مشمولة')}</strong>
          </div>
          <ul class="feature-list" style="flex:1;">
            ${inc.map((x) => `<li>${icon('check', 16)}<span>${x}</span></li>`).join('')}
          </ul>
          ${exc.length ? `<div class="small" style="padding-top:10px;border-top:1px solid var(--ptt-border);margin-bottom:14px;"><strong>${isEn ? 'Not included:' : 'غير مشمول:'}</strong> ${exc.slice(0, 2).join(' • ')}</div>` : ''}
          <a href="/contact/?plan=${encodeURIComponent(p.id)}" class="btn ${p.featured ? 'btn-primary' : 'btn-secondary'}" style="width:100%;">
            ${isEn ? 'Select Plan & Start' : 'اختر الباقة وابدأ'} ${icon('arrowRight', 16)}
          </a>
        </article>
      `;
    }).join('');

    el.innerHTML = `<div class="grid-4">${cardsHtml}</div>`;

    if (opts.comparisonId) {
      const compEl = document.getElementById(opts.comparisonId);
      if (compEl) {
        const rows = [
          [isEn ? 'Monthly Subscription (EGP)' : 'الاشتراك الشهري (ج.م)', ...pkgs.map((p) => `<strong class="num">${Number(p.monthly_price_egp).toLocaleString('en-US')} EGP</strong>`)],
          [isEn ? 'One-Time Setup Fee' : 'رسوم التأسيس (مرة واحدة)', ...pkgs.map((p) => Number(p.setup_fee_egp) ? `<span class="num">${p.setup_fee_egp} EGP</span>` : `<span class="badge badge-success">0 EGP</span>`)],
          [isEn ? 'Monthly AI Replies Limit' : 'الحد الشهري للردود الذكية', ...pkgs.map((p) => Number(p.ai_replies_limit) ? `<span class="num">${Number(p.ai_replies_limit).toLocaleString('en-US')}</span>` : '—')],
          [isEn ? 'Revisions Included' : 'جولات التعديل المسموحة', ...pkgs.map((p) => `<span class="num">${p.revision_limit || 2}</span>`)],
          [isEn ? 'Onboarding Delivery SLA' : 'مدة التأسيس والتسليم', ...pkgs.map((p) => isEn ? `${p.delivery_sla_days || 5} days` : `${p.delivery_sla_days || 5} أيام`)],
          [isEn ? 'Customer Workspace Portal' : 'مساحة عملاء وموافقات', ...pkgs.map(() => icon('check', 16))],
          [isEn ? 'Facebook Scheduled Publishing' : 'النشر المجدول على فيسبوك', ...pkgs.map(() => icon('check', 16))],
          [isEn ? 'WhatsApp / IG DM Channels' : 'واتساب / رسائل إنستجرام', ...pkgs.map((_, i) => i === 0 ? '—' : `<span class="badge badge-warning">${isEn ? 'Pending Meta' : 'بانتظار Meta'}</span>`)],
          [isEn ? 'Support Level' : 'مستوى الدعم', ...pkgs.map((p) => isEn ? (p.support_en || 'Standard') : (p.support_ar || 'قياسي'))],
        ];
        compEl.innerHTML = `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>${isEn ? 'Feature / Limit' : 'الميزة / الحد الفعلي'}</th>
                  ${pkgs.map((p) => `<th style="font-family:var(--font-en);">${p.name_en}</th>`).join('')}
                </tr>
              </thead>
              <tbody>
                ${rows.map((r) => `<tr><td><strong>${r[0]}</strong></td>${r.slice(1).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}
              </tbody>
            </table>
          </div>
        `;
      }
    }
  }

  function bindAnalyzerForm(formId, outId) {
    const form = document.getElementById(formId);
    const out = document.getElementById(outId);
    if (!form || !out) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const isEn = getLang() === 'en';
      const btn = form.querySelector('button[type="submit"]');
      const orig = btn.innerHTML;
      btn.disabled = true;
      btn.textContent = isEn ? 'Analyzing business readiness...' : 'جارٍ تحليل جاهزية مشروعك...';
      const payload = {
        business_name: form.querySelector('[name="business_name"]')?.value?.trim() || '',
        industry: form.querySelector('[name="industry"]')?.value || 'retail',
        page_or_website_url: form.querySelector('[name="page_url"]')?.value?.trim() || '',
        contact_value: form.querySelector('[name="contact_value"]')?.value?.trim() || '',
        city: form.querySelector('[name="city"]')?.value?.trim() || 'Egypt',
        posts_per_month: Number(form.querySelector('[name="posts_per_month"]')?.value || 4),
        has_whatsapp_automation: Boolean(form.querySelector('[name="has_auto"]')?.checked),
        has_online_catalog_or_menu: Boolean(form.querySelector('[name="has_catalog"]')?.checked),
      };
      try {
        const res = await fetch('/api/analyzer', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const d = await res.json();
        const score = Number(d.readiness_score ?? d.score ?? 55);
        const recPkg = d.recommended_package || 'POWER GROWTH';
        const issues = d.issues || [];
        const leadId = d.lead_id || '';
        out.hidden = false;
        out.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
            <strong>${isEn ? `Readiness Score for ${payload.business_name}:` : `نتيجة تقييم جاهزية ${payload.business_name}:`}</strong>
            <span class="badge ${score >= 70 ? 'badge-success' : 'badge-warning'}" style="font-size:14px;"><span class="num">${score} / 100</span></span>
          </div>
          ${issues.length ? `<ul class="feature-list excluded" style="margin:8px 0 12px;">${issues.map((i) => `<li>${icon('alert', 15)}<span>${i}</span></li>`).join('')}</ul>` : ''}
          <p class="small" style="margin-bottom:12px;">
            ${isEn ? `Recommended starting tier: <strong>${recPkg}</strong>` : `الباقة الأنسب للبدء: <strong>${recPkg}</strong>`}
            ${leadId ? ` • <span class="bidi-ltr">CRM Ref: ${leadId}</span>` : ''}
          </p>
          <div style="display:flex;flex-wrap:wrap;gap:10px;">
            <a href="/contact/?business=${encodeURIComponent(payload.business_name)}&industry=${encodeURIComponent(payload.industry)}" class="btn btn-primary btn-sm">${isEn ? 'Request Custom Demo' : 'اطلب ديمو باسم مشروعك'}</a>
            <a href="/portal/?register=1&business=${encodeURIComponent(payload.business_name)}" class="btn btn-secondary btn-sm">${isEn ? 'Create Customer Workspace' : 'أنشئ مساحة عمل لمشروعك'}</a>
          </div>
        `;
        toast(isEn ? 'Analysis saved & ready!' : 'تم حفظ التحليل وتسجيل طلبك بنجاح!');
      } catch (_) {
        out.hidden = false;
        out.innerHTML = `<div class="alert-banner alert-danger">${isEn ? 'Could not reach the analysis service right now. Please retry.' : 'تعذر الاتصال بخدمة التحليل مؤقتاً — حاول مرة أخرى.'}</div>`;
      } finally {
        btn.disabled = false;
        btn.innerHTML = orig;
      }
    });
  }

  function initPage(activeKey, defaultTheme = 'light') {
    document.body.dataset.pttPublicPage = activeKey;
    applyTheme(getTheme(defaultTheme), defaultTheme === 'dark' ? 'ptt_theme_app' : 'ptt_theme_public');
    currentActiveKey = activeKey;
    applyLang(getLang());
  }

  window.PTT = {
    icon,
    LOGO_MARK,
    FALLBACK_PACKAGES,
    getLang,
    applyLang,
    toggleLang,
    onLangChange,
    applyTheme,
    getTheme,
    toast,
    renderChrome,
    renderIntegrationNotice,
    renderPricing,
    bindAnalyzerForm,
    initPage,
  };
})();
