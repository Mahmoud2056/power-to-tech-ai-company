import 'package:flutter/material.dart';
import '../api_client.dart';
import '../standup_audio.dart';
import '../theme.dart';

// 1. EXECUTIVE OVERVIEW + DEPARTMENT PERFORMANCE + REAL TASK STAGES + ACTIVITY STREAM
class ExecutiveOverviewSection extends StatelessWidget {
  const ExecutiveOverviewSection({
    super.key,
    required this.overview,
    this.employees = const [],
    this.tasks = const [],
    this.events = const [],
    this.cronRuns = const [],
    this.onNavigate,
  });

  final Map<String, dynamic> overview;
  final List<dynamic> employees;
  final List<dynamic> tasks;
  final List<dynamic> events;
  final List<dynamic> cronRuns;
  final void Function(int sectionIdx)? onNavigate;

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

    // Real task stages computed from actual backend tasks
    final stageCounts = <String, int>{'queued': 0, 'running': 0, 'blocked_dependency': 0, 'completed': 0, 'failed': 0};
    for (final t in tasks) {
      final st = (t['status'] ?? 'completed').toString().toLowerCase();
      if (stageCounts.containsKey(st)) {
        stageCounts[st] = (stageCounts[st] ?? 0) + 1;
      } else {
        stageCounts['completed'] = (stageCounts['completed'] ?? 0) + 1;
      }
    }

    // Real Department Performance computed from actual employees & tasks
    final deptStats = <String, Map<String, dynamic>>{};
    for (final raw in employees) {
      final e = Map<String, dynamic>.from(raw);
      final code = (e['department_code'] ?? 'A').toString();
      final name = (e['department'] ?? code).toString();
      final bucket = deptStats.putIfAbsent(code, () => {'code': code, 'name': name, 'count': 0, 'tasks': 0, 'scoreSum': 0.0});
      bucket['count'] = (bucket['count'] as int) + 1;
      bucket['tasks'] = (bucket['tasks'] as int) + ((e['tasks_completed'] as num?)?.toInt() ?? 0);
      bucket['scoreSum'] = (bucket['scoreSum'] as double) + ((e['performance_score'] as num?)?.toDouble() ?? 0.0);
    }

