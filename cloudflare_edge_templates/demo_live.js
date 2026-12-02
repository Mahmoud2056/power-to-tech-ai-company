// Power To Tech 5.0 — Dynamic Token-Protected Expiring Private HTML Demo Route
// Served at: /demos/live/:id?token=<access_token>
// Protects private customer demos (Section 11): rejects missing/invalid tokens (403), expired demos (410),
// and clearly labels illustrative sample content with zero business impersonation.

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function htmlRes(html, status = 200) {
  return new Response(html, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow',
    },
  });
}

export async function onRequestGet(context) {
  const { request, env, params } = context;
  const demoId = String(params.id || '').trim();
  const url = new URL(request.url);
  const token = url.searchParams.get('token') || '';

  if (!env || !env.DB) {
    return htmlRes('<html lang="ar" dir="rtl"><body style="font-family:sans-serif;background:#090D1A;color:#F8FAFC;padding:40px"><h2>قاعدة البيانات غير متصلة حالياً.</h2></body></html>', 503);
  }

  const row = await env.DB.prepare('SELECT data_json FROM demos_runtime WHERE id = ?').bind(demoId).first().catch(() => null);
  if (!row) {
    return htmlRes('<html lang="ar" dir="rtl"><body style="font-family:sans-serif;background:#090D1A;color:#F8FAFC;padding:40px"><h2>404 — صفحة العرض المخصص غير موجودة.</h2></body></html>', 404);
  }

  const demo = JSON.parse(row.data_json);
  if (demo.access_token && token !== demo.access_token) {
    return htmlRes(
      `<html lang="ar" dir="rtl"><body style="font-family:Tahoma,sans-serif;background:#090D1A;color:#F8FAFC;padding:40px;text-align:center">
        <div style="max-width:520px;margin:60px auto;background:#111827;border:1px solid #EF4444;border-radius:18px;padding:28px">
          <h2 style="color:#F87171">🔒 صفحة عرض خاصة ومحمية</h2>
          <p>هذه الصفحة مخصصة لمشروع محدد ومحمية برمز دخول خاص (Access Token). يرجى فتح الرابط الكامل المُرسل لك من فريق Power To Tech.</p>
        </div>
      </body></html>`,
      403
    );
  }

  if (demo.expires_at && Date.now() > Date.parse(demo.expires_at)) {
    return htmlRes(
      `<html lang="ar" dir="rtl"><body style="font-family:Tahoma,sans-serif;background:#090D1A;color:#F8FAFC;padding:40px;text-align:center">
        <div style="max-width:520px;margin:60px auto;background:#111827;border:1px solid #F59E0B;border-radius:18px;padding:28px">
          <h2 style="color:#FBBF24">⏳ انتهت صلاحية هذا العرض التجريبي</h2>
          <p>للحصول على نسخة محدثة لـ <strong>${esc(demo.business_name)}</strong> تواصل معنا عبر Power To Tech.</p>
          <a href="/" style="color:#38BDF8">العودة لموقع Power To Tech</a>
        </div>
      </body></html>`,
      410
    );
  }

  const problems = Array.isArray(demo.observable_problems) ? demo.observable_problems : ['تأخر الردود على استفسارات العملاء بالليل', 'غياب خطة محتوى مصرية منتظمة وريلز قصيرة'];
  const improvements = Array.isArray(demo.opportunities) ? demo.opportunities : ['تنظيم كتالوج الأسعار بوضوح لرفع معدل إغلاق الطلبات', 'تفعيل مساعد ردود ذكي باللهجة المصرية 24/7 مع تحويل فوري للبشر'];
  const chat = Array.isArray(demo.sample_ai_chat) ? demo.sample_ai_chat : [
    { role: 'customer', text: 'السلام عليكم، ممكن أعرف الأسعار والتوصيل؟' },
    { role: 'ai', text: `أهلاً بحضرتك في ${demo.business_name} (نموذج مساعد ذكي توضيحي من Power To Tech): كل الأسعار الرسمية والتوصيل متاحة فوراً، تحب نساعدك بتأكيد طلبك؟` },
  ];

  const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>عرض تجريبي خاص لـ ${esc(demo.business_name)} — Power To Tech 5.0</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Tahoma, sans-serif; background: #090D1A; color: #F8FAFC; line-height: 1.75; }
    .wrap { max-width: 920px; margin: 0 auto; padding: 26px 18px; }
    .banner { background: rgba(245,158,11,0.12); border: 1px solid #F59E0B; color: #FDE68A; padding: 10px 16px; border-radius: 12px; font-size: 13px; margin-bottom: 18px; }
    .hero { background: linear-gradient(135deg,#0F172A,#0C2545); border: 1px solid #1E293B; border-radius: 22px; padding: 30px; margin-bottom: 20px; }
    .pill { display: inline-block; background: rgba(16,185,129,0.15); border: 1px solid #10B981; color: #6EE7B7; padding: 4px 14px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; margin-bottom: 18px; }
    .card { background: #111827; border: 1px solid #1F2937; border-radius: 16px; padding: 20px; }
    .chat-c { background: #1E293B; padding: 10px 14px; border-radius: 12px; margin-bottom: 8px; }
    .chat-a { background: #064E3B; border: 1px solid #10B981; padding: 10px 14px; border-radius: 12px; margin-bottom: 8px; }
    .price { font-size: 28px; font-weight: 900; color: #38BDF8; }
    .btn { display: inline-block; background: linear-gradient(135deg,#2563EB,#10B981); color: #fff; text-decoration: none; padding: 12px 22px; border-radius: 12px; font-weight: 800; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="banner">⚠️ <strong>تنويه شفاف:</strong> هذه صفحة عرض تجريبي توضيحي خاصة أعدّتها سلمى (EMP-015 — Power To Tech) لغرض العرض المبدئي فقط، ولا تمثل صفة رسمية أو انتحالاً لهوية ${esc(demo.business_name)}. صالح حتى: ${esc(String(demo.expires_at || '').slice(0, 10))}</div>
    <section class="hero">
      <span class="pill">Private Personalized Demo • ${esc(demo.id)}</span>
      <h1 style="margin:12px 0 6px">خطة تسويق وأتمتة مبيعات مخصصة لـ ${esc(demo.business_name)}</h1>
      <p style="color:#CBD5E1;margin:0">المجال: <strong>${esc(demo.industry)}</strong> • المدينة: <strong>${esc(demo.city || 'مصر')}</strong> • أُعدّ بواسطة فريق Power To Tech 5.0</p>
    </section>

    <div class="grid">
      <div class="card">
        <h3 style="color:#FBBF24;margin-top:0">🔍 مشاكل ملحوظة ومبنية على التحليل</h3>
        <ul>${problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
      </div>
      <div class="card">
        <h3 style="color:#34D399;margin-top:0">🚀 تحسينات مقترحة لزيادة المبيعات</h3>
        <ul>${improvements.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
      </div>
    </div>

    <div class="card" style="margin-bottom:18px">
      <h3 style="margin-top:0">✍️ نموذج بوست ترويجي باللهجة المصرية (من نور EMP-009)</h3>
      <div style="background:#0F172A;padding:16px;border-radius:12px;white-space:pre-line">${esc(demo.sample_post_ar || `لو بتدور على أفضل تجربة في ${demo.industry}.. ${demo.business_name} جهزلك اختيارك بجودة مضمونة وسعر واضح 👌\nابعتلنا في الرسايل وهنرد عليك فوراً!`)}</div>
    </div>

    <div class="card" style="margin-bottom:18px">
      <h3 style="margin-top:0">🤖 محاكاة محادثة مساعد المبيعات الذكي (AI Disclosed)</h3>
      ${chat.map((m) => `<div class="${m.role === 'customer' ? 'chat-c' : 'chat-a'}"><strong>${m.role === 'customer' ? 'العميل:' : 'المساعد الذكي:'}</strong> ${esc(m.text)}</div>`).join('')}
    </div>

    <div class="card" style="border-color:#10B981">
      <h3 style="margin-top:0">💼 الباقة المقترحة والعرض التجاري</h3>
      <div class="price">${esc(demo.offer_price_egp || 1999)} ج.م / شهر <span style="font-size:14px;color:#94A3B8">(+ ${esc(demo.setup_fee_egp || 750)} ج.م تأسيس مرة واحدة)</span></div>
      <p style="color:#CBD5E1">شامل المحتوى المصري، التصاميم، الريلز، وأتمتة الردود الرسمية بدون أي مصاريف خفية (ميزانية الإعلانات منفصلة وتُدفع للمنصة مباشرة).</p>
      <a class="btn" href="/">تأكيد الاهتمام وطلب التفعيل من Power To Tech ←</a>
    </div>
  </div>
</body>
</html>`;
  return htmlRes(html, 200);
}
