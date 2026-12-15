import 'package:busin_core/busin_core.dart';
import 'package:busin_ui/busin_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:hugeicons/hugeicons.dart';
import 'package:url_launcher/url_launcher.dart';

/// When the phone never asked for the PIN (a weak network, usually): the operator's code that brings the request back.
/// Dial opens the phone's dialler with the code, so the student only presses call; it is copied where that is refused.
class UssdHelp extends StatelessWidget {
  const UssdHelp({super.key, required this.operator});

  final MobileMoneyOperator operator;

  @override
  Widget build(BuildContext context) {
    final l10n = BusinL10n.of(context);
    final p = BusinPalette.of(context);
    final text = Theme.of(context).textTheme;

    Future<void> copy() async {
      await Clipboard.setData(ClipboardData(text: operator.ussd));
      if (context.mounted) BusinToast.show(context, l10n.payUssdCopied, tone: ToastTone.success);
    }

    Future<void> dial() async {
      try {
        if (await launchUrl(operator.dialUri)) return;
      } on PlatformException {
        // No dialler on this device (a tablet), or it refuses the code: it is copied instead.
      }
      await copy();
    }

    Widget step(int n, String words) => Padding(
      padding: const EdgeInsets.only(top: BusinSpace.x1),
      child: Text('$n. $words', style: text.bodyMedium),
    );
    return DecoratedBox(
      decoration: BoxDecoration(color: p.surface2, borderRadius: BorderRadius.circular(BusinRadius.md)),
      child: Padding(
        padding: const EdgeInsets.all(BusinSpace.x4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(l10n.payUssdTitle, style: text.titleSmall),
            step(1, l10n.payUssdDial(operator.ussd)),
            step(2, l10n.payUssdPin),
            step(3, l10n.payUssdBack),
            const SizedBox(height: BusinSpace.x2),
            Row(
              children: [
                Expanded(
                  child: BusinButton(label: l10n.payUssdCall(operator.ussd), icon: HugeIcons.strokeRoundedCall02, expand: true, onPressed: dial),
                ),
                const SizedBox(width: BusinSpace.x2),
                IconButton(
                  tooltip: l10n.payUssdCopy(operator.ussd),
                  onPressed: copy,
                  icon: HugeIcon(icon: HugeIcons.strokeRoundedCopy01, size: 20, color: p.fg),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
