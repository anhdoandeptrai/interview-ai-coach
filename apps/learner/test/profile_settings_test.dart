import 'dart:async';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';

import 'package:flutter/material.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:interview_learner/core/api/api_client.dart';
import 'package:interview_learner/core/i18n/app_localizations.dart';
import 'package:interview_learner/views/learner/profile_tab.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(() async {
    for (final family in ['Manrope', 'SpaceGrotesk']) {
      await (FontLoader('packages/interview_mobile_ui/$family')
            ..addFont(rootBundle
                .load('packages/interview_mobile_ui/assets/fonts/$family.ttf')))
          .load();
    }
  });

  testWidgets('grouped rows open CV details and the language sheet',
      (tester) async {
    Locale? selected;
    var uploads = 0;
    await tester.pumpWidget(_app(_tab(
        onLocaleChanged: (locale) => selected = locale,
        onUploadCv: () async => uploads++)));
    await _tap(tester, find.byKey(const ValueKey('profile-cv')));
    await tester.pumpAndSettle();
    await _tap(tester, find.text('Upload CV'));
    await tester.pumpAndSettle();
    expect(uploads, 1);
    await tester.tap(find.byType(BackButton));
    await tester.pumpAndSettle();
    await _tap(tester, find.byKey(const ValueKey('profile-language')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Tiếng Việt'));
    await tester.pumpAndSettle();
    expect(selected, const Locale('vi'));
    await tester.scrollUntilVisible(
        find.byKey(const ValueKey('profile-ai-data')), 200,
        scrollable: find.byType(Scrollable).first);
    expect(find.byKey(const ValueKey('profile-ai-data')), findsOneWidget);
    expect(find.textContaining('profile-'), findsNothing);
  });

  testWidgets(
      'profile edits validate inline and save the actual entered values',
      (tester) async {
    final updates = <String>[];
    await tester.pumpWidget(_app(_tab(onUpdateProfile: (
        {required displayName, required phone, required bio}) async {
      updates.addAll([displayName, phone, bio]);
    })));
    await _tap(tester, find.text('Personal information'));
    await tester.pumpAndSettle();
    expect(
        tester
            .widget<FilledButton>(
                find.widgetWithText(FilledButton, 'Save profile'))
            .onPressed,
        isNull);
    await tester.enterText(
        find.byKey(const ValueKey('profile-name-field')), 'A');
    await _tap(tester, find.text('Save profile'));
    await tester.pumpAndSettle();
    expect(updates, isEmpty);
    expect(find.byType(UefNoticeDialog), findsNothing);
    expect(find.text('Name must be at least 2 characters.'), findsOneWidget);
    await tester.enterText(
        find.byKey(const ValueKey('profile-name-field')), '  Minh Anh  ');
    await tester.enterText(
        find.byKey(const ValueKey('profile-phone-field')), '0901234567');
    await tester.enterText(
        find.byKey(const ValueKey('profile-bio-field')), 'Flutter developer');
    await _tap(tester, find.text('Save profile'));
    await tester.pumpAndSettle();
    expect(updates, ['Minh Anh', '0901234567', 'Flutter developer']);
    expect(find.text('Your profile has been saved.'), findsOneWidget);
    await tester.tap(find.text('Close'));
    await tester.pumpAndSettle();
  });

  testWidgets('saving locks profile fields until the request completes',
      (tester) async {
    final pending = Completer<void>();
    var saves = 0;
    await tester.pumpWidget(_app(_tab(onUpdateProfile: (
        {required displayName, required phone, required bio}) {
      saves++;
      return pending.future;
    })));
    await _tap(tester, find.text('Personal information'));
    await tester.pumpAndSettle();
    await tester.enterText(
        find.byKey(const ValueKey('profile-name-field')), 'Updated name');
    await _tap(tester, find.text('Save profile'));
    expect(saves, 1);
    for (final field in ['name', 'phone', 'bio']) {
      expect(
          tester
              .widget<TextFormField>(
                  find.byKey(ValueKey('profile-$field-field')))
              .enabled,
          isFalse);
    }
    expect(
        tester
            .widget<FilledButton>(
                find.widgetWithText(FilledButton, 'Save profile'))
            .onPressed,
        isNull);
    pending.complete();
    await tester.pumpAndSettle();
    await tester.tap(find.text('Close'));
    await tester.pumpAndSettle();
    expect(
        tester
            .widget<TextFormField>(
                find.byKey(const ValueKey('profile-name-field')))
            .enabled,
        isTrue);
  });

  testWidgets('background profile refresh keeps an unsaved draft',
      (tester) async {
    await tester.pumpWidget(_app(_tab()));
    await _tap(tester, find.text('Personal information'));
    await tester.pumpAndSettle();
    await tester.enterText(
        find.byKey(const ValueKey('profile-name-field')), 'My unsaved draft');
    await tester.pumpWidget(_app(
        _tab(profile: _profile(name: 'Server name', phone: '0123456789'))));
    await tester.pumpAndSettle();
    final name = tester.widget<TextFormField>(
        find.byKey(const ValueKey('profile-name-field')));
    final phone = tester.widget<TextFormField>(
        find.byKey(const ValueKey('profile-phone-field')));
    expect(name.controller!.text, 'My unsaved draft');
    expect(phone.controller!.text, '0123456789');
    expect(find.text('You have unsaved changes.'), findsOneWidget);
  });

  testWidgets('privacy update waits for the server and recovers after failure',
      (tester) async {
    final pending = Completer<void>();
    final requests = <String>[];
    await tester.pumpWidget(_app(_tab(onUpdatePrivacy: (field, value) {
      requests.add('$field=$value');
      return pending.future;
    })));
    await _tap(tester, find.byKey(const ValueKey('profile-privacy')));
    await tester.pumpAndSettle();
    final email = find.byKey(const ValueKey('profile-setting-email'));
    await _tap(tester, email);
    await tester.pump();
    expect(requests, ['email=false']);
    expect(tester.widget<SwitchListTile>(email).value, isTrue);
    expect(tester.widget<SwitchListTile>(email).onChanged, isNull);
    expect(
        tester
            .widget<SwitchListTile>(
                find.byKey(const ValueKey('profile-setting-bio')))
            .onChanged,
        isNull);
    pending.completeError(Exception('offline'));
    await tester.pumpAndSettle();
    expect(find.byType(UefNoticeDialog), findsOneWidget);
    await tester.tap(find.text('Close'));
    await tester.pumpAndSettle();
    expect(tester.widget<SwitchListTile>(email).value, isTrue);
    expect(tester.widget<SwitchListTile>(email).onChanged, isNotNull);
  });

  testWidgets(
      'AI permission is saved only after confirmation and research stays independent',
      (tester) async {
    final changes = <String, bool>{};
    await tester.pumpWidget(_app(
        _tab(onUpdatePrivacy: (field, value) async => changes[field] = value)));
    await _tap(tester, find.byKey(const ValueKey('profile-ai-data')));
    await tester.pumpAndSettle();
    final ai = find.byKey(const ValueKey('profile-setting-gemini-text'));
    await _tap(tester, ai);
    await tester.pumpAndSettle();
    expect(find.text('Allow text processing by Gemini?'), findsOneWidget);
    await tester.tap(find.text('Later'));
    await tester.pumpAndSettle();
    expect(changes, isEmpty);
    await _tap(tester, ai);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Agree'));
    await tester.pumpAndSettle();
    expect(changes, {'gemini-text': true});
    expect(
        tester
            .widget<SwitchListTile>(
                find.byKey(const ValueKey('profile-setting-research')))
            .value,
        isFalse);
    expect(find.byKey(const ValueKey('profile-setting-email')), findsNothing);
  });

  testWidgets('CV upload blocks duplicate taps until the action completes',
      (tester) async {
    final pending = Completer<void>();
    var uploads = 0;
    await tester.pumpWidget(_app(_tab(onUploadCv: () {
      uploads++;
      return pending.future;
    })));
    await _tap(tester, find.byKey(const ValueKey('profile-cv')));
    await tester.pumpAndSettle();
    await _tap(tester, find.text('Upload CV'));
    await tester.pump();
    expect(uploads, 1);
    expect(
        tester
            .widget<OutlinedButton>(
                find.widgetWithText(OutlinedButton, 'Upload CV'))
            .onPressed,
        isNull);
    pending.complete();
    await tester.pumpAndSettle();
    expect(
        tester
            .widget<OutlinedButton>(
                find.widgetWithText(OutlinedButton, 'Upload CV'))
            .onPressed,
        isNotNull);
  });

  testWidgets(
      'uploaded CVs show their own status and delete the selected document',
      (tester) async {
    DocumentStatus? deleted;
    final documents = [
      DocumentStatus(
          id: 'ready', filename: 'Nguyen_Minh_Anh_CV.pdf', status: 'READY'),
      DocumentStatus(id: 'failed', filename: 'Scan.pdf', status: 'FAILED'),
    ];
    await tester.pumpWidget(_app(_tab(
        documents: documents,
        onDeleteCv: (document) async => deleted = document)));
    await tester.pumpAndSettle();
    await _tap(tester, find.byKey(const ValueKey('profile-cv')));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text('Nguyen_Minh_Anh_CV.pdf'), 200,
        scrollable: find.byType(Scrollable).first);
    await tester.pumpAndSettle();
    expect(find.text('Ready'), findsOneWidget);
    expect(find.text('Could not process this file'), findsOneWidget);
    await _tap(tester, find.byKey(const ValueKey('profile-delete-failed')));
    await tester.pumpAndSettle();
    expect(deleted, documents[1]);
    expect(find.text('Upload another CV'), findsOneWidget);
    expect(find.text('Replace CV'), findsNothing);
  });

  testWidgets(
      'sign out can be cancelled and only invokes its callback after confirmation',
      (tester) async {
    var signOuts = 0;
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final captureKey = GlobalKey();
    if (const bool.fromEnvironment('CAPTURE_UI')) {
      await (FontLoader('MaterialIcons')
            ..addFont(rootBundle.load('fonts/MaterialIcons-Regular.otf')))
          .load();
    }
    await tester.pumpWidget(RepaintBoundary(
      key: captureKey,
      child: _app(_tab(onSignOut: () async => signOuts++)),
    ));
    final action = find.byKey(const ValueKey('profile-sign-out'));
    await _tap(tester, action);
    await tester.pumpAndSettle();
    if (const bool.fromEnvironment('CAPTURE_UI')) {
      final boundary = captureKey.currentContext!.findRenderObject()
          as RenderRepaintBoundary;
      await tester.runAsync(() async {
        final image = await boundary.toImage(pixelRatio: 2);
        final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
        final directory = Directory('../../outputs/ui-review');
        await directory.create(recursive: true);
        await File('${directory.path}/sign-out-dialog.png')
            .writeAsBytes(bytes!.buffer.asUint8List());
        image.dispose();
      });
    }
    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();
    expect(signOuts, 0);
    await _tap(tester, action);
    await tester.pumpAndSettle();
    await tester.tap(find.descendant(
        of: find.byType(UefConfirmDialog),
        matching: find.widgetWithText(CupertinoDialogAction, 'Sign out')));
    await tester.pumpAndSettle();
    expect(signOuts, 1);
  });

  testWidgets('capture profile and frosted navigation review', (tester) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await (FontLoader('MaterialIcons')
          ..addFont(rootBundle.load('fonts/MaterialIcons-Regular.otf')))
        .load();
    final captureKey = GlobalKey();
    await tester.pumpWidget(RepaintBoundary(
      key: captureKey,
      child: _app(
          Scaffold(
            extendBody: true,
            body:
                _tab(profile: _profile(name: 'Nguyễn Khánh Linh'), documents: [
              DocumentStatus(
                  id: 'cv',
                  filename: 'Nguyen_Khanh_Linh_CV.pdf',
                  status: 'READY'),
            ]),
            bottomNavigationBar: AppNavigationBar(
              centerIndex: 2,
              selectedIndex: 4,
              onDestinationSelected: (_) {},
              destinations: [
                for (final item in [
                  (Icons.auto_awesome_outlined, 'Luyện tập'),
                  (Icons.work_outline, 'Việc làm'),
                  (Icons.home_outlined, 'Trang chủ'),
                  (Icons.forum_outlined, 'Hộp thư'),
                  (Icons.person_outline, 'Hồ sơ'),
                ])
                  AppNavigationDestination(
                      icon: Icon(item.$1),
                      selectedIcon: Icon(item.$1),
                      label: item.$2),
              ],
            ),
          ),
          locale: 'vi'),
    ));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    for (final name in ['profile-klocker', 'profile-klocker-scrolled']) {
      if (name.endsWith('scrolled')) {
        await tester.drag(find.byType(ListView).first, const Offset(0, -240));
        await tester.pumpAndSettle();
      }
      final boundary = captureKey.currentContext!.findRenderObject()
          as RenderRepaintBoundary;
      await tester.runAsync(() async {
        final image = await boundary.toImage(pixelRatio: 2);
        final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
        final directory = Directory('../../outputs/ui-review');
        await directory.create(recursive: true);
        await File('${directory.path}/$name.png')
            .writeAsBytes(bytes!.buffer.asUint8List());
        image.dispose();
      });
    }
  }, skip: !const bool.fromEnvironment('CAPTURE_UI'));

  for (final locale in ['vi', 'en']) {
    testWidgets('profile detail pages fit 320px at 200% text in $locale',
        (tester) async {
      tester.view.physicalSize = const Size(320, 700);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(_app(
          _tab(
              profile:
                  _profile(name: 'Nguyễn Thị Minh Anh Nguyễn Thị Minh Anh'),
              documents: [
                DocumentStatus(
                    id: 'long',
                    filename:
                        'Ho_so_ung_tuyen_Nguyen_Thi_Minh_Anh_phien_ban_moi_nhat_2026.pdf',
                    status: 'READY')
              ]),
          locale: locale,
          scale: 2));
      await tester.pumpAndSettle();
      for (final section in [
        'profile-personal-info',
        'profile-cv',
        'profile-privacy',
        'profile-ai-data'
      ]) {
        final target = find.byKey(ValueKey(section));
        await tester.scrollUntilVisible(target, 240,
            scrollable: find.byType(Scrollable).first);
        await tester.pumpAndSettle();
        await tester.ensureVisible(target);
        await tester.pumpAndSettle();
        await tester.tap(target);
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull, reason: section);
        await tester.tap(find.byType(BackButton));
        await tester.pumpAndSettle();
      }
      await tester.scrollUntilVisible(
          find.byKey(const ValueKey('profile-sign-out')), 240,
          scrollable: find.byType(Scrollable).first);
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(find.textContaining('profile-'), findsNothing);
    });
  }
}

