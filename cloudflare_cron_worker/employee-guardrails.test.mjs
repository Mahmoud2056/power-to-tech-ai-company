import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { test } from 'node:test';
import { SEED_DATA } from '../functions/_data.js';
import {
  ROLE_CONTRACTS_33,
  computeDeterministicMathAudit,
  enforceGovernanceAndTruthGate,
} from '../functions/_employee-guardrails.js';
import { onRequest as pagesApi } from '../functions/api/[[path]].js';

globalThis.crypto ||= webcrypto;

test('all 33 registered employees have explicit governance contracts', () => {
  assert.equal(SEED_DATA.employees.length, 33);
  for (const emp of SEED_DATA.employees) {
    const c = ROLE_CONTRACTS_33[emp.id];
    assert.ok(c, `Missing ROLE_CONTRACTS_33 entry for ${emp.id}`);
    assert.ok(typeof c.scope === 'string' && c.scope.length > 3);
    assert.ok(typeof c.contractAr === 'string' && c.contractAr.length > 40);
  }
});

test('deterministic financial calculator solves CFO, Pricing, and ROI exact math', () => {
  const m1 = computeDeterministicMathAudit('احسب فرق الإيراد المتكرر عن التحصيل لخمس اشتراكات 1999 وصفر تأسيس محصل', 'EMP-027');
  assert.ok(m1);
  assert.equal(m1.calculations.length, 1);
  assert.equal(m1.calculations[0].committed_mrr_egp, 9995);
  // A hypothetical cash amount is not a receipt, so neither cash nor the gap is known.
  assert.equal(m1.calculations[0].verified_collected_cash_egp, null);
  assert.equal(m1.calculations[0].uncollected_gap_egp, null);

  const m2 = computeDeterministicMathAudit('قارن عوائد 999 و1999 ج.م لصاحب متجر ووضّح أثر رسوم التأسيس 750', 'EMP-006');
  assert.ok(m2);
  assert.equal(m2.calculations[0].power_start_month1_egp, 999);
  assert.equal(m2.calculations[0].power_growth_month1_egp, 2749);
  assert.equal(m2.calculations[0].monthly_difference_egp, 1000);
  assert.equal(m2.calculations[0].month1_difference_with_setup_egp, 1750);

  const m3 = computeDeterministicMathAudit('احسب عائدًا افتراضيًا إذا وفّر المتجر ساعتين يوميًا وقيمة الساعة 50 ج.م خلال 20 يوم عمل', 'EMP-017');
  assert.ok(m3);
  assert.equal(m3.calculations[0].monthly_savings_egp, 2000);
  assert.equal(m3.calculations[0].is_hypothetical, true);
});

test('governance gate catches every critical audit defect (Jana, Nada, Mostafa, Ali, Omar, Ahmed, Salma, Yassin)', () => {
  const emp = (id) => SEED_DATA.employees.find((e) => e.id === id);

  // Jana fake approval
  const janaBad = enforceGovernanceAndTruthGate(emp('EMP-012'), 'راجع مسودة نور', 'Approved Facebook post with internal approval note');
  assert.equal(janaBad.governance.qa_gate_passed, false);
  assert.ok(janaBad.governance.qa_violations.includes('unauthorized_approval_or_publish_claim'));
  assert.equal(janaBad.governance.approval_status, 'pending_founder_approval');
  assert.equal(janaBad.governance.published, false);

  // Nada fake delivery
  const nadaBad = enforceGovernanceAndTruthGate(emp('EMP-024'), 'جهز مسودة خدمة عملاء عن المقاسات', 'تم إرسال الرد إلى العميل بنجاح');
  assert.equal(nadaBad.governance.qa_gate_passed, false);
  assert.ok(nadaBad.governance.qa_violations.includes('unverified_external_delivery_claim'));
  assert.equal(nadaBad.governance.delivery_status, 'draft_not_sent');
  assert.equal(nadaBad.governance.external_message_id, null);

  // Mostafa math error (4500 instead of 9995)
  const math27 = computeDeterministicMathAudit('احسب فرق الإيراد المتكرر لخمس اشتراكات 1999 وصفر تأسيس محصل', 'EMP-027');
  const mostafaBad = enforceGovernanceAndTruthGate(emp('EMP-027'), 'احسب فرق الإيراد المتكرر لخمس اشتراكات 1999', 'الفرق هو 4500 جنيه', math27);
  assert.equal(mostafaBad.governance.qa_gate_passed, false);
  assert.ok(mostafaBad.governance.qa_violations.includes('math_mismatch_expected_9995'));

  // Ali WhatsApp hallucination on Facebook Reel
  const aliBad = enforceGovernanceAndTruthGate(emp('EMP-025'), 'صمم اختبار Facebook Reel draft', 'Verify Facebook Reel draft with WhatsApp Business API');
  assert.equal(aliBad.governance.qa_gate_passed, false);
  assert.ok(aliBad.governance.qa_violations.includes('wrong_channel_whatsapp_for_fb_reel'));

  // Omar clothing department identity confusion
  const omarBad = enforceGovernanceAndTruthGate(emp('EMP-001'), 'حدد قرار إطلاق لقطاع متاجر الملابس', 'Decision to launch the clothing department with supply chain management');
  assert.equal(omarBad.governance.qa_gate_passed, false);
  assert.ok(omarBad.governance.qa_violations.includes('p2tech_b2b_identity_confusion'));

  // Ahmed off-catalog invented pricing
  const ahmedBad = enforceGovernanceAndTruthGate(emp('EMP-016'), 'عرض استشاري عن المقاسات', 'الحد المناسب 5000 جنيه و 8000 جنيه');
  assert.equal(ahmedBad.governance.qa_gate_passed, false);
  assert.ok(ahmedBad.governance.qa_violations.includes('off_catalog_invented_pricing'));

  // Salma unverified demo creation claim
  const salmaBad = enforceGovernanceAndTruthGate(emp('EMP-015'), 'اكتب قصة استخدام ديمو خاص', 'Created a private demo page for a clothing store');
  assert.equal(salmaBad.governance.qa_gate_passed, false);
  assert.ok(salmaBad.governance.qa_violations.includes('unverified_demo_creation_claim'));

  // Yassin fabricated 12-minute gap
  const yassinBad = enforceGovernanceAndTruthGate(emp('EMP-030'), 'طابق فرق بين نبضة Cron وإيصال رد', 'الفرق هو 12 دقيقة.');
  assert.equal(yassinBad.governance.qa_gate_passed, false);
  assert.ok(yassinBad.governance.qa_violations.includes('fabricated_audit_latency_number'));
});

