import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

void _noop() {}

void main() {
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
    expect(find.byType(SingleChildScrollView), findsOneWidget);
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
