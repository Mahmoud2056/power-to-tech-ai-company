import 'package:flutter/material.dart';

class PttColors {
  static const bg = Color(0xFF060B18);
  static const surface = Color(0xFF0B1221);
  static const surfaceAlt = Color(0xFF111A2E);
  static const border = Color(0xFF1E293B);
  static const primary = Color(0xFF3B82F6);
  static const primaryDeep = Color(0xFF2563EB);
  static const emerald = Color(0xFF10B981);
  static const cyan = Color(0xFF38BDF8);
  static const amber = Color(0xFFF59E0B);
  static const danger = Color(0xFFEF4444);
  static const textPrimary = Color(0xFFF8FAFC);
  static const textSecondary = Color(0xFF94A3B8);

  // Light Mode Palette
  static const lightBg = Color(0xFFF8FAFC);
  static const lightSurface = Color(0xFFFFFFFF);
  static const lightSurfaceAlt = Color(0xFFF1F5F9);
  static const lightBorder = Color(0xFFE2E8F0);
  static const lightTextPrimary = Color(0xFF0B1221);
  static const lightTextSecondary = Color(0xFF475569);
}

bool isPttDark(BuildContext context) => Theme.of(context).brightness == Brightness.dark;
Color pttBgColor(BuildContext context) => isPttDark(context) ? PttColors.bg : PttColors.lightBg;
Color pttSurfaceColor(BuildContext context) => isPttDark(context) ? PttColors.surface : PttColors.lightSurface;
Color pttSurfaceAltColor(BuildContext context) => isPttDark(context) ? PttColors.surfaceAlt : PttColors.lightSurfaceAlt;
Color pttBorderColor(BuildContext context) => isPttDark(context) ? PttColors.border : PttColors.lightBorder;
Color pttTextColor(BuildContext context) => isPttDark(context) ? PttColors.textPrimary : PttColors.lightTextPrimary;
Color pttSecondaryColor(BuildContext context) => isPttDark(context) ? PttColors.textSecondary : PttColors.lightTextSecondary;

ThemeData buildPttTheme({bool isDark = true}) {
  final bg = isDark ? PttColors.bg : PttColors.lightBg;
  final surface = isDark ? PttColors.surface : PttColors.lightSurface;
  final border = isDark ? PttColors.border : PttColors.lightBorder;
  final text = isDark ? PttColors.textPrimary : PttColors.lightTextPrimary;
  final secondary = isDark ? PttColors.textSecondary : PttColors.lightTextSecondary;

  return ThemeData(
    useMaterial3: true,
    brightness: isDark ? Brightness.dark : Brightness.light,
    scaffoldBackgroundColor: bg,
    fontFamily: 'IBM Plex Sans Arabic',
    fontFamilyFallback: const ['Cairo', 'sans-serif'],
    colorScheme: (isDark ? const ColorScheme.dark() : const ColorScheme.light()).copyWith(
      primary: isDark ? PttColors.primary : PttColors.primaryDeep,
      secondary: PttColors.cyan,
      surface: surface,
      onSurface: text,
      error: PttColors.danger,
    ),
    dividerColor: border,
    appBarTheme: AppBarTheme(
      backgroundColor: surface,
      foregroundColor: text,
      elevation: 0,
      surfaceTintColor: Colors.transparent,
      shape: Border(bottom: BorderSide(color: border)),
    ),
    cardTheme: CardThemeData(
      color: surface,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: BorderSide(color: border),
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: PttColors.primaryDeep,
        foregroundColor: Colors.white,
        elevation: 0,
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: text,
        side: BorderSide(color: border),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: bg,
      isDense: true,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: BorderSide(color: border),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: BorderSide(color: border),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: PttColors.primary, width: 1.5),
      ),
      hintStyle: TextStyle(color: secondary, fontSize: 13),
    ),
  );
}

Widget pttCard({required Widget child, EdgeInsets padding = const EdgeInsets.all(18), Color? borderColor}) {
  return Builder(
    builder: (context) => Container(
      padding: padding,
      decoration: BoxDecoration(
        color: pttSurfaceColor(context),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: borderColor ?? pttBorderColor(context)),
      ),
      child: child,
    ),
  );
}

Widget kpiTile(String label, String value, String subtitle, Color accent) {
  return Builder(
    builder: (context) => Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: pttSurfaceColor(context),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: pttBorderColor(context)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              Container(width: 8, height: 8, decoration: BoxDecoration(color: accent, shape: BoxShape.circle)),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(color: pttSecondaryColor(context), fontSize: 12.5, fontWeight: FontWeight.w600),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(value, style: TextStyle(color: pttTextColor(context), fontSize: 22, fontWeight: FontWeight.w800)),
          const SizedBox(height: 4),
          Text(
            subtitle,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(color: pttSecondaryColor(context), fontSize: 11.5),
          ),
        ],
      ),
    ),
  );
}

Widget statusChip(String label, Color color) {
  return Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
    decoration: BoxDecoration(
      color: color.withValues(alpha: 0.13),
      borderRadius: BorderRadius.circular(999),
      border: Border.all(color: color.withValues(alpha: 0.4)),
    ),
    child: Text(
      label,
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
      style: TextStyle(color: color, fontSize: 11.5, fontWeight: FontWeight.w700),
    ),
  );
}

Color parseHexColor(String? hex) {
  if (hex == null || hex.isEmpty) return PttColors.primary;
  final clean = hex.replaceAll('#', '');
  final val = int.tryParse('FF$clean', radix: 16);
  return val != null ? Color(val) : PttColors.primary;
}
