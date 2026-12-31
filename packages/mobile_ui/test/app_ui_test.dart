import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

void _noop() {}

void main() {
  for (final dark in [false, true]) {
    for (final vi in [false, true]) {
      testWidgets(
          'confirmation preserves results with large text dark=$dark vi=$vi',
          (tester) async {
        tester.view.physicalSize = const Size(320, 480);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);
        final cancel = vi ? 'Hủy' : 'Cancel';
        final confirm = vi ? 'Đăng xuất' : 'Sign out';
        final results = <bool?>[];
        await tester.pumpWidget(MaterialApp(
          theme: dark ? AppTheme.dark() : AppTheme.light(),
          builder: (context, child) => MediaQuery(
            data: MediaQuery.of(context)
                .copyWith(textScaler: TextScaler.linear(2)),
            child: child!,
          ),
          home: Scaffold(
              body: Builder(
                  builder: (context) => TextButton(
                        onPressed: () async {
                          results.add(await showDialog<bool>(
                            context: context,
                            builder: (_) => UefConfirmDialog(
                              title: vi ? 'Xác nhận' : 'Confirmation',
                              message: vi
                                  ? 'Bạn có chắc chắn muốn đăng xuất khỏi tài khoản?'
                                  : 'Are you sure you want to sign out of your account?',
                              cancelLabel: cancel,
                              confirmLabel: confirm,
                              destructive: true,
                            ),
                          ));
                        },
                        child: const Text('Open'),
                      ))),
        ));
        for (final label in [cancel, confirm]) {
          await tester.tap(find.text('Open'));
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull);
          await tester.tap(find.text(label));
          await tester.pumpAndSettle();
        }
        await tester.tap(find.text('Open'));
        await tester.pumpAndSettle();
        await tester.tapAt(const Offset(4, 4));
        await tester.pumpAndSettle();
        expect(results, [false, true, null]);
        expect(tester.takeException(), isNull);
      });
    }
  }

  testWidgets('long notice remains scrollable and dismissible on a small phone',
      (tester) async {
    tester.view.physicalSize = const Size(320, 480);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.light(),
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(2)),
        child: child!,
      ),
      home: Scaffold(
          body: Builder(
              builder: (context) => TextButton(
                    onPressed: () => showUefNoticeDialog(
                      context,
                      title: 'Thông báo',
                      message: List.filled(30, 'Nội dung dài cần đọc đầy đủ.')
                          .join(' '),
                      actionLabel: 'Đóng thông báo',
                    ),
                    child: const Text('Open'),
                  ))),
    ));
    await tester.tap(find.text('Open'));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    final contentScroll = find
        .ancestor(
          of: find.textContaining('Nội dung dài'),
          matching: find.byType(SingleChildScrollView),
        )
        .first;
    final scrollable = find
        .descendant(
          of: contentScroll,
          matching: find.byType(Scrollable),
        )
        .first;
    final position = tester.state<ScrollableState>(scrollable).position;
    expect(position.maxScrollExtent, greaterThan(0));
    await tester.drag(contentScroll, const Offset(0, -100));
    await tester.pumpAndSettle();
    expect(position.pixels, greaterThan(0));
    await tester.tap(find.text('Đóng thông báo'));
    await tester.pumpAndSettle();
    expect(find.byType(UefNoticeDialog), findsNothing);
  });

  testWidgets('shared progress and status components render in light mode',
      (tester) async {
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.light(),
      home: const Scaffold(
        body: Column(
          children: [
            AppSectionHeader(title: 'Today', subtitle: 'Keep going'),
            AppStatusChip(label: 'Ready', icon: Icons.check),
            AppProgressCard(title: 'Weekly goal', value: '60%', progress: 0.6),
          ],
        ),
      ),
    ));

    expect(find.text('Today'), findsOneWidget);
    expect(find.text('Ready'), findsOneWidget);
    expect(find.text('60%'), findsOneWidget);
  });

  testWidgets('shared empty state keeps a clear action hierarchy',
      (tester) async {
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.dark(),
      home: const Scaffold(
        body: AppEmptyState(
          icon: Icons.history,
          title: 'No practice yet',
          message: 'Start your first session.',
          actionLabel: 'Start',
          onAction: _noop,
        ),
      ),
    ));

    expect(find.text('No practice yet'), findsOneWidget);
    expect(find.text('Start your first session.'), findsOneWidget);
    expect(find.text('Start'), findsOneWidget);
  });
}
