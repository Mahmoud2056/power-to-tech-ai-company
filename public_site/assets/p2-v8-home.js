(() => {
  const price = document.getElementById('p2IntroPrice');
  let values = PTT.FALLBACK_PACKAGES;
  const demo = document.getElementById('p2Demo');
  let frame;
  function update() {
    const en = PTT.getLang() === 'en';
    const valid = values.filter((p) => p.category === 'monthly_saas').map((p) => Number(p.monthly_price_egp)).filter((n) => Number.isFinite(n) && n > 0);
    price.textContent = new Intl.NumberFormat(en ? 'en-EG' : 'ar-EG').format(Math.min(...valid));
    if (frame) frame.title = en ? 'Interactive sample store demo' : 'نموذج المتجر التفاعلي';
  }
  PTT.onLangChange(update);
  PTT.initPage('home', 'dark');
  fetch('/api/packages').then((r) => r.ok ? r.json() : null).then((data) => {
    const packages = Array.isArray(data) ? data : data?.packages;
    if (packages?.some((p) => p.category === 'monthly_saas' && Number(p.monthly_price_egp) > 0)) { values = packages; update(); }
  }).catch(() => {});
  demo.addEventListener('toggle', () => {
    if (!demo.open || frame) return;
    frame = document.createElement('iframe');
    frame.src = '/demos/p2tech-clothing-catalog.html';
    frame.loading = 'lazy';
    update();
    document.getElementById('p2DemoBody').append(frame);
  });
})();
