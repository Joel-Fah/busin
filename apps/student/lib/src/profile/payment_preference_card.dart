import 'package:busin_core/busin_core.dart';
import 'package:busin_ui/busin_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hugeicons/hugeicons.dart';

import '../auth/access.dart';
import '../providers.dart';
import '../subscription/money.dart';
import '../subscription/subscription_providers.dart';

/// How the student prefers to pay (ADR 0022), used to fill in the request form. Shown only where the school offers
/// installments: otherwise there is nothing to choose. It brings its own space above it.
class PaymentPreferenceCard extends ConsumerStatefulWidget {
  const PaymentPreferenceCard({super.key});

  @override
  ConsumerState<PaymentPreferenceCard> createState() => _PaymentPreferenceCardState();
}

class _PaymentPreferenceCardState extends ConsumerState<PaymentPreferenceCard> {
  bool _busy = false;

  Future<void> _set(PaymentMode? mode) async {
    final l10n = BusinL10n.of(context);
    setState(() => _busy = true);
    try {
      await ref.read(profileRepositoryProvider).setPaymentPreference(mode);
      ref.invalidate(profileProvider);
      if (mounted) BusinToast.show(context, l10n.preferenceSaved, tone: ToastTone.success);
    } on Offline {
      if (mounted) BusinToast.show(context, l10n.errorOffline, tone: ToastTone.error);
    } catch (_) {
      if (mounted) BusinToast.show(context, l10n.errorGeneric, tone: ToastTone.error);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final school = ref.watch(schoolProvider).value;
    final access = ref.watch(accessProvider);
    final plan = school?.installmentPlan;
    if (access is! Allowed || school == null || school.billingPeriod != BillingPeriod.semester || plan == null) return const SizedBox.shrink();
    final l10n = BusinL10n.of(context);
    final p = BusinPalette.of(context);
    final text = Theme.of(context).textTheme;
    final price = school.priceXaf;
    final currency = school.currency;
    // In full is the default while nothing is saved.
    final selected = access.profile.paymentPreference ?? PaymentMode.full;
    void choose(PaymentMode mode) {
      if (!_busy && mode != selected) _set(mode);
    }

    return Padding(
      padding: const EdgeInsets.only(top: BusinSpace.x4),
      child: StaggeredIn(
        index: 2,
        child: BusinCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  DecoratedBox(
                    decoration: BoxDecoration(color: p.surface2, borderRadius: BorderRadius.circular(BusinRadius.sm)),
                    child: Padding(padding: const EdgeInsets.all(BusinSpace.x3), child: HugeIcon(icon: HugeIcons.strokeRoundedWallet01, size: 20, color: p.fg)),
                  ),
                  const SizedBox(width: BusinSpace.x3),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(l10n.profilePaymentTitle, style: text.titleMedium),
                        Text(l10n.profilePaymentHint, style: text.bodySmall?.copyWith(color: p.muted)),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: BusinSpace.x4),
              RadioGroup<PaymentMode>(
                groupValue: selected,
                onChanged: (mode) {
                  if (mode != null) choose(mode);
                },
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    _PaymentChoice(
                      value: PaymentMode.full,
                      selected: selected == PaymentMode.full,
                      title: l10n.paymentFull,
                      hint: price == null ? null : l10n.profilePaymentFullHint(money(context, price, currency)),
                      onTap: () => choose(PaymentMode.full),
                    ),
                    const SizedBox(height: BusinSpace.x2),
                    _PaymentChoice(
                      value: PaymentMode.installments,
                      selected: selected == PaymentMode.installments,
                      title: l10n.paymentInstallments,
                      hint: price == null
                          ? null
                          : l10n.profilePaymentPartsHint(plan.split(price).map((part) => money(context, part, currency)).join(l10n.profilePaymentThen)),
                      onTap: () => choose(PaymentMode.installments),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// One way of paying: a radio button, its name and what it means for this school's price. The whole row answers a tap.
class _PaymentChoice extends StatelessWidget {
  const _PaymentChoice({required this.value, required this.selected, required this.title, required this.hint, required this.onTap});

  final PaymentMode value;
  final bool selected;
  final String title;
  final String? hint;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final p = BusinPalette.of(context);
    final text = Theme.of(context).textTheme;
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(BusinRadius.sm),
      side: BorderSide(color: selected ? p.accent : p.line, width: 1.5),
    );
    return MergeSemantics(
      child: Material(
        color: selected ? p.accent.withValues(alpha: 0.08) : Colors.transparent,
        shape: shape,
        child: InkWell(
          customBorder: shape,
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(BusinSpace.x1, BusinSpace.x2, BusinSpace.x3, BusinSpace.x3),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Radio<PaymentMode>(value: value),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.only(top: BusinSpace.x3),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(title, style: text.titleMedium),
                        if (hint != null) Text(hint!, style: text.bodySmall?.copyWith(color: p.muted)),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
