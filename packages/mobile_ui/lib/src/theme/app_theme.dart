import 'package:flutter/material.dart';

abstract final class AppTheme {
  static ThemeData light() => _build(Brightness.light);
  static ThemeData dark() => _build(Brightness.dark);

  static ThemeData _build(Brightness brightness) {
    final dark = brightness == Brightness.dark;
    final scheme = ColorScheme.fromSeed(
      seedColor: const Color(0xFF1E40AF),
      brightness: brightness,
    ).copyWith(
      primary: Color(dark ? 0xFF93C5FD : 0xFF1E40AF),
      onPrimary: Color(dark ? 0xFF0B1220 : 0xFFFFFFFF),
      primaryContainer: Color(dark ? 0xFF1E3A8A : 0xFFDBEAFE),
      onPrimaryContainer: Color(dark ? 0xFFDBEAFE : 0xFF1E3A8A),
      secondary: Color(dark ? 0xFF60A5FA : 0xFF3B82F6),
      onSecondary: Color(dark ? 0xFF0B1220 : 0xFFFFFFFF),
      secondaryContainer: Color(dark ? 0xFF1E3A8A : 0xFFEFF6FF),
      onSecondaryContainer: Color(dark ? 0xFFDBEAFE : 0xFF1E40AF),
      tertiary: Color(dark ? 0xFF34D399 : 0xFF10B981),
      onTertiary: Color(dark ? 0xFF052E22 : 0xFFFFFFFF),
      tertiaryContainer: Color(dark ? 0xFF064E3B : 0xFFD1FAE5),
      onTertiaryContainer: Color(dark ? 0xFFA7F3D0 : 0xFF065F46),
      onSurface: Color(dark ? 0xFFE6ECF6 : 0xFF0F172A),
      onSurfaceVariant: Color(dark ? 0xFFB6C1D2 : 0xFF475569),
      surface: Color(dark ? 0xFF111B2E : 0xFFFFFFFF),
      surfaceContainerLowest: Color(dark ? 0xFF0D1728 : 0xFFFFFFFF),
      surfaceContainerLow: Color(dark ? 0xFF111B2E : 0xFFF8FAFC),
      surfaceContainer: Color(dark ? 0xFF17243A : 0xFFF1F5F9),
      surfaceContainerHigh: Color(dark ? 0xFF1B2940 : 0xFFE2E8F0),
      surfaceContainerHighest: Color(dark ? 0xFF22314B : 0xFFE2E8F0),
      outline: Color(dark ? 0xFF8798B5 : 0xFF64748B),
      outlineVariant: Color(dark ? 0xFF42536C : 0xFFD8E2F0),
      error: Color(dark ? 0xFFFCA5A5 : 0xFFB91C1C),
    );
    final baseText =
        (dark ? Typography.whiteMountainView : Typography.blackMountainView)
            .apply(
      // Keep one fully qualified family. An inherited `package` would prefix
      // copyWith(fontFamily: ...) a second time in headings and screen titles.
      fontFamily: 'packages/interview_mobile_ui/Manrope',
      bodyColor: scheme.onSurface,
      displayColor: scheme.onSurface,
    );
    final textTheme = baseText.copyWith(
      displayLarge: baseText.displayLarge?.copyWith(
        fontFamily: 'packages/interview_mobile_ui/SpaceGrotesk',
        fontWeight: FontWeight.w700,
      ),
      displayMedium: baseText.displayMedium?.copyWith(
        fontFamily: 'packages/interview_mobile_ui/SpaceGrotesk',
        fontWeight: FontWeight.w700,
      ),
      displaySmall: baseText.displaySmall?.copyWith(
        fontFamily: 'packages/interview_mobile_ui/SpaceGrotesk',
        fontWeight: FontWeight.w700,
      ),
      headlineLarge: baseText.headlineLarge?.copyWith(
        fontFamily: 'packages/interview_mobile_ui/SpaceGrotesk',
        fontWeight: FontWeight.w700,
      ),
      headlineMedium: baseText.headlineMedium?.copyWith(
        fontFamily: 'packages/interview_mobile_ui/SpaceGrotesk',
        fontWeight: FontWeight.w700,
      ),
      headlineSmall: baseText.headlineSmall?.copyWith(
        fontFamily: 'packages/interview_mobile_ui/SpaceGrotesk',
        fontWeight: FontWeight.w700,
      ),
      titleLarge: baseText.titleLarge?.copyWith(
        fontFamily: 'packages/interview_mobile_ui/SpaceGrotesk',
        fontWeight: FontWeight.w700,
      ),
      titleMedium: baseText.titleMedium?.copyWith(fontWeight: FontWeight.w700),
      titleSmall: baseText.titleSmall?.copyWith(fontWeight: FontWeight.w700),
    );
    return ThemeData(
      useMaterial3: true,
      fontFamily: 'packages/interview_mobile_ui/Manrope',
      colorScheme: scheme,
      textTheme: textTheme,
      scaffoldBackgroundColor: Color(dark ? 0xFF0B1220 : 0xFFF2F4F8),
      visualDensity: VisualDensity.standard,
      iconTheme: IconThemeData(color: scheme.onSurfaceVariant, size: 22),
      textSelectionTheme: TextSelectionThemeData(
        cursorColor: scheme.primary,
        selectionColor: scheme.primary.withValues(alpha: .22),
        selectionHandleColor: scheme.primary,
      ),
      appBarTheme: AppBarTheme(
        centerTitle: false,
        scrolledUnderElevation: 0,
        backgroundColor: scheme.surface,
        foregroundColor: scheme.onSurface,
        surfaceTintColor: Colors.transparent,
        titleTextStyle: textTheme.titleLarge?.copyWith(
          color: scheme.onSurface,
          fontSize: 20,
          fontWeight: FontWeight.w800,
          letterSpacing: -.25,
        ),
      ),
      dividerTheme: DividerThemeData(
        color: scheme.outlineVariant.withValues(alpha: .65),
        thickness: 1,
        space: 1,
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: scheme.surface,
        surfaceTintColor: Colors.transparent,
        elevation: 8,
        titleTextStyle: textTheme.titleLarge?.copyWith(color: scheme.onSurface),
        contentTextStyle: textTheme.bodyMedium?.copyWith(
          color: scheme.onSurfaceVariant,
          height: 1.5,
        ),
        actionsPadding: const EdgeInsets.fromLTRB(24, 8, 24, 20),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: scheme.surface,
        surfaceTintColor: Colors.transparent,
        dragHandleColor: scheme.outlineVariant,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor:
            dark ? const Color(0xFF26364F) : const Color(0xFF0F172A),
        contentTextStyle: textTheme.bodyMedium?.copyWith(color: Colors.white),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
      cardTheme: CardThemeData(
        margin: EdgeInsets.zero,
        elevation: 0,
        color: scheme.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(color: scheme.outlineVariant.withValues(alpha: .6)),
        ),
      ),
      listTileTheme: ListTileThemeData(
        minVerticalPadding: 10,
        iconColor: scheme.primary,
        titleTextStyle: textTheme.titleSmall?.copyWith(
          color: scheme.onSurface,
          fontSize: 15,
          fontWeight: FontWeight.w700,
        ),
        subtitleTextStyle: textTheme.bodySmall?.copyWith(
          color: scheme.onSurfaceVariant,
          fontSize: 13,
          height: 1.35,
        ),
      ),
      iconButtonTheme: IconButtonThemeData(
        style: IconButton.styleFrom(
          minimumSize: const Size(48, 48),
          tapTargetSize: MaterialTapTargetSize.padded,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: scheme.surface,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.all(Radius.circular(12)),
          borderSide: BorderSide(color: scheme.outlineVariant),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.all(Radius.circular(12)),
          borderSide: BorderSide(color: scheme.outlineVariant),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.all(Radius.circular(12)),
          borderSide: BorderSide(color: scheme.primary, width: 1.5),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: const BorderRadius.all(Radius.circular(12)),
          borderSide: BorderSide(color: scheme.error),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: const BorderRadius.all(Radius.circular(12)),
          borderSide: BorderSide(color: scheme.error, width: 1.5),
        ),
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 16,
          vertical: 15,
        ),
        floatingLabelStyle: textTheme.bodyMedium?.copyWith(
          color: scheme.primary,
          fontWeight: FontWeight.w700,
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        height: 68,
        elevation: 0,
        backgroundColor: scheme.surface,
        surfaceTintColor: Colors.transparent,
        indicatorColor: scheme.primaryContainer,
        indicatorShape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
        ),
        labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
        iconTheme: WidgetStateProperty.resolveWith(
          (states) => IconThemeData(
            color: states.contains(WidgetState.selected)
                ? scheme.onPrimaryContainer
                : scheme.onSurfaceVariant,
            size: 21,
          ),
        ),
        labelTextStyle: WidgetStatePropertyAll(
          textTheme.labelSmall?.copyWith(
              fontWeight: FontWeight.w700, fontSize: 11, height: 1.1),
        ),
      ),
      navigationRailTheme: NavigationRailThemeData(
        backgroundColor: scheme.surface,
        indicatorColor: scheme.secondaryContainer,
        labelType: NavigationRailLabelType.all,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size.fromHeight(50),
          textStyle:
              textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w800),
          elevation: 0,
          shape: const RoundedRectangleBorder(
            borderRadius: BorderRadius.all(Radius.circular(12)),
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: const Size.fromHeight(48),
          side: BorderSide(color: scheme.outlineVariant),
          textStyle:
              textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w700),
          shape: const RoundedRectangleBorder(
            borderRadius: BorderRadius.all(Radius.circular(12)),
          ),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          minimumSize: const Size(48, 48),
          textStyle:
              textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w700),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: scheme.surfaceContainerHighest,
        selectedColor: scheme.primaryContainer,
        secondarySelectedColor: scheme.primaryContainer,
        labelStyle: textTheme.labelLarge?.copyWith(
          color: scheme.onSurface,
          fontSize: 13,
          fontWeight: FontWeight.w700,
        ),
        side: BorderSide(color: scheme.outlineVariant.withValues(alpha: .7)),
        shape: const StadiumBorder(),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
        showCheckmark: false,
      ),
      progressIndicatorTheme: ProgressIndicatorThemeData(
        color: scheme.primary,
        linearTrackColor: scheme.primaryContainer,
        circularTrackColor: scheme.primaryContainer,
        linearMinHeight: 6,
        borderRadius: BorderRadius.circular(99),
      ),
    );
  }
}