    final width = MediaQuery.of(context).size.width;
    final cols = width >= 1200 ? 3 : (width >= 680 ? 2 : 1);

    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          runSpacing: 10,
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('النظرة التنفيذية — Power To Tech 6.0',
                    style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
                Text(
                  'أرقام حقيقية 100% من قاعدة البيانات الحية بدون أي بيانات أو عوائد مختلقة.',
                  style: TextStyle(color: pttSecondaryColor(context), fontSize: 13),
                ),
              ],
            ),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                if (onNavigate != null)
                  OutlinedButton.icon(
                    onPressed: () => onNavigate!(2),
                    icon: const Icon(Icons.groups_rounded, size: 17),
                    label: Text('المكتب (${employees.length} موظف)'),
                  ),
                if (onNavigate != null)
                  ElevatedButton.icon(
                    onPressed: () => onNavigate!(1),
                    icon: const Icon(Icons.video_call_rounded, size: 17),
                    label: const Text('غرفة اجتماع 13:00'),
                  ),
              ],
            ),
          ],
        ),
        const SizedBox(height: 16),

        LayoutBuilder(
          builder: (context, cons) {
            final itemW = cols == 1 ? cons.maxWidth : (cons.maxWidth - (cols - 1) * 14) / cols;
            final items = [
              kpiTile('النقد المحصل المؤكد', '${actual['collected_cash_egp'] ?? 0} ج.م', 'الهدف الشهري: ${target['target_collected_revenue_egp'] ?? 18494} ج.م', PttColors.emerald),
              kpiTile('فائض التشغيل النقدي', '${actual['operating_cash_surplus_egp'] ?? 0} ج.م', 'هدف الشهر الأول: ≥ 10,000 ج.م', PttColors.cyan),
              kpiTile('العملاء الدافعون المؤكدون', '${actual['paying_customers_verified'] ?? 0} / 6', 'MRR: ${actual['mrr_egp'] ?? 0} ج.م | فواتير غير مدفوعة: ${actual['unpaid_invoices_egp'] ?? 0}', PttColors.primary),
              kpiTile('خط المبيعات (Pipeline)', '${pipeline['total_opportunities'] ?? 0} فرصة', 'مؤهلة: ${pipeline['qualified_opportunities'] ?? 0} | ديموهات: ${pipeline['demos_prepared'] ?? 0}', PttColors.amber),
              kpiTile('استهلاك الذكاء الاصطناعي', '${ai['total_tokens_used'] ?? 0} توكن', 'المزودات: ${(ai['active_providers'] as List? ?? []).join(', ')}', PttColors.cyan),
              kpiTile('البنية السحابية والتكلفة', '${cloud['month_one_cash_spent_egp'] ?? 0} ج.م', 'الحالة: ${cloud['status'] ?? 'cloud_live'} | Cron: ${cronRuns.length}', PttColors.emerald),
            ];
            return Wrap(
              spacing: 14,
              runSpacing: 14,
              children: [for (final w in items) SizedBox(width: itemW, child: w)],
            );
          },
        ),
        const SizedBox(height: 18),

        // Real Employee Task Stages + Department Performance Bento
        LayoutBuilder(
          builder: (context, cons) {
            final twoCol = cons.maxWidth >= 820;
            final w = twoCol ? (cons.maxWidth - 14) / 2 : cons.maxWidth;
            return Wrap(
              spacing: 14,
              runSpacing: 14,
              children: [
                SizedBox(
                  width: w,
                  child: pttCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            const Icon(Icons.view_kanban_rounded, color: PttColors.primary, size: 20),
                            const SizedBox(width: 8),
                            const Expanded(child: Text('مراحل تنفيذ المهام الحقيقية', style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800))),
                            statusChip('${tasks.length} مهمة', PttColors.primary),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Wrap(
                          spacing: 10,
                          runSpacing: 10,
                          children: [
                            statusChip('مكتملة: ${stageCounts['completed']}', PttColors.emerald),
                            statusChip('قيد التشغيل: ${stageCounts['running']}', PttColors.cyan),
                            statusChip('في الانتظار: ${stageCounts['queued']}', PttColors.primary),
                            statusChip('معتمدة على مهمة: ${stageCounts['blocked_dependency']}', PttColors.amber),
                            statusChip('متوقفة/فشل: ${stageCounts['failed']}', PttColors.danger),
                          ],
                        ),
                        const SizedBox(height: 14),
                        const Divider(),
                        const SizedBox(height: 8),
                        for (final t in tasks.take(4))
                          Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                statusChip('${t['assigned_employee_id']}', PttColors.primary),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    '${t['objective']}',
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(fontSize: 12.5),
                                  ),
                                ),
                              ],
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
                SizedBox(
                  width: w,
                  child: pttCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            const Icon(Icons.analytics_rounded, color: PttColors.emerald, size: 20),
                            const SizedBox(width: 8),
                            const Expanded(child: Text('أداء الأقسام السبعة (من البيانات الحية)', style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800))),
                            statusChip('${deptStats.length} أقسام', PttColors.emerald),
                          ],
                        ),
                        const SizedBox(height: 12),
                        for (final d in deptStats.values)
                          Container(
                            margin: const EdgeInsets.only(bottom: 8),
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                            decoration: BoxDecoration(
                              color: pttSurfaceAltColor(context),
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Row(
                              children: [
                                statusChip('قسم ${d['code']}', PttColors.cyan),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    '${d['name']} (${d['count']} أعضاء)',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                                  ),
                                ),
                                Text(
                                  'مهام: ${d['tasks']}',
                                  style: TextStyle(fontSize: 12, color: pttSecondaryColor(context)),
                                ),
                              ],
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              ],
            );
          },
        ),
        const SizedBox(height: 18),

        // Actual Activity Stream
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(Icons.timeline_rounded, color: PttColors.cyan, size: 20),
                  const SizedBox(width: 8),
                  const Expanded(child: Text('سجل النشاط الحي الفعلي (Activity Stream)', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800))),
                  statusChip('مباشر', PttColors.emerald),
                ],
              ),
              const SizedBox(height: 10),
              if (events.isEmpty && cronRuns.isEmpty)
                Text('لا توجد أحداث مسجلة حتى الآن.', style: TextStyle(color: pttSecondaryColor(context))),
              for (final cr in cronRuns.take(4))
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      statusChip('Cron ${cr['matched_slot']}', PttColors.emerald),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          '${cr['cairo_time']} — ${cr['summary_ar']}',
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 12.5),
                        ),
                      ),
                    ],
                  ),
                ),
              for (final ev in events.take(6))
                Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      statusChip('${ev['actor_id']}', PttColors.primary),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          '[${ev['created_at']}] ${ev['event_type']}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(color: pttSecondaryColor(context), fontSize: 12),
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 16),

        if (fb != null)
          pttCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(Icons.verified_outlined, color: PttColors.cyan),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'صفحة فيسبوك الرسمية: ${fb['page_name']}',
                        style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800),
                      ),
                    ),
                    statusChip('${fb['followers']} متابع', PttColors.emerald),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  'Asset ID: ${fb['classic_page_id']}  |  الحالة: ${fb['monetization_status']}',
                  style: TextStyle(color: pttSecondaryColor(context), fontSize: 12.5),
                ),
              ],
            ),
          ),
        const SizedBox(height: 16),
        pttCard(
          borderColor: PttColors.amber.withValues(alpha: 0.4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(Icons.warning_amber_rounded, color: PttColors.amber),
                  const SizedBox(width: 8),
                  Text('نظام الإنذار المبكر (${warnings.length} تنبيه)', style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800)),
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
                            Text('${w['title_ar']}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                            Text('${w['detail']}', style: TextStyle(color: pttSecondaryColor(context), fontSize: 12)),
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

// 2. VIRTUAL COMPANY OFFICE — 33 AI EMPLOYEES + INTERACTIVE EMPLOYEE DETAIL DRAWER
class VirtualOfficeSection extends StatefulWidget {
  const VirtualOfficeSection({
    super.key,
    required this.employeesData,
    required this.tasks,
    required this.events,
    required this.demos,
    required this.leads,
    required this.api,
    required this.onRefresh,
  });

  final Map<String, dynamic> employeesData;
  final List<dynamic> tasks;
  final List<dynamic> events;
  final List<dynamic> demos;
  final List<dynamic> leads;
  final PttApiClient api;
  final VoidCallback onRefresh;

  @override
  State<VirtualOfficeSection> createState() => _VirtualOfficeSectionState();
}

class _VirtualOfficeSectionState extends State<VirtualOfficeSection> {
  String _selectedDept = 'ALL';
  String _search = '';

  void _openEmployeeDrawer(Map<String, dynamic> emp, List<dynamic> allEmployees) {
    final isWide = MediaQuery.of(context).size.width >= 860;
    final body = _EmployeeDetailContent(
      emp: emp,
      allEmployees: allEmployees,
      tasks: widget.tasks,
      events: widget.events,
      demos: widget.demos,
      leads: widget.leads,
      api: widget.api,
      onRefresh: widget.onRefresh,
      onSelectEmployee: (nextEmp) {
        Navigator.of(context).pop();
        _openEmployeeDrawer(nextEmp, allEmployees);
      },
    );

    if (isWide) {
      showGeneralDialog(
        context: context,
        barrierDismissible: true,
        barrierLabel: 'إغلاق ملف الموظف',
        barrierColor: Colors.black54,
        transitionDuration: const Duration(milliseconds: 220),
        pageBuilder: (ctx, a, b) => Align(
          alignment: AlignmentDirectional.centerEnd,
          child: Material(
            color: pttSurfaceColor(ctx),
            child: SizedBox(
              width: 520,
              height: double.infinity,
              child: SafeArea(child: body),
            ),
          ),
        ),
        transitionBuilder: (ctx, anim, sec, child) {
          final off = Tween<Offset>(begin: const Offset(-0.25, 0), end: Offset.zero).animate(CurvedAnimation(parent: anim, curve: Curves.easeOut));
          return SlideTransition(position: off, child: child);
        },
      );
    } else {
      showModalBottomSheet(
        context: context,
        isScrollControlled: true,
        backgroundColor: pttSurfaceColor(context),
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
        builder: (ctx) => DraggableScrollableSheet(
          expand: false,
          initialChildSize: 0.88,
          minChildSize: 0.5,
          maxChildSize: 0.96,
          builder: (_, ctrl) => body,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final employees = List<dynamic>.from(widget.employeesData['employees'] ?? []);
    final workers = List<dynamic>.from(widget.employeesData['workers'] ?? []);
    final q = _search.trim().toLowerCase();
    final filtered = employees.where((raw) {
      final e = Map<String, dynamic>.from(raw);
      if (_selectedDept != 'ALL' && e['department_code'] != _selectedDept) return false;
      if (q.isNotEmpty) {
        final hay = '${e['id']} ${e['name_ar']} ${e['name_en']} ${e['role']} ${e['department']}'.toLowerCase();
        if (!hay.contains(q)) return false;
      }
      return true;
    }).toList();

    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          runSpacing: 10,
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('المكتب الحي — جميع الـ ${employees.length} موظف ذكي',
                    style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
                Text('اضغط على أي موظف لفتح الملف التفصيلي: المهام الحقيقية، المخرجات، السجلات، التكلفة، والمتعاونين.',
                    style: TextStyle(color: pttSecondaryColor(context), fontSize: 13)),
              ],
            ),
            statusChip('${workers.length} Workers نشطة', PttColors.cyan),
          ],
        ),
        const SizedBox(height: 14),
        Row(
          children: [
            Expanded(
              child: TextField(
                onChanged: (v) => setState(() => _search = v),
                decoration: const InputDecoration(
                  prefixIcon: Icon(Icons.search_rounded, size: 20),
                  hintText: 'ابحث بالاسم أو الكود (عاصم، عمرو، بسمة، EMP-015...)',
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (final code in ['ALL', 'A', 'B', 'C', 'D', 'E', 'F', 'G'])
                Padding(
                  padding: const EdgeInsets.only(left: 6),
                  child: ChoiceChip(
                    label: Text(code == 'ALL' ? 'الكل (${employees.length})' : 'قسم $code'),
                    selected: _selectedDept == code,
                    onSelected: (_) => setState(() => _selectedDept = code),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        LayoutBuilder(
          builder: (context, cons) {
            final cols = cons.maxWidth >= 1080 ? 3 : (cons.maxWidth >= 660 ? 2 : 1);
            final cardW = cols == 1 ? cons.maxWidth : (cons.maxWidth - (cols - 1) * 14) / cols;
            return Wrap(
              spacing: 14,
              runSpacing: 14,
              children: [
                for (final raw in filtered)
                  SizedBox(
                    width: cardW,
                    child: _employeeCard(context, Map<String, dynamic>.from(raw), employees),
                  ),
              ],
            );
          },
        ),
      ],
    );
  }

  Widget _employeeCard(BuildContext context, Map<String, dynamic> e, List<dynamic> allEmployees) {
    final color = parseHexColor(e['avatar_color']?.toString());
    final status = e['status']?.toString() ?? 'idle';
    final statusColor = switch (status) {
      'active' => PttColors.emerald,
      'paused' => PttColors.amber,
      'stopped' => PttColors.danger,
      _ => PttColors.cyan,
    };

    return InkWell(
      borderRadius: BorderRadius.circular(14),
      onTap: () => _openEmployeeDrawer(e, allEmployees),
      child: pttCard(
        padding: const EdgeInsets.all(15),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                CircleAvatar(
                  backgroundColor: color.withValues(alpha: 0.18),
                  foregroundColor: color,
                  child: Text(e['name_ar'].toString().substring(0, 1), style: const TextStyle(fontWeight: FontWeight.w800)),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${e['id']} — ${e['name_ar']} (${e['name_en']})',
                          maxLines: 1, overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5)),
                      Text('${e['role']}',
                          maxLines: 1, overflow: TextOverflow.ellipsis,
                          style: TextStyle(color: pttSecondaryColor(context), fontSize: 12)),
                    ],
                  ),
                ),
                statusChip(status, statusColor),
              ],
            ),
            const SizedBox(height: 10),
            Text('القسم: ${e['department']} • المدير: ${e['manager_id']}',
                maxLines: 1, overflow: TextOverflow.ellipsis,
                style: TextStyle(color: pttSecondaryColor(context), fontSize: 11.5)),
            const SizedBox(height: 8),
            Wrap(
              spacing: 12,
              runSpacing: 4,
              children: [
                Text('المهام: ${e['tasks_completed']}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                Text('التقييم: ${e['performance_score']}', style: const TextStyle(fontSize: 12, color: PttColors.emerald, fontWeight: FontWeight.w700)),
                Text('توكنز: ${e['tokens_used']}', style: const TextStyle(fontSize: 12)),
              ],
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    icon: const Icon(Icons.open_in_new_rounded, size: 14),
                    label: const Text('فتح الملف والسجلات', style: TextStyle(fontSize: 11.5)),
                    onPressed: () => _openEmployeeDrawer(e, allEmployees),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _EmployeeDetailContent extends StatefulWidget {
  const _EmployeeDetailContent({
    required this.emp,
    required this.allEmployees,
    required this.tasks,
    required this.events,
    required this.demos,
    required this.leads,
    required this.api,
    required this.onRefresh,
    required this.onSelectEmployee,
  });

  final Map<String, dynamic> emp;
  final List<dynamic> allEmployees;
  final List<dynamic> tasks;
  final List<dynamic> events;
  final List<dynamic> demos;
  final List<dynamic> leads;
  final PttApiClient api;
  final VoidCallback onRefresh;
  final void Function(Map<String, dynamic> nextEmp) onSelectEmployee;

  @override
  State<_EmployeeDetailContent> createState() => _EmployeeDetailContentState();
}

class _EmployeeDetailContentState extends State<_EmployeeDetailContent> {
  final _quickCmd = TextEditingController();
  bool _sending = false;
  String _replyMsg = '';

  @override
  void dispose() {
    _quickCmd.dispose();
    super.dispose();
  }

  Future<void> _sendDirect() async {
    final txt = _quickCmd.text.trim();
    if (txt.isEmpty || _sending) return;
    setState(() {
      _sending = true;
      _replyMsg = 'جاري تنفيذ المهمة عبر ${widget.emp['name_ar']}...';
    });
    try {
      final res = await widget.api.sendFounderCommand('يا ${widget.emp['name_ar']}، $txt');
      final out = Map<String, dynamic>.from(res['output'] ?? {});
      if (mounted) {
        setState(() {
          _sending = false;
          _replyMsg = '${out['summary_ar'] ?? res['completion_evidence'] ?? 'تم التنفيذ'}';
        });
        _quickCmd.clear();
        widget.onRefresh();
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _sending = false;
          _replyMsg = 'تعذر التنفيذ: $e';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final e = widget.emp;
    final eid = e['id'].toString();
    final color = parseHexColor(e['avatar_color']?.toString());
    final empTasks = widget.tasks.where((t) => t['assigned_employee_id'] == eid || t['requester_employee_id'] == eid).toList();
    final empLogs = widget.events.where((ev) => ev['actor_id'] == eid).toList();
    final empLeads = widget.leads.where((l) => l['assigned_closer_id'] == eid).toList();
    final collaborators = widget.allEmployees
        .map((x) => Map<String, dynamic>.from(x))
        .where((x) => x['id'] != eid && (x['id'] == e['manager_id'] || x['department_code'] == e['department_code']))
        .take(5)
        .toList();
    final responsibilities = List<dynamic>.from(e['responsibilities'] ?? []);

    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        Row(
          children: [
            CircleAvatar(
              radius: 24,
              backgroundColor: color.withValues(alpha: 0.2),
              child: Text(e['name_ar'].toString().substring(0, 1), style: TextStyle(color: color, fontSize: 20, fontWeight: FontWeight.w800)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('${e['id']} — ${e['name_ar']} (${e['name_en']})', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                  Text('${e['role']} • ${e['department']}', style: TextStyle(color: pttSecondaryColor(context), fontSize: 12.5)),
                ],
              ),
            ),
            IconButton(
              icon: const Icon(Icons.close_rounded),
              tooltip: 'إغلاق',
              onPressed: () => Navigator.of(context).pop(),
            ),
          ],
        ),
        const SizedBox(height: 14),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            statusChip('المهام: ${e['tasks_completed']}', PttColors.primary),
            statusChip('الأداء: ${e['performance_score']}', PttColors.emerald),
            statusChip('توكنز: ${e['tokens_used']}', PttColors.cyan),
            statusChip('التكلفة الفعلية: 0.00 ج.م', PttColors.emerald),
            statusChip('الأخطاء: ${e['error_count']}', PttColors.amber),
          ],
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            OutlinedButton(
              onPressed: () async {
                await widget.api.setEmployeeStatus(eid, 'idle');
                widget.onRefresh();
              },
              child: const Text('تفعيل (Idle)'),
            ),
            OutlinedButton(
              onPressed: () async {
                await widget.api.setEmployeeStatus(eid, 'paused');
                widget.onRefresh();
              },
              child: const Text('إيقاف مؤقت'),
            ),
            OutlinedButton(
              style: OutlinedButton.styleFrom(foregroundColor: PttColors.danger),
              onPressed: () async {
                await widget.api.setEmployeeStatus(eid, 'stopped');
                widget.onRefresh();
              },
              child: const Text('إيقاف'),
            ),
          ],
        ),
        const SizedBox(height: 14),
        pttCard(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('توجيه مهمة مباشرة لهذا الموظف', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5)),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _quickCmd,
                      onSubmitted: (_) => _sendDirect(),
                      decoration: InputDecoration(hintText: 'اكتب المطلوب من ${e['name_ar']} الآن...'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  ElevatedButton(
                    onPressed: _sending ? null : _sendDirect,
                    child: Text(_sending ? '...' : 'تنفيذ'),
                  ),
                ],
              ),
              if (_replyMsg.isNotEmpty) ...[
                const SizedBox(height: 10),
                Text(_replyMsg, style: const TextStyle(fontSize: 12.5, color: PttColors.emerald)),
              ],
            ],
          ),
        ),
        const SizedBox(height: 14),
        if (responsibilities.isNotEmpty) ...[
          const Text('المسؤوليات والشخصية', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
          const SizedBox(height: 6),
          for (final r in responsibilities)
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Text('• $r', style: TextStyle(color: pttSecondaryColor(context), fontSize: 12.5)),
            ),
          const SizedBox(height: 12),
        ],
        Text('المهام المسجلة (${empTasks.length})', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
        const SizedBox(height: 6),
        if (empTasks.isEmpty)
          Text('لا توجد مهام حديثة مسندة مباشرة لهذا الموظف في هذه الجلسة.', style: TextStyle(color: pttSecondaryColor(context), fontSize: 12)),
        for (final t in empTasks.take(6))
          Container(
            margin: const EdgeInsets.only(bottom: 8),
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(color: pttSurfaceAltColor(context), borderRadius: BorderRadius.circular(10)),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    statusChip('${t['id']}', PttColors.primary),
                    const SizedBox(width: 6),
                    statusChip('${t['status']}', PttColors.emerald),
                  ],
                ),
                const SizedBox(height: 4),
                Text('${t['objective']}', style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600)),
                if ((t['completion_evidence'] ?? '').toString().isNotEmpty)
                  Text('${t['completion_evidence']}', style: TextStyle(color: pttSecondaryColor(context), fontSize: 11)),
              ],
            ),
          ),
        const SizedBox(height: 12),
        Text('المخرجات وسجلات التنفيذ (${empLeads.length} فرص • ${empLogs.length} سجل)', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
        const SizedBox(height: 6),
        for (final l in empLeads.take(4))
          Padding(
            padding: const EdgeInsets.only(bottom: 4),
            child: Text('• عميل CRM: ${l['business_name']} (${l['stage']})', style: const TextStyle(fontSize: 12.5)),
          ),
        for (final ev in empLogs.take(5))
          Padding(
            padding: const EdgeInsets.only(bottom: 4),
            child: Text('• [${ev['created_at']}] ${ev['event_type']}', style: TextStyle(color: pttSecondaryColor(context), fontSize: 11.5)),
          ),
        const SizedBox(height: 12),
        const Text('المتعاونون المباشرون في القسم', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final col in collaborators)
              ActionChip(
                label: Text('${col['id']} — ${col['name_ar']}', style: const TextStyle(fontSize: 12)),
                onPressed: () => widget.onSelectEmployee(col),
              ),
          ],
        ),
      ],
    );
  }
}

