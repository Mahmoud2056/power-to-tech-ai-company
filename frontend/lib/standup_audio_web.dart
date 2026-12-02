import 'dart:js_interop';
import 'dart:js_interop_unsafe';
import 'package:web/web.dart' as web;

/// Power To Tech 5.0 Web Voice Abstraction:
/// Supports studio .m4a playback, server-side Gemini TTS Base64 WAV playback,
/// Browser Egyptian Arabic SpeechSynthesis fallback, and Browser SpeechRecognition (ar-EG) Push-to-Talk Mic!
class StandupAudioController {
  web.HTMLAudioElement? _audio;
  JSObject? _recognition;
  bool _muted = false;

  void play(String url, {void Function()? onEnded}) {
    stop();
    final el = web.HTMLAudioElement()
      ..src = url
      ..muted = _muted;
    el.onended = ((web.Event _) {
      onEnded?.call();
    }).toJS;
    el.onerror = ((web.Event _) {
      onEnded?.call();
    }).toJS;
    _audio = el;
    el.play();
  }

  void playBase64Audio(String mimeType, String base64Data, {void Function()? onEnded}) {
    play('data:$mimeType;base64,$base64Data', onEnded: onEnded);
  }

  void speakArabic(
    String text, {
    double pitch = 1.0,
    double rate = 1.0,
    void Function()? onStart,
    void Function()? onEnded,
  }) {
    stop();
    if (_muted || text.trim().isEmpty) {
      onEnded?.call();
      return;
    }
    try {
      final synth = web.window.speechSynthesis;
      synth.cancel();
      final utter = web.SpeechSynthesisUtterance(text)
        ..lang = 'ar-EG'
        ..pitch = pitch
        ..rate = rate;
      utter.onstart = ((web.Event _) {
        onStart?.call();
      }).toJS;
      utter.onend = ((web.Event _) {
        onEnded?.call();
      }).toJS;
      utter.onerror = ((web.Event _) {
        onEnded?.call();
      }).toJS;
      synth.speak(utter);
    } catch (_) {
      onEnded?.call();
    }
  }

  bool get isSpeechRecognitionSupported {
    final win = web.window as JSObject;
    return win.has('SpeechRecognition') || win.has('webkitSpeechRecognition');
  }

  void startListeningArabic({
    required void Function(String transcript, bool isFinal) onResult,
    void Function(String error)? onError,
    void Function()? onEnd,
  }) {
    stopListening();
    try {
      final win = web.window as JSObject;
      final ctor = (win.has('SpeechRecognition')
          ? win.getProperty('SpeechRecognition'.toJS)
          : win.getProperty('webkitSpeechRecognition'.toJS)) as JSFunction?;
      if (ctor == null) {
        onError?.call('المتصفح لا يدعم الإملاء الصوتي المباشر؛ استخدم الكتابة في الشات.');
        return;
      }
      final rec = ctor.callAsConstructor<JSObject>();
      rec.setProperty('lang'.toJS, 'ar-EG'.toJS);
      rec.setProperty('interimResults'.toJS, true.toJS);
      rec.setProperty('continuous'.toJS, false.toJS);

      rec.setProperty(
        'onresult'.toJS,
        ((JSObject evt) {
          try {
            final results = evt.getProperty('results'.toJS) as JSObject;
            final len = (results.getProperty('length'.toJS) as JSNumber).toDartInt;
            if (len > 0) {
              final last = results.getProperty((len - 1).toJS) as JSObject;
              final isFinal = (last.getProperty('isFinal'.toJS) as JSBoolean).toDart;
              final alt0 = last.getProperty(0.toJS) as JSObject;
              final text = (alt0.getProperty('transcript'.toJS) as JSString).toDart;
              onResult(text, isFinal);
            }
          } catch (_) {}
        }).toJS,
      );
      rec.setProperty(
        'onerror'.toJS,
        ((JSObject evt) {
          final err = evt.getProperty('error'.toJS);
          onError?.call('خطأ ميكروفون: ${err?.dartify() ?? 'غير معروف'}');
        }).toJS,
      );
      rec.setProperty(
        'onend'.toJS,
        ((JSObject _) {
          _recognition = null;
          onEnd?.call();
        }).toJS,
      );
      _recognition = rec;
      rec.callMethod('start'.toJS);
    } catch (e) {
      onError?.call('تعذر تشغيل الميكروفون: $e');
    }
  }

  void stopListening() {
    if (_recognition != null) {
      try {
        _recognition!.callMethod('stop'.toJS);
      } catch (_) {}
      _recognition = null;
    }
  }

  void pause() {
    _audio?.pause();
    try {
      web.window.speechSynthesis.pause();
    } catch (_) {}
  }

  void stop() {
    if (_audio != null) {
      _audio!.pause();
      _audio!.currentTime = 0;
      _audio = null;
    }
    try {
      web.window.speechSynthesis.cancel();
    } catch (_) {}
  }

  void setMuted(bool muted) {
    _muted = muted;
    if (_audio != null) {
      _audio!.muted = muted;
    }
    if (muted) {
      try {
        web.window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }

  void openExternalUrl(String url) {
    web.window.open(url, '_blank');
  }

  void copyToClipboard(String text) {
    web.window.navigator.clipboard.writeText(text);
  }
}
