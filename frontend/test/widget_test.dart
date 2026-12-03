import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:power_to_tech_control_center/main.dart';

void main() {
  testWidgets('PowerToTechApp 6.0 boots cleanly in RTL Arabic across all viewports (360..1440)',
      (WidgetTester tester) async {
    await tester.pumpWidget(const PowerToTechApp());
    expect(find.textContaining('Power To Tech 6.0'), findsOneWidget);

    final dir = Directionality.of(
      tester.element(find.byType(FounderControlCenter)),
    );
    expect(dir, TextDirection.rtl);

    for (final width in [360.0, 390.0, 430.0, 768.0, 1024.0, 1440.0]) {
      tester.view.physicalSize = Size(width, 880);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpAndSettle(const Duration(milliseconds: 120));
      expect(tester.takeException(), isNull, reason: 'Unexpected layout/overflow at width $width');
    }
  });
}
