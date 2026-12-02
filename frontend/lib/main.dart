import 'dart:async';
import 'package:flutter/material.dart';
import 'api_client.dart';
import 'pages/audience_growth_section.dart';
import 'pages/sections_primary.dart';
import 'pages/sections_secondary.dart';
import 'pages/standup_meet_section.dart';
import 'theme.dart';

void main() {
  runApp(const PowerToTechApp());
}

class PowerToTechApp extends StatelessWidget {
  const PowerToTechApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Power To Tech 5.0 — مركز قيادة الشركة الذكية',
      debugShowCheckedModeBanner: false,
      theme: buildPttTheme(),
      builder: (context, child) => Directionality(
        textDirection: TextDirection.rtl,
        child: child ?? const SizedBox.shrink(),
      ),
      home: const FounderControlCenter(),
    );
  }
}

class FounderControlCenter extends StatefulWidget {
  const FounderControlCenter({super.key});

  @override
  State<FounderControlCenter> createState() => _FounderControlCenterState();
}

class _FounderControlCenterState extends State<FounderControlCenter> {
  final _api = PttApiClient();
  final _cmdCtrl = TextEditingController();
  final _tokenCtrl = TextEditingController();
  Timer? _livePollTimer;
  int _selectedIdx = 0;
  bool _loading = true;
  bool _autoRefresh = true;
  bool _authRequired = false;
  bool _locked = false;
  String _authError = '';
  String? _error;
  String _lastCommandResponse = '';

  Map<String, dynamic> _overview = {};
  Map<String, dynamic> _employeesData = {};
  List<dynamic> _tasks = [];
  List<dynamic> _events = [];
  List<dynamic> _leads = [];
  List<dynamic> _outreach = [];
  List<dynamic> _demos = [];
  List<dynamic> _competitors = [];
  List<dynamic> _packages = [];
  Map<String, dynamic> _calendarData = {};
  Map<String, dynamic> _finance = {};
  List<dynamic> _competitions = [];
  List<dynamic> _partners = [];
  List<dynamic> _workspaces = [];
  List<dynamic> _providers = [];
  Map<String, dynamic> _schedule = {};
  Map<String, dynamic> _standup = {};
  Map<String, dynamic> _audienceGrowth = {};
  Map<String, dynamic> _integrations = {};
  List<dynamic> _meetings = [];
  List<dynamic> _cronRuns = [];

  static const _quickCommands = [
    'يا عمر، عايز خطة تحقق عشرة آلاف جنيه الشهر ده.',
    'يا عاصم، زودت متابعين الصفحة كام النهارده؟',
    'يا زياد، إيه اللي لسه محتاج جهازي يفضل مفتوح؟',
    'يا مريم، أسعارنا منافسة فعلاً؟',
    'يا فارس، اعمل فيديو ينتشر بين أصحاب المحلات.',
    'يا يوسف، إيه أقوى فرصة بيع عندنا؟',
    'يا مصطفى، احسب صافي الربح الحقيقي.',
    'يا ريم، هل عندنا مشاكل في الصلاحيات؟',
  ];

  static const _navItems = [
    (Icons.dashboard_rounded, 'الرصد التنفيذي'),
    (Icons.video_call_rounded, 'غرفة الاجتماعات 13:00'),
    (Icons.trending_up_rounded, 'نمو الجمهور (عاصم)'),
    (Icons.groups_rounded, 'المكتب (33 موظف)'),
    (Icons.hub_rounded, 'تواصل الوكلاء'),
    (Icons.handshake_rounded, 'المبيعات CRM'),
    (Icons.campaign_rounded, 'استوديو التسويق'),
    (Icons.account_balance_wallet_rounded, 'المركز المالي'),
    (Icons.emoji_events_rounded, 'بطولات الموظفين'),
    (Icons.business_center_rounded, 'الشراكات'),
    (Icons.workspaces_rounded, 'مساحات العملاء'),
    (Icons.cloud_done_rounded, 'السحابة والتحكم'),
  ];

