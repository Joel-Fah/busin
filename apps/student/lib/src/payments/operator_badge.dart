import 'package:busin_core/busin_core.dart';
import 'package:busin_ui/busin_ui.dart';
import 'package:flutter/material.dart';

import 'payment_text.dart';

/// The operator's logo, then its name: the name is always written, so the logo is never the only sign.
class OperatorBadge extends StatelessWidget {
  const OperatorBadge({super.key, required this.operator, this.compact = false});

  final MobileMoneyOperator operator;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        OperatorLogo(operator, size: compact ? 22 : 28),
        const SizedBox(width: BusinSpace.x2),
        Flexible(child: Text(operatorName(operator), style: compact ? text.labelMedium : text.labelLarge, overflow: TextOverflow.ellipsis)),
      ],
    );
  }
}
