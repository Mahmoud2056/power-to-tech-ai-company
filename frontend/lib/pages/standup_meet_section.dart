import 'package:flutter/material.dart';
import '../api_client.dart';
import '../standup_audio.dart';
import '../theme.dart';

/// Google Meet-Style Executive Daily Standup Boardroom (Live Egyptian Arabic Audio + 30-Employee Reports).
class StandupMeetSection extends StatefulWidget {
  const StandupMeetSection({
    super.key,
    required this.standup,
    required this.api,
  });
  final Map<String, dynamic> standup;
  final PttApiClient api;

  @override
  State<StandupMeetSection> createState() => _StandupMeetSectionState();
}

class _StandupMeetSectionState extends State<StandupMeetSection> {
  final _audio = StandupAudioController();
  int _activeSpeakerIdx = 0;
  bool _isPlaying = false;
  bool _autoAdvance = true;
  bool _muted = false;
  String _toast = '';

  List<Map<String, dynamic>> get _speakers =>
      List<dynamic>.from(widget.standup['spoken_segments'] ?? [])
          .map((e) => Map<String, dynamic>.from(e))
          .toList();

  List<Map<String, dynamic>> get _all30 =>
      List<dynamic>.from(widget.standup['all_30_reports'] ?? [])
          .map((e) => Map<String, dynamic>.from(e))
          .toList();

  @override
  void dispose() {
    _audio.stop();
    super.dispose();
  }

  void _playSpeaker(int index, {bool autoNext = true}) {
    final list = _speakers;
    if (list.isEmpty || index < 0 || index >= list.length) {
      setState(() => _isPlaying = false);
      return;
    }
    setState(() {
      _activeSpeakerIdx = index;
      _isPlaying = true;
      _autoAdvance = autoNext;
    });
    final relUrl = list[index]['audio_url']?.toString() ?? '';
    final fullUrl = relUrl.startsWith('http') ? relUrl : '${widget.api.baseUrl}$relUrl';
    _audio.play(
      fullUrl,
      onEnded: () {
        if (!mounted) return;
        if (_autoAdvance && _activeSpeakerIdx + 1 < _speakers.length) {
          _playSpeaker(_activeSpeakerIdx + 1, autoNext: true);
        } else {
          setState(() => _isPlaying = false);
        }
      },
    );
  }

  void _stopMeeting() {
    _audio.stop();
    setState(() => _isPlaying = false);
  }

  void _openRealGoogleMeet() {
    final buf = StringBuffer()
      ..writeln('📋 محضر اجتماع الـ Standup اليومي — Power To Tech 4.0')
      ..writeln('التوقيت: ${widget.standup['generated_at'] ?? ''}')
      ..writeln('رابط لوحة الرصد الحية: https://power-to-tech-ai-company.pages.dev/app/')
      ..writeln('');
    for (final s in _speakers) {
      buf.writeln('• ${s['name_ar']} (${s['role']}): ${s['transcript_ar']}');
    }
    _audio.copyToClipboard(buf.toString());
    _audio.openExternalUrl(
      widget.standup['google_meet_launch_url']?.toString() ?? 'https://meet.google.com/new',
    );
    setState(() {
      _toast = '✅ تم نسخ محضر اجتماع الـ 30 موظف وفتح Google Meet في تبويب جديد (اعمل Share Screen للوحة دي جوه الميتنج!)';
    });
  }

