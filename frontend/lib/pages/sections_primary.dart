import 'package:flutter/material.dart';
import '../api_client.dart';
import '../theme.dart';

// 1. EXECUTIVE OVERVIEW
class ExecutiveOverviewSection extends StatelessWidget {
  const ExecutiveOverviewSection({super.key, required this.overview});
  final Map<String, dynamic> overview;

  @override
  Widget build(BuildContext context) {
    final fin = Map<String, dynamic>.from(overview['finance'] ?? {});
    final actual = Map<String, dynamic>.from(fin['actual'] ?? {});
    final target = Map<String, dynamic>.from(fin['provisional_month1_target'] ?? {});
    final pipeline = Map<String, dynamic>.from(overview['pipeline'] ?? {});
    final ai = Map<String, dynamic>.from(overview['ai_consumption'] ?? {});
    final cloud = Map<String, dynamic>.from(overview['cloud_status'] ?? {});
    final fb = overview['facebook_audit'] != null
        ? Map<String, dynamic>.from(overview['facebook_audit'])
        : null;
    final warnings = List<dynamic>.from((overview['early_warnings'] ?? {})['warnings'] ?? []);

    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const Text('النظرة التنفيذية — Power To Tech 5.0',
            style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 4),
        const Text(
          'أرقام حقيقية 100% من قاعدة البيانات بدون أي بيانات وهمية أو إيرادات غير محصلة.',
          style: TextStyle(color: PttColors.textSecondary, fontSize: 13),
        ),
        const SizedBox(height: 16),
        Wrap(
          spacing: 14,
          runSpacing: 14,
          children: [
            SizedBox(
              width: 240,
              child: kpiTile(
                'النقد المحصل المؤكد',
                '${actual['collected_cash_egp'] ?? 0} ج.م',
                'الهدف التخطيطي: ${target['target_collected_revenue_egp'] ?? 18494} ج.م',
                PttColors.emerald,
              ),
            ),
            SizedBox(
              width: 240,
              child: kpiTile(
                'فائض التشغيل النقدي',
                '${actual['operating_cash_surplus_egp'] ?? 0} ج.م',
                'هدف الشهر الأول: ≥ 10,000 ج.م',
                PttColors.cyan,
              ),
            ),
            SizedBox(
              width: 240,
              child: kpiTile(
                'العملاء الدافعون المؤكدون',
                '${actual['paying_customers_verified'] ?? 0} / 6',
                'MRR: ${actual['mrr_egp'] ?? 0} ج.م | فواتير غير مدفوعة: ${actual['unpaid_invoices_egp'] ?? 0}',
                PttColors.primary,
              ),
            ),
            SizedBox(
              width: 240,
              child: kpiTile(
                'خط المبيعات (Pipeline)',
                '${pipeline['total_opportunities'] ?? 0} فرصة حقيقية',
                'مؤهلة: ${pipeline['qualified_opportunities'] ?? 0} | عروض مخصصة: ${pipeline['demos_prepared'] ?? 0}',
                PttColors.amber,
              ),
            ),
            SizedBox(
              width: 240,
              child: kpiTile(
                'استهلاك الذكاء الاصطناعي',
                '${ai['total_tokens_used'] ?? 0} توكن',
                'المزودات المفعلة: ${(ai['active_providers'] as List? ?? []).join(', ')}',
                PttColors.cyan,
              ),
            ),
            SizedBox(
              width: 240,
              child: kpiTile(
                'السحابة والبنية التحتية',
                '${cloud['month_one_cash_spent_egp'] ?? 0} ج.م نقداً',
                'الحالة: ${cloud['status'] ?? 'local'}',
                PttColors.emerald,
              ),
            ),
          ],
        ),
        const SizedBox(height: 20),
        if (fb != null)
          pttCard(
            borderColor: PttColors.primary.withValues(alpha: 0.45),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(Icons.verified_outlined, color: PttColors.cyan),
                    const SizedBox(width: 8),
                    Text('نتيجة الفحص الفعلي لصفحة فيسبوك: ${fb['page_name']}',
                        style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                    const Spacer(),
                    statusChip('موصى بإعادة الإطلاق', PttColors.emerald),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  'الرابط: ${fb['canonical_url']}  |  Asset ID: ${fb['classic_page_id']}  |  المتابعون: ${fb['followers']}  |  آخر منشور: ${fb['last_post_date']}',
                  style: const TextStyle(color: PttColors.textSecondary, fontSize: 13),
                ),
                const SizedBox(height: 6),
                Text(
                  'الحالة: ${fb['monetization_status']}  |  إنستجرام: غير مربوط  |  واتساب: غير مربوط  |  حساب إعلاني: غير مربوط',
                  style: const TextStyle(color: PttColors.textPrimary, fontSize: 13),
                ),
              ],
            ),
          ),
        const SizedBox(height: 16),
        pttCard(
          borderColor: PttColors.amber.withValues(alpha: 0.45),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(Icons.warning_amber_rounded, color: PttColors.amber),
                  const SizedBox(width: 8),
                  Text('نظام الإنذار المبكر (${warnings.length} تنبيه)',
                      style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                ],
              ),
              const SizedBox(height: 10),
              for (final w in warnings)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      statusChip('${w['owner']}', PttColors.amber),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('${w['title_ar']}', style: const TextStyle(fontWeight: FontWeight.w700)),
                            Text('${w['detail']}', style: const TextStyle(color: PttColors.textSecondary, fontSize: 12)),
                          ],
                        ),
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

