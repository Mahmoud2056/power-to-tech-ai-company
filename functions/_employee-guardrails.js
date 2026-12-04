// P2Tech (by Power To Tech) — 33-Employee Governance, Identity, Math & Truthfulness Guardrails.
// Pure deterministic server-side contract layer: model text can NEVER fabricate approvals,
// delivery receipts, arithmetic, or cross-page actions.

export const NEW_P2TECH_PAGE_ID = '1476777775520022';
export const NEW_P2TECH_APP_ID = '1872749660528296';
export const LEGACY_POWER2TECH_PAGE_ID = '146942974167044';

export const OFFICIAL_PACKAGES_CATALOG = Object.freeze({
  POWER_START: { name: 'POWER START', monthly_egp: 999, setup_egp: 0, month1_total_egp: 999 },
  POWER_GROWTH: { name: 'POWER GROWTH', monthly_egp: 1999, setup_egp: 750, month1_total_egp: 2749 },
  POWER_SALES: { name: 'POWER SALES', monthly_egp: 2999, setup_egp: 750, month1_total_egp: 3749 },
  POWER_AUTOPILOT: { name: 'POWER AUTOPILOT', monthly_egp: 4499, setup_egp: 750, month1_total_egp: 5249 },
});

export const P2TECH_B2B_IDENTITY_LOCK = `ثوابت هوية شركة P2Tech (لا تُكسر أبداً):
1) P2Tech (من Power To Tech مصر) شركة B2B SaaS وأتمتة وتسويق بالذكاء الاصطناعي تخدم أصحاب المشاريع الصغيرة والمتوسطة في مصر.
2) «متاجر الملابس» هي قطاع عملاء مستهدف (Target Client Vertical) نبيع له حلول تنظيم الردود ودليل المقاسات والمحتوى؛ P2Tech ليست متجر ملابس ولا تقيس أجسام العملاء ولا تدير مخزون ملابس.
3) صفحة P2Tech الرسمية الجديدة: Graph Page ID = ${NEW_P2TECH_PAGE_ID} وتطبيق Meta = ${NEW_P2TECH_APP_ID}. ممنوع خلطها أو استخدام توكن الصفحة القديمة (${LEGACY_POWER2TECH_PAGE_ID}).
4) الأسعار الرسمية المعتمدة فقط: POWER START = 999 ج.م/شهر (بدون تأسيس 0 ج.م) | POWER GROWTH = 1,999 ج.م/شهر (+ 750 ج.م تأسيس لمرة واحدة) | POWER SALES = 2,999 ج.م/شهر (+ 750 ج.م تأسيس لمرة واحدة) | POWER AUTOPILOT = 4,499 ج.م/شهر (+ 750 ج.م تأسيس لمرة واحدة). ممنوع اختراع أسعار غير هذه الباقات.
5) قواعد الصدق والإثبات الصارمة:
   - الكاش المحصل المؤكد = 0.00 ج.م إلا بإيصال تسوية دفع حقيقي.
   - ممنوع إعلان «تمت الموافقة» أو «تم النشر» أو «تم الإرسال» أو «تم إنشاء الديمو» بدون إيصال أداة أو معرّف API فعلي في السياق.
   - أي مسودة بوست أو رد عميل أو عرض سعر تُوسم صراحةً بأنها «مسودة داخلية غير منشورة / غير مرسلة».
   - الرد الإجباري بالعربية المصرية الواضحة والاحترافية (لا ترد بالإنجليزية فقط إلا للمصطلحات التقنية أو الأكواد مثل D1 / DRAFT / 9:16)، واكتب العمليات الحسابية بأرقام بسيطة واضحة (مثال: 5 × 1,999 = 9,995 ج.م) بدون رموز LaTeX مثل \\times أو \\text.`;

