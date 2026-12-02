import 'package:flutter/material.dart';
import '../api_client.dart';
import '../theme.dart';

// 6. FINANCIAL CENTER (MOSTAFA CFO + INTERACTIVE COHORT CALCULATOR)
class FinancialCenterSection extends StatefulWidget {
  const FinancialCenterSection({
    super.key,
    required this.finance,
    required this.packages,
    required this.api,
  });
  final Map<String, dynamic> finance;
  final List<dynamic> packages;
  final PttApiClient api;

  @override
  State<FinancialCenterSection> createState() => _FinancialCenterSectionState();
}

class _FinancialCenterSectionState extends State<FinancialCenterSection> {
  String _scenario = 'base';
  Map<String, dynamic>? _proj;

  @override
  void initState() {
    super.initState();
    _loadProj('base');
  }

  Future<void> _loadProj(String s) async {
    setState(() => _scenario = s);
    try {
      final res = await widget.api.fetchProjections(s);
      if (mounted) setState(() => _proj = res);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final actual = Map<String, dynamic>.from(widget.finance['actual'] ?? {});
    final prov = Map<String, dynamic>.from(widget.finance['provisional_month1_target'] ?? {});
    final be = Map<String, dynamic>.from(widget.finance['break_even'] ?? {});

    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const Text('المركز المالي والمحاسبي الحقيقي (EMP-027 مصطفى)',
            style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 14),
        Wrap(
          spacing: 12,
          runSpacing: 12,
          children: [
            SizedBox(width: 220, child: kpiTile('النقد المحصل المؤكد', '${actual['collected_cash_egp'] ?? 0} ج.م', 'بدون فواتير غير مدفوعة', PttColors.emerald)),
            SizedBox(width: 220, child: kpiTile('الإيراد المعترف به', '${actual['recognized_revenue_egp'] ?? 0} ج.م', 'المؤجل: ${actual['unearned_deferred_revenue_egp'] ?? 0} ج.م', PttColors.cyan)),
            SizedBox(width: 220, child: kpiTile('المصروفات النقدية', '${actual['total_cash_outflow_egp'] ?? 0} ج.م', 'إعلانات الشهر 1: 0 ج.م', PttColors.amber)),
            SizedBox(width: 220, child: kpiTile('نقطة التعادل', '${be['break_even_active_customers'] ?? 1} عميل نشط', 'تكاليف ثابتة: ${be['fixed_monthly_overhead_egp'] ?? 1000} ج.م', PttColors.primary)),
          ],
        ),
        const SizedBox(height: 16),
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('تحدي الشهر الأول التخطيطي (10,394 ج.م فائض نقدي مستهدف)',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 6),
              Text('${prov['note_ar'] ?? ''}', style: const TextStyle(color: PttColors.amber, fontSize: 12)),
              const SizedBox(height: 8),
              const Text('• 4 عملاء Power Growth × 1,999 = 7,996 ج.م   |   2 عملاء Power Sales × 2,999 = 5,998 ج.م'),
              const Text('• 6 رسوم تأسيس × 750 = 4,500 ج.م   ←   إجمالي مستهدف = 18,494 ج.م'),
              const Text('• التكلفة التشغيلية التقديرية = 8,100 ج.م   ←   صافي الفائض المستهدف = 10,394 ج.م',
                  style: TextStyle(color: PttColors.emerald, fontWeight: FontWeight.w700)),
            ],
          ),
        ),
        const SizedBox(height: 16),
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('هامش المساهمة لجميع الباقات (الحد الأدنى الإلزامي ≥ 65%)',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 10),
              for (final p in widget.packages)
                Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Row(
                    children: [
                      Expanded(child: Text('${p['name_en']} (${p['name_ar']})', style: const TextStyle(fontSize: 13))),
                      Text('السعر: ${p['monthly_price_egp']} ج.م  |  التكلفة: ${p['direct_delivery_cost_egp']} ج.م  ',
                          style: const TextStyle(color: PttColors.textSecondary, fontSize: 12)),
                      statusChip('${p['contribution_margin_pct']}%', PttColors.emerald),
                    ],
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Text('حاسبة التوقعات المالية التفاعلية (12 شهر Cohorts)',
                      style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                  const Spacer(),
                  for (final sc in [('conservative', 'متحفظ'), ('base', 'أساسي'), ('optimistic', 'متفائل')])
                    Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: ChoiceChip(
                        label: Text(sc.$2),
                        selected: _scenario == sc.$1,
                        onSelected: (_) => _loadProj(sc.$1),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 10),
              if (_proj != null) ...[
                Text(
                  'ARPC: ${_proj!['assumptions']['arpc_egp']} ج.م | هامش: ${_proj!['assumptions']['contribution_margin_pct']}% | استرداد CAC: ${_proj!['assumptions']['cac_payback_months']} شهر | LTV: ${_proj!['assumptions']['estimated_ltv_egp']} ج.م',
                  style: const TextStyle(color: PttColors.cyan, fontSize: 12),
                ),
                const SizedBox(height: 8),
                for (final c in List<dynamic>.from(_proj!['cohorts']).where((e) => [1, 3, 6, 12].contains(e['month'])))
                  Padding(
                    padding: const EdgeInsets.only(bottom: 6),
                    child: Text(
                      'الشهر ${c['month']}: عملاء نشطين=${c['active_customers']} | إيراد=${c['total_revenue_egp']} ج.م | فائض تشغيل=${c['operating_cash_surplus_egp']} ج.م | ربح محاسبي (بعد الضرائب ومجهود المؤسس)=${c['accounting_profit_egp']} ج.م',
                      style: const TextStyle(fontSize: 12),
                    ),
                  ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}

// 7. EMPLOYEE CHAMPIONSHIP
class ChampionshipSection extends StatelessWidget {
  const ChampionshipSection({super.key, required this.competitions});
  final List<dynamic> competitions;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const Text('بطولات الأداء الداخلية وتدقيق ياسين المستقل (EMP-030)',
            style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 6),
        const Text('الأوزان: نتائج الدور 40% • الجودة 25% • الدقة والأدلة 15% • الكفاءة 10% • التعاون 10% — الفوز لا يمنح أي صلاحيات أمنية أو مالية.',
            style: TextStyle(color: PttColors.textSecondary, fontSize: 13)),
        const SizedBox(height: 16),
        for (final c in competitions)
          Padding(
            padding: const EdgeInsets.only(bottom: 14),
            child: pttCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(child: Text('${c['title_ar']}', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700))),
                      statusChip('${c['yassin_audit_status']}', PttColors.emerald),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(child: kpiTile('${c['side_a_label']}', '${c['side_a_score']} / 100', '${c['side_a_metrics']}', PttColors.primary)),
                      const SizedBox(width: 12),
                      Expanded(child: kpiTile('${c['side_b_label']}', '${c['side_b_score']} / 100', '${c['side_b_metrics']}', PttColors.emerald)),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text('تقرير تدقيق ياسين (EMP-030): ${c['yassin_audit_notes']}',
                      style: const TextStyle(color: PttColors.textSecondary, fontSize: 12)),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

// 8. PARTNERSHIP CENTER
class PartnershipsSection extends StatelessWidget {
  const PartnershipsSection({super.key, required this.partners});
  final List<dynamic> partners;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const Text('مركز الشراكات والوكالات (White-Label & Referrals)',
            style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 14),
        for (final p in partners)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: pttCard(
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('${p['name']} (${p['city']})', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                        Text('${p['notes']}', style: const TextStyle(color: PttColors.textSecondary, fontSize: 12)),
                        Text('المصدر: ${p['source_url']} | المسؤول: ${p['assigned_employee_id']}',
                            style: const TextStyle(color: PttColors.cyan, fontSize: 11)),
                      ],
                    ),
                  ),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      statusChip('${p['agreement_status']}', PttColors.amber),
                      const SizedBox(height: 6),
                      Text('عمولة: ${p['commission_rate_pct']}% | خصم جملة: ${p['wholesale_discount_pct']}%',
                          style: const TextStyle(fontSize: 11)),
                    ],
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

// 9. MULTI-TENANT CUSTOMER WORKSPACES + LIVE AI SIMULATOR
class WorkspacesSection extends StatefulWidget {
  const WorkspacesSection({super.key, required this.workspaces, required this.api});
  final List<dynamic> workspaces;
  final PttApiClient api;

  @override
  State<WorkspacesSection> createState() => _WorkspacesSectionState();
}

class _WorkspacesSectionState extends State<WorkspacesSection> {
  String? _selectedTenant;
  final _msgCtrl = TextEditingController(text: 'بكام هودي قطن أوفر سايز؟');
  String _lastReply = '';

  @override
  void initState() {
    super.initState();
    if (widget.workspaces.isNotEmpty) {
      _selectedTenant = widget.workspaces.first['tenant_id'];
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const Text('مساحات العملاء المعزولة (Multi-Tenant Customer Workspaces)',
            style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 6),
        const Text('كل عميل في مساحة معزولة تماماً بأسعار كتالوج مؤكدة وقفل أمان طبي خاص بالصيدليات.',
            style: TextStyle(color: PttColors.textSecondary, fontSize: 13)),
        const SizedBox(height: 14),
        Wrap(
          spacing: 12,
          runSpacing: 12,
          children: [
            for (final ws in widget.workspaces)
              SizedBox(
                width: 300,
                child: InkWell(
                  onTap: () => setState(() => _selectedTenant = ws['tenant_id']),
                  child: pttCard(
                    borderColor: _selectedTenant == ws['tenant_id'] ? PttColors.emerald : PttColors.border,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(child: Text('${ws['business_name']}', style: const TextStyle(fontWeight: FontWeight.w700))),
                            statusChip('${ws['industry']}', PttColors.cyan),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text('Tenant ID: ${ws['tenant_id']} | الباقة: ${ws['subscription_package_id']}',
                            style: const TextStyle(color: PttColors.textSecondary, fontSize: 11)),
                        Text('الردود الذكية: ${ws['ai_replies_used']} / ${ws['ai_replies_limit']}',
                            style: const TextStyle(color: PttColors.emerald, fontSize: 12)),
                      ],
                    ),
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: 16),
        if (_selectedTenant != null)
          pttCard(
            borderColor: PttColors.primary.withValues(alpha: 0.5),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('اختبار المساعد الذكي للمساحة المعزولة: $_selectedTenant',
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _msgCtrl,
                        decoration: const InputDecoration(
                          hintText: 'اكتب رسالة عميل مصرية للاختبار...',
                          border: OutlineInputBorder(),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    ElevatedButton(
                      onPressed: () async {
                        final r = await widget.api.sendWorkspaceMessage(_selectedTenant!, _msgCtrl.text);
                        setState(() => _lastReply = '${r['reply_ar']}  ${r['blocked_reason'] ?? ''}');
                      },
                      child: const Text('إرسال اختبار'),
                    ),
                  ],
                ),
                if (_lastReply.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(color: PttColors.surfaceAlt, borderRadius: BorderRadius.circular(10)),
                    child: Text(_lastReply, style: const TextStyle(color: PttColors.emerald)),
                  ),
                ],
              ],
            ),
          ),
      ],
    );
  }
}

// 10. INFRASTRUCTURE, INTEGRATIONS, GOVERNANCE CONTROLS & AFRICA/CAIRO DAILY SCHEDULE (v5.0)
class SettingsScheduleSection extends StatefulWidget {
  const SettingsScheduleSection({
    super.key,
    required this.providers,
    required this.schedule,
    required this.integrations,
    required this.cronRuns,
    required this.api,
    required this.onRefresh,
  });
  final List<dynamic> providers;
  final Map<String, dynamic> schedule;
  final Map<String, dynamic> integrations;
  final List<dynamic> cronRuns;
  final PttApiClient api;
  final VoidCallback onRefresh;

  @override
  State<SettingsScheduleSection> createState() => _SettingsScheduleSectionState();
}

class _SettingsScheduleSectionState extends State<SettingsScheduleSection> {
  String _lastSlotOutput = '';

  @override
  Widget build(BuildContext context) {
    final slots = List<dynamic>.from(widget.schedule['slots'] ?? []);
    final controls = Map<String, dynamic>.from(widget.integrations['controls'] ?? {});
    final mode = controls['operation_mode']?.toString() ?? 'AUTOPILOT';
    final meta = Map<String, dynamic>.from(widget.integrations['meta_graph_api'] ?? {});
    final wa = Map<String, dynamic>.from(widget.integrations['whatsapp_cloud_api'] ?? {});
    final tg = Map<String, dynamic>.from(widget.integrations['telegram_founder_bot'] ?? {});
    final gem = Map<String, dynamic>.from(widget.integrations['gemini_voice_and_ai'] ?? {});

    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const Text('مركز البنية السحابية، التكاملات الرسمية، والتحكم بالجدولة (Power To Tech 5.0)',
            style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 14),

        // 1. 3 Operation Modes + 5 Separate Channel Controls (Section 28)
        pttCard(
          borderColor: PttColors.emerald.withValues(alpha: 0.45),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('أوضاع التشغيل الثلاثة وضوابط المؤسس المنفصلة (Section 28)',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final m in [('MANUAL', 'يدوي (MANUAL)'), ('SEMI_AUTONOMOUS', 'شبه ذاتي (SEMI)'), ('AUTOPILOT', 'تلقائي ذكي (AUTOPILOT)')])
                    ChoiceChip(
                      label: Text(m.$2),
                      selected: mode == m.$1,
                      onSelected: (_) async {
                        await widget.api.updateControls({'operation_mode': m.$1});
                        widget.onRefresh();
                      },
                    ),
                ],
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 12,
                runSpacing: 8,
                children: [
                  for (final sw in [
                    ('publishing', 'النشر الاجتماعي'),
                    ('sales', 'المبيعات والعروض'),
                    ('research', 'البحث واكتشاف الفرص'),
                    ('video_production', 'إنتاج الفيديو'),
                    ('external_communication', 'التواصل الخارجي'),
                  ])
                    FilterChip(
                      label: Text(sw.$2),
                      selected: controls[sw.$1] != false,
                      onSelected: (v) async {
                        await widget.api.updateControls({sw.$1: v});
                        widget.onRefresh();
                      },
                    ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 2. Official Cloud & API Integrations Status
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('حالة السحابة والتكاملات الرسمية (شفافية 100%)',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 10),
              Wrap(
                spacing: 10,
                runSpacing: 10,
                children: [
                  SizedBox(width: 240, child: kpiTile('قاعدة بيانات Cloudflare D1', widget.integrations['d1_connected'] == true ? 'متصلة دائمة ✅' : 'احتياطي ذاكرة', 'الاستمرارية 24/7 بدون جهازك', widget.integrations['d1_connected'] == true ? PttColors.emerald : PttColors.amber)),
                  SizedBox(width: 240, child: kpiTile('Meta Graph API (${meta['api_version'] ?? 'v22.0'})', meta['configured'] == true ? 'مفعل لايف ✅' : 'بانتظار التوكن', '${meta['status'] ?? ''}', meta['configured'] == true ? PttColors.emerald : PttColors.amber)),
                  SizedBox(width: 240, child: kpiTile('WhatsApp Cloud API', wa['configured'] == true ? 'مفعل لايف ✅' : 'ويبهوك جاهز', '${wa['status'] ?? ''}', wa['configured'] == true ? PttColors.emerald : PttColors.cyan)),
                  SizedBox(width: 240, child: kpiTile('Telegram Founder Bot', tg['configured'] == true ? 'مفعل لايف ✅' : 'ويبهوك جاهز', '${tg['status'] ?? ''}', tg['configured'] == true ? PttColors.emerald : PttColors.cyan)),
                  SizedBox(width: 240, child: kpiTile('Gemini Voice & AI', gem['configured'] == true ? 'سحابي حي ✅' : 'احتياطي محلي', 'TTS Free Tier: ${gem['free_tier_tts_daily_limit'] ?? 10} طلب/يوم', gem['configured'] == true ? PttColors.emerald : PttColors.amber)),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 3. Independent Cloudflare Cron Execution Log (Proof of Test A!)
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('سجل التنفيذ السحابي المستقل (Cloudflare Cron Worker — ${widget.cronRuns.length} جولة مسجلة)',
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              if (widget.cronRuns.isEmpty)
                const Text('سيظهر هنا سجل كل دورة ينفذها عامل Cloudflare Cron كل 15 دقيقة تلقائياً وجهازك مقفول.',
                    style: TextStyle(color: PttColors.textSecondary, fontSize: 12)),
              for (final cr in widget.cronRuns.take(10))
                Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Row(
                    children: [
                      statusChip('${cr['matched_slot']}', PttColors.emerald),
                      const SizedBox(width: 8),
                      Expanded(child: Text('${cr['cairo_time']} — ${cr['summary_ar']}', style: const TextStyle(fontSize: 12))),
                      statusChip('${cr['duration_ms']}ms', PttColors.cyan),
                    ],
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('مزودو نماذج الذكاء الاصطناعي القابلون للتبديل (مفاتيح مخفية بأمان)',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 10),
              for (final p in widget.providers)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text('${p['display_name']} — ${p['model_name']} (أولوية ${p['priority']})',
                            style: const TextStyle(fontSize: 13)),
                      ),
                      Text('الاستهلاك: ${p['tokens_used']}/${p['token_budget']}  ',
                          style: const TextStyle(color: PttColors.textSecondary, fontSize: 12)),
                      statusChip(p['enabled'] == 1 ? 'مفعل' : 'متوقف', p['enabled'] == 1 ? PttColors.emerald : PttColors.textSecondary),
                    ],
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('جدول التشغيل اليومي الرسمي (Africa/Cairo — 15 موعداً بما فيها Standup الساعة 13:00)',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 10),
              if (_lastSlotOutput.isNotEmpty)
                Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(color: PttColors.surfaceAlt, borderRadius: BorderRadius.circular(10)),
                  child: Text(_lastSlotOutput, style: const TextStyle(color: PttColors.emerald, fontSize: 12)),
                ),
              for (final s in slots)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: statusChip('${s['time_cairo']}', s['time_cairo'] == '13:00' ? PttColors.emerald : PttColors.primary),
                  title: Text('${s['title']} (${s['employee_id']})',
                      style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: s['time_cairo'] == '13:00' ? PttColors.emerald : null)),
                  subtitle: Text('${s['objective']}', style: const TextStyle(fontSize: 12, color: PttColors.textSecondary)),
                  trailing: OutlinedButton(
                    onPressed: () async {
                      final r = await widget.api.runScheduleSlot(s['time_cairo']);
                      setState(() => _lastSlotOutput = 'تم تشغيل ${s['time_cairo']}: ${r['structured_output']}');
                      widget.onRefresh();
                    },
                    child: const Text('تشغيل الآن'),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}
