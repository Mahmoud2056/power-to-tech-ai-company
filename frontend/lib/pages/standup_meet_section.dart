import 'package:flutter/material.dart';
import '../api_client.dart';
import '../standup_audio.dart';
import '../theme.dart';

/// Power To Tech 5.0 — «غرفة اجتماعات Power To Tech»
/// Interactive Daily 13:00 Africa/Cairo Voice Meeting Room + Live Mic (ar-EG) + Multi-Employee Debate + Meeting-to-Task Execution.
class StandupMeetSection extends StatefulWidget {
  const StandupMeetSection({
    super.key,
    required this.standup,
    required this.employees,
    required this.meetings,
    required this.api,
    required this.onRefresh,
  });

  final Map<String, dynamic> standup;
  final List<dynamic> employees;
  final List<dynamic> meetings;
  final PttApiClient api;
  final VoidCallback onRefresh;

  @override
  State<StandupMeetSection> createState() => _StandupMeetSectionState();
}

class _StandupMeetSectionState extends State<StandupMeetSection> {
  final _audio = StandupAudioController();
  final _chatCtrl = TextEditingController();
  int _activeSpeakerIdx = 0;
  bool _isPlaying = false;
  bool _isListening = false;
  bool _sending = false;
  bool _autoAdvance = true;
  bool _muted = false;
  bool _handRaised = false;
  String? _selectedTargetEmp;
  String _liveSubtitle = '';
  String _activeSpeakingName = '';
  String _toast = '';
  Map<String, dynamic>? _activeMeeting;

  static const _examplePrompts = [
    'يا عمر، إحنا ليه لسه مجبناش عملاء؟',
    'يا عاصم، زودت متابعين الصفحة كام النهارده؟',
    'يا عاصم، عايزك تعمل حملة مجانية لمدة أسبوع تزود متابعين الصفحة، وخلي فارس ونور يساعدوك.',
    'يا زياد، إيه اللي لسه محتاج جهازي يفضل مفتوح؟',
    'يا مصطفى، احسب صافي الربح الحقيقي.',
    'يا ريم، هل عندنا مشاكل في الصلاحيات؟',
  ];

  List<Map<String, dynamic>> get _speakers =>
      List<dynamic>.from(widget.standup['spoken_segments'] ?? [])
          .map((e) => Map<String, dynamic>.from(e))
          .toList();

  List<Map<String, dynamic>> get _all31 =>
      List<dynamic>.from(widget.standup['all_33_reports'] ?? widget.standup['all_31_reports'] ?? widget.standup['all_30_reports'] ?? [])
          .map((e) => Map<String, dynamic>.from(e))
          .toList();

  @override
  void initState() {
    super.initState();
    if (widget.meetings.isNotEmpty) {
      _activeMeeting = Map<String, dynamic>.from(widget.meetings.first);
    }
  }

  @override
  void dispose() {
    _audio.stop();
    _audio.stopListening();
    _chatCtrl.dispose();
    super.dispose();
  }

  void _playSpeaker(int index, {bool autoNext = true}) {
    final list = _speakers;
    if (list.isEmpty || index < 0 || index >= list.length) {
      setState(() => _isPlaying = false);
      return;
    }
    final sp = list[index];
    setState(() {
      _activeSpeakerIdx = index;
      _isPlaying = true;
      _autoAdvance = autoNext;
      _activeSpeakingName = '${sp['name_ar']} (${sp['role']})';
      _liveSubtitle = '${sp['transcript_ar'] ?? ''}';
    });

    void onDone() {
      if (!mounted) return;
      if (_autoAdvance && _activeSpeakerIdx + 1 < _speakers.length) {
        _playSpeaker(_activeSpeakerIdx + 1, autoNext: true);
      } else {
        setState(() => _isPlaying = false);
      }
    }

    final relUrl = sp['audio_url']?.toString();
    if (relUrl != null && relUrl.isNotEmpty) {
      final fullUrl = relUrl.startsWith('http') ? relUrl : '${widget.api.baseUrl}$relUrl';
      _audio.play(fullUrl, onEnded: onDone);
    } else {
      // Seamless Egyptian Arabic browser voice synthesis for Assem (EMP-031) & dynamic replies
      _audio.speakArabic(
        sp['transcript_ar']?.toString() ?? '',
        pitch: 1.04,
        rate: 1.02,
        onEnded: onDone,
      );
    }
  }

