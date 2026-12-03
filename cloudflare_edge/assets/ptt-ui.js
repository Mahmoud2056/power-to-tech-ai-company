/* Power To Tech 6.0 — Shared Navigation, Theme, Pricing & Interactive Tools Runtime */
(function () {
  const NAV_ITEMS = [
    { href: '/', label: 'الرئيسية', key: 'home' },
    { href: '/services/', label: 'الخدمات', key: 'services' },
    { href: '/pricing/', label: 'الباقات والأسعار', key: 'pricing' },
    { href: '/demonstrations/', label: 'النماذج الحية', key: 'demos' },
    { href: '/free-tools/', label: 'الأدوات المجانية', key: 'tools' },
    { href: '/contact/', label: 'تواصل معنا', key: 'contact' },
  ];

  const FALLBACK_PACKAGES = [
    {
      id: 'pkg_power_start',
      name_en: 'POWER START',
      name_ar: 'باقة البداية الذكية',
      category: 'monthly_saas',
      monthly_price_egp: 999,
      setup_fee_egp: 0,
      ai_replies_limit: 0,
      delivery_sla_days: 5,
      revision_limit: 2,
      included_items: ['8 بوستات وتصاميم شهرية', 'كتابة محتوى باللهجة المصرية', 'خطة محتوى شهرية', 'إدارة صفحة واحدة', 'جدولة نشر معتمدة', 'تقرير أداء شهري'],
      excluded_items: ['ميزانية الإعلانات الممولة', 'رسوم رسائل Meta', 'التصوير الميداني'],
    },
    {
      id: 'pkg_power_growth',
      name_en: 'POWER GROWTH',
      name_ar: 'باقة النمو الذكي',
      category: 'monthly_saas',
      monthly_price_egp: 1999,
      setup_fee_egp: 750,
      ai_replies_limit: 500,
      delivery_sla_days: 5,
      revision_limit: 2,
      featured: true,
      included_items: ['12 بوست وتصميم شهرياً', '2 فيديو ريلز قصير', 'إدارة فيسبوك وإنستجرام', 'قناة تواصل ذكي مؤهلة واحدة', 'حتى 500 رد ذكي/شهر', 'تحليل منافسين شهري وتقرير أداء'],
      excluded_items: ['ميزانية الإعلانات', 'رسوم WhatsApp Cloud من Meta (بانتظار التفعيل الرسمي)', 'التصوير الفعلي'],
    },
    {
      id: 'pkg_power_sales',
      name_en: 'POWER SALES',
      name_ar: 'باقة المبيعات الذكية',
      category: 'monthly_saas',
      monthly_price_egp: 2999,
      setup_fee_egp: 750,
      ai_replies_limit: 1500,
      delivery_sla_days: 5,
      revision_limit: 3,
      included_items: ['20 بوست وتصميم شهرياً', '4 فيديو ريلز قصير', 'حتى 1,500 رد ذكي/شهر', 'إدارة الطلبات وCRM مبيعات', 'متابعات مسموحة + Messenger/WhatsApp فور التفعيل الرسمي', 'تقارير أسبوعية'],
      excluded_items: ['ميزانية الإعلانات', 'رسوم قوالب Meta', 'تكامل ERP مخصص'],
    },
    {
      id: 'pkg_power_autopilot',
      name_en: 'POWER AUTOPILOT',
      name_ar: 'باقة الأتمتة الشاملة',
      category: 'monthly_saas',
      monthly_price_egp: 4499,
      setup_fee_egp: 750,
      ai_replies_limit: 3000,
      delivery_sla_days: 7,
      revision_limit: 3,
      included_items: ['30 بوست وتصميم شهرياً', '6 فيديوهات تسويقية قصيرة', 'حتى 3,000 رد ذكي/شهر', 'إدارة حملات ضمن النطاق المعتمد', 'تحليل منافسين أسبوعي ولوحة متابعة', 'أولوية الدعم وتكاملات أساسية'],
      excluded_items: ['ميزانية الإعلانات', 'رسوم محادثات Meta', 'تصوير خارجي بموقع العميل'],
    },
  ];

  const LOGO_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 18V6h7.5a4.5 4.5 0 0 1 0 9H9v3H5Z" fill="#fff"/><circle cx="17.5" cy="16.5" r="2.5" fill="#38BDF8"/></svg>`;
  const CHECK_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
  const SUN_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
  const MOON_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z"/></svg>`;
  const MENU_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>`;
  const WARN_SVG = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;

  function applyTheme(theme) {
    const t = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('ptt_theme', t); } catch (_) {}
    const btn = document.getElementById('pttThemeBtn');
    if (btn) {
      btn.innerHTML = t === 'dark' ? SUN_SVG : MOON_SVG;
      btn.setAttribute('aria-label', t === 'dark' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن');
      btn.title = t === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن';
    }
  }

  function initTheme() {
    let saved = 'dark';
    try { saved = localStorage.getItem('ptt_theme') || 'dark'; } catch (_) {}
    applyTheme(saved);
  }

  function renderChrome(activeKey) {
    const header = document.getElementById('pttHeader');
    if (header) {
      const linksHtml = NAV_ITEMS.map(
        (n) => `<li><a href="${n.href}" ${n.key === activeKey ? 'aria-current="page"' : ''}>${n.label}</a></li>`
      ).join('');
      const drawerHtml = NAV_ITEMS.map(
        (n) => `<a href="${n.href}" ${n.key === activeKey ? 'aria-current="page"' : ''}><span>${n.label}</span><span>←</span></a>`
      ).join('');
      header.className = 'ptt-header';
      header.innerHTML = `
        <a class="skip-link" href="#mainContent">انتقل إلى المحتوى</a>
        <div class="container">
          <nav class="ptt-nav-bar" aria-label="التنقل الرئيسي">
            <a href="/" class="ptt-brand">
              <span class="ptt-brand-mark">${LOGO_SVG}</span>
              <span>Power To Tech<span class="ptt-brand-sub">تسويق ومبيعات ذكية للمشاريع في مصر</span></span>
            </a>
            <ul class="ptt-nav-links">${linksHtml}</ul>
            <div class="ptt-nav-actions">
              <button id="pttThemeBtn" class="ptt-icon-btn" type="button" aria-label="تبديل المظهر"></button>
              <a href="/#free-audit" class="btn btn-primary btn-sm ptt-nav-cta-desktop">حلّل مشروعك مجاناً</a>
              <button id="pttMobileBtn" class="ptt-icon-btn ptt-mobile-toggle" type="button" aria-expanded="false" aria-controls="pttMobileDrawer" aria-label="فتح القائمة">${MENU_SVG}</button>
            </div>
          </nav>
        </div>`;
      const existingDrawer = document.getElementById('pttMobileDrawer');
      if (existingDrawer) existingDrawer.remove();
      header.insertAdjacentHTML('afterend', `
        <div id="pttMobileDrawer" class="ptt-mobile-drawer" role="dialog" aria-label="قائمة الجوال">
          ${drawerHtml}
          <a href="/#free-audit" class="btn btn-primary btn-block" style="margin-top:8px;">ابدأ التحليل المجاني لمشروعك</a>
        </div>`);

      const themeBtn = document.getElementById('pttThemeBtn');
      if (themeBtn) {
        themeBtn.addEventListener('click', () => {
          const cur = document.documentElement.getAttribute('data-theme') || 'dark';
          applyTheme(cur === 'dark' ? 'light' : 'dark');
        });
      }
      const mobBtn = document.getElementById('pttMobileBtn');
      const drawer = document.getElementById('pttMobileDrawer');
      if (mobBtn && drawer) {
        mobBtn.addEventListener('click', () => {
          const open = drawer.classList.toggle('open');
          mobBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape' && drawer.classList.contains('open')) {
            drawer.classList.remove('open');
            mobBtn.setAttribute('aria-expanded', 'false');
          }
        });
      }
    }

    const footer = document.getElementById('pttFooter');
    if (footer) {
      footer.className = 'ptt-footer';
      footer.innerHTML = `
        <div class="container">
          <div class="footer-grid">
            <div class="footer-col">
              <a href="/" class="ptt-brand" style="margin-bottom:10px;">
                <span class="ptt-brand-mark">${LOGO_SVG}</span>
                <span>Power To Tech</span>
              </a>
              <p class="small" style="max-width:320px;">شركة تسويق ومبيعات ذكية لمشروعك في مصر — محتوى مصري احترافي، فيديوهات ريلز سحابية، ديموهات تفاعلية، وأتمتة ردود منضبطة بدون مصاريف خفية.</p>
            </div>
            <div class="footer-col">
              <h4>المنصة والخدمات</h4>
              <ul class="footer-links">
                <li><a href="/services/">خدمات النمو والأتمتة</a></li>
                <li><a href="/pricing/">الباقات والأسعار الشفافة</a></li>
                <li><a href="/demonstrations/">معرض النماذج الحية</a></li>
                <li><a href="/contact/">طلب تحليل أو ديمو مخصص</a></li>
              </ul>
            </div>
            <div class="footer-col">
              <h4>الأدوات المجانية</h4>
              <ul class="footer-links">
                <li><a href="/free-tools/#ideas">مولّد أفكار فيسبوك (7 أيام)</a></li>
                <li><a href="/free-tools/#profit">حاسبة ربحية المشروع</a></li>
                <li><a href="/free-tools/#caption">كاتب وصف المنتج المصري</a></li>
                <li><a href="/free-tools/#support">ديمو شات خدمة العملاء AI</a></li>
              </ul>
            </div>
            <div class="footer-col">
              <h4>الشفافية والقنوات الرسمية</h4>
              <ul class="footer-links">
                <li><a href="https://www.facebook.com/profile.php?id=100071362991372" target="_blank" rel="noopener">صفحة Power2Tech على فيسبوك</a></li>
                <li><a href="/pricing/#integrations">حالة تكاملات Meta وWhatsApp</a></li>
                <li><a href="/api/tools/calendar_csv" download="power_to_tech_30day_calendar.csv">تحميل خطة 30 يوم (CSV مجاني)</a></li>
              </ul>
            </div>
          </div>
          <div class="footer-bottom">
            <span>© ${new Date().getFullYear()} Power To Tech Egypt — جميع الأسعار بالجنيه المصري بشفافية كاملة.</span>
            <a href="/app/" style="text-decoration:none;color:var(--text-muted);" aria-label="بوابة الإدارة الداخلية للمؤسس">بوابة الإدارة (للمؤسس فقط)</a>
          </div>
        </div>`;
    }
    initTheme();
  }

  function formatEgp(v) {
    return Number(v || 0).toLocaleString('en-US') + ' ج.م';
  }

  function localizePkgItem(txt) {
    const map = {
      '8 social media posts and designs per month': '8 بوستات وتصاميم احترافية شهرياً',
      'Egyptian Arabic copywriting': 'كتابة محتوى باللهجة المصرية',
      'Monthly content calendar': 'خطة محتوى شهرية منظمة',
      '1 social media page': 'إدارة صفحة تواصل واحدة',
      'Approved scheduled publishing': 'جدولة ونشر بعد اعتمادك',
      'Monthly performance report': 'تقرير أداء شهري واضح',
      '12 social media posts and designs': '12 بوست وتصميم شهرياً',
      '2 template-based reels': '2 فيديو ريلز قصير',
      'Facebook and Instagram management': 'إدارة فيسبوك وإنستجرام',
      '1 eligible AI messaging channel': 'قناة تواصل ذكي مؤهلة واحدة',
      'Up to 500 AI-generated replies/month': 'حتى 500 رد ذكي بالشهر',
      'Monthly competitor analysis': 'تحليل منافسين شهري',
      'Approved content scheduling': 'جدولة المحتوى المعتمد',
      '20 social media posts and designs': '20 بوست وتصميم شهرياً',
      '4 template-based reels': '4 فيديو ريلز قصير',
      'Up to 1,500 AI-generated replies/month': 'حتى 1,500 رد ذكي بالشهر',
      'Messenger & WhatsApp subject to official authorization': 'Messenger وWhatsApp فور اعتماد Meta الرسمي',
      'Basic order management & Sales CRM': 'إدارة الطلبات وCRM مبيعات',
      'Permitted follow-up workflows': 'متابعات عملاء مصرح بها',
      'Weekly performance reports': 'تقارير أداء أسبوعية',
      '30 social media posts and designs': '30 بوست وتصميم شهرياً',
      '6 short template-based marketing videos': '6 فيديوهات تسويقية قصيرة',
      'Up to 3,000 AI-generated replies/month': 'حتى 3,000 رد ذكي بالشهر',
      'Advertising management within approved scope': 'إدارة حملات ضمن النطاق المعتمد',
      'Weekly competitor analysis': 'تحليل منافسين أسبوعي',
      'Advanced business analytics': 'تحليلات متقدمة لأداء المشروع',
      'Basic integrations': 'تكاملات أساسية مع الموقع والصفحة',
      'Priority support': 'أولوية في الدعم والمتابعة',
    };
    return map[txt] || txt;
  }

  async function loadPackages() {
    try {
      const r = await fetch('/api/packages');
      if (r.ok) {
        const data = await r.json();
        if (Array.isArray(data) && data.length) return data;
      }
    } catch (_) {}
    return FALLBACK_PACKAGES;
  }

  function renderMonthlyPricing(containerId, packages) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const monthly = packages.filter((p) => p.category === 'monthly_saas');
    el.innerHTML = monthly.map((p) => {
      const isFeatured = p.id === 'pkg_power_growth' || p.featured;
      const items = (p.included_items || []).slice(0, 6).map((x) => `<li>${CHECK_SVG}<span>${localizePkgItem(x)}</span></li>`).join('');
      const setupTxt = Number(p.setup_fee_egp || 0) > 0 ? `+ ${formatEgp(p.setup_fee_egp)} تأسيس لمرة واحدة` : 'بدون رسوم تأسيس (0 ج.م)';
      return `
        <article class="card pricing-card ${isFeatured ? 'featured' : ''}">
          <div>
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
              <span class="badge ${isFeatured ? 'badge-cobalt' : ''}" style="white-space:nowrap;">${p.name_en}</span>
              ${isFeatured ? '<span class="badge badge-success" style="white-space:nowrap;font-size:11px;">الأكثر طلباً</span>' : ''}
            </div>
            <h3>${p.name_ar || p.name_en}</h3>
            <div class="price-tag">${formatEgp(p.monthly_price_egp)} <small>/ شهر</small></div>
            <p class="small">${setupTxt} • مدة التجهيز ${p.delivery_sla_days || 5} أيام عمل</p>
            <ul class="check-list">${items}</ul>
          </div>
          <a href="/contact/?pkg=${encodeURIComponent(p.id)}" class="btn ${isFeatured ? 'btn-primary' : 'btn-secondary'} btn-block">اختر الباقة وابدأ التقييم</a>
        </article>`;
    }).join('');
  }

  function integrationHonestyHtml() {
    return `
      <div class="notice-box" id="integrations">
        ${WARN_SVG}
        <div>
          <strong>شفافية القنوات قبل الاشتراك (حالة التكاملات الحالية):</strong>
          <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:8px;">
            <span class="badge badge-success">✓ نشر وجدولة فيسبوك: متاح ويعمل الآن</span>
            <span class="badge badge-success">✓ مساعد الويب التفاعلي والديموهات والأدوات: متاح الآن</span>
            <span class="badge badge-warning">⏳ WhatsApp Cloud API: بانتظار تفعيل الدفع وتوثيق Meta Business</span>
            <span class="badge badge-warning">⏳ رد Instagram DM التلقائي: بانتظار صلاحية Meta وربط حساب إنستجرام تجاري</span>
          </div>
          <p class="small" style="margin-top:8px;margin-bottom:0;">لن نعدك أبداً بتشغيل قناة غير معتمدة؛ يتم تفعيل واتساب وإنستجرام فور استكمال موافقات Meta الرسمية لحساب نشاطك.</p>
        </div>
      </div>`;
  }

  async function submitAnalyzerForm(formEl, outEl) {
    if (!formEl || !outEl) return;
    formEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = formEl.querySelector('button[type="submit"]');
      const origTxt = btn ? btn.textContent : '';
      if (btn) { btn.disabled = true; btn.textContent = 'جاري تحليل بيانات نشاطك...'; }
      const urlVal = (formEl.querySelector('[name="url"]')?.value || '').trim() || 'https://power-to-tech-ai-company.pages.dev/contact';
      const payload = {
        business_name: (formEl.querySelector('[name="business_name"]')?.value || '').trim(),
        industry: formEl.querySelector('[name="industry"]')?.value || 'Small Business',
        city: (formEl.querySelector('[name="city"]')?.value || 'Cairo').trim(),
        page_or_website_url: urlVal,
        contact_value: (formEl.querySelector('[name="contact_value"]')?.value || '').trim(),
        posts_per_month: parseInt(formEl.querySelector('[name="posts_per_month"]')?.value || '4', 10) || 4,
        has_whatsapp_automation: Boolean(formEl.querySelector('[name="has_whatsapp"]')?.checked),
        has_online_catalog_or_menu: Boolean(formEl.querySelector('[name="has_catalog"]')?.checked),
        consent_opt_in: true,
      };
      try {
        const res = await fetch('/api/analyzer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        outEl.hidden = false;
        outEl.className = 'result-panel';
        const gaps = (data.observable_gaps_ar || []).map((g) => `<li>${g}</li>`).join('');
        outEl.innerHTML = `
          <strong>نتيجة جاهزية «${data.business_name || payload.business_name}»: ${data.marketing_readiness_score || 60}/100</strong>
          <p style="margin:6px 0;"><strong>الباقة الأنسب مبدئياً:</strong> ${data.recommended_package || 'POWER GROWTH'}</p>
          ${gaps ? `<ul style="margin:6px 0 8px;padding-inline-start:18px;">${gaps}</ul>` : ''}
          <p style="margin:0;">${data.cta_ar || ''} ${data.lead_id ? `(مرجع الطلب: <span class="bidi-ltr">${data.lead_id}</span>)` : ''}</p>`;
      } catch (err) {
        outEl.hidden = false;
        outEl.className = 'result-panel warn';
        outEl.textContent = 'تعذر إرسال التحليل حالياً — تأكد من اتصال الإنترنت أو حاول مرة أخرى.';
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = origTxt; }
      }
    });
  }

  async function runSupportSandbox(sector, msg, outEl) {
    if (!outEl) return;
    outEl.textContent = 'جاري الرد من المساعد الذكي...';
    try {
      const r = await fetch('/api/tools/support_demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sector, message_ar: msg }),
      });
      const d = await r.json();
      outEl.textContent = d.reply_ar || 'تم الرد.';
    } catch (_) {
      outEl.textContent = 'تعذر الاتصال بخدمة العرض المباشر.';
    }
  }

  window.PTT_UI = {
    init: renderChrome,
    loadPackages,
    renderMonthlyPricing,
    integrationHonestyHtml,
    submitAnalyzerForm,
    runSupportSandbox,
    formatEgp,
    CHECK_SVG,
    WARN_SVG,
  };
})();