  @override
  void initState() {
    super.initState();
    _loadAll();
    _livePollTimer = Timer.periodic(const Duration(seconds: 15), (_) {
      if (_autoRefresh && mounted) _loadAll(silent: true);
    });
  }

  @override
  void dispose() {
    _livePollTimer?.cancel();
    _cmdCtrl.dispose();
    _tokenCtrl.dispose();
    super.dispose();
  }

  Future<void> _unlockWithToken() async {
    final tok = _tokenCtrl.text.trim();
    if (tok.isEmpty) return;
    try {
      final r = await _api.verifyFounderToken(tok);
      if (r['authenticated'] == true) {
        _api.founderToken = tok;
        setState(() {
          _locked = false;
          _authError = '';
        });
        _loadAll();
      } else {
        setState(() => _authError = 'رمز الدخول غير صحيح.');
      }
    } catch (_) {
      setState(() => _authError = 'رمز الدخول غير صحيح أو تم رفضه من السيرفر.');
    }
  }

  Future<void> _loadAll({bool silent = false}) async {
    if (!silent) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final auth = await _api.fetchAuthStatus().catchError((_) => {'auth_required': false, 'authenticated': true});
      final reqAuth = auth['auth_required'] == true;
      final isAuthed = auth['authenticated'] == true;
      if (reqAuth && !isAuthed) {
        if (mounted) {
          setState(() {
            _authRequired = true;
            _locked = true;
            _loading = false;
          });
        }
        return;
      }
      _authRequired = reqAuth;
      _locked = false;
      final results = await Future.wait([
        _api.fetchOverview(),
        _api.fetchEmployees(),
        _api.fetchTasks(),
        _api.fetchEvents(),
        _api.fetchLeads(),
        _api.fetchOutreach(),
        _api.fetchDemos(),
        _api.fetchCompetitors(),
        _api.fetchPackages(),
        _api.fetchMarketingCalendar(),
        _api.fetchFinance(),
        _api.fetchCompetitions(),
        _api.fetchPartners(),
        _api.fetchWorkspaces(),
        _api.fetchProviders(),
        _api.fetchSchedule(),
        _api.fetchStandup(),
        _api.fetchAudienceGrowth(),
        _api.fetchIntegrationsStatus(),
        _api.fetchMeetings(),
        _api.fetchCronExecutions(),
      ]);
      if (!mounted) return;
      setState(() {
        _overview = results[0] as Map<String, dynamic>;
        _employeesData = results[1] as Map<String, dynamic>;
        _tasks = results[2] as List<dynamic>;
        _events = results[3] as List<dynamic>;
        _leads = results[4] as List<dynamic>;
        _outreach = results[5] as List<dynamic>;
        _demos = results[6] as List<dynamic>;
        _competitors = results[7] as List<dynamic>;
        _packages = results[8] as List<dynamic>;
        _calendarData = results[9] as Map<String, dynamic>;
        _finance = results[10] as Map<String, dynamic>;
        _competitions = results[11] as List<dynamic>;
        _partners = results[12] as List<dynamic>;
        _workspaces = results[13] as List<dynamic>;
        _providers = results[14] as List<dynamic>;
        _schedule = results[15] as Map<String, dynamic>;
        _standup = results[16] as Map<String, dynamic>;
        _audienceGrowth = results[17] as Map<String, dynamic>;
        _integrations = results[18] as Map<String, dynamic>;
        _meetings = results[19] as List<dynamic>;
        _cronRuns = results[20] as List<dynamic>;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  Future<void> _runCommand(String cmd) async {
    if (cmd.trim().isEmpty) return;
    try {
      final res = await _api.sendFounderCommand(cmd.trim());
      final output = res['output'] ?? {};
      setState(() {
        _lastCommandResponse =
            '✅ [${res['assigned_employee_id']}] (${res['id']}): ${output['summary_ar'] ?? res['completion_evidence']}';
      });
      _cmdCtrl.clear();
      _loadAll(silent: true);
    } catch (e) {
      setState(() => _lastCommandResponse = '⚠️ تعذر تنفيذ الأمر: $e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final emergencyStop = _overview['emergency_stop'] == true;
    final autoPilot = _overview['auto_pilot_enabled'] == true;
    final isWide = MediaQuery.of(context).size.width >= 960;

    if (_locked) {
      return Scaffold(
        body: Center(
          child: SizedBox(
            width: 420,
            child: pttCard(
              borderColor: PttColors.emerald.withValues(alpha: 0.6),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.lock_rounded, color: PttColors.emerald, size: 42),
                  const SizedBox(height: 12),
                  const Text('🔒 قفل قيادة المؤسس — Power To Tech 5.0',
                      style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800), textAlign: TextAlign.center),
                  const SizedBox(height: 6),
                  const Text('هذه اللوحة محمية برمز FOUNDER_AUTH_TOKEN في Cloudflare Secrets. أدخل رمز المؤسس للفتح:',
                      style: TextStyle(color: PttColors.textSecondary, fontSize: 12), textAlign: TextAlign.center),
                  const SizedBox(height: 14),
                  TextField(
                    controller: _tokenCtrl,
                    obscureText: true,
                    onSubmitted: (_) => _unlockWithToken(),
                    decoration: const InputDecoration(
                      labelText: 'رمز المؤسس (FOUNDER_AUTH_TOKEN)',
                      border: OutlineInputBorder(),
                    ),
                  ),
                  if (_authError.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: Text(_authError, style: const TextStyle(color: PttColors.danger, fontSize: 12)),
                    ),
                  const SizedBox(height: 14),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: _unlockWithToken,
                      icon: const Icon(Icons.lock_open_rounded),
                      label: const Text('دخول المؤسس'),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    }

    return Scaffold(
      drawer: isWide
          ? null
          : Drawer(
              backgroundColor: PttColors.surface,
              child: ListView(
                padding: const EdgeInsets.symmetric(vertical: 16),
                children: [
                  const ListTile(
                    title: Text('Power To Tech 5.0', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 18)),
                    subtitle: Text('33 موظف ذكي • Standup 13:00 القاهرة'),
                  ),
                  const Divider(),
                  for (var i = 0; i < _navItems.length; i++)
                    ListTile(
                      selected: _selectedIdx == i,
                      leading: Icon(_navItems[i].$1),
                      title: Text(_navItems[i].$2),
                      onTap: () {
                        setState(() => _selectedIdx = i);
                        Navigator.pop(context);
                      },
                    ),
                ],
              ),
            ),
      appBar: AppBar(
        backgroundColor: PttColors.surface,
        elevation: 0,
        title: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                gradient: const LinearGradient(colors: [PttColors.primary, PttColors.emerald]),
                borderRadius: BorderRadius.circular(10),
              ),
              child: const Center(
                child: Text('P²', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 15)),
              ),
            ),
            const SizedBox(width: 10),
            const Expanded(
              child: Text(
                'Power To Tech 5.0 — الشركة الذكية المستقلة (33 موظف)',
                overflow: TextOverflow.ellipsis,
                style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
              ),
            ),
          ],
        ),
        actions: [
          if (isWide)
            TextButton.icon(
              onPressed: () async {
                await _api.toggleAutoPilot(!autoPilot);
                if (!mounted) return;
                setState(() {
                  _lastCommandResponse = autoPilot
                      ? '🔒 تم التحويل للوضع اليدوي (MANUAL)'
                      : '🤖 تم تفعيل AUTOPILOT تحت ضوابط ريم وهاجر';
                });
                _loadAll(silent: true);
              },
              icon: Icon(autoPilot ? Icons.auto_mode_rounded : Icons.pan_tool_rounded,
                  color: autoPilot ? PttColors.emerald : PttColors.amber, size: 18),
              label: Text(autoPilot ? 'Auto-Pilot' : 'يدوي',
                  style: TextStyle(color: autoPilot ? PttColors.emerald : PttColors.amber, fontSize: 12, fontWeight: FontWeight.w700)),
            ),
          if (isWide)
            TextButton.icon(
              onPressed: () async {
                final r = await _api.runOperationsCycle();
                if (!mounted) return;
                setState(() => _lastCommandResponse = '⚡ جولة سحابية [${r['employee_id']}]: ${r['evidence'] ?? r['status']}');
                _loadAll(silent: true);
              },
              icon: const Icon(Icons.bolt_rounded, color: PttColors.emerald, size: 18),
              label: const Text('جولة الآن', style: TextStyle(color: PttColors.emerald, fontSize: 12)),
            ),
          if (isWide)
            IconButton(
              onPressed: () => setState(() => _autoRefresh = !_autoRefresh),
              tooltip: _autoRefresh ? 'التحديث التلقائي مفعل' : 'التحديث التلقائي متوقف',
              icon: Icon(_autoRefresh ? Icons.sync_rounded : Icons.sync_disabled_rounded,
                  color: _autoRefresh ? PttColors.cyan : PttColors.textSecondary),
            ),
          IconButton(
            tooltip: _authRequired ? 'اللوحة محمية برمز المؤسس (مفعل)' : 'حماية اللوحة: أضف FOUNDER_AUTH_TOKEN في Cloudflare لقفلها بكلمة سر',
            icon: Icon(_authRequired ? Icons.lock_rounded : Icons.lock_open_rounded,
                color: _authRequired ? PttColors.emerald : PttColors.amber),
            onPressed: () {
              setState(() {
                _lastCommandResponse = _authRequired
                    ? '🔒 اللوحة محمية برمز FOUNDER_AUTH_TOKEN.'
                    : '🔓 لقفل اللوحة بكلمة سر: أضف Secret باسم FOUNDER_AUTH_TOKEN في Cloudflare Pages Settings → Variables and Secrets.';
              });
            },
          ),
          IconButton(onPressed: () => _loadAll(), tooltip: 'تحديث البيانات', icon: const Icon(Icons.refresh)),
          if (isWide)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              child: ElevatedButton.icon(
                style: ElevatedButton.styleFrom(
                  backgroundColor: emergencyStop ? PttColors.emerald : PttColors.danger,
                  foregroundColor: Colors.white,
                ),
                icon: Icon(emergencyStop ? Icons.play_arrow : Icons.gpp_bad, size: 18),
                label: Text(emergencyStop ? 'استئناف' : 'إيقاف الطوارئ'),
                onPressed: () async {
                  await _api.toggleEmergencyStop(!emergencyStop);
                  _loadAll(silent: true);
                },
              ),
            )
          else
            IconButton(
              tooltip: emergencyStop ? 'استئناف التشغيل' : 'إيقاف الطوارئ',
              icon: Icon(emergencyStop ? Icons.play_circle_fill : Icons.gpp_bad,
                  color: emergencyStop ? PttColors.emerald : PttColors.danger),
              onPressed: () async {
                await _api.toggleEmergencyStop(!emergencyStop);
                _loadAll(silent: true);
              },
            ),
        ],
      ),
      body: Column(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
            decoration: const BoxDecoration(
              color: PttColors.surfaceAlt,
              border: Border(bottom: BorderSide(color: PttColors.border)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _cmdCtrl,
                        onSubmitted: _runCommand,
                        decoration: const InputDecoration(
                          isDense: true,
                          hintText: 'وجّه أمر مباشر لأي موظف من الـ 33 باللهجة المصرية (مثال: يا عمرو / يا بسمة / يا عاصم...)',
                          border: OutlineInputBorder(),
                          filled: true,
                          fillColor: PttColors.bg,
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    ElevatedButton.icon(
                      icon: const Icon(Icons.send_rounded, size: 18),
                      label: const Text('تنفيذ'),
                      onPressed: () => _runCommand(_cmdCtrl.text),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      for (final q in _quickCommands)
                        Padding(
                          padding: const EdgeInsets.only(left: 6),
                          child: ActionChip(label: Text(q, style: const TextStyle(fontSize: 11)), onPressed: () => _runCommand(q)),
                        ),
                    ],
                  ),
                ),
                if (_lastCommandResponse.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Text(_lastCommandResponse,
                        style: const TextStyle(color: PttColors.emerald, fontSize: 12, fontWeight: FontWeight.w600)),
                  ),
              ],
            ),
          ),
          Expanded(
            child: Row(
              children: [
                if (isWide)
                  SingleChildScrollView(
                    child: ConstrainedBox(
                      constraints: BoxConstraints(minHeight: MediaQuery.of(context).size.height - 150),
                      child: IntrinsicHeight(
                        child: NavigationRail(
                          backgroundColor: PttColors.surface,
                          extended: true,
                          selectedIndex: _selectedIdx,
                          onDestinationSelected: (i) => setState(() => _selectedIdx = i),
                          destinations: [
                            for (final item in _navItems)
                              NavigationRailDestination(icon: Icon(item.$1), label: Text(item.$2, style: const TextStyle(fontSize: 13))),
                          ],
                        ),
                      ),
                    ),
                  ),
                Expanded(
                  child: _loading
                      ? const Center(child: CircularProgressIndicator())
                      : _error != null
                          ? Center(
                              child: pttCard(
                                child: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    const Icon(Icons.cloud_off, color: PttColors.danger, size: 36),
                                    const SizedBox(height: 8),
                                    Text('تعذر الاتصال بسيرفر الشركة (${_api.baseUrl})\n$_error', textAlign: TextAlign.center),
                                    const SizedBox(height: 10),
                                    ElevatedButton(onPressed: _loadAll, child: const Text('إعادة المحاولة')),
                                  ],
                                ),
                              ),
                            )
                          : _buildCurrentSection(),
                ),
              ],
            ),
          ),
        ],
      ),
      bottomNavigationBar: isWide
          ? null
          : NavigationBar(
              selectedIndex: _selectedIdx.clamp(0, 4),
              onDestinationSelected: (i) => setState(() => _selectedIdx = i),
              destinations: [
                for (final item in _navItems.take(5))
                  NavigationDestination(icon: Icon(item.$1), label: item.$2),
              ],
            ),
    );
  }

  Widget _buildCurrentSection() {
    final employeesList = List<dynamic>.from(_employeesData['employees'] ?? []);
    switch (_selectedIdx) {
      case 0:
        return ExecutiveOverviewSection(overview: _overview);
      case 1:
        return StandupMeetSection(
          standup: _standup,
          employees: employeesList,
          meetings: _meetings,
          api: _api,
          onRefresh: () => _loadAll(silent: true),
        );
      case 2:
        return AudienceGrowthSection(
          growth: _audienceGrowth,
          api: _api,
          onRefresh: () => _loadAll(silent: true),
        );
      case 3:
        return VirtualOfficeSection(employeesData: _employeesData, api: _api, onRefresh: () => _loadAll(silent: true));
      case 4:
        return AgentCommsSection(tasks: _tasks, events: _events);
      case 5:
        return SalesCrmSection(leads: _leads, outreach: _outreach, demos: _demos, api: _api, onRefresh: () => _loadAll(silent: true));
      case 6:
        return MarketingStudioSection(calendarData: _calendarData, competitors: _competitors, api: _api, onRefresh: () => _loadAll(silent: true));
      case 7:
        return FinancialCenterSection(finance: _finance, packages: _packages, api: _api);
      case 8:
        return ChampionshipSection(competitions: _competitions);
      case 9:
        return PartnershipsSection(partners: _partners);
      case 10:
        return WorkspacesSection(workspaces: _workspaces, api: _api);
      case 11:
      default:
        return SettingsScheduleSection(
          providers: _providers,
          schedule: _schedule,
          integrations: _integrations,
          cronRuns: _cronRuns,
          api: _api,
          onRefresh: () => _loadAll(silent: true),
        );
    }
  }
}