  void _speakRepliesSequentially(List<Map<String, dynamic>> replies, int idx) {
    if (!mounted || idx >= replies.length) {
      if (mounted) setState(() => _isPlaying = false);
      return;
    }
    final r = replies[idx];
    final vp = Map<String, dynamic>.from(r['voice_profile'] ?? {});
    setState(() {
      _isPlaying = true;
      _activeSpeakingName = '${r['speaker_name_ar']} (${r['speaker_role']})';
      _liveSubtitle = '${r['text_ar']}';
    });
    _audio.speakArabic(
      r['text_ar']?.toString() ?? '',
      pitch: (vp['pitch'] is num) ? (vp['pitch'] as num).toDouble() : 1.0,
      rate: (vp['rate'] is num) ? (vp['rate'] as num).toDouble() : 1.0,
      onEnded: () => _speakRepliesSequentially(replies, idx + 1),
    );
  }

  void _interruptAudio() {
    _audio.stop();
    setState(() {
      _isPlaying = false;
      _toast = '⏹ تم مقاطعة المتحدث — الميكروفون والشات جاهزان لك الآن.';
    });
  }

  Future<void> _ensureMeetingStarted() async {
    if (_activeMeeting != null && _activeMeeting!['status'] == 'active') return;
    final mtg = await widget.api.startMeeting();
    if (mounted) {
      setState(() {
        _activeMeeting = mtg;
        _toast = '✅ بدأت جلسة الاجتماع الحي (${mtg['id']}) — جاهزة للنقاش وتنفيذ المهام!';
      });
    }
  }

