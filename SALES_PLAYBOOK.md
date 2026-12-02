# POWER TO TECH — SALES PLAYBOOK (DEPT D — MAZEN, TAREK, SALMA, AHMED, RANA, MALAK)

## 1. Canonical Sales Lifecycle (Enforced in `backend/app/services/crm.py`)
`Discovered → Qualified → Demo Prepared → Eligible Contact → Interested → Demonstration → Proposal → Verified Payment → Onboarding → Delivery → Renewal`

**Hard System Gates:**
- No lead can jump directly to `Onboarding` without verified payment (`proposals.payment_verified == 1`).
- Every first-contact message passes **EMP-029 Reem** compliance check (opt-out/suppression check, duplicate-contact prevention, prompt-injection check, emergency-stop check) AND enters the **Founder Approval Queue** before sending.
- Zero browser-automated spam, zero fake accounts, zero unsolicited bulk blasts.

## 2. Two Competing Closing Methodologies (Sales Championship)
- **EMP-016 Ahmed — Consultative Selling:** Leads with empathy, listens to operational pain (missed DMs, inconsistent posts, manual orders), walks through Salma's private personalized demo, and recommends the right-sized tier.
- **EMP-017 Rana — Value-Based Selling:** Leads with hard Egyptian market math (comparing 1,999 EGP Power Growth vs 6,500–12,000 EGP agency retainers + USD chatbot fees) and time saved per week.

## 3. Customized Egyptian Arabic First-Contact Script (Template — Always Personalized)
> «أهلاً بحضرتك في [اسم المشروع]، إحنا Power To Tech، متخصصين في التسويق وأتمتة المبيعات بالذكاء الاصطناعي في مصر. جهزنا لكم مراجعة مبدئية ونموذج عملي مخصص لقطاع ([المجال]) قبل أي اتفاق — تحب نشارك معاكم التفاصيل؟»

## 4. Objection Handling Matrix (EMP-018 Malak)
- **«السعر غالي أو الميزانية محدودة»:** ابدأ بخدمة Express واحدة (منيو رقمي 750 ج أو إعادة تجهيز صفحة 999 ج أو Power Start 999 ج) وشوف النتيجة قبل الترقية.
- **«جربت وكالات قبل كده ومفيش نتيجة»:** إحنا مش بنطلب منك تلتزم قبل ما تشوف شغلنا؛ بنجهزلك نموذج عملي خاص بمشروعك مجاناً، وملكية صفحتك وحساباتك بتفضل ليك 100%.
- **«إزاي أتأكد إن الـ AI مش هيغلط في الأسعار؟»:** الأسعار والكتالوج بتتقرأ من قاعدة بياناتك المعتمدة (Deterministic Lookup) ومفيش أي تأليف أسعار، وفي تحويل فوري لخدمة العملاء البشرية.
- **«مش مهتم / متبعتوليش تاني»:** اعتذار محترم فوري + تسجيل `opted_out` & `suppressed = true` في الـ CRM لمنع أي تواصل مستقبلي تلقائياً.

## 5. First 5 Ready-to-Send Personalized Offers (Generated in `demos/`)
1. **Streetwear TS Egypt** (Alexandria & Cairo) — Clothing & Streetwear
2. **Asili Egypt (أصيلي)** (Cairo) — Clothing & Streetwear
3. **Smile Café & Restaurant Smouha** (Alexandria) — Restaurant & Cafe
4. **Locken Hair Care Egypt** (Cairo) — Beauty & Skincare
5. **Marklinica Creative Agency** (Alexandria) — White-Label Agency Partner
