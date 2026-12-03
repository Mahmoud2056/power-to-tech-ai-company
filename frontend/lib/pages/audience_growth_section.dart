import 'package:flutter/material.dart';
import '../api_client.dart';
import '../standup_audio.dart';
import '../theme.dart';

/// Power To Tech 5.0 — Audience Growth Center (EMP-031 عاصم | Assem — Section 07 & 23)
class AudienceGrowthSection extends StatefulWidget {
  const AudienceGrowthSection({
    super.key,
    required this.growth,
    required this.api,
    required this.onRefresh,
  });

  final Map<String, dynamic> growth;
  final PttApiClient api;
  final VoidCallback onRefresh;

  @override
  State<AudienceGrowthSection> createState() => _AudienceGrowthSectionState();
}

class _AudienceGrowthSectionState extends State<AudienceGrowthSection> {
  final _titleCtrl = TextEditingController();
  final _hypCtrl = TextEditingController();
  final _clipboard = StandupAudioController();
  String _selectedStrategy = 'B';
  String _statusMsg = '';
  bool _busy = false;

  @override
  void dispose() {
    _titleCtrl.dispose();
    _hypCtrl.dispose();
    super.dispose();
  }

  Future<void> _launchExperiment() async {
    if (_titleCtrl.text.trim().isEmpty || _hypCtrl.text.trim().isEmpty) return;
    setState(() {
      _busy = true;
      _statusMsg = '';
    });
    try {
      final res = await widget.api.createGrowthExperiment(
        titleAr: _titleCtrl.text.trim(),
        strategyCode: _selectedStrategy,
        hypothesisAr: _hypCtrl.text.trim(),
        contentSeries: 'مشروعك أذكى في دقيقة',
      );
      _titleCtrl.clear();
      _hypCtrl.clear();
      setState(() => _statusMsg = '✅ تم إطلاق تجربة النمو العضوي (${res['id']}) بنجاح!');
      widget.onRefresh();
    } catch (e) {
      setState(() => _statusMsg = '🛑 تم الرفض بواسطة ريم (EMP-029): $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _syncInsights() async {
    setState(() => _busy = true);
    try {
      final r = await widget.api.syncMetaInsights();
      setState(() => _statusMsg = r['status'] == 'synced_live'
          ? '✅ تم سحب بيانات Meta Insights لايف: ${r['followers_count']} متابع حقيقي!'
          : 'ℹ️ ${r['blocker'] ?? r['status']}');
      widget.onRefresh();
    } catch (e) {
      setState(() => _statusMsg = '⚠️ تعذر السحب: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final kpis = Map<String, dynamic>.from(widget.growth['kpis'] ?? {});
    final series = List<dynamic>.from(widget.growth['content_series'] ?? []);
    final experiments = List<dynamic>.from(widget.growth['experiments'] ?? []);
    final manualQueue = List<dynamic>.from(widget.growth['manual_action_queue'] ?? []);

    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          runSpacing: 10,
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('مركز النمو العضوي للجمهور — EMP-031 عاصم (Assem)',
                    style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
                Text('نمو متابعين حقيقيين من أصحاب المشاريع على Power2Tech بتكلفة إعلانات 0 ج.م ومنع تام لأي سبام أو بوتات.',
                    style: TextStyle(color: pttSecondaryColor(context), fontSize: 12.5)),
              ],
            ),
            ElevatedButton.icon(
              onPressed: _busy ? null : _syncInsights,
              icon: const Icon(Icons.insights_rounded, size: 18),
              label: const Text('سحب Meta Insights'),
            ),
          ],
        ),
        if (_statusMsg.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 10),
            child: Text(_statusMsg, style: const TextStyle(color: PttColors.emerald, fontWeight: FontWeight.w700, fontSize: 13)),
          ),
        const SizedBox(height: 16),

        // Audience Growth KPIs
        Wrap(
          spacing: 12,
          runSpacing: 12,
          children: [
            SizedBox(width: 220, child: kpiTile('المتابعون الحقيقيون الآن', '${kpis['current_followers'] ?? 46}', 'نقطة الأساس: ${kpis['baseline_followers'] ?? 46} متابع', PttColors.emerald)),
            SizedBox(width: 220, child: kpiTile('صافي المتابعين الجدد', '+${kpis['net_new_followers'] ?? 0}', 'هدف الشهر 1: +${kpis['month_one_target_min'] ?? 100} إلى +${kpis['month_one_target_max'] ?? 300}', PttColors.cyan)),
            SizedBox(width: 220, child: kpiTile('الوصول العضوي / إلغاء المتابعة', '${kpis['organic_reach'] ?? 0} وصول', 'إلغاء متابعة: ${kpis['unfollows'] ?? 0} | تفاعل: ${kpis['engagement_rate_pct'] ?? 0}%', PttColors.primary)),
            SizedBox(width: 220, child: kpiTile('تحويلات الأدوات المجانية', '${kpis['free_tools_uses'] ?? 0} استخدام', 'عملاء مؤهلون: ${kpis['qualified_leads_attributed'] ?? 0} | دافعون: ${kpis['paying_customers_attributed'] ?? 0}', PttColors.amber)),
          ],
        ),
        const SizedBox(height: 16),

        // Dynamic Strategy Generated from Real Baseline
        pttCard(
          borderColor: PttColors.emerald.withValues(alpha: 0.45),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Row(
                children: [
                  Icon(Icons.auto_graph_rounded, color: PttColors.emerald),
                  SizedBox(width: 8),
                  Text('استراتيجية عاصم المبنية على نقطة الأساس الحقيقية', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                ],
              ),
              const SizedBox(height: 8),
              Text('${widget.growth['generated_strategy_ar'] ?? ''}', style: const TextStyle(fontSize: 13, height: 1.6)),
            ],
          ),
        ),
        const SizedBox(height: 16),

