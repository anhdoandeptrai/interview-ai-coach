import 'package:flutter/material.dart';

abstract final class AppTheme {
  static ThemeData light() => _build(Brightness.light);
  static ThemeData dark() => _build(Brightness.dark);

  static ThemeData _build(Brightness brightness) {
    final generated = ColorScheme.fromSeed(
      seedColor: const Color(0xFFB83E6B),
      brightness: brightness,
    );
    final dark = brightness == Brightness.dark;
    final scheme = generated.copyWith(
      primary: Color(dark ? 0xFFF3A0BE : 0xFFB83E6B),
      onPrimary: Color(dark ? 0xFF5D1835 : 0xFFFFFFFF),
      primaryContainer: Color(dark ? 0xFF8F2E53 : 0xFFFBE3EC),
      onPrimaryContainer: Color(dark ? 0xFFFFD9E5 : 0xFF5D1835),
      secondary: Color(dark ? 0xFFE6A9BA : 0xFF7F5A68),
      secondaryContainer: Color(dark ? 0xFF5E3C49 : 0xFFF5D8E2),
      tertiary: Color(dark ? 0xFFD1B8F4 : 0xFF765C9E),
      tertiaryContainer: Color(dark ? 0xFF4B3B62 : 0xFFEAE1F7),
      surface: Color(dark ? 0xFF21151B : 0xFFFFFFFF),
      surfaceContainerHighest: Color(dark ? 0xFF2A1B22 : 0xFFFFF0F5),
      outline: Color(dark ? 0xFFA88794 : 0xFFA77F8E),
      error: Color(dark ? 0xFFFFB4AB : 0xFFBA1A1A),
    );
    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: scheme.surface,
      appBarTheme:
          const AppBarTheme(centerTitle: false, scrolledUnderElevation: 0),
      cardTheme: const CardThemeData(margin: EdgeInsets.zero, elevation: 0),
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
        height: 76,
        elevation: 0,
        indicatorColor: scheme.secondaryContainer,
        labelTextStyle: const WidgetStatePropertyAll(
            TextStyle(fontWeight: FontWeight.w600)),
      ),
      navigationRailTheme: NavigationRailThemeData(
        backgroundColor: scheme.surface,
        indicatorColor: scheme.secondaryContainer,
        labelType: NavigationRailLabelType.all,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size.fromHeight(48),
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