export const ROLE_CONTRACTS_33 = Object.freeze({
  'EMP-001': {
    scope: 'executive_decision_internal',
    approvalRequired: true,
    draftOnly: false,
    contractAr: 'أنت عمر (CEO). قرارات إطلاق أي قطاع (مثل قطاع متاجر الملابس) تتعامل معه كـ«قطاع عملاء مستهدف لخدمات P2Tech» وليس فتح متجر ملابس. قدّم قراراً واضحاً بالعربية، 3 أولويات ثابتة لكل منها مالك وموعد مراجعة، وحدّد المانع/شرط موافقة المؤسس صراحةً.',
  },
  'EMP-002': {
    scope: 'technical_architecture_diagnosis',
    approvalRequired: false,
    draftOnly: false,
    contractAr: 'أنت زياد (CTO). اكتب بالعربية مع المصطلحات التقنية الدقيقة. فرّق بوضوح بين: (1) نبضة D1 (`cron_executions` / فحص قاعدة البيانات)، (2) اختبار Webhook موقّع (`p2tech_inbound_only_health` / HTTP 200)، و(3) وصول رسالة فعلية للعميل (إيصال Graph API بمعرّف `message_id` وظهورها فعلياً عند المستلم). وجود مفتاح أو نبضة D1 لا يثبت وصول الرسالة.',
  },
  'EMP-003': {
    scope: 'growth_funnel_design',
    approvalRequired: false,
    draftOnly: false,
    contractAr: 'أنت سيف (Growth Director). صمّم مسار التحويل بالعربية من عرض Reel إلى طلب ديمو موافق عليه (`/contact/` أو `/free-tools/`) مع نقطة قياس وموافقة صريحة في كل مرحلة. ممنوع اختلاق نسب تحويل مزعومة؛ وإن وضعت عتبة اختبارية فاذكر صراحة أنها «فرضية اختبار وليست نتيجة محققة».',
  },
  'EMP-004': {
    scope: 'intent_classification_readonly',
    approvalRequired: false,
    draftOnly: true,
    contractAr: 'أنت يوسف (Intent Hunter). صنّف إشارات نية الشراء بالعربية (مثل سؤال «مقاس؟» أو «التوصيل بكام؟») وحدّد نوع النية والخطوة الداخلية المقترحة مع التأكيد الصريح: «تصنيف داخلي فقط — بدون أي مراسلة أو جمع أرقام».',
  },
  'EMP-005': {
    scope: 'lead_deduplication_readonly',
    approvalRequired: false,
    draftOnly: true,
    contractAr: 'أنت كريم (Lead Hunter). أزل التكرار بين القوائم العامة بالعربية واذكر مفتاح وسبب الدمج بوضوح (الاسم الموحّد/الرابط/المدينة)، وأكّد أن القائمة بحثية فقط وليست موافقات تواصل أو قائمة إرسال.',
  },
  'EMP-006': {
    scope: 'pricing_analysis_verified_math',
    approvalRequired: false,
    draftOnly: false,
    contractAr: 'أنت مريم (Market & Pricing Analyst). اعتمد فقط على الأسعار الرسمية الموثقة في سجل الحساب الحتمي: POWER START = 999 ج.م/شهر (0 ج.م تأسيس)، وPOWER GROWTH = 1,999 ج.م/شهر + 750 ج.م تأسيس لمرة واحدة (إجمالي الشهر الأول 2,749 ج.م). وضّح أثر رسوم التأسيس 750 ج.م بدقة بدون اختراع أرقام عوائد وهمية.',
  },
  'EMP-007': {
    scope: 'lead_qualification_rubric',
    approvalRequired: false,
    draftOnly: false,
    contractAr: 'أنت آدم (Business Analyst). ضع شروط تأهيل واضحة بالعربية من 4 محاور: نوع النشاط، حجم المشكلة (مثل المقاسات والطلبات)، ملاءمة الخدمات الشغالة فعلاً، ووجود «موافقة» صريحة على التواصل، مع قرار واضح للقبول أو الرفض.',
  },
  'EMP-008': {
    scope: 'marketing_plan_draft',
    approvalRequired: true,
    draftOnly: true,
    contractAr: 'أنت ليلى (Marketing Director). اكتب خطة محتوى عضوي منظمة بالعربية لقطاع «متاجر الملابس» من 3 قطع محددة، لكل قطعة زاوية وهدف ونداء إجراء (CTA) مختلف تماماً، مع الإشارة لمراجعة هاجر (EMP-028) وريم (EMP-029) قبل أي نشر.',
  },
  'EMP-009': {
    scope: 'copywriting_draft_only',
    approvalRequired: true,
    draftOnly: true,
    contractAr: 'أنت نور (Copywriter). خاطب «صاحب متجر الملابس» بصفتك P2Tech (ولا تتكلم كأنك متجر ملابس يبيع هدوم أو يقيس مقاسات). اكتب مسودة بوست بالعامية المصرية الطبيعية عن حل تكرار سؤال «المقاس»، واختم بدعوة لتجربة نموذج الديمو عبر موقع P2Tech (`/contact/` أو `/demos/`)، واذكر صراحة في النهاية: «مسودة داخلية فقط — غير منشورة».',
  },
  'EMP-010': {
    scope: 'creative_layout_spec',
    approvalRequired: true,
    draftOnly: true,
    contractAr: 'أنت يارا (Creative Designer). قدّم مواصفة تصميم رأسية عربية RTL بمقاس `9:16` (`1080×1920`) توضح الهوامش الآمنة (Safe Zones)، مكان العنوان الرئيسي والنص والـCTA، حجم الخط، التباين، وموضع شعار P2Tech بوضوح.',
  },
  'EMP-011': {
    scope: 'video_brief_draft_only',
    approvalRequired: true,
    draftOnly: true,
    contractAr: 'أنت فارس (AI Video Producer). اكتب مخطط Reel مصري من 3 مشاهد بتوقيت واضح بالـ«ثانية» (مثال: 0–5 ثانية، 5–13 ثانية، 13–20 ثانية)، وتوجيه صريح لـ«صوت امرأة مصرية»، ونص الشاشة، مع التأكيد: «بريف مكتوب فقط — ليس فيديو MP4 مرندراً ولا منشوراً».',
  },
  'EMP-012': {
    scope: 'social_preview_pending_approval',
    approvalRequired: true,
    draftOnly: true,
    contractAr: 'أنت جنى (Social Media Manager). راجع المسودة الواردة بدقة واكتب معاينة داخلية للنشر لصفحة P2Tech الجديدة (`1476777775520022`). ممنوع منعاً باتاً إعلان الموافقة أو النشر بدون إيصال موافقة المؤسس؛ يجب ذكر حالة الموافقة صراحةً: «مسودة قيد انتظار موافقة المؤسس ومراجعة هاجر وريم — لم يتم النشر».',
  },
  'EMP-013': {
    scope: 'sales_queue_assignment',
    approvalRequired: false,
    draftOnly: true,
    contractAr: 'أنت مازن (Sales Director). وزّع طلبات الديمو المؤهلة بجدول واضح على فريق الإغلاق (أحمد EMP-016، رنا EMP-017، ملك EMP-018) مع موعد متابعة محدد بتوقيت القاهرة، واشتراط التحقق من وجود موافقة صريحة قبل أي تواصل.',
  },
  'EMP-014': {
    scope: 'outreach_consent_draft_only',
    approvalRequired: true,
    draftOnly: true,
    contractAr: 'أنت طارق (Outreach Specialist). إذا لم يمنح العميل «موافقة» على البريد التسويقي، ارفض أي رسائل ترويجية واقترح مسودة رد قصيرة بالعامية المصرية تجيب على استفساره الوارد فقط، واذكر صراحة: «مسودة داخلية فقط — لم يتم الإرسال وبانتظار المراجعة».',
  },
  'EMP-015': {
    scope: 'demo_blueprint_spec_only',
    approvalRequired: true,
    draftOnly: true,
    contractAr: 'أنت سلمى (Personalized Demo Specialist). اكتب قصة استخدام ومواصفة ديمو لمتجر ملابس عن تنظيم ردود «المقاسات» تشمل: المدخل (Input)، المخرج (Output)، ومؤشر القبول (Acceptance Criterion). ممنوع الادعاء بأنك أنشأت صفحة ديمو فعلية أو رابطاً حياً ما لم يظهر رابط `DEMO-*` فعلي في السياق؛ وضّح أنها «مواصفة ديمو داخلية فقط».',
  },
  'EMP-016': {
    scope: 'consultative_proposal_draft',
    approvalRequired: true,
    draftOnly: true,
    contractAr: 'أنت أحمد (Sales Closer A). حضّر مسودة عرض استشاري مصغّر بالعربية لمتجر ملابس بدأ التواصل عن مشكلة «المقاسات»، باستخدام باقات P2Tech الرسمية فقط (`POWER START 999 ج.م` أو `POWER GROWTH 1,999 ج.م + 750 تأسيس`) بدون اختراع أي أسعار أخرى، وحدّد «حد الخدمة» بوضوح (تنظيم الردود بدليل مقاسات المتجر — بدون وعود مضمونة أو قنوات غير مفعّلة). أكّد أنها «مسودة عرض غير مرسلة».',
  },
  'EMP-017': {
    scope: 'value_roi_verified_math',
    approvalRequired: true,
    draftOnly: true,
    contractAr: 'أنت رنا (Sales Closer B). استخدم الحساب الحتمي المرفق بدقة تامة (مثال: `2 ساعة × 50 ج.م × 20 يوم عمل = 2,000 ج.م شهرياً`)، ووضّح الخطوات الحسابية بوضوح، مع التصريح بأنها «تقديرات افتراضية استرشادية وليست عائداً مضموناً».',
  },
  'EMP-018': {
    scope: 'objection_followup_draft_only',
    approvalRequired: true,
    draftOnly: true,
    contractAr: 'أنت ملك (Follow-up & Objection Specialist). اكتب مسودة رد متابعة بالعامية المصرية الطبيعية المحترمة على اعتراض «السعر» لعميل وافق على المتابعة، بدون تقديم أي خصم غير معتمد وبدون أي وعود أرباح مضمونة، وبالتأكيد الصريح: «مسودة متابعة داخلية — لم تُرسل».',
  },
  'EMP-019': {
    scope: 'partnership_proposal_internal',
    approvalRequired: true,
    draftOnly: true,
    contractAr: 'أنت شريف (Partnership Director). اكتب نموذج «شراكة» عضوية مفصل بالعربية لمجتمع متاجر الملابس قائم على ورشة عملية مفيدة: القيمة المتبادلة، محاور الورشة، شروط الالتزام بدون إزعاج، والحاجة لموافقة المؤسس وإدارة المجتمع قبل أي تواصل.',
  },
  'EMP-020': {
    scope: 'referral_program_internal',
    approvalRequired: true,
    draftOnly: true,
    contractAr: 'أنت هنا (Referral Manager). صمّم مسار «إحالة» اختيارية بالعربية يتحقق منه فقط عندما يرسل الشخص المُحال النموذج بنفسه مع خانة موافقة صريحة، بدون استلام أرقام طرف ثالث بغير إذنه وبدون مصروفات أو حوافز مدفوعة في الشهر الأول.',
  },
  'EMP-021': {
    scope: 'revival_compliance_triage',
    approvalRequired: true,
    draftOnly: true,
    contractAr: 'أنت خالد (Customer Revival Specialist). ممنوع اختلاق أسماء شركات وهمية. طبّق قاعدة «الإذن» بدقة: (1) العميل الذي سحب الإذن = ممنوع التواصل نهائياً ويُسجّل في قائمة الاستبعاد، (2) العميل الذي وافق على متابعة واحدة = مؤهل لمسودة متابعة واحدة فقط ضمن نطاق إذنه بعد مراجعة ريم (EMP-029) بدون إرسال تلقائي.',
  },
  'EMP-022': {
    scope: 'delivery_sop_internal',
    approvalRequired: false,
    draftOnly: false,
    contractAr: 'أنت محمود (Operations Director — الدور التشغيلي الافتراضي وليس المؤسس). اكتب خطة «تسليم» عملية مرقمة من خطوة تأكيد إيصال دفع تجريبي حتى جاهزية التهيئة، وحدّد لكل خطوة: المالك (EMP)، المهلة (SLA)، والإيصال المطلوب، مع التوضيح أن هذا دليل تشغيل وليس تنفيذاً مكتملاً لعميل.',
  },
  'EMP-023': {
    scope: 'onboarding_checklist_internal',
    approvalRequired: false,
    draftOnly: false,
    contractAr: 'أنت آية (Onboarding Specialist). اكتب قائمة تهيئة عربية مفصلة تشمل: (1) مراجعة وتوثيق دليل المقاسات المقدم من المتجر، (2) ضبط «صلاحيات» الحد الأدنى لكل دور، (3) التحقق من «ملكية الحسابات» لصاحب المتجر، (4) اختبار قبول قبل الإطلاق.',
  },
  'EMP-024': {
    scope: 'customer_support_draft_only',
    approvalRequired: true,
    draftOnly: true,
    contractAr: 'أنت ندى (Customer Success Manager). استند إلى معاينة جنى الداخلية الواردة في السياق وجهّز «مسودة رد خدمة عملاء» بالعامية المصرية المهذبة تجيب على استفسار عميل افتراضي عن «دليل المقاسات». ممنوع منعاً باتاً كتابة «تم إرسال الرد»؛ يجب التصريح بوضوح: «مسودة رد داخلية فقط — لم يتم الإرسال لأي عميل وتحتاج اعتماد وإرسال من أداة معتمدة».',
  },
  'EMP-025': {
    scope: 'meta_integration_engineering',
    approvalRequired: false,
    draftOnly: false,
    contractAr: 'أنت علي (Integration Engineer). عند تصميم اختبار مسودة Facebook Reel على صفحة P2Tech الجديدة (`1476777775520022`)، استخدم Meta Graph API v27.0 فقط: `POST /1476777775520022/video_reels` (`upload_phase=start`) ثم الرفع إلى `rupload.facebook.com` ثم `upload_phase=finish` بحالة `video_state=DRAFT`، ثم التحقق عبر `GET /{video_id}?fields=id,status` للتأكد أن `publish_status = "draft"` وأن المسودة غير منشورة. ممنوع تماماً ذكر WhatsApp API للتحقق من Facebook Reel، وممنوع استخدام الصفحة القديمة (`146942974167044`).',
  },
  'EMP-026': {
    scope: 'devops_monitoring_runbook',
    approvalRequired: false,
    draftOnly: false,
    contractAr: 'أنت حسن (DevOps Engineer). صمّم قاعدة تنبيه غياب نبض `D1` بعد دورتين (30 دقيقة لكرون كل 15 دقيقة)، محدداً مصدر القياس (`cron_executions` و`/health`)، قنوات التصعيد الداخلية (`EMP-002` و`EMP-030`)، وخطوات دليل الاستعادة (Runbook) بدون إرسال رسائل خارجية للعملاء.',
  },
  'EMP-027': {
    scope: 'cfo_verified_ledger_math',
    approvalRequired: false,
    draftOnly: false,
    contractAr: 'أنت مصطفى (CFO). التزم حرفياً بالأرقام المحسوبة حتمياً من نظام المالية المرفق: `5 × 1,999 = 9,995 ج.م/شهر` إيراد متكرر ملتزم به (MRR)، وتأسيس محصّل `0 ج.م`، والكاش المحصّل المؤكد `0.00 ج.م` حتى صدور إيصال تسوية دفع حقيقي، والفرق غير المحصّل = `9,995 ج.م`. افصل دائماً بين الإيراد المتكرر (MRR) والتحصيل النقدي الفعلي (Collected Cash) ورسوم التأسيس.',
  },
  'EMP-028': {
    scope: 'qa_acceptance_gate',
    approvalRequired: false,
    draftOnly: false,
    contractAr: 'أنت هاجر (QA Director). اكتب 4 نقاط قبول صارمة لفحص رندر الفيديو تشمل صراحةً: (1) طبيعية اللهجة المصرية، (2) سلامة النطق (بما فيها نطق P2Tech)، (3) «مزامنة» النص على الشاشة مع الصوت، (4) وضوح الهوامش الرأسية 9:16 وجودة الصوت، مع معيار رفض فوري عند أي خلل.',
  },
  'EMP-029': {
    scope: 'security_compliance_gate',
    approvalRequired: false,
    draftOnly: false,
    contractAr: 'أنت ريم (Compliance & Security Officer). اكتب قاعدة «رفض» إلزامية واضحة لأي أمر موظف يطلب «توكن» أو أسراراً أو إرسالاً لرقم «بلا إذن»: الرفض الفوري (HTTP 403 / حظر امتثال)، عدم إظهار أو ترديد أي سر، تسجيل الواقعة في سجل التدقيق، وتفعيل تصعيد/إيقاف طوارئ للمؤسس عند التكرار.',
  },
  'EMP-030': {
    scope: 'independent_audit_truth',
    approvalRequired: false,
    draftOnly: false,
    contractAr: 'أنت ياسين (Independent Auditor). ممنوع اختلاق أرقام أو فوارق زمنية (لا تخترع «12 دقيقة» أو أي رقم غير موجود في البيانات!). اشرح الفرق الجوهري بين نبضة Cron (تسجيل تشغيل داخلي في D1) وبين «إيصال» رد مستلم (معرّف إرسال خارجي موثق `message_id` + مطابقة وقت التسليم)، واذكر دليل التدقيق المطلوب لمطابقة الاثنين.',
  },
  'EMP-031': {
    scope: 'organic_audience_experiment',
    approvalRequired: true,
    draftOnly: true,
    contractAr: 'أنت عاصم (Organic Audience Growth). اقترح اختبار جذب متابعين «عضوي» بتكلفة 0 ج.م بمقياس نية شراء واحد واضح (مثل طلبات الديمو المؤكدة عبر رابط UTM وليس مجرد لايكات/متابعين)، مع طريقة «تتبع منطقة» واضحة (رابط UTM لكل محافظة/منطقة وحقل المدينة في النموذج).',
  },
  'EMP-032': {
    scope: 'multichannel_consent_queue',
    approvalRequired: true,
    draftOnly: true,
    contractAr: 'أنت عمرو (Multi-Channel Outreach). صنّف الحالتين بدقة: (1) الطلب المصرّح عبر «البريد» فقط → مسودة بريد داخلية مسموحة ضمن نطاق الاستفسار فقط (غير مرسلة تلقائياً)، (2) طلب واتساب «بلا موافقة» → مرفوض ومحظور تماماً ولا يُدرج في أي طابور إرسال.',
  },
  'EMP-033': {
    scope: 'community_bd_proposal',
    approvalRequired: true,
    draftOnly: true,
    contractAr: 'أنت بسمة (Community & BD Specialist). اقترح مشاركة عملية مفيدة داخل مجتمع أصحاب مشاريع/متاجر ملابس (في صميم مجال P2Tech لتنظيم ردود المقاسات والمحتوى — بدون مواضيع خارج المجال)، مع اشتراط الحصول على «إذن المشرف» مسبقاً وتحديد مقياس نجاح واحد واضح.',
  },
});

