import 'package:flutter/material.dart';

class PttColors {
  static const bg = Color(0xFF090D1A);
  static const surface = Color(0xFF111827);
  static const surfaceAlt = Color(0xFF172033);
  static const border = Color(0xFF1F2937);
  static const primary = Color(0xFF2563EB);
  static const emerald = Color(0xFF10B981);
  static const cyan = Color(0xFF06B6D4);
  static const amber = Color(0xFFF59E0B);
  static const danger = Color(0xFFEF4444);
  static const textPrimary = Color(0xFFF8FAFC);
  static const textSecondary = Color(0xFF94A3B8);
}

ThemeData buildPttTheme() {
  return ThemeData(
    brightness: Brightness.dark,
    scaffoldBackgroundColor: PttColors.bg,
    fontFamily: 'Cairo',
    colorScheme: const ColorScheme.dark(
      primary: PttColors.primary,
      secondary: PttColors.emerald,
      surface: PttColors.surface,
      error: PttColors.danger,
    ),
    cardTheme: CardThemeData(
      color: PttColors.surface,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: const BorderSide(color: PttColors.border),
      ),
    ),
  );
}

Widget pttCard({required Widget child, EdgeInsets padding = const EdgeInsets.all(18), Color? borderColor}) {
  return Container(
    padding: padding,
    decoration: BoxDecoration(
      color: PttColors.surface,
      borderRadius: BorderRadius.circular(16),
      border: Border.all(color: borderColor ?? PttColors.border),
    ),
    child: child,
  );
}

Widget kpiTile(String label, String value, String subtitle, Color accent) {
  return Container(
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: PttColors.surface,
      borderRadius: BorderRadius.circular(16),
      border: Border.all(color: accent.withValues(alpha: 0.35)),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(label, style: const TextStyle(color: PttColors.textSecondary, fontSize: 13)),
        const SizedBox(height: 8),
        Text(value, style: TextStyle(color: accent, fontSize: 22, fontWeight: FontWeight.w800)),
        const SizedBox(height: 4),
        Text(subtitle, style: const TextStyle(color: PttColors.textSecondary, fontSize: 12)),
      ],
    ),
  );
}

Widget statusChip(String label, Color color) {
  return Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
    decoration: BoxDecoration(
      color: color.withValues(alpha: 0.16),
      borderRadius: BorderRadius.circular(999),
      border: Border.all(color: color.withValues(alpha: 0.55)),
    ),
    child: Text(label, style: TextStyle(color: color, fontSize: 12, fontWeight: FontWeight.w700)),
  );
}

Color parseHexColor(String? hex) {
  if (hex == null || hex.isEmpty) return PttColors.primary;
  final clean = hex.replaceAll('#', '');
  final val = int.tryParse('FF$clean', radix: 16);
  return val != null ? Color(val) : PttColors.primary;
}