        // 5 Branded Egyptian Content Series
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('السلاسل المصرية الخمسة لجذب المتابعين المستمرين (Strategy C)', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 10),
              Wrap(
                spacing: 10,
                runSpacing: 10,
                children: [
                  for (final s in series)
                    Container(
                      width: 290,
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(color: PttColors.surfaceAlt, borderRadius: BorderRadius.circular(12), border: Border.all(color: PttColors.border)),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(child: Text('«${s['title_ar']}»', style: const TextStyle(fontWeight: FontWeight.w800, color: PttColors.emerald))),
                              statusChip('${s['day_cairo']}', PttColors.cyan),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text('${s['format']}', style: const TextStyle(fontSize: 11, color: PttColors.amber)),
                          const SizedBox(height: 4),
                          Text('${s['objective_ar']}', style: const TextStyle(fontSize: 12, color: PttColors.textSecondary)),
                        ],
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),

        // Active Organic Growth Experiments + Launch New Experiment
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('تجارب النمو العضوي النشطة (${experiments.length})', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 10),
              for (final e in experiments)
                Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(color: PttColors.surfaceAlt, borderRadius: BorderRadius.circular(10)),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(child: Text('${e['id']} — ${e['title_ar']}', style: const TextStyle(fontWeight: FontWeight.w700))),
                          statusChip('استراتيجية ${e['strategy_code']}', PttColors.primary),
                          const SizedBox(width: 6),
                          statusChip('${e['yassin_audit_status']}', PttColors.amber),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text('الفرضية: ${e['hypothesis_ar']}', style: const TextStyle(fontSize: 12, color: PttColors.textSecondary)),
                      Text('الهدف: ${e['target_metric']} | النتيجة الحالية: ${e['actual_result']}', style: const TextStyle(fontSize: 12, color: PttColors.emerald)),
                    ],
                  ),
                ),
              const Divider(height: 22),
              const Text('إطلاق تجربة نمو عضوي جديدة (خاضعة لفحص ريم ضد الأساليب المحظورة)', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final code in ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'])
                    ChoiceChip(
                      label: Text('استراتيجية $code'),
                      selected: _selectedStrategy == code,
                      onSelected: (_) => setState(() => _selectedStrategy = code),
                    ),
                ],
              ),
              const SizedBox(height: 8),
              TextField(controller: _titleCtrl, decoration: const InputDecoration(isDense: true, hintText: 'عنوان التجربة (مثال: 3 ريلز مقارنة أسعار لبراندات الملابس)', border: OutlineInputBorder())),
              const SizedBox(height: 8),
              TextField(controller: _hypCtrl, decoration: const InputDecoration(isDense: true, hintText: 'الفرضية والنتيجة المستهدفة...', border: OutlineInputBorder())),
              const SizedBox(height: 8),
              ElevatedButton.icon(
                onPressed: _busy ? null : _launchExperiment,
                icon: const Icon(Icons.science_rounded, size: 18),
                label: const Text('تسجيل التجربة مع عاصم'),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),

        // Manual Founder Queue (FB Groups & Native Invites — Zero Forbidden Automation!)
        pttCard(
          borderColor: PttColors.amber.withValues(alpha: 0.45),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('قائمة الإجراءات اليدوية الآمنة للمؤسس (جروبات فيسبوك ودعوات المتفاعلين)', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const Text('لأن فيسبوك لا يوفر API رسمي للنشر الآلي في الجروبات، يجهزها عاصم لك هنا بنسخ فوري بضغطة واحدة بدون أي مخالفة.', style: TextStyle(fontSize: 12, color: PttColors.textSecondary)),
              const SizedBox(height: 10),
              for (final q in manualQueue)
                Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(color: PttColors.surfaceAlt, borderRadius: BorderRadius.circular(10)),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(child: Text('${q['title_ar']}', style: const TextStyle(fontWeight: FontWeight.w700))),
                          statusChip('${q['status']}', q['status'] == 'completed_by_founder' ? PttColors.emerald : PttColors.amber),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text('${q['instructions_ar']}', style: const TextStyle(fontSize: 12, color: PttColors.textSecondary)),
                      if ((q['draft_text_ar'] ?? '').toString().isNotEmpty) ...[
                        const SizedBox(height: 6),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(color: PttColors.bg, borderRadius: BorderRadius.circular(8)),
                          child: Text('${q['draft_text_ar']}', style: const TextStyle(fontSize: 12)),
                        ),
                      ],
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        children: [
                          if ((q['draft_text_ar'] ?? '').toString().isNotEmpty)
                            OutlinedButton.icon(
                              icon: const Icon(Icons.copy, size: 15),
                              label: const Text('نسخ النص'),
                              onPressed: () {
                                _clipboard.copyToClipboard(q['draft_text_ar'].toString());
                                setState(() => _statusMsg = '📋 تم نسخ نص «${q['title_ar']}» جاهز للصق!');
                              },
                            ),
                          if ((q['target_url'] ?? '').toString().isNotEmpty)
                            OutlinedButton.icon(
                              icon: const Icon(Icons.open_in_new, size: 15),
                              label: const Text('فتح الرابط'),
                              onPressed: () => _clipboard.openExternalUrl(q['target_url'].toString()),
                            ),
                          if (q['status'] != 'completed_by_founder')
                            ElevatedButton.icon(
                              icon: const Icon(Icons.check, size: 15),
                              label: const Text('تم التنفيذ'),
                              onPressed: () async {
                                await widget.api.completeManualGrowthItem(q['id'].toString());
                                widget.onRefresh();
                              },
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