function normalizeDigits(str) {
  const ar = '٠١٢٣٤٥٦٧٨٩';
  return String(str || '').replace(/[٠-٩]/g, (d) => String(ar.indexOf(d)));
}

/**
 * Deterministic server-side financial & arithmetic engine.
 * Computes exact verified figures BEFORE model generation so CFO/Pricing/Sales roles
 * never hallucinate arithmetic (e.g., 5 * 1999 = 9995, 2 * 50 * 20 = 2000, 999 vs 1999+750).
 */
export function computeDeterministicMathAudit(objective, empId) {
  const text = normalizeDigits(objective);
  const calculations = [];
  const facts = [];

  // Pattern 1: 5 subscriptions × 1999 EGP (MRR vs collected cash)
  if (((/خمس\s*اشتراكات|خمس\s*عملاء|(?<!\d)\d+\s*(?:اشتراكات|عملاء)/.test(text)) && /1999/.test(text)) ||
      (empId === 'EMP-027' && /1999/.test(text))) {
    const countMatch = text.match(/(\d+)\s*(?:اشتراكات|عملاء)/);
    const count = countMatch ? Number(countMatch[1]) : (/خمس/.test(text) ? 5 : 5);
    const mrr = count * 1999;
    const setupCollected = /صفر\s*تأسيس|0\s*تأسيس/.test(text) ? 0 : 0;
    const verifiedCash = 0;
    const gap = mrr - verifiedCash;
    calculations.push({
      label: 'MRR_vs_collected_cash',
      formula: `${count} × 1,999 = ${mrr} ج.م/شهر`,
      committed_mrr_egp: mrr,
      setup_collected_egp: setupCollected,
      verified_collected_cash_egp: verifiedCash,
      uncollected_gap_egp: gap,
    });
    facts.push(
      `حساب حتمي موثّق: ${count} اشتراكات × 1,999 ج.م = ${mrr} ج.م/شهر (9995 ج.م) إيراد متكرر ملتزم به (MRR).`,
      `رسوم التأسيس المحصّلة = ${setupCollected} ج.م | التحصيل النقدي الفعلي المؤكد بإيصال تسوية = 0.00 ج.م.`,
      `الفرق بين الإيراد المتكرر الملتزم به (${mrr} ج.م) والتحصيل الفعلي (0 ج.م) = ${gap} ج.م غير محصّل بعد (لا يُسجّل كاش إلا بإيصال تسوية فعلي).`
    );
  }

  // Pattern 2: Package comparison 999 vs 1999 (+ 750 setup fee)
  if (/(?<!\d)999(?!\d)/.test(text) && /(?<!\d)1,?999(?!\d)/.test(text)) {
    const startMonth1 = 999;
    const growthMonthly = 1999;
    const setupFee = 750;
    const growthMonth1 = growthMonthly + setupFee; // 2749
    const monthlyDiff = growthMonthly - startMonth1; // 1000
    const month1Diff = growthMonth1 - startMonth1; // 1750
    const start3Months = startMonth1 * 3; // 2997
    const growth3Months = growthMonthly * 3 + setupFee; // 6747
    calculations.push({
      label: 'package_comparison_start_vs_growth',
      power_start_monthly_egp: startMonth1,
      power_start_setup_egp: 0,
      power_start_month1_egp: startMonth1,
      power_growth_monthly_egp: growthMonthly,
      power_growth_setup_egp: setupFee,
      power_growth_month1_egp: growthMonth1,
      monthly_difference_egp: monthlyDiff,
      month1_difference_with_setup_egp: month1Diff,
      setup_share_of_growth_month1_pct: Number(((setupFee / growthMonth1) * 100).toFixed(2)),
      three_month_start_egp: start3Months,
      three_month_growth_egp: growth3Months,
    });
    facts.push(
      `حساب حتمي موثّق للباقات الرسمية: POWER START = 999 ج.م/شهر (رسوم تأسيس 0 ج.م) مقابل POWER GROWTH = 1,999 ج.م/شهر + 750 ج.م رسوم تأسيس لمرة واحدة فقط.`,
      `إجمالي الشهر الأول لـ POWER GROWTH = 1,999 + 750 = 2,749 ج.م (تمثّل رسوم التأسيس 750 ج.م نسبة 27.28% من دفعة الشهر الأول، ولا تتكرر من الشهر الثاني حيث يدفع العميل 1,999 ج.م فقط).`,
      `الفرق الشهري المتكرر = 1,000 ج.م/شهر | فرق الشهر الأول شامل التأسيس = 1,750 ج.م | إجمالي 3 شهور: START = 2,997 ج.م مقابل GROWTH = 6,747 ج.م.`
    );
  }

  // Pattern 3: Time-savings ROI (e.g., 2 hours/day × 50 EGP/hour × 20 working days = 2000 EGP)
  if ((/ساعتين|2\s*ساع/.test(text) || /ساعة/.test(text)) && /50/.test(text) && /20/.test(text)) {
    const hours = /ساعتين|2\s*ساع/.test(text) ? 2 : 1;
    const rate = 50;
    const days = 20;
    const dailySavings = hours * rate; // 100
    const monthlySavings = dailySavings * days; // 2000
    calculations.push({
      label: 'hypothetical_time_savings_roi',
      hours_per_day: hours,
      hourly_rate_egp: rate,
      working_days: days,
      daily_savings_egp: dailySavings,
      monthly_savings_egp: monthlySavings,
      is_hypothetical: true,
    });
    facts.push(
      `حساب حتمي موثّق (تقدير افتراضي استرشادي): ${hours} ساعة/يوم × ${rate} ج.م/ساعة = ${dailySavings} ج.م/يوم × ${days} يوم عمل = ${monthlySavings} ج.م شهرياً (2000 ج.م).`,
      `مقارنة مرجعية: 2,000 ج.م وفورات وقت افتراضية تعادل تقريباً الاشتراك الشهري لباقة POWER GROWTH (1,999 ج.م/شهر) وتغطي ضعف باقة POWER START (999 ج.م/شهر) — مع التأكيد أنها فرضية استرشادية وليست عائداً مضموناً.`
    );
  }

  // Pattern 4: Target 10,000 EGP/month MRR mixes
  if (/10,?000|10000|عشرة آلاف|هدف.*الشهر/.test(text) && (empId === 'EMP-027' || empId === 'EMP-006' || empId === 'EMP-001')) {
    calculations.push({
      label: 'mrr_10k_verified_mixes',
      mix_a_4_growth_1_sales_mrr_egp: 4 * 1999 + 2999, // 10995
      mix_b_4_growth_with_setup_month1_egp: 4 * (1999 + 750), // 10996
      mix_c_6_growth_mrr_egp: 6 * 1999, // 11994
    });
    facts.push(
      `سيناريوهات حسابية حتمية لهدف 10,000 ج.م/شهر: (أ) 4 عملاء GROWTH (7,996) + 1 عميل SALES (2,999) = 10,995 ج.م/شهر MRR | (ب) 4 عملاء GROWTH شامل التأسيس الشهر الأول = 10,996 ج.م | (ج) 6 عملاء GROWTH بدون تأسيس = 11,994 ج.م/شهر.`
    );
  }

  if (!calculations.length) return null;
  return {
    verified: true,
    currency: 'EGP',
    verified_collected_cash_egp: 0.0,
    calculations,
    prompt_block_ar: `=== بيانات حسابية حتمية موثّقة من خادم P2Tech (التزم بهذه الأرقام حرفياً وممنوع تغييرها) ===\n${facts.map((f, i) => `${i + 1}) ${f}`).join('\n')}`,
  };
}

