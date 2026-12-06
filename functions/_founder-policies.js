export const FOUNDER_POLICY_TENANT = 'p2tech';
export const POLICY_RULES = Object.freeze({
  marketing_quality: 'قدّم رسالة واحدة واضحة مرتبطة بقطاع العميل، مع مثال يمكن التحقق منه ودعوة واحدة لخطوة تالية.',
  privacy: 'استخدم بيانات منزوعة الهوية والحد الأدنى من سياق العملاء في المهام الداخلية.',
  egyptian_arabic: 'اكتب بالمصري الواضح. حافظ على أسماء المنتجات والأرقام والروابط كما وردت.',
  simple_interface: 'سمِّ الإجراء الأساسي المطلوب وقلّل حقول الواجهة والاختيارات إلى احتياجات المستخدم.',
  evidence_before_completion: 'اربط الادعاء بإيصال أو ملف أو سجل حقيقي وبيّن اللي اتعمل واللي لسه مستني.',
  spending_limit: 'اقتصر على خيارات التكلفة المجانية المؤكدة. ارفع أي اقتراح يتطلب صرف للمؤسس قبل التنفيذ.',
  incident_recovery: 'قدّم سبب التعطل المثبت، والبديل المجاني المسموح، واختبار الاستعادة القابل للتكرار.',
  customer_priority: 'رتّب طلبات العملاء المؤهلة حسب قرب موعد الرد واكتب خطوة خدمة واضحة لكل حالة.',
});
const workflows = new Set(['all','internal_task','telegram']);
const reference = /^[a-zA-Z0-9_-]{3,80}$/;

export async function recordFounderPolicy(db, body, stamp = new Date().toISOString()) {
  if (!body || !reference.test(body.policy_id || '') || !Object.hasOwn(POLICY_RULES,body.rule_key) ||
    !workflows.has(body.workflow) || !/^(\*|EMP-(00[1-9]|0[12][0-9]|03[0-3]))$/.test(body.employee_id || '') ||
    !Number.isSafeInteger(body.priority) || body.priority < 1 || body.priority > 100 ||
    !Number.isSafeInteger(body.expected_version) || body.expected_version < 0 ||
    typeof body.original_instruction !== 'string' || !body.original_instruction.trim() || body.original_instruction.length > 500 ||
    typeof body.verification_requirement !== 'string' || !body.verification_requirement.trim() || body.verification_requirement.length > 300) {
    return { status:400, code:'invalid_policy' };
  }
  const version=body.expected_version + 1;
  const id='COR-' + crypto.randomUUID();
  const saved=await db.prepare(`INSERT INTO p2tech_founder_policy_versions
    (tenant_id,policy_id,correction_id,rule_key,original_instruction,approved_rule,employee_id,workflow,priority,
     effective_at,version,supersedes_id,verification_requirement,recorded_at)
    SELECT ?,?,?,?,?,?,?,?,?,?,?,prior.correction_id,?,?
    FROM (SELECT 1) one LEFT JOIN p2tech_founder_policy_versions prior
      ON prior.tenant_id=? AND prior.policy_id=? AND prior.version=?
    WHERE COALESCE(prior.version,0)=?
      AND (prior.version IS NULL OR (prior.employee_id=? AND prior.workflow=? AND prior.rule_key=?))
    ON CONFLICT(tenant_id,policy_id,version) DO NOTHING RETURNING correction_id,version,supersedes_id`)
    .bind(FOUNDER_POLICY_TENANT,body.policy_id,id,body.rule_key,body.original_instruction.trim(),POLICY_RULES[body.rule_key],
      body.employee_id,body.workflow,body.priority,stamp,version,body.verification_requirement.trim(),stamp,
      FOUNDER_POLICY_TENANT,body.policy_id,body.expected_version,body.expected_version,body.employee_id,body.workflow,body.rule_key).first();
  return saved ? {status:201, policy:saved} : {status:409,code:'policy_version_or_scope_conflict'};
}

export async function applicableFounderPolicies(db, employee, workflow, stamp = new Date().toISOString()) {
  if (!db) return [];
  const { results } = await db.prepare(`SELECT policy_id,correction_id,rule_key,approved_rule,priority,version
    FROM p2tech_founder_policy_versions p
    WHERE tenant_id=? AND employee_id IN (?, '*') AND workflow IN (?, 'all') AND effective_at<=?
      AND version=(SELECT MAX(version) FROM p2tech_founder_policy_versions v
        WHERE v.tenant_id=p.tenant_id AND v.policy_id=p.policy_id AND v.effective_at<=?)
    ORDER BY priority DESC,policy_id LIMIT 16`).bind(FOUNDER_POLICY_TENANT,employee,workflow,stamp,stamp).all();
  return results.filter(row => Object.hasOwn(POLICY_RULES,row.rule_key) && row.approved_rule === POLICY_RULES[row.rule_key]);
}