// 2. VIRTUAL COMPANY OFFICE — 30 AI EMPLOYEES & 7 LIGHTWEIGHT WORKERS
class VirtualOfficeSection extends StatefulWidget {
  const VirtualOfficeSection({
    super.key,
    required this.employeesData,
    required this.api,
    required this.onRefresh,
  });
  final Map<String, dynamic> employeesData;
  final PttApiClient api;
  final VoidCallback onRefresh;

  @override
  State<VirtualOfficeSection> createState() => _VirtualOfficeSectionState();
}

class _VirtualOfficeSectionState extends State<VirtualOfficeSection> {
  String _selectedDept = 'ALL';

  @override
  Widget build(BuildContext context) {
    final employees = List<dynamic>.from(widget.employeesData['employees'] ?? []);
    final workers = List<dynamic>.from(widget.employeesData['workers'] ?? []);
    final filtered = _selectedDept == 'ALL'
        ? employees
        : employees.where((e) => e['department_code'] == _selectedDept).toList();

    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        Row(
          children: [
            const Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('مكتب الشركة الافتراضي — 33 موظف ذكاء اصطناعي (بما فيهم عاصم وعمرو وبسمة)',
                      style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
                  Text('يعملون على 7 عمال تنفيذ خفاف (Lightweight Workers) — الحالة تعكس أحداث السيرفر الحقيقية فقط.',
                      style: TextStyle(color: PttColors.textSecondary, fontSize: 13)),
                ],
              ),
            ),
            statusChip('${workers.length} Workers', PttColors.cyan),
          ],
        ),
        const SizedBox(height: 14),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final code in ['ALL', 'A', 'B', 'C', 'D', 'E', 'F', 'G'])
              ChoiceChip(
                label: Text(code == 'ALL' ? 'الكل (${employees.length})' : 'قسم $code'),
                selected: _selectedDept == code,
                onSelected: (_) => setState(() => _selectedDept = code),
              ),
          ],
        ),
        const SizedBox(height: 16),
        Wrap(
          spacing: 14,
          runSpacing: 14,
          children: [
            for (final emp in filtered) _employeeCard(context, Map<String, dynamic>.from(emp)),
          ],
        ),
      ],
    );
  }

  Widget _employeeCard(BuildContext context, Map<String, dynamic> e) {
    final color = parseHexColor(e['avatar_color']?.toString());
    final status = e['status']?.toString() ?? 'idle';
    final statusColor = switch (status) {
      'active' => PttColors.emerald,
      'paused' => PttColors.amber,
      'stopped' => PttColors.danger,
      _ => PttColors.cyan,
    };

    return SizedBox(
      width: 315,
      child: pttCard(
        padding: const EdgeInsets.all(15),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                CircleAvatar(
                  backgroundColor: color.withValues(alpha: 0.2),
                  foregroundColor: color,
                  child: Text(e['name_ar'].toString().substring(0, 1),
                      style: const TextStyle(fontWeight: FontWeight.w800)),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${e['id']} — ${e['name_ar']} | ${e['name_en']}',
                          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                      Text('${e['role']}',
                          style: const TextStyle(color: PttColors.textSecondary, fontSize: 12)),
                    ],
                  ),
                ),
                statusChip(status, statusColor),
              ],
            ),
            const SizedBox(height: 10),
            Text('القسم: ${e['department']}  •  المدير: ${e['manager_id']}',
                style: const TextStyle(color: PttColors.textSecondary, fontSize: 12)),
            Text('العامل: ${e['worker_group']}',
                style: const TextStyle(color: PttColors.cyan, fontSize: 11)),
            const SizedBox(height: 8),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('المهام: ${e['tasks_completed']}', style: const TextStyle(fontSize: 12)),
                Text('التقييم: ${e['performance_score']}', style: const TextStyle(fontSize: 12, color: PttColors.emerald)),
                Text('توكنز: ${e['tokens_used']}', style: const TextStyle(fontSize: 12)),
                Text('أخطاء: ${e['error_count']}', style: const TextStyle(fontSize: 12, color: PttColors.amber)),
              ],
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                _ctrlBtn('تشغيل', PttColors.emerald, () async {
                  await widget.api.setEmployeeStatus(e['id'], 'idle');
                  widget.onRefresh();
                }),
                const SizedBox(width: 6),
                _ctrlBtn('إيقاف مؤقت', PttColors.amber, () async {
                  await widget.api.setEmployeeStatus(e['id'], 'paused');
                  widget.onRefresh();
                }),
                const SizedBox(width: 6),
                _ctrlBtn('إيقاف', PttColors.danger, () async {
                  await widget.api.setEmployeeStatus(e['id'], 'stopped');
                  widget.onRefresh();
                }),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _ctrlBtn(String label, Color c, VoidCallback onTap) {
    return Expanded(
      child: OutlinedButton(
        style: OutlinedButton.styleFrom(
          foregroundColor: c,
          side: BorderSide(color: c.withValues(alpha: 0.5)),
          padding: const EdgeInsets.symmetric(vertical: 6),
        ),
        onPressed: onTap,
        child: Text(label, style: const TextStyle(fontSize: 11)),
      ),
    );
  }
}

