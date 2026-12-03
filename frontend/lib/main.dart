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

class PowerToTechApp extends StatefulWidget {
  const PowerToTechApp({super.key});

  @override
  State<PowerToTechApp> createState() => _PowerToTechAppState();
}

class _PowerToTechAppState extends State<PowerToTechApp> {
  bool _isDark = true;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Power To Tech 6.0 — مركز قيادة المؤسس',
      debugShowCheckedModeBanner: false,
      theme: buildPttTheme(isDark: _isDark),
      builder: (context, child) => Directionality(
        textDirection: TextDirection.rtl,
        child: child ?? const SizedBox.shrink(),
      ),
      home: FounderControlCenter(
        isDark: _isDark,
        onToggleTheme: () => setState(() => _isDark = !_isDark),
      ),
    );
  }
}

class FounderControlCenter extends StatefulWidget {
  const FounderControlCenter({
    super.key,
    this.isDark = true,
    this.onToggleTheme,
  });

  final bool isDark;
  final VoidCallback? onToggleTheme;

  @override
  State<FounderControlCenter> createState() => _FounderControlCenterState();
}

class _FounderControlCenterState extends State<FounderControlCenter> {
  final _api = PttApiClient();
  final _cmdCtrl = TextEditingController();
  final _tokenCtrl = TextEditingController();
  final _scaffoldKey = GlobalKey<ScaffoldState>();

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
  List<dynamic> _reels = [];
  List<dynamic> _socialPubs = [];
  List<dynamic> _osmOpps = [];
  Map<String, dynamic> _monitoringLive = {};
  Map<String, dynamic> _metaTokenHealth = {};

  static const _quickCommands = [
    'يا عمر، ملخص حالة الشركة دلوقتي إيه؟',
    'يا بسمة، خطة تطوير الأعمال والمجتمعات النهاردة إيه؟',
    'يا عمرو، حالة التواصل متعدد القنوات إيه؟',
    'يا عاصم، أخبار النمو العضوي لصفحة Power2Tech؟',
    'يا مريم، تقييم الأسعار قصاد المنافسين إيه؟',
    'يا يوسف، ابحث عن كافيهات في الزمالك من OpenStreetMap.',
  ];

