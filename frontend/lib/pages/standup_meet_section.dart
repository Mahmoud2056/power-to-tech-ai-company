import 'package:flutter/material.dart';
import '../api_client.dart';
import '../standup_audio.dart';
import '../theme.dart';

/// Power To Tech 6.0 — Daily 13:00 Africa/Cairo Interactive Voice Meeting Room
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

class _StandupMeetSectionState extends State<StandupMeetSection> with SingleTickerProviderStateMixin {
  final _audio = StandupAudioController();
  final _chatCtrl = TextEditingController();
  late final AnimationController _pulseCtrl;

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
    'يا عمر، ليه لسه مجبناش عملاء لحد دلوقتي؟',
    'يا عاصم، زودت متابعين الصفحة كام النهارده؟',
    'يا عمرو وبسمة، خطة التواصل الآمن وجذب العملاء النهارده إيه؟',
    'يا زياد، إيه وضع السحابة والباك-إند دلوقتي؟',
    'يا مصطفى، احسب صافي الفلوس الحقيقي.',
    'يا ريم، فيه أي مشكلة في صلاحيات ميتا أو الأمان؟',
  ];

  List<Map<String, dynamic>> get _speakers =>
      List<dynamic>.from(widget.standup['spoken_segments'] ?? [])
          .map((e) => Map<String, dynamic>.from(e))
          .toList();

  List<Map<String, dynamic>> get _all33 =>
      List<dynamic>.from(widget.standup['all_33_reports'] ?? widget.standup['all_31_reports'] ?? [])
          .map((e) => Map<String, dynamic>.from(e))
          .toList();

  @override
  void initState() {
    super.initState();
    _pulseCtrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 950))..repeat(reverse: true);
    if (widget.meetings.isNotEmpty) {
      _activeMeeting = Map<String, dynamic>.from(widget.meetings.first);
    }
  }

  @override
  void dispose() {
    _pulseCtrl.dispose();
    _audio.stop();
    _audio.stopListening();
    _chatCtrl.dispose();
    super.dispose();
  }

  Future<void> _speakViaBestVoice(String text, {String geminiVoice = 'Charon', double pitch = 1.0, double rate = 1.0, required VoidCallback onEnded}) async {
    if (_muted || text.trim().isEmpty) {
      onEnded();
      return;
    }
    final ttsRes = await widget.api.synthesizeVoiceTts(text, voice: geminiVoice);
    final b64 = ttsRes['audio_base64']?.toString();
    if (ttsRes['mode'] == 'gemini_tts_live' && b64 != null && b64.isNotEmpty) {
      _audio.playBase64Audio(ttsRes['mime_type']?.toString() ?? 'audio/wav', b64, onEnded: onEnded);
      return;
    }
    _audio.speakArabic(text, pitch: pitch, rate: rate, onEnded: onEnded);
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
      _speakViaBestVoice(sp['transcript_ar']?.toString() ?? '', onEnded: onDone);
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
    _speakViaBestVoice(
      r['text_ar']?.toString() ?? '',
      geminiVoice: vp['gemini_voice']?.toString() ?? 'Charon',
      pitch: (vp['pitch'] is num) ? (vp['pitch'] as num).toDouble() : 1.0,
      rate: (vp['rate'] is num) ? (vp['rate'] as num).toDouble() : 1.0,
      onEnded: () => _speakRepliesSequentially(replies, idx + 1),
    );
  }

  void _interruptAudio() {
    _audio.stop();
    setState(() {
      _isPlaying = false;
      _toast = '⏹ تم إيقاف الصوت — الميكروفون والشات جاهزان.';
    });
  }

  Future<void> _ensureMeetingStarted() async {
    if (_activeMeeting != null && _activeMeeting!['status'] == 'active') return;
    final mtg = await widget.api.startMeeting();
    if (mounted) {
      setState(() {
        _activeMeeting = mtg;
        _toast = '✅ بدأت جلسة الاجتماع الحي (${mtg['id']}).';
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
      _toast = '🎙 جاري الاستماع لردود الموظفين وتنفيذ المهام في قاعدة البيانات...';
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
            ? '✅ تم الرد + تحويل توجيهك فوراً إلى ${actions.length} مهمة حقيقية!'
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
          _toast = '⚠️ تعذر الإرسال: $e';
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
      _toast = '🎤 تكلم الآن باللهجة المصرية... (سيُرسل كلامك تلقائياً فور التوقف)';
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
      ..writeln('📋 محضر اجتماع الـ Standup اليومي 13:00 القاهرة — Power To Tech')
      ..writeln('غرفة الاجتماعات: https://power-to-tech-ai-company.pages.dev/app/')
      ..writeln('');
    for (final s in _speakers) {
      buf.writeln('• ${s['name_ar']} (${s['role']}): ${s['transcript_ar']}');
    }
    _audio.copyToClipboard(buf.toString());
    _audio.openExternalUrl('https://meet.google.com/new');
    setState(() => _toast = '✅ تم نسخ ملخص الـ 33 موظف وفتح Google Meet.');
  }

  @override
  Widget build(BuildContext context) {
    final speakers = _speakers;
    final active = speakers.isNotEmpty ? speakers[_activeSpeakerIdx.clamp(0, speakers.length - 1)] : null;
    final transcript = List<dynamic>.from(_activeMeeting?['transcript'] ?? []);
    final actionItems = List<dynamic>.from(_activeMeeting?['action_items'] ?? []);
    final agendaItems = List<dynamic>.from(widget.standup['agenda'] ?? []);

    return ListView(
      padding: const EdgeInsets.all(18),
      children: [
        // 1. Live Voice Stage Header
        pttCard(
          borderColor: (_isPlaying || _isListening) ? PttColors.emerald : PttColors.primary.withValues(alpha: 0.45),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  AnimatedBuilder(
                    animation: _pulseCtrl,
                    builder: (context, child) => Container(
                      width: 12,
                      height: 12,
                      decoration: BoxDecoration(
                        color: _isListening
                            ? PttColors.danger
                            : (_isPlaying ? PttColors.emerald.withValues(alpha: 0.5 + _pulseCtrl.value * 0.5) : PttColors.cyan),
                        shape: BoxShape.circle,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  const Expanded(
                    child: Text('غرفة الاجتماعات الصوتية — Standup يومي 13:00 القاهرة',
                        style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                  ),
                  statusChip('13:00 Africa/Cairo', PttColors.emerald),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                widget.standup['google_meet_note_ar']?.toString() ??
                    'محادثة صوتية ثنائية باللهجة المصرية عبر الميكروفون أو الشات وتحويل القرارات لمهام حقيقية.',
                style: TextStyle(color: pttSecondaryColor(context), fontSize: 12.5),
              ),
              const SizedBox(height: 12),

              // Active Speaker Spotlight + Live Captions
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: pttSurfaceAltColor(context),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: _isPlaying ? PttColors.emerald.withValues(alpha: 0.55) : pttBorderColor(context)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(_isPlaying ? Icons.graphic_eq_rounded : Icons.subtitles_rounded,
                            color: _isPlaying ? PttColors.emerald : PttColors.cyan, size: 20),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            _activeSpeakingName.isNotEmpty
                                ? 'المتحدث الآن: $_activeSpeakingName'
                                : 'الترجمة الحية (Live Captions) — اضغط تشغيل أو تكلم بالميكروفون',
                            style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5),
                          ),
                        ),
                        if (_isPlaying) statusChip('🎙 يتحدث', PttColors.emerald),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(
                      _liveSubtitle.isNotEmpty ? '«$_liveSubtitle»' : 'جاهز لبدء الاجتماع — يمكنك اختيار أي موظف أو بدء التقارير.',
                      style: TextStyle(fontSize: 14.5, height: 1.6, color: pttTextColor(context)),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),

              // Voice & Mic Controls (Mobile Safari & Desktop optimized)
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
                    label: Text(_isListening ? 'إيقاف المايك' : '🎙 تكلم الآن (Push-to-Talk)'),
                    onPressed: _toggleMicrophone,
                  ),
                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: _isPlaying ? PttColors.amber : PttColors.primaryDeep,
                      foregroundColor: _isPlaying ? Colors.black : Colors.white,
                    ),
                    icon: Icon(_isPlaying ? Icons.stop_rounded : Icons.play_arrow_rounded),
                    label: Text(_isPlaying ? 'مقاطعة / إيقاف' : 'تشغيل تقارير القادة'),
                    onPressed: () => _isPlaying ? _interruptAudio() : _playSpeaker(0, autoNext: true),
                  ),
                  OutlinedButton.icon(
                    icon: Icon(_handRaised ? Icons.back_hand : Icons.back_hand_outlined, color: _handRaised ? PttColors.amber : null),
                    label: Text(_handRaised ? 'مرفوعة' : 'رفع اليد'),
                    onPressed: () {
                      _audio.stop();
                      setState(() {
                        _handRaised = !_handRaised;
                        _isPlaying = false;
                        _toast = _handRaised ? '✋ رفعت اليد — المتحدثون متوقفون ومنتظرون توجيهك.' : '';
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
                    label: const Text('Google Meet'),
                    onPressed: _openRealGoogleMeet,
                  ),
                  if (_activeMeeting != null && _activeMeeting!['status'] == 'active')
                    OutlinedButton.icon(
                      icon: const Icon(Icons.call_end_rounded, color: PttColors.danger),
                      label: const Text('إنهاء وحفظ', style: TextStyle(color: PttColors.danger)),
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
                  child: Text(_toast, style: const TextStyle(color: PttColors.emerald, fontSize: 12.5, fontWeight: FontWeight.w700)),
                ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 2. Employee Selection + Interactive Discussion Bar
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Wrap(
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                runSpacing: 8,
                children: [
                  const Text('ناقش أي موظف وحوّل التوجيه لمهام تنفيذية', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                  ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 310),
                    child: DropdownButton<String>(
                      isExpanded: true,
                      value: _selectedTargetEmp,
                      hint: Text('توجيه لـ (${widget.employees.length} موظف)', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12)),
                      dropdownColor: pttSurfaceColor(context),
                      items: [
                        const DropdownMenuItem(value: null, child: Text('توجيه ذكي تلقائي حسب الكلام', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12))),
                        for (final e in widget.employees)
                          DropdownMenuItem(
                            value: e['id'].toString(),
                            child: Text('${e['id']} — ${e['name_ar']} (${e['role']})', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12)),
                          ),
                      ],
                      onChanged: (val) async {
                        setState(() => _selectedTargetEmp = val);
                        if (val != null && _activeMeeting != null && _activeMeeting!['status'] == 'active') {
                          final updated = await widget.api.inviteToMeeting(_activeMeeting!['id'].toString(), val);
                          setState(() {
                            _activeMeeting = updated;
                            _toast = '➕ تم استدعاء $val داخل الاجتماع.';
                          });
                        }
                      },
                    ),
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
                      decoration: const InputDecoration(hintText: 'اكتب سؤالك أو توجيهك للفريق باللهجة المصرية...'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  ElevatedButton.icon(
                    onPressed: _sending ? null : () => _sendMeetingMessage(_chatCtrl.text),
                    icon: const Icon(Icons.send_rounded, size: 17),
                    label: Text(_sending ? '...' : 'إرسال'),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    for (final q in _examplePrompts)
                      Padding(
                        padding: const EdgeInsets.only(left: 6),
                        child: ActionChip(
                          label: Text(q, style: const TextStyle(fontSize: 11.5)),
                          onPressed: () => _sendMeetingMessage(q),
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 3. Employee Avatars Stage Grid
        LayoutBuilder(
          builder: (context, cons) {
            final cols = cons.maxWidth >= 980 ? 3 : (cons.maxWidth >= 560 ? 2 : 1);
            final w = cols == 1 ? cons.maxWidth : (cons.maxWidth - (cols - 1) * 12) / cols;
            return Wrap(
              spacing: 12,
              runSpacing: 12,
              children: [
                for (var i = 0; i < speakers.length; i++)
                  SizedBox(width: w, child: _meetTile(context, i, speakers[i])),
              ],
            );
          },
        ),
        const SizedBox(height: 16),

        // 4. Transcript + Action Items
        if (transcript.isNotEmpty || actionItems.isNotEmpty) ...[
          pttCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(child: Text('محضر الاجتماع الحي (${_activeMeeting?['id'] ?? ''})', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800))),
                    statusChip('${actionItems.length} مهام أُنشئت', PttColors.emerald),
                  ],
                ),
                const SizedBox(height: 10),
                for (final t in transcript.reversed.take(10))
                  Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: t['speaker_id'] == 'FOUNDER' ? PttColors.primary.withValues(alpha: 0.14) : pttSurfaceAltColor(context),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text('${t['speaker_name_ar']} (${t['speaker_role']})',
                                  style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12, color: PttColors.cyan)),
                            ),
                            IconButton(
                              icon: const Icon(Icons.volume_up_rounded, size: 17),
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
                  const Text('المهام التنفيذية الحقيقية (Action Items)', style: TextStyle(fontWeight: FontWeight.w800, color: PttColors.emerald)),
                  const SizedBox(height: 8),
                  for (final act in actionItems)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 6),
                      child: Wrap(
                        spacing: 6,
                        runSpacing: 4,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          statusChip('${act['task_id']}', PttColors.primary),
                          statusChip('${act['responsible_employee_id']}', PttColors.cyan),
                          Text('${act['objective_ar']}', style: const TextStyle(fontSize: 12.5)),
                        ],
                      ),
                    ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 16),
        ],

        // 5. Structured Selected Speaker Report + Agenda
        if (active != null)
          pttCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('التقرير التفصيلي لـ ${active['name_ar']} (${active['role']})', style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800)),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 12,
                  runSpacing: 10,
                  children: [
                    _bulletBlock(context, '✅ تم إنجازه فعلياً', List<dynamic>.from(active['done_items'] ?? []), PttColors.emerald),
                    _bulletBlock(context, '⏭ الخطوة التالية', List<dynamic>.from(active['next_items'] ?? []), PttColors.cyan),
                    _bulletBlock(context, '⚠️ العائق / المطلوب', [active['blocker_ar'] ?? 'لا يوجد'], PttColors.amber),
                  ],
                ),
                if (agendaItems.isNotEmpty) ...[
                  const Divider(height: 22),
                  const Text('جدول أعمال الاجتماع اليومي', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
                  const SizedBox(height: 6),
                  for (final ag in agendaItems)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 4),
                      child: Text('• $ag', style: TextStyle(fontSize: 12.5, color: pttSecondaryColor(context))),
                    ),
                ],
              ],
            ),
          ),
        const SizedBox(height: 16),

        // 6. Meeting History Selector
        if (widget.meetings.isNotEmpty) ...[
          pttCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('سجل الاجتماعات السابقة (${widget.meetings.length})', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                const SizedBox(height: 10),
                for (final rawM in widget.meetings.take(6))
                  Builder(builder: (context) {
                    final m = Map<String, dynamic>.from(rawM);
                    final isCurrent = _activeMeeting?['id'] == m['id'];
                    return Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: pttSurfaceAltColor(context),
                        borderRadius: BorderRadius.circular(10),
                        border: isCurrent ? Border.all(color: PttColors.primary) : null,
                      ),
                      child: Row(
                        children: [
                          statusChip('${m['id']}', isCurrent ? PttColors.emerald : PttColors.primary),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              '${m['scheduled_for_cairo'] ?? m['created_at'] ?? ''} — حالة: ${m['status']}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontSize: 12.5),
                            ),
                          ),
                          OutlinedButton(
                            onPressed: () => setState(() => _activeMeeting = m),
                            child: Text(isCurrent ? 'مفتوح' : 'عرض المحضر', style: const TextStyle(fontSize: 11.5)),
                          ),
                        ],
                      ),
                    );
                  }),
              ],
            ),
          ),
          const SizedBox(height: 16),
        ],

        // 7. Full 33-Employee Rollcall
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('كشف الحضور والإنجاز الكامل (${_all33.length} موظف)', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              for (final e in _all33)
                Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(color: pttSurfaceAltColor(context), borderRadius: BorderRadius.circular(10)),
                  child: Row(
                    children: [
                      CircleAvatar(
                        radius: 16,
                        backgroundColor: parseHexColor(e['avatar_color']?.toString()).withValues(alpha: 0.22),
                        child: Text(e['name_ar'].toString().substring(0, 1),
                            style: TextStyle(color: parseHexColor(e['avatar_color']?.toString()), fontWeight: FontWeight.w800, fontSize: 13)),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('${e['employee_id']} — ${e['name_ar']} (${e['role']})',
                                maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                            Text('${e['done_summary_ar']}', style: TextStyle(color: pttSecondaryColor(context), fontSize: 12)),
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

  Widget _meetTile(BuildContext context, int index, Map<String, dynamic> sp) {
    final isCurrent = index == _activeSpeakerIdx;
    final speakingNow = isCurrent && _isPlaying;
    final avatarColor = parseHexColor(sp['avatar_color']?.toString());

    return InkWell(
      borderRadius: BorderRadius.circular(14),
      onTap: () => _playSpeaker(index, autoNext: false),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 220),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: speakingNow ? PttColors.emerald.withValues(alpha: 0.08) : pttSurfaceColor(context),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: speakingNow ? PttColors.emerald : (isCurrent ? PttColors.primary : pttBorderColor(context)),
            width: speakingNow ? 2.2 : 1.0,
          ),
        ),
        child: Column(
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                statusChip('قسم ${sp['department_code']}', avatarColor),
                Icon(speakingNow ? Icons.graphic_eq_rounded : Icons.play_circle_outline_rounded,
                    color: speakingNow ? PttColors.emerald : pttSecondaryColor(context), size: 20),
              ],
            ),
            const SizedBox(height: 10),
            AnimatedScale(
              scale: speakingNow ? 1.06 : 1.0,
              duration: const Duration(milliseconds: 200),
              child: CircleAvatar(
                radius: 26,
                backgroundColor: avatarColor.withValues(alpha: 0.2),
                child: Text(sp['name_ar'].toString().substring(0, 1),
                    style: TextStyle(color: avatarColor, fontSize: 20, fontWeight: FontWeight.w800)),
              ),
            ),
            const SizedBox(height: 8),
            Text('${sp['name_ar']} | ${sp['name_en']}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5)),
            Text('${sp['role']}',
                textAlign: TextAlign.center, maxLines: 1, overflow: TextOverflow.ellipsis,
                style: TextStyle(color: pttSecondaryColor(context), fontSize: 11)),
            const SizedBox(height: 6),
            Text(speakingNow ? '🎙 بيتحدث الآن...' : 'اضغط لسماع التقرير',
                style: TextStyle(color: speakingNow ? PttColors.emerald : PttColors.primary, fontSize: 11.5, fontWeight: FontWeight.w700)),
          ],
        ),
      ),
    );
  }

  Widget _bulletBlock(BuildContext context, String title, List<dynamic> items, Color accent) {
    return Container(
      width: 280,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: pttSurfaceAltColor(context),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: accent.withValues(alpha: 0.35)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: TextStyle(color: accent, fontWeight: FontWeight.w800, fontSize: 13)),
          const SizedBox(height: 6),
          for (final it in items)
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Text('• $it', style: const TextStyle(fontSize: 12)),
            ),
        ],
      ),
    );
  }
}