Future<void> _tap(WidgetTester tester, Finder target) async {
  await tester.pumpAndSettle();
  await tester.scrollUntilVisible(target, 240,
      scrollable: find.byType(Scrollable).first);
  await tester.pumpAndSettle();
  await tester.ensureVisible(target);
  await tester.pumpAndSettle();
  await tester.tap(target);
  await tester.pump();
}

UserProfile _profile({String name = 'Minh Anh', String? phone}) => UserProfile(
    id: 'learner-1',
    email: 'minhanh@example.test',
    displayName: name,
    phone: phone,
    roles: const ['LEARNER']);

ProfileTab _tab(
        {UserProfile? profile,
        List<DocumentStatus> documents = const [],
        Future<void> Function()? onUploadCv,
        Future<void> Function(DocumentStatus)? onDeleteCv,
        Future<void> Function(String, bool)? onUpdatePrivacy,
        Future<void> Function(
                {required String displayName,
                required String phone,
                required String bio})?
            onUpdateProfile,
        ValueChanged<Locale>? onLocaleChanged,
        Future<void> Function()? onSignOut}) =>
    ProfileTab(
      profile: profile ?? _profile(),
      settings: UserSettings.fromJson(const {
        'theme': 'system',
        'notificationsEnabled': true,
        'defaultDurationSeconds': 900
      }),
      cvDocuments: documents,
      uploadingCv: false,
      onUploadCv: onUploadCv ?? () async {},
      onDeleteCv: onDeleteCv,
      onUpdatePrivacy: onUpdatePrivacy ?? (_, __) async {},
      onUpdateProfile: onUpdateProfile ??
          ({required displayName, required phone, required bio}) async {},
      onLocaleChanged: onLocaleChanged ?? (_) {},
      onSignOut: onSignOut ?? () async {},
    );

Widget _app(Widget child, {String locale = 'en', double scale = 1}) =>
    MaterialApp(
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      locale: Locale(locale),
      supportedLocales: const [Locale('en'), Locale('vi')],
      localizationsDelegates: const [
        _Localizations(),
        ...GlobalMaterialLocalizations.delegates
      ],
      builder: (context, child) => MediaQuery(
          data: MediaQuery.of(context)
              .copyWith(textScaler: TextScaler.linear(scale)),
          child: child!),
      home: Scaffold(body: child),
    );

class _Localizations extends LocalizationsDelegate<AppLocalizations> {
  const _Localizations();
  @override
  bool isSupported(Locale locale) => true;
  @override
  Future<AppLocalizations> load(Locale locale) async =>
      AppLocalizations(locale, const {});
  @override
  bool shouldReload(_Localizations old) => false;
}
