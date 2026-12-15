import 'package:busin_core/busin_core.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../../busin_ui.dart';

/// A mobile money operator's own mark, unchanged, the same in light and dark. The operators' trademarks: only beside a
/// way of paying, with the operator's name in words (it is hidden from screen readers).
class OperatorLogo extends StatelessWidget {
  const OperatorLogo(this.operator, {super.key, this.size = 28});

  final MobileMoneyOperator operator;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        foregroundDecoration: BoxDecoration(
          border: Border.all(color: BusinPalette.of(context).line),
          borderRadius: BorderRadius.circular(BusinRadius.xs),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(BusinRadius.xs),
          child: switch (operator) {
            MobileMoneyOperator.mtn => Image.asset(
                'assets/operators/mtn-momo.webp',
                package: 'busin_ui',
                filterQuality: FilterQuality.medium,
                excludeFromSemantics: true,
              ),
            MobileMoneyOperator.orange => SvgPicture.asset('packages/busin_ui/assets/operators/orange-money.svg', excludeFromSemantics: true),
          },
        ),
      );
}
