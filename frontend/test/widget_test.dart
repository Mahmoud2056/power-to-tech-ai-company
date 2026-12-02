import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:power_to_tech_control_center/main.dart';

void main() {
  testWidgets('PowerToTechApp boots with RTL Arabic Founder Control Center shell',
      (WidgetTester tester) async {
    await tester.pumpWidget(const PowerToTechApp());
    expect(find.textContaining('Power To Tech 4.0'), findsOneWidget);
    final dir = Directionality.of(
      tester.element(find.byType(FounderControlCenter)),
    );
    expect(dir, TextDirection.rtl);
  });
}
