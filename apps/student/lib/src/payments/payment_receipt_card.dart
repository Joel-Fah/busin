import 'package:busin_core/busin_core.dart';
import 'package:busin_ui/busin_ui.dart';
import 'package:flutter/material.dart';

import '../subscription/money.dart';
import 'operator_badge.dart';

/// A mobile money payment as a receipt, the same as on the web: BusIn's number, the total, then the details below a tear
/// line (the operator, the number that paid, the amounts, the operator's reference). Lies on a card or a sheet.
class PaymentReceiptCard extends StatelessWidget {
  const PaymentReceiptCard({super.key, required this.payment});

  final Payment payment;

  @override
  Widget build(BuildContext context) {
    final l10n = BusinL10n.of(context);
    final p = BusinPalette.of(context);
    final text = Theme.of(context).textTheme;
    final date = (payment.completedAt ?? payment.createdAt).toLocal();
    final material = MaterialLocalizations.of(context);
    final muted = text.bodySmall?.copyWith(color: p.muted);
    Widget row(String label, Widget value) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        children: [
          Text(label, style: muted),
          const SizedBox(width: BusinSpace.x4),
          Expanded(child: Align(alignment: AlignmentDirectional.centerEnd, child: value)),
        ],
      ),
    );
    Widget words(String value, {bool strong = false}) => Text(value, style: strong ? text.labelLarge : text.bodySmall, textAlign: TextAlign.end);

    return ClipRRect(
      borderRadius: BorderRadius.circular(BusinRadius.md),
      child: ColoredBox(
        color: p.surface2,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(BusinSpace.x4, BusinSpace.x4, BusinSpace.x4, BusinSpace.x2),
              child: Column(
                children: [
                  Row(
                    children: [
                      BrandMark(height: 28, color: p.fg),
                      const Spacer(),
                      StatusChip(label: payment.refunded ? l10n.payReceiptRefunding : l10n.payReceiptPaid, tone: payment.refunded ? StatusTone.warn : StatusTone.ok),
                    ],
                  ),
                  const SizedBox(height: BusinSpace.x4),
                  Text(money(context, payment.totalXaf, 'XAF'), style: text.headlineSmall?.copyWith(fontWeight: FontWeight.w800), textAlign: TextAlign.center),
                  if (payment.receiptNo != null) Text(l10n.paymentReceiptNo(payment.receiptNo!), style: text.labelLarge, textAlign: TextAlign.center),
                ],
              ),
            ),
            SizedBox(height: 20, child: CustomPaint(painter: _TearLine(line: p.line, behind: p.surface))),
            Padding(
              padding: const EdgeInsets.fromLTRB(BusinSpace.x4, BusinSpace.x2, BusinSpace.x4, BusinSpace.x4),
              child: Column(
                children: [
                  row(l10n.payReceiptOperator, OperatorBadge(operator: payment.operator, compact: true)),
                  row(l10n.payReceiptPayer, words('+${payment.payerMasked}')),
                  row(l10n.payReceiptDate, words('${material.formatMediumDate(date)}, ${material.formatTimeOfDay(TimeOfDay.fromDateTime(date))}')),
                  row(l10n.payLinePrice, words(money(context, payment.amountXaf, 'XAF'))),
                  if (payment.feeXaf > 0) row(l10n.payLineFee, words(money(context, payment.feeXaf, 'XAF'))),
                  row(l10n.payLineTotal, words(money(context, payment.totalXaf, 'XAF'), strong: true)),
                  if (payment.providerTxn != null) row(l10n.payReceiptTxn, words(payment.providerTxn!)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The tear line of a ticket: dashes between two notches in the colour of what the receipt lies on.
class _TearLine extends CustomPainter {
  const _TearLine({required this.line, required this.behind});

  final Color line;
  final Color behind;

  @override
  void paint(Canvas canvas, Size size) {
    final y = size.height / 2;
    final notch = Paint()..color = behind;
    canvas
      ..drawCircle(Offset(0, y), y, notch)
      ..drawCircle(Offset(size.width, y), y, notch);
    final dash = Paint()
      ..color = line
      ..strokeWidth = 2;
    for (var x = y + 8; x < size.width - y - 8; x += 13) {
      canvas.drawLine(Offset(x, y), Offset(x + 7, y), dash);
    }
  }

  @override
  bool shouldRepaint(_TearLine old) => old.line != line || old.behind != behind;
}