  @override
  Widget build(BuildContext context) {
    final speakers = _speakers;
    final active = speakers.isNotEmpty
        ? speakers[_activeSpeakerIdx.clamp(0, speakers.length - 1)]
        : null;

    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        // Google Meet Top Stage Bar
        pttCard(
          borderColor: PttColors.emerald.withValues(alpha: 0.45),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 12,
                    height: 12,
                    decoration: BoxDecoration(
                      color: _isPlaying ? PttColors.emerald : PttColors.cyan,
                      shape: BoxShape.circle,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      '${widget.standup['meeting_title_ar'] ?? 'اجتماع الـ Standup اليومي'}',
                      style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                    ),
                  ),
                  statusChip('Google Meet Room', PttColors.emerald),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                '${widget.standup['google_meet_note_ar'] ?? ''}',
                style: const TextStyle(color: PttColors.textSecondary, fontSize: 12),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: _isPlaying ? PttColors.amber : PttColors.emerald,
                      foregroundColor: Colors.black,
                    ),
                    icon: Icon(_isPlaying ? Icons.stop_rounded : Icons.play_arrow_rounded),
                    label: Text(_isPlaying
                        ? 'إيقاف الاجتماع الصوتي'
                        : 'تشغيل اجتماع الـ Standup بالصوت المصري (8 قادة أقسام)'),
                    onPressed: () {
                      if (_isPlaying) {
                        _stopMeeting();
                      } else {
                        _playSpeaker(0, autoNext: true);
                      }
                    },
                  ),
                  OutlinedButton.icon(
                    icon: const Icon(Icons.skip_next_rounded),
                    label: const Text('المتحدث التالي'),
                    onPressed: speakers.isEmpty
                        ? null
                        : () => _playSpeaker((_activeSpeakerIdx + 1) % speakers.length, autoNext: true),
                  ),
                  OutlinedButton.icon(
                    icon: Icon(_muted ? Icons.volume_off : Icons.volume_up),
                    label: Text(_muted ? 'إلغاء الكتم' : 'كتم'),
                    onPressed: () {
                      setState(() => _muted = !_muted);
                      _audio.setMuted(_muted);
                    },
                  ),
                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: PttColors.primary,
                      foregroundColor: Colors.white,
                    ),
                    icon: const Icon(Icons.video_call_rounded),
                    label: const Text('فتح Google Meet + نسخ المحضر'),
                    onPressed: _openRealGoogleMeet,
                  ),
                ],
              ),
              if (_toast.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 10),
                  child: Text(_toast, style: const TextStyle(color: PttColors.emerald, fontSize: 12)),
                ),
            ],
          ),
        ),
        const SizedBox(height: 16),

        // Google Meet Participant Tile Grid (8 Department Heads with Live Speaking Ring)
        Wrap(
          spacing: 12,
          runSpacing: 12,
          children: [
            for (var i = 0; i < speakers.length; i++) _meetTile(i, speakers[i]),
          ],
        ),
        const SizedBox(height: 16),

        // Active Speaker Closed Captions & Structured Standup Card
        if (active != null)
          pttCard(
            borderColor: PttColors.cyan.withValues(alpha: 0.6),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(_isPlaying ? Icons.graphic_eq_rounded : Icons.record_voice_over_rounded,
                        color: PttColors.emerald),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        '${active['name_ar']} (${active['role']}) — ${active['department']}',
                        style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                      ),
                    ),
                    statusChip(_isPlaying ? '🎙 يتحدث الآن' : 'اضغط للتشغيل', PttColors.emerald),
                  ],
                ),
                const SizedBox(height: 10),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: PttColors.surfaceAlt,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: PttColors.emerald.withValues(alpha: 0.4)),
                  ),
                  child: Text(
                    '«${active['transcript_ar']}»',
                    style: const TextStyle(fontSize: 15, height: 1.7, color: PttColors.textPrimary),
                  ),
                ),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 12,
                  runSpacing: 10,
                  children: [
                    _bulletBlock('✅ تم إنجازه فعلياً', List<dynamic>.from(active['done_items'] ?? []), PttColors.emerald),
                    _bulletBlock('⏭ الخطوة التالية', List<dynamic>.from(active['next_items'] ?? []), PttColors.cyan),
                    _bulletBlock('⚠️ العائق / المطلوب', [active['blocker_ar'] ?? 'لا يوجد'], PttColors.amber),
                  ],
                ),
              ],
            ),
          ),
        const SizedBox(height: 18),

        // Full 30-Employee Standup Rollcall
        pttCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('كشف الـ Standup الكامل لجميع الـ 30 موظف (${_all30.length} موظف — رصد حقيقي)',
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              for (final e in _all30)
                Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: PttColors.surfaceAlt,
                    borderRadius: BorderRadius.circular(10),
                  ),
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
                            Text('آخر إنجاز: ${e['done_summary_ar']}',
                                style: const TextStyle(color: PttColors.textSecondary, fontSize: 12)),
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
      width: 248,
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: () => _playSpeaker(index, autoNext: false),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 220),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: speakingNow ? const Color(0xFF0D1F2D) : const Color(0xFF151922),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: speakingNow
                  ? PttColors.emerald
                  : (isCurrent ? PttColors.cyan.withValues(alpha: 0.7) : PttColors.border),
              width: speakingNow ? 2.6 : 1.2,
            ),
            boxShadow: speakingNow
                ? [BoxShadow(color: PttColors.emerald.withValues(alpha: 0.28), blurRadius: 18)]
                : null,
          ),
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  statusChip('قسم ${sp['department_code']}', avatarColor),
                  Icon(
                    speakingNow ? Icons.mic_rounded : Icons.play_circle_outline_rounded,
                    color: speakingNow ? PttColors.emerald : PttColors.textSecondary,
                    size: 20,
                  ),
                ],
              ),
              const SizedBox(height: 14),
              CircleAvatar(
                radius: 32,
                backgroundColor: avatarColor.withValues(alpha: 0.22),
                child: Text(
                  sp['name_ar'].toString().substring(0, 1),
                  style: TextStyle(color: avatarColor, fontSize: 24, fontWeight: FontWeight.w800),
                ),
              ),
              const SizedBox(height: 10),
              Text('${sp['name_ar']} | ${sp['name_en']}',
                  style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
              Text('${sp['role']}',
                  textAlign: TextAlign.center,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: PttColors.textSecondary, fontSize: 12)),
              const SizedBox(height: 8),
              Text(
                speakingNow ? '🎙 بيتكلم دلوقتي...' : 'اضغط لسماع تقريره',
                style: TextStyle(
                  color: speakingNow ? PttColors.emerald : PttColors.cyan,
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                ),
              ),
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
