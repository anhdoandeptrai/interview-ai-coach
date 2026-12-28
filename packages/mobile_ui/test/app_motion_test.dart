import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

void main() {
  setUpAll(() async {
    for (final family in ['Manrope', 'SpaceGrotesk']) {
      final loader = FontLoader('packages/interview_mobile_ui/$family')
        ..addFont(rootBundle.load('assets/fonts/$family.ttf'));
      await loader.load();
    }
  });

  test('heading and control fonts keep exactly one package prefix', () {
    for (final theme in [AppTheme.light(), AppTheme.dark()]) {
      for (final style in [
        theme.textTheme.headlineSmall,
        theme.textTheme.titleLarge,
        theme.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800),
      ]) {
        expect(style?.fontFamily, 'packages/interview_mobile_ui/SpaceGrotesk');
      }
      for (final style in [
        theme.textTheme.bodyMedium,
        theme.listTileTheme.titleTextStyle,
        theme.filledButtonTheme.style?.textStyle?.resolve({}),
        theme.outlinedButtonTheme.style?.textStyle?.resolve({}),
        theme.textButtonTheme.style?.textStyle?.resolve({}),
      ]) {
        expect(style?.fontFamily, 'packages/interview_mobile_ui/Manrope');
      }
    }
  });

  testWidgets('switching tabs animates without losing input or scroll position',
      (tester) async {
    var selected = 0;
    late StateSetter update;
    final scroll = ScrollController();
    addTearDown(scroll.dispose);
    await tester.pumpWidget(MaterialApp(
      home: StatefulBuilder(builder: (context, setState) {
        update = setState;
        return Scaffold(
            body: AppTabStack(index: selected, children: [
          SingleChildScrollView(
              controller: scroll,
              child: Column(children: [
                const TextField(),
                for (var index = 0; index < 30; index++)
                  SizedBox(height: 60, child: Text('Row $index')),
              ])),
          const Center(child: Text('Second tab')),
        ]));
      }),
    ));
    await tester.enterText(find.byType(TextField), 'Keep my draft');
    FocusManager.instance.primaryFocus?.unfocus();
    await tester.pumpAndSettle();
    scroll.jumpTo(180);
    await tester.pump();
    expect(scroll.offset, 180);
    update(() => selected = 1);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 80));
    final fade = tester.widget<FadeTransition>(find
        .descendant(
            of: find.byType(AppTabStack), matching: find.byType(FadeTransition))
        .first);
    expect(fade.opacity.value, inExclusiveRange(0, 1));
    await tester.pumpAndSettle();
    expect(find.text('Second tab'), findsOneWidget);
    update(() => selected = 0);
    await tester.pumpAndSettle();
    expect(scroll.offset, 180);
    final input = tester.widget<TextField>(find.byType(TextField));
    // TextField's internal controller is preserved even when none was supplied.
    expect(find.text('Keep my draft'), findsOneWidget);
    expect(input.enabled, isNot(false));
    // Rapid taps can interrupt a transition without recreating the tabs.
    update(() => selected = 1);
    await tester.pump();
    update(() => selected = 0);
    await tester.pumpAndSettle();
    expect(scroll.offset, 180);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('score animates to the real result without replaying on refresh',
      (tester) async {
    Widget app(int? score) => MaterialApp(
          theme: AppTheme.light(),
          home: Scaffold(body: Center(child: AppScoreRing(score: score))),
        );
    final semantics = tester.ensureSemantics();
    await tester.pumpWidget(app(84));
    await tester.pump(const Duration(milliseconds: 150));
    final intermediate = tester.widget<CircularProgressIndicator>(
        find.byType(CircularProgressIndicator));
    expect(intermediate.value, inExclusiveRange(0, .84));
    expect(find.bySemanticsLabel('84 / 100'), findsOneWidget);
    await tester.pumpAndSettle();
    expect(find.text('84'), findsOneWidget);
    await tester.pumpWidget(app(84));
    expect(find.text('84'), findsOneWidget);
    await tester.pumpWidget(app(92));
    await tester.pumpAndSettle();
    expect(find.text('92'), findsOneWidget);
    await tester.pumpWidget(app(null));
    await tester.pump(const Duration(milliseconds: 500));
    expect(
        tester
            .widget<CircularProgressIndicator>(
                find.byType(CircularProgressIndicator))
            .value,
        isNull);
    expect(find.text('0'), findsNothing);
    semantics.dispose();
    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('reduced motion presents the final score and tab immediately',
      (tester) async {
    var selected = 0;
    late StateSetter update;
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.light(),
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context).copyWith(disableAnimations: true),
        child: child!,
      ),
      home: StatefulBuilder(builder: (context, setState) {
        update = setState;
        return Scaffold(
            body: AppTabStack(index: selected, children: const [
          AppReveal(child: Center(child: AppScoreRing(score: 84))),
          Center(child: Text('Second tab')),
        ]));
      }),
    ));
    await tester.pump();
    expect(find.text('84'), findsOneWidget);
    update(() => selected = 1);
    await tester.pump();
    for (final fade in tester.widgetList<FadeTransition>(find.descendant(
        of: find.byType(AppTabStack), matching: find.byType(FadeTransition)))) {
      expect(fade.opacity.value, 1);
    }
    expect(find.text('Second tab'), findsOneWidget);
    final slide = tester.widget<SlideTransition>(find
        .descendant(
            of: find.byType(AppTabStack),
            matching: find.byType(SlideTransition))
        .first);
    expect(slide.position.value, Offset.zero);
  });

  testWidgets('staggered activity reveals once and crossfades actual updates',
      (tester) async {
    Widget app(int count, {bool accessible = false}) => MaterialApp(
          home: MediaQuery(
            data: MediaQueryData(accessibleNavigation: accessible),
            child: Scaffold(
                body: AppReveal(
                    delayMilliseconds: 140,
                    child: AppAnimatedValue(
                        value: count, child: Text('$count buổi')))),
          ),
        );
    await tester.pumpWidget(app(3));
    await tester.pump(const Duration(milliseconds: 80));
    final reveal = find.descendant(
        of: find.byType(AppReveal), matching: find.byType(Opacity));
    expect(tester.widget<Opacity>(reveal).opacity, 0);
    await tester.pumpAndSettle();
    expect(tester.widget<Opacity>(reveal).opacity, 1);
    expect(find.text('3 buổi'), findsOneWidget);
    await tester.pumpWidget(app(4));
    expect(find.text('4 buổi'), findsOneWidget);
    expect(find.text('0 buổi'), findsNothing);
    await tester.pumpAndSettle();
    expect(find.text('3 buổi'), findsNothing);
    await tester.pumpWidget(app(4));
    expect(tester.widget<Opacity>(reveal).opacity, 1);
    await tester.pumpWidget(app(5, accessible: true));
    await tester.pump();
    expect(find.text('5 buổi'), findsOneWidget);
    expect(tester.widget<Opacity>(reveal).opacity, 1);
  });

  testWidgets('loading placeholders pulse and stop for reduced motion',
      (tester) async {
    Widget app(bool reduced) => MaterialApp(
        home: MediaQuery(
            data: MediaQueryData(disableAnimations: reduced),
            child: const Scaffold(
                body: AppLoadingList(label: 'Loading content'))));
    await tester.pumpWidget(app(false));
    await tester.pump(const Duration(milliseconds: 200));
    final fade = find.descendant(
        of: find.byType(AppLoadingList), matching: find.byType(FadeTransition));
    expect(tester.widget<FadeTransition>(fade).opacity.value, lessThan(1));
    await tester.pumpWidget(app(true));
    await tester.pumpAndSettle();
    expect(tester.widget<FadeTransition>(fade).opacity.value, 1);
    expect(tester.binding.hasScheduledFrame, isFalse);
    await tester.pumpWidget(const SizedBox.shrink());
  });

  for (final scale in [1.0, 1.5, 2.0]) {
    testWidgets('header and navigation fit a small phone at text scale $scale',
        (tester) async {
      tester.view.physicalSize = const Size(320, 700);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      var tapped = -1;
      await tester.pumpWidget(MaterialApp(
        theme: AppTheme.light(),
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(context)
              .copyWith(textScaler: TextScaler.linear(scale)),
          child: child!,
        ),
        home: DefaultAssetBundle(
            bundle: _TestImages(),
            child: Scaffold(
              appBar: AppBar(
                  title: AppHeader(
                      initials: 'DL',
                      onOpenNotifications: () {},
                      unreadNotificationCount: 10,
                      onOpenProfile: () {})),
              bottomNavigationBar: AppNavigationBar(
                  centerIndex: 2,
                  selectedIndex: 2,
                  onDestinationSelected: (index) => tapped = index,
                  destinations: [
                    for (final label in [
                      'Luyện tập',
                      'Việc làm',
                      'Trang chủ',
                      'Tin nhắn',
                      'Hồ sơ'
                    ])
                      AppNavigationDestination(
                          label: label,
                          icon: const Icon(Icons.home_outlined),
                          selectedIcon: const Icon(Icons.home)),
                  ]),
            )),
      ));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      await tester.tap(find.text('Tin nhắn'));
      expect(tapped, 3);
      await tester.tap(find.text('Trang chủ'));
      expect(tapped, 2);
    });
  }
}

class _TestImages extends CachingAssetBundle {
  @override
  Future<ByteData> load(String key) async {
    if (key == 'assets/brand/logo-horizontal.png') {
      return ByteData.sublistView(base64Decode(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='));
    }
    return rootBundle.load(key);
  }
}
