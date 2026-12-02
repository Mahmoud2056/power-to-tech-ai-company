import 'dart:convert';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:http/http.dart' as http;

class PttApiClient {
  PttApiClient({String? baseUrl}) : baseUrl = _resolveBaseUrl(baseUrl);

  static String _resolveBaseUrl(String? explicit) {
    if (explicit != null && explicit.isNotEmpty) return explicit;
    const envUrl = String.fromEnvironment('PTT_API_URL', defaultValue: '');
    if (envUrl.isNotEmpty) return envUrl;
    if (kIsWeb) {
      final origin = Uri.base.origin;
      // If served from standalone 8090 dev server, talk to 8080; otherwise use same-origin cloud URL!
      if (origin.contains(':8090')) return 'http://127.0.0.1:8080';
      return origin;
    }
    return 'http://127.0.0.1:8080';
  }

  final String baseUrl;

  Uri _u(String path) => Uri.parse('$baseUrl$path');

  Future<dynamic> getJson(String path, {Map<String, String>? headers}) async {
    final res = await http.get(_u(path), headers: headers);
    if (res.statusCode >= 400) {
      throw Exception('HTTP ${res.statusCode}: ${utf8.decode(res.bodyBytes)}');
    }
    return jsonDecode(utf8.decode(res.bodyBytes));
  }

  Future<dynamic> postJson(
    String path,
    Map<String, dynamic> body, {
    Map<String, String>? headers,
  }) async {
    final res = await http.post(
      _u(path),
      headers: {'Content-Type': 'application/json', ...?headers},
      body: jsonEncode(body),
    );
    if (res.statusCode >= 400) {
      throw Exception('HTTP ${res.statusCode}: ${utf8.decode(res.bodyBytes)}');
    }
    return jsonDecode(utf8.decode(res.bodyBytes));
  }

  Future<dynamic> patchJson(String path, Map<String, dynamic> body) async {
    final res = await http.patch(
      _u(path),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode(body),
    );
    if (res.statusCode >= 400) {
      throw Exception('HTTP ${res.statusCode}: ${utf8.decode(res.bodyBytes)}');
    }
    return jsonDecode(utf8.decode(res.bodyBytes));
  }

  Future<Map<String, dynamic>> fetchOverview() async =>
      Map<String, dynamic>.from(await getJson('/api/overview'));

  Future<Map<String, dynamic>> fetchEmployees() async =>
      Map<String, dynamic>.from(await getJson('/api/employees'));

  Future<List<dynamic>> fetchTasks() async =>
      List<dynamic>.from(await getJson('/api/tasks'));

  Future<List<dynamic>> fetchEvents() async =>
      List<dynamic>.from(await getJson('/api/events'));

  Future<List<dynamic>> fetchLeads() async =>
      List<dynamic>.from(await getJson('/api/leads'));

  Future<List<dynamic>> fetchOutreach() async =>
      List<dynamic>.from(await getJson('/api/outreach'));

  Future<List<dynamic>> fetchDemos() async =>
      List<dynamic>.from(await getJson('/api/demos'));

  Future<List<dynamic>> fetchCompetitors() async =>
      List<dynamic>.from(await getJson('/api/competitors'));

  Future<List<dynamic>> fetchPackages() async =>
      List<dynamic>.from(await getJson('/api/packages'));

  Future<Map<String, dynamic>> fetchMarketingCalendar() async =>
      Map<String, dynamic>.from(await getJson('/api/marketing/calendar'));

  Future<Map<String, dynamic>> fetchFinance() async =>
      Map<String, dynamic>.from(await getJson('/api/finance/summary'));

  Future<Map<String, dynamic>> fetchProjections(String scenario) async =>
      Map<String, dynamic>.from(await postJson('/api/finance/projections', {
        'scenario': scenario,
        'months': 12,
        'starting_growth_customers': 4,
        'starting_sales_customers': 2,
        'monthly_new_customers': 3,
        'monthly_churn_rate_pct': 10.0,
        'cac_egp': 650.0,
        'founder_hours_per_month': 40.0,
      }));

  Future<List<dynamic>> fetchCompetitions() async =>
      List<dynamic>.from(await getJson('/api/competitions'));

  Future<List<dynamic>> fetchPartners() async =>
      List<dynamic>.from(await getJson('/api/partners'));

  Future<List<dynamic>> fetchWorkspaces() async =>
      List<dynamic>.from(await getJson('/api/workspaces'));

  Future<List<dynamic>> fetchProviders() async =>
      List<dynamic>.from(await getJson('/api/settings/ai-providers'));

  Future<Map<String, dynamic>> fetchSchedule() async =>
      Map<String, dynamic>.from(await getJson('/api/schedule'));

  Future<Map<String, dynamic>> fetchStandup() async =>
      Map<String, dynamic>.from(await getJson('/api/standup'));

  Future<Map<String, dynamic>> sendFounderCommand(String commandAr) async =>
      Map<String, dynamic>.from(
        await postJson('/api/founder/command', {'command_ar': commandAr}),
      );

  Future<void> setEmployeeStatus(String empId, String status) async {
    await patchJson('/api/employees/$empId/status', {'status': status});
  }

  Future<void> decideOutreach(String outreachId, bool approve) async {
    await postJson('/api/outreach/$outreachId/decision?approve=$approve', {});
  }

  Future<void> decideContent(String contentId, bool approve) async {
    await postJson(
        '/api/marketing/calendar/$contentId/approve?approve=$approve', {});
  }

  Future<void> toggleEmergencyStop(bool enabled) async {
    await postJson('/api/settings/emergency-stop', {
      'enabled': enabled,
      'reason': enabled ? 'Founder activated Emergency Stop' : 'Founder resumed operations',
    });
  }

  Future<Map<String, dynamic>> toggleAutoPilot(bool enabled) async =>
      Map<String, dynamic>.from(await postJson('/api/settings/autopilot', {
        'enabled': enabled,
        'reason': enabled ? 'Founder enabled Auto-Pilot' : 'Founder switched to manual approval',
      }));

  Future<Map<String, dynamic>> runScheduleSlot(String timeCairo) async =>
      Map<String, dynamic>.from(
        await postJson('/api/schedule/run/$timeCairo', {}),
      );

  Future<Map<String, dynamic>> runOperationsCycle() async =>
      Map<String, dynamic>.from(
        await postJson('/api/operations/run-cycle', {}),
      );

  Future<Map<String, dynamic>> sendWorkspaceMessage(
      String tenantId, String msg) async =>
      Map<String, dynamic>.from(await postJson(
        '/api/workspaces/$tenantId/message',
        {'customer_message': msg, 'channel': 'control_center_simulator'},
        headers: {'X-Tenant-Id': tenantId},
      ));
}
