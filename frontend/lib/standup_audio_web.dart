import 'dart:js_interop';
import 'package:web/web.dart' as web;

class StandupAudioController {
  web.HTMLAudioElement? _audio;
  bool _muted = false;

  void play(String url, {void Function()? onEnded}) {
    stop();
    final el = web.HTMLAudioElement()
      ..src = url
      ..muted = _muted;
    el.onended = ((web.Event _) {
      onEnded?.call();
    }).toJS;
    _audio = el;
    el.play();
  }

  void pause() {
    _audio?.pause();
  }

  void stop() {
    if (_audio != null) {
      _audio!.pause();
      _audio!.currentTime = 0;
      _audio = null;
    }
  }

  void setMuted(bool muted) {
    _muted = muted;
    if (_audio != null) {
      _audio!.muted = muted;
    }
  }

  void openExternalUrl(String url) {
    web.window.open(url, '_blank');
  }

  void copyToClipboard(String text) {
    web.window.navigator.clipboard.writeText(text);
  }
}
