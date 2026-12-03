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
      padding: const EdgeInsets.all(18),
      children: [
        const Text('المركز المالي والمحاسبي الحقيقي (EMP-027 مصطفى)',
            style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 14),
        LayoutBuilder(
          builder: (context, cons) {
            final cols = cons.maxWidth >= 920 ? 4 : (cons.maxWidth >= 560 ? 2 : 1);
            final w = cols == 1 ? cons.maxWidth : (cons.maxWidth - (cols - 1) * 12) / cols;
            final cards = [
              kpiTile('النقد المحصل المؤكد', '${actual['collected_cash_egp'] ?? 0} ج.م', 'بدون فواتير غير مدفوعة', PttColors.emerald),
              kpiTile('الإيراد المعترف به', '${actual['recognized_revenue_egp'] ?? 0} ج.م', 'المؤجل: ${actual['unearned_deferred_revenue_egp'] ?? 0} ج.م', PttColors.cyan),
              kpiTile('المصروفات النقدية', '${actual['total_cash_outflow_egp'] ?? 0} ج.م', 'إعلانات الشهر 1: 0 ج.م', PttColors.amber),
              kpiTile('نقطة التعادل', '${be['break_even_active_customers'] ?? 1} عميل نشط', 'تكاليف ثابتة: ${be['fixed_monthly_overhead_egp'] ?? 1000} ج.م', PttColors.primary),
            ];
            return Wrap(
              spacing: 12,
              runSpacing: 12,
              children: [for (final c in cards) SizedBox(width: w, child: c)],
            );
          },
        ),
        const SizedBox(height: 16),
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('تحدي الشهر الأول التخطيطي (10,394 ج.م فائض نقدي مستهدف)',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
              const SizedBox(height: 6),
              Text('${prov['note_ar'] ?? ''}', style: const TextStyle(color: PttColors.amber, fontSize: 12)),
              const SizedBox(height: 8),
              const Text('• 4 عملاء Power Growth × 1,999 = 7,996 ج.م   |   2 عملاء Power Sales × 2,999 = 5,998 ج.م', style: TextStyle(fontSize: 13)),
              const Text('• 6 رسوم تأسيس × 750 = 4,500 ج.م   ←   إجمالي مستهدف = 18,494 ج.م', style: TextStyle(fontSize: 13)),
              const Text('• التكلفة التشغيلية التقديرية = 8,100 ج.م   ←   صافي الفائض المستهدف = 10,394 ج.م',
                  style: TextStyle(color: PttColors.emerald, fontWeight: FontWeight.w700, fontSize: 13)),
            ],
          ),
        ),
        const SizedBox(height: 16),
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('هامش المساهمة لجميع الباقات (الحد الأدنى الإلزامي ≥ 65%)',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              for (final p in widget.packages)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Row(
                    children: [
                      Expanded(child: Text('${p['name_en']} (${p['name_ar']})', style: const TextStyle(fontSize: 13))),
                      const SizedBox(width: 8),
                      Text('${p['monthly_price_egp']} ج.م', style: TextStyle(color: pttSecondaryColor(context), fontSize: 12)),
                      const SizedBox(width: 8),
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
              Wrap(
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                runSpacing: 8,
                children: [
                  const Text('حاسبة التوقعات المالية (12 شهر Cohorts)', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                  Wrap(
                    spacing: 6,
                    children: [
                      for (final sc in [('conservative', 'متحفظ'), ('base', 'أساسي'), ('optimistic', 'متفائل')])
                        ChoiceChip(
                          label: Text(sc.$2),
                          selected: _scenario == sc.$1,
                          onSelected: (_) => _loadProj(sc.$1),
                        ),
                    ],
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
                      'الشهر ${c['month']}: عملاء=${c['active_customers']} | إيراد=${c['total_revenue_egp']} ج.م | فائض=${c['operating_cash_surplus_egp']} ج.م | ربح محاسبي=${c['accounting_profit_egp']} ج.م',
                      style: const TextStyle(fontSize: 12.5),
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

// 7. ECOSYSTEM HUB: CHAMPIONSHIPS + PARTNERSHIPS + MULTI-TENANT WORKSPACES
class EcosystemHubSection extends StatefulWidget {
  const EcosystemHubSection({
    super.key,
    required this.competitions,
    required this.partners,
    required this.workspaces,
    required this.api,
  });

  final List<dynamic> competitions;
  final List<dynamic> partners;
  final List<dynamic> workspaces;
  final PttApiClient api;

  @override
  State<EcosystemHubSection> createState() => _EcosystemHubSectionState();
}

class _EcosystemHubSectionState extends State<EcosystemHubSection> {
  int _tab = 0;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(18, 16, 18, 8),
          child: Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              ChoiceChip(label: const Text('مساحات العملاء المعزولة'), selected: _tab == 0, onSelected: (_) => setState(() => _tab = 0)),
              ChoiceChip(label: const Text('الشراكات والوكالات'), selected: _tab == 1, onSelected: (_) => setState(() => _tab = 1)),
              ChoiceChip(label: const Text('بطولات وتدقيق ياسين'), selected: _tab == 2, onSelected: (_) => setState(() => _tab = 2)),
            ],
          ),
        ),
        Expanded(
          child: switch (_tab) {
            1 => PartnershipsSection(partners: widget.partners),
            2 => ChampionshipSection(competitions: widget.competitions),
            _ => WorkspacesSection(workspaces: widget.workspaces, api: widget.api),
          },
        ),
      ],
    );
  }
}

class ChampionshipSection extends StatelessWidget {
  const ChampionshipSection({super.key, required this.competitions});
  final List<dynamic> competitions;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        const Text('بطولات الأداء الداخلية وتدقيق ياسين المستقل (EMP-030)', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
        const SizedBox(height: 6),
        Text('الأوزان: نتائج الدور 40% • الجودة 25% • الأدلة 15% • الكفاءة 10% • التعاون 10%.',
            style: TextStyle(color: pttSecondaryColor(context), fontSize: 12.5)),
        const SizedBox(height: 14),
        for (final c in competitions)
          Padding(
            padding: const EdgeInsets.only(bottom: 14),
            child: pttCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(child: Text('${c['title_ar']}', style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800))),
                      statusChip('${c['yassin_audit_status']}', PttColors.emerald),
                    ],
                  ),
                  const SizedBox(height: 10),
                  LayoutBuilder(
                    builder: (context, cons) {
                      final w = cons.maxWidth >= 540 ? (cons.maxWidth - 12) / 2 : cons.maxWidth;
                      return Wrap(
                        spacing: 12,
                        runSpacing: 12,
                        children: [
                          SizedBox(width: w, child: kpiTile('${c['side_a_label']}', '${c['side_a_score']} / 100', '${c['side_a_metrics']}', PttColors.primary)),
                          SizedBox(width: w, child: kpiTile('${c['side_b_label']}', '${c['side_b_score']} / 100', '${c['side_b_metrics']}', PttColors.emerald)),
                        ],
                      );
                    },
                  ),
                  const SizedBox(height: 8),
                  Text('تدقيق ياسين: ${c['yassin_audit_notes']}', style: TextStyle(color: pttSecondaryColor(context), fontSize: 12)),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

class PartnershipsSection extends StatelessWidget {
  const PartnershipsSection({super.key, required this.partners});
  final List<dynamic> partners;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        const Text('مركز الشراكات والوكالات (White-Label & Referrals)', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
        const SizedBox(height: 14),
        for (final p in partners)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: pttCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(child: Text('${p['name']} (${p['city']})', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15))),
                      statusChip('${p['agreement_status']}', PttColors.amber),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text('${p['notes']}', style: TextStyle(color: pttSecondaryColor(context), fontSize: 12.5)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 10,
                    runSpacing: 4,
                    children: [
                      Text('المصدر: ${p['source_url']}', style: const TextStyle(color: PttColors.cyan, fontSize: 11.5)),
                      Text('عمولة: ${p['commission_rate_pct']}% | جملة: ${p['wholesale_discount_pct']}%', style: const TextStyle(fontSize: 11.5)),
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
  void dispose() {
    _msgCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        const Text('مساحات العملاء المعزولة (Multi-Tenant Workspaces)', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
        const SizedBox(height: 6),
        Text('كل عميل في مساحة معزولة تماماً بأسعار كتالوج مؤكدة وقفل أمان طبي خاص بالصيدليات.',
            style: TextStyle(color: pttSecondaryColor(context), fontSize: 12.5)),
        const SizedBox(height: 14),
        LayoutBuilder(
          builder: (context, cons) {
            final cols = cons.maxWidth >= 900 ? 3 : (cons.maxWidth >= 560 ? 2 : 1);
            final w = cols == 1 ? cons.maxWidth : (cons.maxWidth - (cols - 1) * 12) / cols;
            return Wrap(
              spacing: 12,
              runSpacing: 12,
              children: [
                for (final ws in widget.workspaces)
                  SizedBox(
                    width: w,
                    child: InkWell(
                      onTap: () => setState(() => _selectedTenant = ws['tenant_id']),
                      child: pttCard(
                        borderColor: _selectedTenant == ws['tenant_id'] ? PttColors.emerald : null,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(child: Text('${ws['business_name']}', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800))),
                                const SizedBox(width: 6),
                                statusChip('${ws['industry']}', PttColors.cyan),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Text('Tenant: ${ws['tenant_id']} | الباقة: ${ws['subscription_package_id']}',
                                maxLines: 1, overflow: TextOverflow.ellipsis,
                                style: TextStyle(color: pttSecondaryColor(context), fontSize: 11.5)),
                            Text('الردود الذكية: ${ws['ai_replies_used']} / ${ws['ai_replies_limit']}',
                                style: const TextStyle(color: PttColors.emerald, fontSize: 12, fontWeight: FontWeight.w700)),
                          ],
                        ),
                      ),
                    ),
                  ),
              ],
            );
          },
        ),
        const SizedBox(height: 16),
        if (_selectedTenant != null)
          pttCard(
            borderColor: PttColors.primary.withValues(alpha: 0.45),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('اختبار المساعد الذكي للمساحة المعزولة: $_selectedTenant', style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800)),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _msgCtrl,
                        decoration: const InputDecoration(hintText: 'اكتب رسالة عميل مصرية للاختبار...'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ElevatedButton(
                      onPressed: () async {
                        final r = await widget.api.sendWorkspaceMessage(_selectedTenant!, _msgCtrl.text);
                        setState(() => _lastReply = '${r['reply_ar']} ${r['blocked_reason'] ?? ''}');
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
                    decoration: BoxDecoration(color: pttSurfaceAltColor(context), borderRadius: BorderRadius.circular(10)),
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

// 10. CLOUD INFRASTRUCTURE MONITORING, GOVERNANCE & SCHEDULE
class SettingsScheduleSection extends StatefulWidget {
  const SettingsScheduleSection({
    super.key,
    required this.providers,
    required this.schedule,
    required this.integrations,
    required this.cronRuns,
    required this.monitoringLive,
    required this.metaTokenHealth,
    required this.api,
    required this.onRefresh,
  });

  final List<dynamic> providers;
  final Map<String, dynamic> schedule;
  final Map<String, dynamic> integrations;
  final List<dynamic> cronRuns;
  final Map<String, dynamic> monitoringLive;
  final Map<String, dynamic> metaTokenHealth;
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
    final quotas = Map<String, dynamic>.from(widget.monitoringLive['daily_quotas'] ?? {});
    final tokenHealth = Map<String, dynamic>.from(widget.monitoringLive['last_meta_token_health'] ?? widget.metaTokenHealth);

    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        const Text('البنية السحابية، التكاملات، والحصص المجانية (0 ج.م)', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 14),

        pttCard(
          borderColor: PttColors.emerald.withValues(alpha: 0.4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('أوضاع التشغيل الثلاثة وضوابط المؤسس المنفصلة', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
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
                spacing: 8,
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

        LayoutBuilder(
          builder: (context, cons) {
            final cols = cons.maxWidth >= 900 ? 3 : (cons.maxWidth >= 560 ? 2 : 1);
            final w = cols == 1 ? cons.maxWidth : (cons.maxWidth - (cols - 1) * 10) / cols;
            final cards = [
              kpiTile('Cloudflare D1 & Cron', widget.integrations['d1_connected'] == true ? 'متصل لايف ✅' : 'احتياطي', 'دورات اليوم: ${quotas['tasks_count'] ?? 0} / ${quotas['max_daily_tasks'] ?? 120} (96/يوم)', PttColors.emerald),
              kpiTile('حماية الحصص Gemini', '${quotas['gemini_calls'] ?? 0} / ${quotas['max_daily_gemini_calls'] ?? 150}', 'أخطاء مستردة: ${quotas['recovered_errors'] ?? 0} | 0.00 ج.م', gem['configured'] == true ? PttColors.emerald : PttColors.amber),
              kpiTile('Meta Graph & Page Token', meta['configured'] == true ? 'صالح ✅' : 'بانتظار الربط', 'آخر فحص: ${tokenHealth['checked_at'] ?? meta['status'] ?? 'متاح'}', meta['configured'] == true ? PttColors.emerald : PttColors.amber),
              kpiTile('WhatsApp Cloud API', wa['configured'] == true ? 'مفعل ✅' : 'محجوب لدى Meta', 'Payment disabled في Meta Business Portfolio', wa['configured'] == true ? PttColors.emerald : PttColors.amber),
              kpiTile('Telegram Founder Bot', tg['configured'] == true ? 'متصل لايف ✅' : 'ويبهوك جاهز', 'نموذج Gemini 4 نشط على الأوامر', tg['configured'] == true ? PttColors.emerald : PttColors.cyan),
              kpiTile('استوديو GitHub Actions MP4', '0.00 ج.م / شهر', '1080×1920 @ 30fps يعمل وجهازك مغلق', PttColors.emerald),
            ];
            return Wrap(
              spacing: 10,
              runSpacing: 10,
              children: [for (final c in cards) SizedBox(width: w, child: c)],
            );
          },
        ),
        const SizedBox(height: 14),

        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('سجل التنفيذ السحابي المستقل (${widget.cronRuns.length} جولة Cron)', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
              const SizedBox(height: 8),
              if (widget.cronRuns.isEmpty)
                Text('سيظهر هنا سجل كل دورة ينفذها عامل Cloudflare Cron كل 15 دقيقة تلقائياً وجهازك مغلق.',
                    style: TextStyle(color: pttSecondaryColor(context), fontSize: 12)),
              for (final cr in widget.cronRuns.take(10))
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      statusChip('${cr['matched_slot']}', PttColors.emerald),
                      const SizedBox(width: 8),
                      Expanded(child: Text('${cr['cairo_time']} — ${cr['summary_ar']}', style: const TextStyle(fontSize: 12.5))),
                      const SizedBox(width: 6),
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
              const Text('جدول التشغيل اليومي (Africa/Cairo)', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              if (_lastSlotOutput.isNotEmpty)
                Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(color: pttSurfaceAltColor(context), borderRadius: BorderRadius.circular(10)),
                  child: Text(_lastSlotOutput, style: const TextStyle(color: PttColors.emerald, fontSize: 12)),
                ),
              for (final s in slots)
                Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                  decoration: BoxDecoration(color: pttSurfaceAltColor(context), borderRadius: BorderRadius.circular(10)),
                  child: Row(
                    children: [
                      statusChip('${s['time_cairo']}', s['time_cairo'] == '13:00' ? PttColors.emerald : PttColors.primary),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('${s['title']} (${s['employee_id']})', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                            Text('${s['objective']}', maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 11.5, color: pttSecondaryColor(context))),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      OutlinedButton(
                        onPressed: () async {
                          final r = await widget.api.runScheduleSlot(s['time_cairo']);
                          setState(() => _lastSlotOutput = 'تم تشغيل ${s['time_cairo']}: ${r['structured_output']}');
                          widget.onRefresh();
                        },
                        child: const Text('تشغيل', style: TextStyle(fontSize: 11.5)),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}