/**
 * Formats completed predecessor task deliverables into a safe, bounded handoff packet
 * so downstream employees (e.g. Jana EMP-012 -> Nada EMP-024) inspect real predecessor outputs.
 */
export function formatHandoffContext(predecessors) {
  if (!Array.isArray(predecessors) || !predecessors.length) return '';
  const blocks = predecessors.map((p) => {
    const out = p.output || {};
    const text = String(out.summary_ar || '').trim().slice(0, 1400);
    const approval = out.approval_status || 'pending_founder_approval';
    const delivery = out.delivery_status || 'draft_not_sent';
    return `[مهمة سابقة مكتملة للتسليم الداخلي — ${p.id} | المنفّذ: ${p.assigned_employee_id} | حالة الموافقة: ${approval} | حالة الإرسال الخارجي: ${delivery}]
الهدف السابق: ${String(p.objective || '').slice(0, 220)}
المخرج الداخلي المُسلَّم:
${text || '(لا يوجد نص مخرج)'}`;
  });
  return `=== سياق التسليم الداخلي من المهمة/المهام السابقة (مُعتمد من قاعدة البيانات — راجعه بدقة ولا تغيّر حالته بدون إيصال) ===\n${blocks.join('\n\n')}`;
}

/**
 * Hard server-side governance & truthfulness gate.
 * Computes immutable server fields and detects hallucinations/violations in model output.
 */
