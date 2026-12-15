import 'package:busin_core/busin_core.dart';
import 'package:busin_ui/busin_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:hugeicons/hugeicons.dart';
import 'package:url_launcher/url_launcher.dart';

/// When the phone never asked for the PIN (a weak network, usually): the operator's code that brings the request back.
/// An Android phone opens its dialler with the code; an iPhone does not let an app dial such a code, so it is copied.
class UssdHelp extends StatelessWidget {
  const UssdHelp({super.key, required this.operator});

  final MobileMoneyOperator operator;

  @override
  Widget build(BuildContext context) {
    final l10n = BusinL10n.of(context);
    final p = BusinPalette.of(context);
    final text = Theme.of(context).textTheme;
    final dials = Theme.of(context).platform == TargetPlatform.android;

    Future<void> copy() async {
      await Clipboard.setData(ClipboardData(text: operator.ussd));
      if (context.mounted) BusinToast.show(context, l10n.payUssdCopied, tone: ToastTone.success);
    }

    Future<void> act() async {
      if (dials) {
        try {
          if (await launchUrl(operator.dialUri)) return;
        } on PlatformException {
          // No dialler on this device (a tablet): the code is copied instead.
        }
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
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: TextButton.icon(
                onPressed: act,
                icon: HugeIcon(icon: dials ? HugeIcons.strokeRoundedCall02 : HugeIcons.strokeRoundedCopy01, size: 18, color: p.fg),
                label: Text(dials ? l10n.payUssdCall(operator.ussd) : l10n.payUssdCopy(operator.ussd)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