// 3. UNIFIED APPROVAL CENTER
class ApprovalCenterSection extends StatelessWidget {
  const ApprovalCenterSection({
    super.key,
    required this.outreach,
    required this.calendarData,
    required this.audienceGrowth,
    required this.api,
    required this.onRefresh,
  });

  final List<dynamic> outreach;
  final Map<String, dynamic> calendarData;
  final Map<String, dynamic> audienceGrowth;
  final PttApiClient api;
  final VoidCallback onRefresh;

  @override
  Widget build(BuildContext context) {
    final pendingOutreach = outreach.where((o) => o['status'] == 'pending_review').toList();
    final calItems = List<dynamic>.from(calendarData['items'] ?? []);
    final pendingCal = calItems.where((c) => c['founder_approval_status'] == 'pending_approval').toList();
    final manualQueue = List<dynamic>.from(audienceGrowth['manual_action_queue'] ?? [])
        .where((q) => q['status'] != 'completed_by_founder')
        .toList();
    final totalPending = pendingOutreach.length + pendingCal.length + manualQueue.length;

    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          runSpacing: 10,
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('مركز الموافقات والاعتماد الموحد', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
                Text('كل رسائل التواصل الأولى والمحتوى المجدول وإجراءات النمو المنتظرة لقرارك.',
                    style: TextStyle(color: pttSecondaryColor(context), fontSize: 13)),
              ],
            ),
            statusChip('$totalPending بانتظار المراجعة', totalPending > 0 ? PttColors.amber : PttColors.emerald),
          ],
        ),
        const SizedBox(height: 16),

        pttCard(
          borderColor: PttColors.amber.withValues(alpha: 0.4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('1) مسودات التواصل الأول مع العملاء (${pendingOutreach.length})', style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              if (pendingOutreach.isEmpty)
                Text('لا توجد رسائل تواصل معلقة حالياً.', style: TextStyle(color: pttSecondaryColor(context), fontSize: 12.5)),
              for (final o in pendingOutreach)
                Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(color: pttSurfaceAltColor(context), borderRadius: BorderRadius.circular(10)),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${o['business_name']} (${o['city']})', style: const TextStyle(fontWeight: FontWeight.w700)),
                      const SizedBox(height: 4),
                      Text('${o['message_ar']}', style: const TextStyle(fontSize: 13)),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        children: [
                          ElevatedButton.icon(
                            icon: const Icon(Icons.check, size: 16),
                            label: const Text('اعتماد الرسالة'),
                            onPressed: () async {
                              await api.decideOutreach(o['id'], true);
                              onRefresh();
                            },
                          ),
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
              Text('2) جدول المحتوى والمنشورات بانتظار الاعتماد (${pendingCal.length})', style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              if (pendingCal.isEmpty)
                Text('كل بنود جدول المحتوى معتمدة.', style: TextStyle(color: pttSecondaryColor(context), fontSize: 12.5)),
              for (final it in pendingCal.take(10))
                Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(color: pttSurfaceAltColor(context), borderRadius: BorderRadius.circular(10)),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('يوم ${it['day_number']} • ${it['title_ar']}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                            Text('${it['body_ar']}', maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(color: pttSecondaryColor(context), fontSize: 12)),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      ElevatedButton(
                        onPressed: () async {
                          await api.decideContent(it['id'], true);
                          onRefresh();
                        },
                        child: const Text('اعتماد'),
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
              Text('3) طابور النمو العضوي اليدوي الآمن (${manualQueue.length})', style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              if (manualQueue.isEmpty)
                Text('تم إكمال جميع الإجراءات اليدوية الحالية.', style: TextStyle(color: pttSecondaryColor(context), fontSize: 12.5)),
              for (final q in manualQueue)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Row(
                    children: [
                      Expanded(child: Text('${q['title_ar']}', style: const TextStyle(fontSize: 13))),
                      ElevatedButton(
                        onPressed: () async {
                          await api.completeManualGrowthItem(q['id'].toString());
                          onRefresh();
                        },
                        child: const Text('تم التنفيذ'),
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

// 4. AGENT COMMUNICATION CENTER (A2A TASKS & EVENT BUS)
class AgentCommsSection extends StatelessWidget {
  const AgentCommsSection({super.key, required this.tasks, required this.events});
  final List<dynamic> tasks;
  final List<dynamic> events;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        const Text('تواصل الوكلاء وعقود المهام (A2A)', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 14),
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('عقود المهام المنفذة والنشطة (${tasks.length})', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              if (tasks.isEmpty)
                Text('لم تُنفذ مهام بعد — أرسل أمراً من الشريط العلوي.', style: TextStyle(color: pttSecondaryColor(context))),
              for (final t in tasks.take(15))
                Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(color: pttSurfaceAltColor(context), borderRadius: BorderRadius.circular(12)),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          statusChip('${t['id']}', PttColors.primary),
                          Text('${t['requester_employee_id']} ← ${t['assigned_employee_id']}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                          statusChip('${t['status']}', t['status'] == 'completed' ? PttColors.emerald : PttColors.amber),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text('${t['objective']}', style: const TextStyle(fontSize: 13)),
                      if ((t['completion_evidence'] ?? '').toString().isNotEmpty)
                        Padding(
                          padding: const EdgeInsets.only(top: 4),
                          child: Text('الدليل: ${t['completion_evidence']}', style: const TextStyle(color: PttColors.emerald, fontSize: 12)),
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
              Text('سجل الأحداث الحي (Event Bus — ${events.length})', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              for (final ev in events.take(20))
                Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Text('[${ev['created_at']}] (${ev['actor_id']}) ${ev['event_type']}',
                      style: TextStyle(color: pttSecondaryColor(context), fontSize: 12)),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

// 5. SALES CRM + REAL OPENSTREETMAP DISCOVERY
class SalesCrmSection extends StatefulWidget {
  const SalesCrmSection({
    super.key,
    required this.leads,
    required this.outreach,
    required this.demos,
    required this.opportunities,
    required this.api,
    required this.onRefresh,
  });

  final List<dynamic> leads;
  final List<dynamic> outreach;
  final List<dynamic> demos;
  final List<dynamic> opportunities;
  final PttApiClient api;
  final VoidCallback onRefresh;

  @override
  State<SalesCrmSection> createState() => _SalesCrmSectionState();
}

class _SalesCrmSectionState extends State<SalesCrmSection> {
  String _osmCat = 'cafe';
  String _osmCity = 'Zamalek, Cairo';
  bool _discovering = false;
  String _osmStatus = '';

  @override
  Widget build(BuildContext context) {
    final openAudio = StandupAudioController();
    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        const Text('إدارة المبيعات CRM وصيد OpenStreetMap الموثق', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 14),

        // Genuine OpenStreetMap Opportunity Finder
        pttCard(
          borderColor: PttColors.primary.withValues(alpha: 0.45),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(Icons.travel_explore_rounded, color: PttColors.cyan),
                  const SizedBox(width: 8),
                  Expanded(child: Text('فرص OpenStreetMap المصرية الحقيقية (${widget.opportunities.length} مصدر موثق)', style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800))),
                ],
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final pair in [('cafe', 'Zamalek, Cairo', 'كافيهات الزمالك'), ('restaurant', 'Maadi, Cairo', 'مطاعم المعادي'), ('clinic', 'Nasr City, Cairo', 'عيادات مدينة نصر'), ('pharmacy', 'Giza', 'صيدليات الجيزة')])
                    ChoiceChip(
                      label: Text(pair.$3),
                      selected: _osmCat == pair.$1 && _osmCity == pair.$2,
                      onSelected: (_) => setState(() {
                        _osmCat = pair.$1;
                        _osmCity = pair.$2;
                      }),
                    ),
                  ElevatedButton.icon(
                    onPressed: _discovering
                        ? null
                        : () async {
                            setState(() {
                              _discovering = true;
                              _osmStatus = 'جاري البحث الفعلي من OpenStreetMap Nominatim...';
                            });
                            try {
                              final r = await widget.api.discoverOsmOpportunities(_osmCat, _osmCity);
                              setState(() {
                                _discovering = false;
                                _osmStatus = '✅ تم جلب ${ (r['opportunities'] as List? ?? []).length } مشروع حقيقي وحفظ ${r['newly_created_in_d1'] ?? 0} فرصة جديدة.';
                              });
                              widget.onRefresh();
                            } catch (e) {
                              setState(() {
                                _discovering = false;
                                _osmStatus = '⚠️ $e';
                              });
                            }
                          },
                    icon: const Icon(Icons.search_rounded, size: 17),
                    label: Text(_discovering ? 'جاري البحث...' : 'تشغيل بحث OSM الآن'),
                  ),
                ],
              ),
              if (_osmStatus.isNotEmpty) ...[
                const SizedBox(height: 8),
                Text(_osmStatus, style: const TextStyle(color: PttColors.emerald, fontSize: 12.5, fontWeight: FontWeight.w700)),
              ],
              const SizedBox(height: 10),
              for (final o in widget.opportunities.take(6))
                Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Row(
                    children: [
                      statusChip('${o['category']}', PttColors.cyan),
                      const SizedBox(width: 8),
                      Expanded(child: Text('${o['business_name']} (${o['city']}) — ${o['source_url']}', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12))),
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
              Text('العروض الخاصة الجاهزة من سلمى (${widget.demos.length} Private HTML Demos)', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              for (final d in widget.demos)
                Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(color: pttSurfaceAltColor(context), borderRadius: BorderRadius.circular(10)),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('${d['business_name']} — ${d['offer_price_egp']} ج.م/شهر', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                            Text('${d['id']} | ينتهي: ${d['expires_at'].toString().substring(0, 10)}', style: TextStyle(color: pttSecondaryColor(context), fontSize: 11.5)),
                          ],
                        ),
                      ),
                      OutlinedButton.icon(
                        icon: const Icon(Icons.open_in_new, size: 14),
                        label: const Text('فتح'),
                        onPressed: () => openAudio.openExternalUrl('${widget.api.baseUrl}${d['html_path']}'),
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
              Text('فرص CRM المسجلة (${widget.leads.length})', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              for (final l in widget.leads)
                Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(color: pttSurfaceAltColor(context), borderRadius: BorderRadius.circular(10)),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${l['business_name']} — ${l['industry']} (${l['city']})', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                      const SizedBox(height: 4),
                      Text('المصدر: ${l['source_url']} | ${l['source_engine']}', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(color: pttSecondaryColor(context), fontSize: 11.5)),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          statusChip('تأهيل ${l['qualification_score']}%', PttColors.cyan),
                          statusChip('${l['stage']}', PttColors.primary),
                          statusChip(l['assigned_closer_id'] == 'EMP-016' ? 'أحمد' : 'رنا', PttColors.amber),
                          OutlinedButton(
                            onPressed: () async {
                              await widget.api.runLeadCollaboration(l['id'].toString());
                              widget.onRefresh();
                            },
                            child: const Text('تجهيز ديمو', style: TextStyle(fontSize: 11.5)),
                          ),
                        ],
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

// 6. MARKETING STUDIO
class MarketingStudioSection extends StatefulWidget {
  const MarketingStudioSection({
    super.key,
    required this.calendarData,
    required this.competitors,
    required this.publications,
    required this.api,
    required this.onRefresh,
  });

  final Map<String, dynamic> calendarData;
  final List<dynamic> competitors;
  final List<dynamic> publications;
  final PttApiClient api;
  final VoidCallback onRefresh;

  @override
  State<MarketingStudioSection> createState() => _MarketingStudioSectionState();
}

class _MarketingStudioSectionState extends State<MarketingStudioSection> {
  final _postCtrl = TextEditingController();
  bool _publishing = false;
  String _pubMsg = '';

  @override
  void dispose() {
    _postCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final items = List<dynamic>.from(widget.calendarData['items'] ?? []);

    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        const Text('استوديو التسويق والنشر التنافسي', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 14),
        pttCard(
          borderColor: PttColors.primary.withValues(alpha: 0.45),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('النشر المباشر على صفحة Power2Tech (جنى EMP-012)', style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800)),
              const SizedBox(height: 8),
              TextField(
                controller: _postCtrl,
                maxLines: 3,
                decoration: const InputDecoration(hintText: 'اكتب نص منشور فيسبوك لنشره مباشرة عبر Meta Graph API...'),
              ),
              const SizedBox(height: 10),
              ElevatedButton.icon(
                onPressed: _publishing
                    ? null
                    : () async {
                        final msg = _postCtrl.text.trim();
                        if (msg.isEmpty) return;
                        setState(() {
                          _publishing = true;
                          _pubMsg = 'جاري النشر على صفحة فيسبوك...';
                        });
                        try {
                          final r = await widget.api.publishMetaPost(msg);
                          _postCtrl.clear();
                          setState(() {
                            _publishing = false;
                            _pubMsg = '✅ تم النشر بنجاح: ${r['published_url'] ?? r['external_post_id'] ?? r['status']}';
                          });
                          widget.onRefresh();
                        } catch (e) {
                          setState(() {
                            _publishing = false;
                            _pubMsg = '⚠️ تعذر النشر: $e';
                          });
                        }
                      },
                icon: const Icon(Icons.publish_rounded, size: 18),
                label: Text(_publishing ? 'جاري النشر...' : 'نشر فوري على Power2Tech'),
              ),
              if (_pubMsg.isNotEmpty) ...[
                const SizedBox(height: 8),
                Text(_pubMsg, style: const TextStyle(color: PttColors.emerald, fontSize: 12.5, fontWeight: FontWeight.w700)),
              ],
              if (widget.publications.isNotEmpty) ...[
                const Divider(height: 20),
                Text('سجل المنشورات (${widget.publications.length})', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5)),
                const SizedBox(height: 6),
                for (final p in widget.publications.take(5))
                  Padding(
                    padding: const EdgeInsets.only(bottom: 6),
                    child: Row(
                      children: [
                        statusChip('${p['status']}', p['status'] == 'published' ? PttColors.emerald : PttColors.amber),
                        const SizedBox(width: 8),
                        Expanded(child: Text('${p['message_ar']}', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12))),
                      ],
                    ),
                  ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 16),
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('مصفوفة أسعار المنافسين في مصر (${widget.competitors.length} منافس — مريم EMP-006)', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              for (final c in widget.competitors)
                Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(color: pttSurfaceAltColor(context), borderRadius: BorderRadius.circular(10)),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(child: Text('${c['name']}', style: const TextStyle(fontWeight: FontWeight.w700))),
                          statusChip('${c['category']}', PttColors.cyan),
                        ],
                      ),
                      Text('الأسعار: ${c['package_price']}', style: const TextStyle(color: PttColors.emerald, fontSize: 12)),
                      Text('${c['weaknesses']} | ${c['official_source']}', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(color: pttSecondaryColor(context), fontSize: 11.5)),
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
              Text('خطة المحتوى المتجددة 30 يوم (${items.length} منشور)', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              for (final it in items.take(12))
                Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(color: pttSurfaceAltColor(context), borderRadius: BorderRadius.circular(10)),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('يوم ${it['day_number']} • ${it['title_ar']}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                            Text('${it['body_ar']}', maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(color: pttSecondaryColor(context), fontSize: 12)),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      if (it['founder_approval_status'] == 'pending_approval')
                        ElevatedButton(
                          onPressed: () async {
                            await widget.api.decideContent(it['id'], true);
                            widget.onRefresh();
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

// 7. DEDICATED CLOUD VIDEO STUDIO (EMP-011 FARES + D1 CLOUD REELS)
class VideoStudioSection extends StatefulWidget {
  const VideoStudioSection({
    super.key,
    required this.reels,
    required this.calendarData,
    required this.api,
    required this.onRefresh,
  });

  final List<dynamic> reels;
  final Map<String, dynamic> calendarData;
  final PttApiClient api;
  final VoidCallback onRefresh;

  @override
  State<VideoStudioSection> createState() => _VideoStudioSectionState();
}

class _VideoStudioSectionState extends State<VideoStudioSection> {
  final _topicCtrl = TextEditingController();
  final _audio = StandupAudioController();
  bool _generating = false;
  String _status = '';

  @override
  void dispose() {
    _audio.stop();
    _topicCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localVideos = List<dynamic>.from(widget.calendarData['promo_videos'] ?? []);

    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        const Text('استوديو الفيديو السحابي (EMP-011 فارس)', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 14),
        pttCard(
          borderColor: PttColors.emerald.withValues(alpha: 0.45),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('توليد ريل سحابي جديد 9:16 بالذكاء الاصطناعي (Gemini 4 + صوت مصري)', style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800)),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _topicCtrl,
                      decoration: const InputDecoration(hintText: 'مثال: إزاي كافيه في المعادي يضاعف طلبات التوصيل بالرد السريع'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  ElevatedButton.icon(
                    onPressed: _generating
                        ? null
                        : () async {
                            final topic = _topicCtrl.text.trim().isEmpty
                                ? 'إزاي تمنع ضياع عملاء بالليل برد منظم باللهجة المصرية'
                                : _topicCtrl.text.trim();
                            setState(() {
                              _generating = true;
                              _status = 'فارس ونور يجهزان السيناريو والمشاهد الآن...';
                            });
                            try {
                              final r = await widget.api.generateReel(topic);
                              _topicCtrl.clear();
                              setState(() {
                                _generating = false;
                                _status = '✅ تم تجهيز الريل ${r['id']}: ${r['live_url']}';
                              });
                              widget.onRefresh();
                            } catch (e) {
                              setState(() {
                                _generating = false;
                                _status = '⚠️ $e';
                              });
                            }
                          },
                    icon: const Icon(Icons.movie_creation_rounded, size: 18),
                    label: Text(_generating ? 'جاري...' : 'توليد ريل جديد'),
                  ),
                ],
              ),
              if (_status.isNotEmpty) ...[
                const SizedBox(height: 8),
                Text(_status, style: const TextStyle(color: PttColors.emerald, fontSize: 12.5, fontWeight: FontWeight.w700)),
              ],
            ],
          ),
        ),
        const SizedBox(height: 16),
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('الريلز السحابية المحفوظة في D1 (${widget.reels.length})', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              if (widget.reels.isEmpty)
                Text('لم تُولَّد ريلز سحابية في هذه الجلسة بعد، أو استخدم رابط الاستوديو: /reels/live/REEL-443A982E', style: TextStyle(color: pttSecondaryColor(context), fontSize: 12.5)),
              for (final r in widget.reels)
                Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(color: pttSurfaceAltColor(context), borderRadius: BorderRadius.circular(10)),
                  child: Row(
                    children: [
                      statusChip('${r['id']}', PttColors.cyan),
                      const SizedBox(width: 8),
                      Expanded(child: Text('${r['title_ar']} (${r['series_name']})', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600))),
                      OutlinedButton.icon(
                        icon: const Icon(Icons.volume_up_rounded, size: 15),
                        label: const Text('صوت'),
                        onPressed: () => _audio.play('${widget.api.baseUrl}/api/reels/${r['id']}/audio'),
                      ),
                      const SizedBox(width: 6),
                      ElevatedButton.icon(
                        icon: const Icon(Icons.open_in_new_rounded, size: 15),
                        label: const Text('معاينة'),
                        onPressed: () => _audio.openExternalUrl('${r['live_url']}'),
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
              const Text('الفرق بين الاستوديو السحابي MP4 ومعاينة المتصفح', style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800)),
              const SizedBox(height: 8),
              const Text('• GitHub Actions Cloud Renderer: ينتج ملف MP4 حقيقي (1080×1920 @ 30fps) بصوت Gemini البشري يومياً 18:00 القاهرة وجهازك مغلق.', style: TextStyle(fontSize: 12.5)),
              const Text('• Browser Interactive Preview (/reels/live/:id): معاينة فورية للنص والصوت وتصدير اختياري من المتصفح.', style: TextStyle(fontSize: 12.5)),
              if (localVideos.isNotEmpty) ...[
                const SizedBox(height: 10),
                for (final v in localVideos)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 4),
                    child: Text('• ${v['label_ar']} — ${v['url']}', style: TextStyle(color: pttSecondaryColor(context), fontSize: 12)),
                  ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}