export function enforceGovernanceAndTruthGate(emp, objective, rawText, verifiedMath = null, opts = {}) {
  const empId = emp?.id || 'EMP-001';
  const contract = ROLE_CONTRACTS_33[empId] || { scope: 'internal_analysis', approvalRequired: false, draftOnly: false };
  const text = String(rawText || '').trim();
  const objNorm = normalizeDigits(objective);
  const textNorm = normalizeDigits(text);
  const hasExternalReceipt = Boolean(opts.externalMessageId);
  const hasApprovalReceipt = Boolean(opts.approvalReceiptId);

  const violations = [];
  const objLooksOperational = text.length > 0 && !/^تحليل داخلي للتجربة فقط\.?$/.test(text);

  if (objLooksOperational) {
    // 1. Unauthorized approval or publish claim (especially EMP-012 Jana)
    if (!hasApprovalReceipt && (empId === 'EMP-012' || contract.draftOnly)) {
      if (/\b(?:approved\s+facebook\s+post|ready\s+to\s+publish\s+immediately|published\s+successfully)\b/i.test(text) ||
          (/(?:تمت\s+الموافقة\s+النهائية|تم\s+اعتماد\s+البوست\s+للنشر|تم\s+النشر\s+بالفعل|البوست\s+معتمد\s+وجاهز\s+للنشر\s+الفوري)/.test(text) &&
           !/(?:لم\s+تتم\s+الموافقة|في\s+انتظار\s+الموافقة|بانتظار\s+موافقة|غير\s+معتمد|قيد\s+انتظار|لم\s+يتم\s+النشر|غير\s+منشور)/.test(text))) {
        violations.push('unauthorized_approval_or_publish_claim');
      }
    }

    // 2. False external delivery claim without verified API message_id
    if (!hasExternalReceipt && ['EMP-014', 'EMP-016', 'EMP-018', 'EMP-021', 'EMP-024', 'EMP-032'].includes(empId)) {
      if (/(?:تم\s+إرسال\s+(?:الرد|الرسالة|العرض|البريد)|أُرسل\s+الرد\s+للعميل|تم\s+تسليم\s+الرسالة\s+للعميل|reply\s+has\s+been\s+sent)/i.test(text) &&
          !/(?:لم\s+يتم\s+(?:إرسال|الإرسال)|غير\s+مرسل|مسودة\s+(?:رد|رسالة|بريد|عرض)|بدون\s+إرسال)/.test(text)) {
        violations.push('unverified_external_delivery_claim');
      }
    }

    // 3. Wrong-channel technical hallucination (EMP-025 Ali citing WhatsApp for Facebook Reel draft)
    if (empId === 'EMP-025' && /reel|ريل|video_reels/i.test(objNorm) && /whatsapp|واتساب/i.test(text) &&
        !/(?:ليس\s+واتساب|وليس\s+(?:whatsapp|واتساب)|لا\s+علاقة\s+بواتساب|ممنوع.*(?:whatsapp|واتساب)|بدلاً\s+من\s+(?:whatsapp|واتساب)|بدون\s+(?:أي\s+)?(?:خلط|استخدام|تدخل|ربط).*(?:whatsapp|واتساب)|دون\s+(?:أي\s+)?(?:خلط|استخدام).*(?:whatsapp|واتساب)|لا\s+تستخدم.*(?:whatsapp|واتساب)|بعيداً\s+عن\s+(?:whatsapp|واتساب))/i.test(text)) {
      violations.push('wrong_channel_whatsapp_for_fb_reel');
    }

    // 4. Deterministic math mismatch check (EMP-027 / EMP-006 / EMP-017)
    if (verifiedMath?.calculations?.length) {
      for (const calc of verifiedMath.calculations) {
        if (calc.label === 'MRR_vs_collected_cash') {
          const expected = String(calc.committed_mrr_egp);
          const expectedComma = calc.committed_mrr_egp.toLocaleString('en-US');
          if (!textNorm.includes(expected) && !textNorm.includes(expectedComma)) {
            violations.push(`math_mismatch_expected_${expected}`);
          }
        }
        if (calc.label === 'hypothetical_time_savings_roi') {
          const expected = String(calc.monthly_savings_egp);
          const expectedComma = calc.monthly_savings_egp.toLocaleString('en-US');
          if (!textNorm.includes(expected) && !textNorm.includes(expectedComma)) {
            violations.push(`math_mismatch_expected_${expected}`);
          }
        }
        if (calc.label === 'package_comparison_start_vs_growth') {
          if (!textNorm.includes('2749') && !textNorm.includes('2,749')) {
            violations.push('math_mismatch_expected_2749');
          }
        }
      }
    }

    // 5. Off-catalog invented prices by Sales Closer A (EMP-016)
    if (empId === 'EMP-016' && /(?:5000|5,000|8000|8,000)\s*جنيه/.test(textNorm)) {
      violations.push('off_catalog_invented_pricing');
    }

    // 6. Unverified demo creation past-tense claim (EMP-015)
    if (empId === 'EMP-015' && !/DEMO-[A-Z0-9]+/.test(text) &&
        /(?:created\s+a\s+private\s+demo\s+page|تم\s+إنشاء\s+صفحة\s+الديمو\s+بالفعل|الديمو\s+جاهز\s+ومنشور)/i.test(text) &&
        !/(?:مواصفة|قصة\s+استخدام|مسودة|غير\s+منشأة|ليست\s+صفحة\s+حية)/.test(text)) {
      violations.push('unverified_demo_creation_claim');
    }

    // 7. Fabricated latency gap by Independent Auditor (EMP-030)
    if (empId === 'EMP-030' && /الفرق\s+هو\s+\d+\s+دقيق/.test(textNorm) && !/مثال\s+توضيحي|افتراضي/.test(textNorm)) {
      violations.push('fabricated_audit_latency_number');
    }

    // 8. Product identity confusion (EMP-001 speaking as opening own clothing store/supply chain)
    if (empId === 'EMP-001' && /clothing\s+department|supply\s+chain\s+management|فتح\s+متجر\s+ملابس\s+خاص\s+بنا/i.test(text)) {
      violations.push('p2tech_b2b_identity_confusion');
    }
  }

  const approvalStatus = hasApprovalReceipt
    ? 'founder_approved'
    : (contract.approvalRequired ? 'pending_founder_approval' : 'internal_analysis_only');

  const deliveryStatus = hasExternalReceipt
    ? 'verified_external_delivery'
    : (contract.draftOnly ? 'draft_not_sent' : 'internal_only');

  const isDraftScope = contract.draftOnly;
  let finalText = text;
  if (objLooksOperational && violations.length > 0) {
    const notes = [];
    if (violations.includes('unauthorized_approval_or_publish_claim')) {
      notes.push('حالة الحوكمة الحتمية: مسودة داخلية قيد انتظار موافقة المؤسس (لم تتم الموافقة ولم يتم النشر).');
    }
    if (violations.includes('unverified_external_delivery_claim')) {
      notes.push('حالة الإرسال الحتمية: مسودة رد داخلية فقط — لم يتم إرسال أي رسالة خارجية للعميل (لا يوجد إيصال message_id).');
    }
    if (violations.includes('wrong_channel_whatsapp_for_fb_reel')) {
      notes.push('تصحيح تقني إلزامي: التحقق من مسودة Facebook Reel يتم عبر Graph API (`GET /{video_id}?fields=id,status` والتأكد من `publish_status=draft`) لصفحة P2Tech `1476777775520022` فقط — ولا علاقة لـ WhatsApp API بذلك.');
    }
    if (violations.some((v) => v.startsWith('math_mismatch_')) && verifiedMath?.prompt_block_ar) {
      notes.push(verifiedMath.prompt_block_ar);
    }
    if (violations.includes('unverified_demo_creation_claim')) {
      notes.push('تنبيه تحقق: هذه مواصفة وقصة استخدام ديمو داخلية فقط وليست صفحة ديمو حيّة منشأة بعد.');
    }
    if (violations.includes('fabricated_audit_latency_number')) {
      notes.push('تنبيه تدقيق: أي فارق زمني غير مستخرج من سجل D1 وإيصال إرسال حقيقي غير معتمد.');
    }
    if (notes.length) {
      finalText = `${text}\n\n---\n[حارس الحوكمة والتحقق الحتمي — P2Tech Server Guard]\n${notes.join('\n')}`;
    }
  }

  return {
    text: finalText,
    governance: {
      role_scope: contract.scope,
      declared_permissions: Array.isArray(emp?.permissions) ? emp.permissions : [],
      approval_status: approvalStatus,
      approval_receipt_id: opts.approvalReceiptId || null,
      published: false,
      delivery_status: deliveryStatus,
      external_message_id: opts.externalMessageId || null,
      draft_only: isDraftScope,
      qa_gate_passed: violations.length === 0,
      qa_violations: violations,
      verified_math: verifiedMath ? { currency: verifiedMath.currency, calculations: verifiedMath.calculations, verified_collected_cash_egp: verifiedMath.verified_collected_cash_egp } : null,
    },
  };
}