  Future<void> _sendMeetingMessage(String text) async {
    final clean = text.trim();
    if (clean.isEmpty || _sending) return;
    _audio.stop();
    setState(() {
      _sending = true;
      _handRaised = false;
      _toast = '🎙 جاري سماع الموظفين وتنفيذ أي مهام مطلوبة في قاعدة البيانات...';
    });
    try {
      await _ensureMeetingStarted();
      final mid = _activeMeeting!['id'].toString();
      final res = await widget.api.speakInMeeting(mid, clean, targetEmployeeId: _selectedTargetEmp);
      _chatCtrl.clear();
      final replies = List<dynamic>.from(res['replies'] ?? []).map((e) => Map<String, dynamic>.from(e)).toList();
      final actions = List<dynamic>.from(res['action_items_created'] ?? []);
      setState(() {
        _activeMeeting = Map<String, dynamic>.from(res['meeting'] ?? _activeMeeting!);
        _sending = false;
        _toast = actions.isNotEmpty
            ? '✅ تم الرد + تحويل توجيهك فوراً إلى ${actions.length} مهمة حقيقية محفوظة ومنفذة!'
            : '✅ تم الرد بالأرقام الحقيقية من قاعدة البيانات.';
      });
      widget.onRefresh();
      if (!_muted && replies.isNotEmpty) {
        _speakRepliesSequentially(replies, 0);
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _sending = false;
          _toast = '⚠️ تعذر إرسال المداخلة: $e';
        });
      }
    }
  }

  void _toggleMicrophone() {
    if (_isListening) {
      _audio.stopListening();
      setState(() => _isListening = false);
      return;
    }
    _audio.stop();
    setState(() {
      _isListening = true;
      _isPlaying = false;
      _toast = '🎤 اتكلم دلوقتي باللهجة المصرية... (سيتم الإرسال تلقائياً فور انتهاء كلامك)';
    });
    _audio.startListeningArabic(
      onResult: (transcript, isFinal) {
        if (!mounted) return;
        setState(() {
          _chatCtrl.text = transcript;
          _liveSubtitle = '🎤 المؤسس: $transcript';
        });
        if (isFinal && transcript.trim().isNotEmpty) {
          setState(() => _isListening = false);
          _sendMeetingMessage(transcript);
        }
      },
      onError: (err) {
        if (!mounted) return;
        setState(() {
          _isListening = false;
          _toast = '⚠️ $err';
        });
      },
      onEnd: () {
        if (mounted) setState(() => _isListening = false);
      },
    );
  }

  void _openRealGoogleMeet() {
    final buf = StringBuffer()
      ..writeln('📋 محضر اجتماع الـ Standup اليومي 13:00 بتوقيت القاهرة — Power To Tech 5.0')
      ..writeln('رابط غرفة الاجتماعات الحية: https://power-to-tech-ai-company.pages.dev/app/')
      ..writeln('');
    for (final s in _speakers) {
      buf.writeln('• ${s['name_ar']} (${s['role']}): ${s['transcript_ar']}');
    }
    _audio.copyToClipboard(buf.toString());
    _audio.openExternalUrl('https://meet.google.com/new');
    setState(() => _toast = '✅ تم نسخ محضر اجتماع الـ 31 موظف وفتح Google Meet في تبويب جديد.');
  }

  @override
  Widget build(BuildContext context) {
    final speakers = _speakers;
    final active = speakers.isNotEmpty ? speakers[_activeSpeakerIdx.clamp(0, speakers.length - 1)] : null;
    final transcript = List<dynamic>.from(_activeMeeting?['transcript'] ?? []);
    final actionItems = List<dynamic>.from(_activeMeeting?['action_items'] ?? []);

    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        // 1. Live Meeting Stage Header (13:00 Africa/Cairo)
        pttCard(
          borderColor: PttColors.emerald.withValues(alpha: 0.55),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 12,
                    height: 12,
                    decoration: BoxDecoration(
                      color: _isListening ? PttColors.danger : (_isPlaying ? PttColors.emerald : PttColors.cyan),
                      shape: BoxShape.circle,
                    ),
                  ),
                  const SizedBox(width: 8),
                  const Expanded(
                    child: Text(
                      'غرفة اجتماعات Power To Tech 5.0 — Standup يومي 13:00 بتوقيت القاهرة',
                      style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                    ),
                  ),
                  statusChip('13:00 Africa/Cairo', PttColors.emerald),
                ],
              ),
              const SizedBox(height: 6),
              Text('${widget.standup['google_meet_note_ar'] ?? ''}',
                  style: const TextStyle(color: PttColors.textSecondary, fontSize: 12)),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: _isListening ? PttColors.danger : PttColors.emerald,
                      foregroundColor: _isListening ? Colors.white : Colors.black,
                    ),
                    icon: Icon(_isListening ? Icons.mic_off_rounded : Icons.mic_rounded),
                    label: Text(_isListening ? 'إيقاف الميكروفون' : '🎙 اتكلم باللهجة المصرية (Push-to-Talk)'),
                    onPressed: _toggleMicrophone,
                  ),
                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: _isPlaying ? PttColors.amber : PttColors.primary,
                      foregroundColor: _isPlaying ? Colors.black : Colors.white,
                    ),
                    icon: Icon(_isPlaying ? Icons.stop_rounded : Icons.play_arrow_rounded),
                    label: Text(_isPlaying ? 'قاطع المتحدث (Interrupt)' : 'تشغيل تقارير الـ 9 قادة بالصوت'),
                    onPressed: () {
                      if (_isPlaying) {
                        _interruptAudio();
                      } else {
                        _playSpeaker(0, autoNext: true);
                      }
                    },
                  ),
                  OutlinedButton.icon(
                    icon: Icon(_handRaised ? Icons.back_hand : Icons.back_hand_outlined, color: _handRaised ? PttColors.amber : null),
                    label: Text(_handRaised ? 'رفعت اليد' : 'رفع اليد'),
                    onPressed: () {
                      _audio.stop();
                      setState(() {
                        _handRaised = !_handRaised;
                        _isPlaying = false;
                        _toast = _handRaised ? '✋ رفعت اليد — عمر أوقف الكلام ومنتظر توجيهك.' : '';
                      });
                    },
                  ),
                  OutlinedButton.icon(
                    icon: Icon(_muted ? Icons.volume_off : Icons.volume_up),
                    label: Text(_muted ? 'إلغاء الكتم' : 'كتم'),
                    onPressed: () {
                      setState(() => _muted = !_muted);
                      _audio.setMuted(_muted);
                    },
                  ),
                  OutlinedButton.icon(
                    icon: const Icon(Icons.video_call_rounded),
                    label: const Text('فتح Google Meet + نسخ المحضر'),
                    onPressed: _openRealGoogleMeet,
                  ),
                  if (_activeMeeting != null && _activeMeeting!['status'] == 'active')
                    OutlinedButton.icon(
                      icon: const Icon(Icons.call_end_rounded, color: PttColors.danger),
                      label: const Text('إنهاء الاجتماع وحفظ الملخص', style: TextStyle(color: PttColors.danger)),
                      onPressed: () async {
                        final ended = await widget.api.endMeeting(_activeMeeting!['id'].toString());
                        setState(() {
                          _activeMeeting = ended;
                          _toast = '📋 تم إنهاء الاجتماع وحفظ الملخص والمهام في قاعدة البيانات.';
                        });
                        widget.onRefresh();
                      },
                    ),
                ],
              ),
              if (_toast.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 10),
                  child: Text(_toast, style: const TextStyle(color: PttColors.emerald, fontSize: 12, fontWeight: FontWeight.w700)),
                ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 2. Live Subtitles Banner
        if (_liveSubtitle.isNotEmpty)
          pttCard(
            borderColor: PttColors.cyan.withValues(alpha: 0.7),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(_isPlaying ? Icons.graphic_eq_rounded : Icons.subtitles_rounded, color: PttColors.emerald),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        _activeSpeakingName.isNotEmpty ? 'الترجمة الحية — $_activeSpeakingName' : 'الترجمة الحية (Live Subtitles)',
                        style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                      ),
                    ),
                    if (_isPlaying) statusChip('🎙 يتحدث الآن', PttColors.emerald),
                  ],
                ),
                const SizedBox(height: 8),
                Text('«$_liveSubtitle»', style: const TextStyle(fontSize: 15, height: 1.65)),
              ],
            ),
          ),
        const SizedBox(height: 14),

        // 3. Interactive Discussion Bar + Invite Any of 31 Employees + Quick Section 18/19 Prompts
        pttCard(
          borderColor: PttColors.primary.withValues(alpha: 0.55),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Expanded(
                    child: Text('ناقش الموظفين مباشرة وحوّل كلامك لمهام حقيقية (Meeting-to-Task)',
                        style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                  ),
                  DropdownButton<String>(
                    value: _selectedTargetEmp,
                    hint: const Text('توجيه تلقائي / دعوة موظف (33)', style: TextStyle(fontSize: 12)),
                    dropdownColor: PttColors.surface,
                    items: [
                      const DropdownMenuItem(value: null, child: Text('توجيه ذكي حسب الكلام', style: TextStyle(fontSize: 12))),
                      for (final e in widget.employees)
                        DropdownMenuItem(
                          value: e['id'].toString(),
                          child: Text('${e['id']} — ${e['name_ar']} (${e['role']})', style: const TextStyle(fontSize: 12)),
                        ),
                    ],
                    onChanged: (val) async {
                      setState(() => _selectedTargetEmp = val);
                      if (val != null && _activeMeeting != null) {
                        final updated = await widget.api.inviteToMeeting(_activeMeeting!['id'].toString(), val);
                        setState(() {
                          _activeMeeting = updated;
                          _toast = '➕ تم دعوة $val للانضمام لغرفة الاجتماع الآن.';
                        });
                      }
                    },
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _chatCtrl,
                      onSubmitted: _sendMeetingMessage,
                      decoration: const InputDecoration(
                        isDense: true,
                        hintText: 'اسأل أو وجّه أمر (مثال: يا عاصم، عايزك تعمل حملة مجانية لمدة أسبوع تزود متابعين الصفحة...)',
                        border: OutlineInputBorder(),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  ElevatedButton.icon(
                    onPressed: _sending ? null : () => _sendMeetingMessage(_chatCtrl.text),
                    icon: const Icon(Icons.send_rounded, size: 17),
                    label: Text(_sending ? 'جاري...' : 'إرسال'),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  for (final q in _examplePrompts)
                    ActionChip(
                      label: Text(q, style: const TextStyle(fontSize: 11)),
                      onPressed: () => _sendMeetingMessage(q),
                    ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),

        // 4. Active Meeting Transcript + Real Created Action Items
        if (transcript.isNotEmpty || actionItems.isNotEmpty) ...[
          pttCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text('سجل الاجتماع الحي (${_activeMeeting?['id'] ?? ''})',
                        style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                    const Spacer(),
                    statusChip('${actionItems.length} مهام تنفيذية أُنشئت', PttColors.emerald),
                  ],
                ),
                const SizedBox(height: 10),
                for (final t in transcript.reversed.take(10))
                  Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: t['speaker_id'] == 'FOUNDER' ? PttColors.primary.withValues(alpha: 0.16) : PttColors.surfaceAlt,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Text('${t['speaker_name_ar']} (${t['speaker_role']})',
                                style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12, color: PttColors.cyan)),
                            const Spacer(),
                            IconButton(
                              icon: const Icon(Icons.volume_up_rounded, size: 16),
                              tooltip: 'تشغيل صوت هذه المداخلة',
                              onPressed: () => _speakRepliesSequentially([Map<String, dynamic>.from(t)], 0),
                            ),
                          ],
                        ),
                        Text('${t['text_ar']}', style: const TextStyle(fontSize: 13, height: 1.5)),
                      ],
                    ),
                  ),
                if (actionItems.isNotEmpty) ...[
                  const Divider(height: 20),
                  const Text('✅ المهام التنفيذية الحقيقية الناتجة عن الاجتماع (Meeting-to-Task)',
                      style: TextStyle(fontWeight: FontWeight.w800, color: PttColors.emerald)),
                  const SizedBox(height: 8),
                  for (final act in actionItems)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 6),
                      child: Row(
                        children: [
                          statusChip('${act['task_id']}', PttColors.primary),
                          const SizedBox(width: 6),
                          statusChip('${act['responsible_employee_id']}', PttColors.cyan),
                          const SizedBox(width: 8),
                          Expanded(child: Text('${act['objective_ar']}', style: const TextStyle(fontSize: 12))),
                          statusChip('${act['status']}', PttColors.emerald),
                        ],
                      ),
                    ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 16),
        ],

        // 5. Speaker Grid Tiles (9 Department Heads incl. EMP-031 Assem)
        Wrap(
          spacing: 12,
          runSpacing: 12,
          children: [
            for (var i = 0; i < speakers.length; i++) _meetTile(i, speakers[i]),
          ],
        ),
        const SizedBox(height: 16),

        // 6. Selected Speaker Structured Standup Card
        if (active != null)
          pttCard(
            child: Wrap(
              spacing: 12,
              runSpacing: 10,
              children: [
                _bulletBlock('✅ تم إنجازه فعلياً (${active['name_ar']})', List<dynamic>.from(active['done_items'] ?? []), PttColors.emerald),
                _bulletBlock('⏭ الخطوة التالية', List<dynamic>.from(active['next_items'] ?? []), PttColors.cyan),
                _bulletBlock('⚠️ العائق / المطلوب', [active['blocker_ar'] ?? 'لا يوجد'], PttColors.amber),
              ],
            ),
          ),
        const SizedBox(height: 16),

        // 7. Full 31-Employee Rollcall
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('كشف الحضور والإنجاز الكامل لجميع الـ 33 موظف (${_all31.length} موظف)',
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              for (final e in _all31)
                Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(color: PttColors.surfaceAlt, borderRadius: BorderRadius.circular(10)),
                  child: Row(
                    children: [
                      CircleAvatar(
                        radius: 16,
                        backgroundColor: parseHexColor(e['avatar_color']?.toString()).withValues(alpha: 0.25),
                        child: Text(e['name_ar'].toString().substring(0, 1),
                            style: TextStyle(color: parseHexColor(e['avatar_color']?.toString()), fontWeight: FontWeight.w800, fontSize: 13)),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('${e['employee_id']} — ${e['name_ar']} (${e['role']})',
                                style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                            Text('${e['done_summary_ar']}', style: const TextStyle(color: PttColors.textSecondary, fontSize: 12)),
                          ],
                        ),
                      ),
                      statusChip('${e['tasks_completed']} مهام', PttColors.emerald),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _meetTile(int index, Map<String, dynamic> sp) {
    final isCurrent = index == _activeSpeakerIdx;
    final speakingNow = isCurrent && _isPlaying;
    final avatarColor = parseHexColor(sp['avatar_color']?.toString());

    return SizedBox(
      width: 230,
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: () => _playSpeaker(index, autoNext: false),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 220),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: speakingNow ? const Color(0xFF0D1F2D) : const Color(0xFF151922),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: speakingNow ? PttColors.emerald : (isCurrent ? PttColors.cyan.withValues(alpha: 0.7) : PttColors.border),
              width: speakingNow ? 2.6 : 1.2,
            ),
            boxShadow: speakingNow ? [BoxShadow(color: PttColors.emerald.withValues(alpha: 0.28), blurRadius: 18)] : null,
          ),
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  statusChip('قسم ${sp['department_code']}', avatarColor),
                  Icon(speakingNow ? Icons.mic_rounded : Icons.play_circle_outline_rounded,
                      color: speakingNow ? PttColors.emerald : PttColors.textSecondary, size: 20),
                ],
              ),
              const SizedBox(height: 10),
              CircleAvatar(
                radius: 28,
                backgroundColor: avatarColor.withValues(alpha: 0.22),
                child: Text(sp['name_ar'].toString().substring(0, 1),
                    style: TextStyle(color: avatarColor, fontSize: 22, fontWeight: FontWeight.w800)),
              ),
              const SizedBox(height: 8),
              Text('${sp['name_ar']} | ${sp['name_en']}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
              Text('${sp['role']}',
                  textAlign: TextAlign.center, maxLines: 1, overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: PttColors.textSecondary, fontSize: 11)),
              const SizedBox(height: 6),
              Text(speakingNow ? '🎙 بيتكلم دلوقتي...' : 'اضغط لسماع تقريره',
                  style: TextStyle(color: speakingNow ? PttColors.emerald : PttColors.cyan, fontSize: 11, fontWeight: FontWeight.w700)),
            ],
          ),
        ),
      ),
    );
  }

  Widget _bulletBlock(String title, List<dynamic> items, Color accent) {
    return Container(
      width: 280,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: PttColors.surfaceAlt,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: accent.withValues(alpha: 0.35)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: TextStyle(color: accent, fontWeight: FontWeight.w700, fontSize: 13)),
          const SizedBox(height: 6),
          for (final it in items)
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Text('• $it', style: const TextStyle(fontSize: 12, color: PttColors.textPrimary)),
            ),
        ],
      ),
    );
  }
}
