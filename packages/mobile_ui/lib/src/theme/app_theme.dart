import 'package:flutter/material.dart';

abstract final class AppTheme {
  static ThemeData light() => _build(Brightness.light);
  static ThemeData dark() => _build(Brightness.dark);

  static ThemeData _build(Brightness brightness) {
    final dark = brightness == Brightness.dark;
    final scheme = ColorScheme.fromSeed(
      seedColor: const Color(0xFFD92F68),
      brightness: brightness,
    ).copyWith(
      primary: Color(dark ? 0xFFFFAFC9 : 0xFFD92F68),
      onPrimary: Color(dark ? 0xFF5D1835 : 0xFFFFFFFF),
      primaryContainer: Color(dark ? 0xFF8F284F : 0xFFFFE1EB),
      onPrimaryContainer: Color(dark ? 0xFFFFD9E5 : 0xFF4A1027),
      secondary: Color(dark ? 0xFFD9B8FF : 0xFF6650A4),
      secondaryContainer: Color(dark ? 0xFF4F397C : 0xFFEDE5FF),
      tertiary: Color(dark ? 0xFFFFB6C2 : 0xFFB63C68),
      tertiaryContainer: Color(dark ? 0xFF6F2942 : 0xFFFFE2E9),
      surface: Color(dark ? 0xFF1D1419 : 0xFFFFFBFD),
      surfaceContainerHighest: Color(dark ? 0xFF302128 : 0xFFFFF0F5),
      outline: Color(dark ? 0xFFB995A4 : 0xFFE6C9D5),
      error: Color(dark ? 0xFFFFB4AB : 0xFFBA1A1A),
    );
    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: scheme.surface,
      appBarTheme:
          const AppBarTheme(centerTitle: false, scrolledUnderElevation: 0),
      cardTheme: CardThemeData(
        margin: EdgeInsets.zero,
        elevation: 0,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: scheme.surfaceContainerHighest,
        border: const OutlineInputBorder(
          borderRadius: BorderRadius.all(Radius.circular(16)),
          borderSide: BorderSide.none,
        ),
        enabledBorder: const OutlineInputBorder(
          borderRadius: BorderRadius.all(Radius.circular(16)),
          borderSide: BorderSide.none,
        ),
        focusedBorder: const OutlineInputBorder(
          borderRadius: BorderRadius.all(Radius.circular(16)),
          borderSide: BorderSide(width: 2),
        ),
        contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: 16),
      ),
      navigationBarTheme: NavigationBarThemeData(
        height: 78,
        elevation: 0,
        backgroundColor: scheme.surface,
        indicatorColor: scheme.secondaryContainer,
        labelTextStyle: const WidgetStatePropertyAll(
            TextStyle(fontWeight: FontWeight.w700, fontSize: 11)),
      ),
      navigationRailTheme: NavigationRailThemeData(
        backgroundColor: scheme.surface,
        indicatorColor: scheme.secondaryContainer,
        labelType: NavigationRailLabelType.all,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size.fromHeight(52),
          textStyle: const TextStyle(fontWeight: FontWeight.w800),
          shape: const RoundedRectangleBorder(
              borderRadius: BorderRadius.all(Radius.circular(16))),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: const Size.fromHeight(48),
          shape: const RoundedRectangleBorder(
              borderRadius: BorderRadius.all(Radius.circular(16))),
        ),
      ),
    );
  }
}
