import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

void _noop() {}

void main() {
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
