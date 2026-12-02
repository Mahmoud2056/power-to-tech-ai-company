import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:power_to_tech_control_center/main.dart';

void main() {
  testWidgets('PowerToTechApp 5.0 boots cleanly in RTL Arabic on desktop & mobile viewports',
      (WidgetTester tester) async {
    await tester.pumpWidget(const PowerToTechApp());
    expect(find.textContaining('Power To Tech 5.0'), findsOneWidget);
    final dir = Directionality.of(
      tester.element(find.byType(FounderControlCenter)),
    );
    expect(dir, TextDirection.rtl);

    // Verify mobile viewport (390x844) renders without overflow
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpAndSettle(const Duration(milliseconds: 200));
    expect(tester.takeException(), isNull);
  });
}
