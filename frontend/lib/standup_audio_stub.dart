class StandupAudioController {
  bool get isSpeechRecognitionSupported => false;
  void play(String url, {void Function()? onEnded}) {}
  void playBase64Audio(String mimeType, String base64Data, {void Function()? onEnded}) {}
  void speakArabic(String text, {double pitch = 1.0, double rate = 1.0, void Function()? onStart, void Function()? onEnded}) {}
  void startListeningArabic({required void Function(String transcript, bool isFinal) onResult, void Function(String error)? onError, void Function()? onEnd}) {}
  void stopListening() {}
  void pause() {}
  void stop() {}
  void setMuted(bool muted) {}
  void openExternalUrl(String url) {}
  void copyToClipboard(String text) {}
}