  static const _navItems = [
    (Icons.dashboard_rounded, 'الرصد التنفيذي'),
    (Icons.video_call_rounded, 'اجتماع 13:00'),
    (Icons.groups_rounded, 'المكتب (33 موظف)'),
    (Icons.fact_check_rounded, 'مركز الموافقات'),
    (Icons.handshake_rounded, 'المبيعات CRM'),
    (Icons.trending_up_rounded, 'نمو الجمهور'),
    (Icons.campaign_rounded, 'استوديو التسويق'),
    (Icons.movie_creation_rounded, 'استوديو الفيديو'),
    (Icons.account_balance_wallet_rounded, 'المركز المالي'),
    (Icons.hub_rounded, 'تواصل الوكلاء'),
    (Icons.workspaces_rounded, 'العملاء والشراكات'),
    (Icons.cloud_done_rounded, 'السحابة والمراقبة'),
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
      setState(() => _authError = 'رمز الدخول غير صحيح أو تم رفضه من الخادم.');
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
        _api.fetchReels(),
        _api.fetchSocialPublications(),
        _api.fetchOsmOpportunities(),
        _api.fetchMonitoringLive(),
        _api.fetchMetaTokenHealth(),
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
        _reels = results[21] as List<dynamic>;
        _socialPubs = results[22] as List<dynamic>;
        _osmOpps = results[23] as List<dynamic>;
        _monitoringLive = results[24] as Map<String, dynamic>;
        _metaTokenHealth = results[25] as Map<String, dynamic>;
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
    setState(() => _lastCommandResponse = '⏳ جاري تنفيذ الأمر وتوجيهه للموظف المختص...');
    try {
      final res = await _api.sendFounderCommand(cmd.trim());
      final output = res['output'] ?? {};
      if (!mounted) return;
      setState(() {
        _lastCommandResponse =
            '✅ [${res['assigned_employee_id']}] (${res['id']}): ${output['summary_ar'] ?? res['completion_evidence']}';
      });
      _cmdCtrl.clear();
      _loadAll(silent: true);
    } catch (e) {
      if (mounted) {
        setState(() => _lastCommandResponse = '⚠️ تعذر تنفيذ الأمر: $e');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final emergencyStop = _overview['emergency_stop'] == true;
    final autoPilot = _overview['auto_pilot_enabled'] == true;
    final screenW = MediaQuery.of(context).size.width;
    final isWide = screenW >= 1000;

    if (_locked) {
      return Scaffold(
        body: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(16),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: pttCard(
                borderColor: PttColors.primary.withValues(alpha: 0.45),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        statusChip('Power To Tech 6.0', PttColors.primary),
                        if (widget.onToggleTheme != null)
                          IconButton(
                            onPressed: widget.onToggleTheme,
                            icon: Icon(widget.isDark ? Icons.light_mode_rounded : Icons.dark_mode_rounded, size: 19),
                            tooltip: 'تبديل المظهر',
                          ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    const Icon(Icons.shield_rounded, color: PttColors.primary, size: 42),
                    const SizedBox(height: 12),
                    const Text('بوابة قيادة المؤسس الآمنة',
                        style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800), textAlign: TextAlign.center),
                    const SizedBox(height: 6),
                    Text(
                      'هذه اللوحة محمية برمز FOUNDER_AUTH_TOKEN على الخادم. أدخل رمز المؤسس لفتح مركز القيادة:',
                      style: TextStyle(color: pttSecondaryColor(context), fontSize: 12.5),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 16),
                    TextField(
                      controller: _tokenCtrl,
                      obscureText: true,
                      onSubmitted: (_) => _unlockWithToken(),
                      decoration: const InputDecoration(labelText: 'رمز المؤسس (FOUNDER_AUTH_TOKEN)'),
                    ),
                    if (_authError.isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.only(top: 8),
                        child: Text(_authError, style: const TextStyle(color: PttColors.danger, fontSize: 12)),
                      ),
                    const SizedBox(height: 16),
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
        ),
      );
    }

    final bottomBarIdx = switch (_selectedIdx) {
      0 => 0,
      1 => 1,
      2 => 2,
      3 => 3,
      _ => 4,
    };

    return Scaffold(
      key: _scaffoldKey,
      drawer: isWide
          ? null
          : Drawer(
              backgroundColor: pttSurfaceColor(context),
              child: SafeArea(
                child: ListView(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  children: [
                    const ListTile(
                      title: Text('Power To Tech 6.0', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 17)),
                      subtitle: Text('33 موظف ذكي • Standup 13:00 القاهرة'),
                    ),
                    const Divider(),
                    for (var i = 0; i < _navItems.length; i++)
                      ListTile(
                        selected: _selectedIdx == i,
                        selectedColor: PttColors.primary,
                        leading: Icon(_navItems[i].$1, size: 20),
                        title: Text(_navItems[i].$2, style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600)),
                        onTap: () {
                          setState(() => _selectedIdx = i);
                          Navigator.pop(context);
                        },
                      ),
                  ],
                ),
              ),
            ),
      appBar: AppBar(
        titleSpacing: isWide ? 16 : 4,
        title: Row(
          children: [
            Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(
                color: PttColors.primaryDeep,
                borderRadius: BorderRadius.circular(9),
              ),
              child: const Center(
                child: Text('P²', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 14)),
              ),
            ),
            const SizedBox(width: 10),
            const Expanded(
              child: Text(
                'Power To Tech 6.0 — مركز قيادة المؤسس (33 موظف)',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
              ),
            ),
          ],
        ),
        actions: [
          if (widget.onToggleTheme != null)
            IconButton(
              onPressed: widget.onToggleTheme,
              tooltip: widget.isDark ? 'الوضع الفاتح' : 'الوضع الداكن',
              icon: Icon(widget.isDark ? Icons.light_mode_rounded : Icons.dark_mode_rounded, size: 20),
            ),
          if (isWide)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4),
              child: Icon(
                _authRequired ? Icons.lock_rounded : Icons.lock_open_rounded,
                color: _authRequired ? PttColors.emerald : PttColors.amber,
                size: 17,
              ),
            ),
          if (isWide)
            TextButton.icon(
              onPressed: () async {
                await _api.toggleAutoPilot(!autoPilot);
                if (!mounted) return;
                setState(() {
                  _lastCommandResponse = autoPilot ? '🔒 تم التحويل للوضع اليدوي' : '🤖 تم تفعيل Auto-Pilot';
                });
                _loadAll(silent: true);
              },
              icon: Icon(autoPilot ? Icons.auto_mode_rounded : Icons.pan_tool_rounded,
                  color: autoPilot ? PttColors.emerald : PttColors.amber, size: 17),
              label: Text(autoPilot ? 'Auto-Pilot' : 'يدوي',
                  style: TextStyle(color: autoPilot ? PttColors.emerald : PttColors.amber, fontSize: 12, fontWeight: FontWeight.w700)),
            ),
          if (isWide)
            TextButton.icon(
              onPressed: () async {
                final r = await _api.runOperationsCycle();
                if (!mounted) return;
                setState(() => _lastCommandResponse = '⚡ دورة سحابية [${r['employee_id']}]: ${r['evidence'] ?? r['status']}');
                _loadAll(silent: true);
              },
              icon: const Icon(Icons.bolt_rounded, color: PttColors.cyan, size: 18),
              label: const Text('جولة الآن', style: TextStyle(color: PttColors.cyan, fontSize: 12)),
            ),
          if (isWide)
            IconButton(
              onPressed: () => setState(() => _autoRefresh = !_autoRefresh),
              tooltip: _autoRefresh ? 'التحديث التلقائي مفعل' : 'التحديث التلقائي متوقف',
              icon: Icon(_autoRefresh ? Icons.sync_rounded : Icons.sync_disabled_rounded,
                  color: _autoRefresh ? PttColors.cyan : PttColors.textSecondary, size: 20),
            ),
          IconButton(onPressed: () => _loadAll(), tooltip: 'تحديث', icon: const Icon(Icons.refresh, size: 20)),
          if (isWide)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              child: ElevatedButton.icon(
                style: ElevatedButton.styleFrom(
                  backgroundColor: emergencyStop ? PttColors.emerald : PttColors.danger,
                  foregroundColor: Colors.white,
                ),
                icon: Icon(emergencyStop ? Icons.play_arrow : Icons.gpp_bad, size: 17),
                label: Text(emergencyStop ? 'استئناف' : 'إيقاف الطوارئ', style: const TextStyle(fontSize: 12.5)),
                onPressed: () async {
                  await _api.toggleEmergencyStop(!emergencyStop);
                  _loadAll(silent: true);
                },
              ),
            )
          else
            IconButton(
              tooltip: emergencyStop ? 'استئناف' : 'إيقاف الطوارئ',
              icon: Icon(emergencyStop ? Icons.play_circle_fill : Icons.gpp_bad,
                  color: emergencyStop ? PttColors.emerald : PttColors.danger, size: 21),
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
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            decoration: BoxDecoration(
              color: pttSurfaceAltColor(context),
              border: Border(bottom: BorderSide(color: pttBorderColor(context))),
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
                          hintText: 'وجّه أمر مباشر لأي من الـ 33 موظف (مثال: يا عمر / يا بسمة / يا عمرو / يا مريم...)',
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ElevatedButton.icon(
                      icon: const Icon(Icons.send_rounded, size: 16),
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
                        maxLines: 3,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: PttColors.emerald, fontSize: 12, fontWeight: FontWeight.w600)),
                  ),
              ],
            ),
          ),
          Expanded(
            child: Row(
              children: [
                if (isWide)
                  Container(
                    width: 224,
                    decoration: BoxDecoration(
                      color: pttSurfaceColor(context),
                      border: Border(left: BorderSide(color: pttBorderColor(context))),
                    ),
                    child: Material(
                      color: Colors.transparent,
                      child: ListView(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
                        children: [
                          for (var i = 0; i < _navItems.length; i++)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 3),
                              child: ListTile(
                                dense: true,
                                selected: _selectedIdx == i,
                                selectedColor: PttColors.primary,
                                selectedTileColor: PttColors.primary.withValues(alpha: 0.14),
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                                leading: Icon(_navItems[i].$1, size: 19),
                                title: Text(_navItems[i].$2, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                                onTap: () => setState(() => _selectedIdx = i),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
                Expanded(
                  child: _loading
                      ? const Center(child: CircularProgressIndicator())
                      : _error != null
                          ? Center(
                              child: Padding(
                                padding: const EdgeInsets.all(20),
                                child: pttCard(
                                  child: Column(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      const Icon(Icons.cloud_off, color: PttColors.danger, size: 36),
                                      const SizedBox(height: 8),
                                      Text('تعذر الاتصال بخادم الشركة (${_api.baseUrl})\n$_error', textAlign: TextAlign.center),
                                      const SizedBox(height: 10),
                                      ElevatedButton(onPressed: _loadAll, child: const Text('إعادة المحاولة')),
                                    ],
                                  ),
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
              selectedIndex: bottomBarIdx,
              onDestinationSelected: (i) {
                if (i == 4) {
                  _scaffoldKey.currentState?.openDrawer();
                } else {
                  setState(() => _selectedIdx = i);
                }
              },
              destinations: const [
                NavigationDestination(icon: Icon(Icons.dashboard_rounded), label: 'القيادة'),
                NavigationDestination(icon: Icon(Icons.video_call_rounded), label: '13:00'),
                NavigationDestination(icon: Icon(Icons.groups_rounded), label: 'المكتب'),
                NavigationDestination(icon: Icon(Icons.fact_check_rounded), label: 'الموافقات'),
                NavigationDestination(icon: Icon(Icons.menu_rounded), label: 'المزيد'),
              ],
            ),
    );
  }

  Widget _buildCurrentSection() {
    final employeesList = List<dynamic>.from(_employeesData['employees'] ?? []);
    switch (_selectedIdx) {
      case 0:
        return ExecutiveOverviewSection(
          overview: _overview,
          employees: employeesList,
          tasks: _tasks,
          events: _events,
          cronRuns: _cronRuns,
          onNavigate: (i) => setState(() => _selectedIdx = i),
        );
      case 1:
        return StandupMeetSection(
          standup: _standup,
          employees: employeesList,
          meetings: _meetings,
          api: _api,
          onRefresh: () => _loadAll(silent: true),
        );
      case 2:
        return VirtualOfficeSection(
          employeesData: _employeesData,
          tasks: _tasks,
          events: _events,
          demos: _demos,
          leads: _leads,
          api: _api,
          onRefresh: () => _loadAll(silent: true),
        );
      case 3:
        return ApprovalCenterSection(
          outreach: _outreach,
          calendarData: _calendarData,
          audienceGrowth: _audienceGrowth,
          api: _api,
          onRefresh: () => _loadAll(silent: true),
        );
      case 4:
        return SalesCrmSection(
          leads: _leads,
          outreach: _outreach,
          demos: _demos,
          opportunities: _osmOpps,
          api: _api,
          onRefresh: () => _loadAll(silent: true),
        );
      case 5:
        return AudienceGrowthSection(
          growth: _audienceGrowth,
          api: _api,
          onRefresh: () => _loadAll(silent: true),
        );
      case 6:
        return MarketingStudioSection(
          calendarData: _calendarData,
          competitors: _competitors,
          publications: _socialPubs,
          api: _api,
          onRefresh: () => _loadAll(silent: true),
        );
      case 7:
        return VideoStudioSection(
          reels: _reels,
          calendarData: _calendarData,
          api: _api,
          onRefresh: () => _loadAll(silent: true),
        );
      case 8:
        return FinancialCenterSection(
          finance: _finance,
          packages: _packages,
          api: _api,
        );
      case 9:
        return AgentCommsSection(tasks: _tasks, events: _events);
      case 10:
        return EcosystemHubSection(
          competitions: _competitions,
          partners: _partners,
          workspaces: _workspaces,
          api: _api,
        );
      case 11:
      default:
        return SettingsScheduleSection(
          providers: _providers,
          schedule: _schedule,
          integrations: _integrations,
          cronRuns: _cronRuns,
          monitoringLive: _monitoringLive,
          metaTokenHealth: _metaTokenHealth,
          api: _api,
          onRefresh: () => _loadAll(silent: true),
        );
    }
  }
}