// 3. AGENT COMMUNICATION CENTER
class AgentCommsSection extends StatelessWidget {
  const AgentCommsSection({super.key, required this.tasks, required this.events});
  final List<dynamic> tasks;
  final List<dynamic> events;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const Text('مركز تواصل الوكلاء وعقود المهام (A2A)',
            style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 14),
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('عقود المهام المنفذة والنشطة (${tasks.length})',
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 10),
              if (tasks.isEmpty)
                const Text('لم تُنفذ مهام بعد — جرب إرسال أمر من شريط أوامر المؤسس بالأعلى!',
                    style: TextStyle(color: PttColors.textSecondary)),
              for (final t in tasks.take(12))
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: PttColors.surfaceAlt,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            statusChip('${t['id']}', PttColors.primary),
                            const SizedBox(width: 8),
                            Text('${t['requester_employee_id']} ← ${t['assigned_employee_id']}',
                                style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                            const Spacer(),
                            statusChip('${t['status']}', t['status'] == 'completed' ? PttColors.emerald : PttColors.amber),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text('${t['objective']}', style: const TextStyle(fontSize: 13)),
                        if ((t['completion_evidence'] ?? '').toString().isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Text('الدليل: ${t['completion_evidence']}',
                                style: const TextStyle(color: PttColors.emerald, fontSize: 12)),
                          ),
                      ],
                    ),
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
              Text('سجل الأحداث الحي للشركة (Event Bus — آخر ${events.length} حدث)',
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 10),
              for (final ev in events.take(20))
                Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Text(
                    '[${ev['created_at']}] (${ev['actor_id']}) ${ev['event_type']} — ${ev['payload']}',
                    style: const TextStyle(color: PttColors.textSecondary, fontSize: 12),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

// 4. SALES CRM (20 REAL LEADS + APPROVAL QUEUE + 5 DEMOS)
class SalesCrmSection extends StatelessWidget {
  const SalesCrmSection({
    super.key,
    required this.leads,
    required this.outreach,
    required this.demos,
    required this.api,
    required this.onRefresh,
  });
  final List<dynamic> leads;
  final List<dynamic> outreach;
  final List<dynamic> demos;
  final PttApiClient api;
  final VoidCallback onRefresh;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const Text('إدارة المبيعات (Sales CRM) وقائمة موافقة التواصل الأول',
            style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 14),
        pttCard(
          borderColor: PttColors.amber.withValues(alpha: 0.45),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('قائمة انتظار موافقة المؤسس على التواصل الأول (${outreach.length})',
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 10),
              for (final o in outreach)
                Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: PttColors.surfaceAlt,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Text('${o['business_name']} (${o['city']})',
                              style: const TextStyle(fontWeight: FontWeight.w700)),
                          const Spacer(),
                          statusChip('${o['status']}', o['status'] == 'approved' ? PttColors.emerald : PttColors.amber),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text('${o['message_ar']}', style: const TextStyle(fontSize: 13)),
                      const SizedBox(height: 8),
                      if (o['status'] == 'pending_review')
                        Row(
                          children: [
                            ElevatedButton.icon(
                              icon: const Icon(Icons.check, size: 16),
                              label: const Text('اعتماد الرسالة'),
                              onPressed: () async {
                                await api.decideOutreach(o['id'], true);
                                onRefresh();
                              },
                            ),
                            const SizedBox(width: 8),
                            OutlinedButton(
                              onPressed: () async {
                                await api.decideOutreach(o['id'], false);
                                onRefresh();
                              },
                              child: const Text('رفض'),
                            ),
                          ],
                        ),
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
              Text('العروض المخصصة الجاهزة من سلمى (${demos.length} Private HTML Demos)',
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 10),
              for (final d in demos)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text('${d['business_name']} — ${d['offer_price_egp']} ج.م/شهر'),
                  subtitle: Text('${d['id']} | الرابط: ${api.baseUrl}${d['html_path']} | ينتهي: ${d['expires_at'].toString().substring(0, 10)}'),
                  trailing: statusChip('${d['status']}', PttColors.emerald),
                ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('قاعدة الفرص التجارية المصرية الحقيقية الموثقة (${leads.length})',
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 10),
              for (final l in leads)
                Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: PttColors.surfaceAlt,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('${l['business_name']} — ${l['industry']} (${l['city']})',
                                style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                            Text('المصدر: ${l['source_url']} | المحرك: ${l['source_engine']}',
                                style: const TextStyle(color: PttColors.textSecondary, fontSize: 11)),
                          ],
                        ),
                      ),
                      statusChip('تأهيل ${l['qualification_score']}%', PttColors.cyan),
                      const SizedBox(width: 6),
                      statusChip('${l['stage']}', PttColors.primary),
                      const SizedBox(width: 6),
                      statusChip(l['assigned_closer_id'] == 'EMP-016' ? 'أحمد' : 'رنا', PttColors.amber),
                      const SizedBox(width: 6),
                      OutlinedButton(
                        onPressed: () async {
                          await api.runLeadCollaboration(l['id'].toString());
                          onRefresh();
                        },
                        child: const Text('ديمو + 5 وكلاء', style: TextStyle(fontSize: 11)),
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

// 5. MARKETING STUDIO
class MarketingStudioSection extends StatelessWidget {
  const MarketingStudioSection({
    super.key,
    required this.calendarData,
    required this.competitors,
    required this.api,
    required this.onRefresh,
  });
  final Map<String, dynamic> calendarData;
  final List<dynamic> competitors;
  final PttApiClient api;
  final VoidCallback onRefresh;

  @override
  Widget build(BuildContext context) {
    final items = List<dynamic>.from(calendarData['items'] ?? []);
    final videos = List<dynamic>.from(calendarData['promo_videos'] ?? []);

    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const Text('استوديو التسويق والفيديو والذكاء التنافسي',
            style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 14),
        pttCard(
          borderColor: PttColors.emerald.withValues(alpha: 0.45),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('أول فيديو تسويقي حقيقي بصوت مصري (4 نسخ MP4 1080×1920 — EMP-011 فارس)',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              for (final v in videos)
                Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Row(
                    children: [
                      const Icon(Icons.play_circle_fill, color: PttColors.emerald, size: 18),
                      const SizedBox(width: 8),
                      Expanded(child: Text('${v['label_ar']} — ${api.baseUrl}${v['url']}', style: const TextStyle(fontSize: 13))),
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
              Text('مقارنة أسعار المنافسين الموثقة في السوق المصري (${competitors.length} منافس — مريم EMP-006)',
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 10),
              for (final c in competitors)
                Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(color: PttColors.surfaceAlt, borderRadius: BorderRadius.circular(10)),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Text('${c['name']}', style: const TextStyle(fontWeight: FontWeight.w700)),
                          const Spacer(),
                          statusChip('${c['category']}', PttColors.cyan),
                        ],
                      ),
                      Text('الأسعار: ${c['package_price']}', style: const TextStyle(color: PttColors.emerald, fontSize: 12)),
                      Text('نقطة الضعف: ${c['weaknesses']}  |  المصدر: ${c['official_source']} (${c['research_date']})',
                          style: const TextStyle(color: PttColors.textSecondary, fontSize: 11)),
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
              Text('خطة المحتوى المتجددة لـ 30 يوم (بانتظار اعتماد المؤسس — ${items.length} منشور/فيديو)',
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 10),
              for (final it in items.take(15))
                Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(color: PttColors.surfaceAlt, borderRadius: BorderRadius.circular(10)),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('يوم ${it['day_number']} • ${it['title_ar']} (${it['target_industry']})',
                                style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                            Text('${it['body_ar']}',
                                maxLines: 2, overflow: TextOverflow.ellipsis,
                                style: const TextStyle(color: PttColors.textSecondary, fontSize: 12)),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      if (it['founder_approval_status'] == 'pending_approval')
                        ElevatedButton(
                          onPressed: () async {
                            await api.decideContent(it['id'], true);
                            onRefresh();
                          },
                          child: const Text('اعتماد'),
                        )
                      else
                        statusChip('${it['founder_approval_status']}', PttColors.emerald),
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