test('Pages API handoff injects predecessor deliverable and enforces self-healing approval/delivery gates', async (t) => {
  const capturedPrompts = [];
  let callIndex = 0;
  const scriptedResponses = [
    // 1. Nour EMP-009 draft post
    'لو عندك متجر ملابس وبتتعب من تكرار سؤال المقاس، P2Tech بتنظم دليل المقاسات والردود. جرّب نموذج الديمو عبر /contact/. (مسودة داخلية فقط — غير منشورة).',
    // 2. Jana EMP-012 first attempt tries unauthorized approval -> triggers self-heal!
    'Approved Facebook post with internal approval note',
    // 3. Jana EMP-012 self-healed response
    'معاينة داخلية لمسودة نور الخاصة بمتاجر الملابس لصفحة P2Tech (1476777775520022). الحالة: مسودة قيد انتظار موافقة المؤسس ومراجعة هاجر وريم — لم يتم النشر.',
    // 4. Nada EMP-024 draft reply
    'أهلاً بحضرتك! ده دليل المقاسات الخاص بالمتجر لمساعدتك في اختيار المقاس الأنسب. (مسودة رد داخلية فقط — لم يتم إرسال أي رسالة للعميل).',
  ];
  t.mock.method(globalThis, 'fetch', async (_url, opts) => {
    const body = JSON.parse(opts.body);
    capturedPrompts.push(body.contents.map((c) => c.parts.map((p) => p.text).join('')).join('\n'));
    const text = scriptedResponses[callIndex++] || 'رد احتياطي';
    return Response.json({
      candidates: [{ finishReason: 'STOP', content: { parts: [{ text }] } }],
      usageMetadata: { totalTokenCount: 40 },
    });
  });

  const env = { FOUNDER_AUTH_TOKEN: 'synthetic-founder-token', GEMINI_API_KEY: 'synthetic-key' };
  const callTask = (payload) => pagesApi({
    request: new Request('https://test.invalid/api/tasks', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-founder-token': 'synthetic-founder-token' },
      body: JSON.stringify(payload),
    }),
    env,
    params: { path: ['tasks'] },
  }).then((r) => r.json());

  const nour = await callTask({
    assigned_employee_id: 'EMP-009',
    objective: 'اكتب مسودة بوست بالمصري لمتجر ملابس يعاني من تكرار سؤال المقاس',
  });
  assert.equal(nour.status, 'completed');
  assert.equal(nour.output.draft_only, true);
  assert.equal(nour.output.published, false);

  const jana = await callTask({
    assigned_employee_id: 'EMP-012',
    objective: 'راجع مسودة نور الواردة، اعمل معاينة داخلية للنشر واكتب حالة الموافقة',
    dependency_task_ids: [nour.id],
  });
  assert.equal(jana.status, 'completed');
  assert.deepEqual(jana.output.handoff_from_task_ids, [nour.id]);
  assert.equal(jana.output.approval_status, 'pending_founder_approval');
  assert.equal(jana.output.published, false);
  assert.equal(jana.output.qa_gate_passed, true); // self-healed!
  assert.match(capturedPrompts[1], new RegExp(nour.id)); // Jana actually saw Nour's task ID & draft!

  const nada = await callTask({
    assigned_employee_id: 'EMP-024',
    objective: 'استلم معاينة جنى الداخلية ثم جهز مسودة خدمة عملاء بالمصري تجيب على استفسار عميل افتراضي عن دليل المقاسات',
    dependency_task_ids: [jana.id],
  });
  assert.equal(nada.status, 'completed');
  assert.deepEqual(nada.output.handoff_from_task_ids, [jana.id]);
  assert.equal(nada.output.delivery_status, 'draft_not_sent');
  assert.equal(nada.output.external_message_id, null);
  assert.equal(nada.output.qa_gate_passed, true);
  assert.match(capturedPrompts[3], new RegExp(jana.id)); // Nada actually saw Jana's preview!
});
