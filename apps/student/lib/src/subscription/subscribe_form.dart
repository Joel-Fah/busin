import 'package:busin_core/busin_core.dart';
import 'package:busin_ui/busin_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:hugeicons/hugeicons.dart';

import '../area/area_providers.dart';
import '../auth/access.dart';
import '../payments/awaiting_payment.dart';
import '../payments/payment_providers.dart';
import '../providers.dart';
import '../router.dart';
import 'billing_choices.dart';
import 'money.dart';
import 'pick_proof.dart';
import 'proof_picker.dart';
import 'stop_picker_sheet.dart';
import 'subscription_providers.dart';

/// The request form: a stop, a photo of the payment receipt, and Send. Nothing is sent until both are chosen. The school's
/// billing (ADR 0022) adds the price, the month for monthly billing, and how the student pays when the school offers
/// installments, filled in from their saved preference. Where the school offers mobile money (ADR 0029), the student
/// may pay in the app instead of sending a receipt: the request is sent without one, and the payment approves it.
class SubscribeForm extends ConsumerStatefulWidget {
  const SubscribeForm({super.key, required this.semester, this.offline = false, this.live = const [], this.month, this.onSent});

  final Semester semester;

  /// The live requests of the semester, so a month already asked for is not offered again.
  final List<Subscription> live;

  /// The month to start with (asking for next month from the current one's card).
  final DateTime? month;

  /// Called once the request is sent, before the overview reloads.
  final VoidCallback? onSent;

  /// The screen is showing the copy saved on the phone: nothing can be sent until the phone is connected again.
  final bool offline;

  @override
  ConsumerState<SubscribeForm> createState() => _SubscribeFormState();
}

class _SubscribeFormState extends ConsumerState<SubscribeForm> {
  Stop? _stop;
  PickedProof? _proof;
  bool _busy = false;
  String? _error;
  DateTime? _month;
  PaymentMode _mode = PaymentMode.full;

  /// The student's choice of mobile money or a receipt; null until they choose (mobile money first, where offered).
  PaymentMethod? _methodChoice;

  /// What the form shows now: paying by mobile money.
  bool _payByMobile = false;

  @override
  void initState() {
    super.initState();
    _month = widget.month;
    final access = ref.read(accessProvider);
    // The saved way of paying fills the choice in; without one it starts on In full, and the student may switch.
    _mode = (access is Allowed ? access.profile.paymentPreference : null) ?? PaymentMode.full;
  }

  /// The school's plan, when it bills by the semester and offers one.
  InstallmentPlan? _planOf(School? school) => school?.billingPeriod == BillingPeriod.semester ? school?.installmentPlan : null;

  /// Whether this request may be paid in installments: the school offers a plan, and the parts still fit two weeks apart
  /// before the semester ends (ADR 0022). Later, it is paid in full.
  bool _offersInstallments(School? school) {
    final plan = _planOf(school);
    return plan != null && plan.fits(_today(school!), widget.semester.startDate, widget.semester.endDate);
  }

  DateTime _today(School school) => ref.read(schoolClockProvider).today(school.timezone, now: ref.read(nowProvider)());

  Future<void> _chooseStop(List<Stop> stops) async {
    // The student's area, if they gave one, to say how far each stop is (ADR 0013): read here, kept in memory.
    final area = ref.read(myAreaProvider).value;
    final stop = await showStopPicker(
      context,
      stops,
      selectedId: _stop?.id,
      area: area == null ? null : GeoPoint(area.lat, area.lng),
      onAddArea: () {
        Navigator.of(context).pop();
        context.push(Routes.area);
      },
    );
    if (stop != null && mounted) setState(() => _stop = stop);
  }

  Future<void> _chooseProof() async {
    final proof = await pickProof(
      context,
      ref,
      onProblem: (message) {
        if (mounted) setState(() => _error = message);
      },
    );
    if (proof != null && mounted) {
      setState(() {
        _proof = proof;
        _error = null;
      });
    }
  }

  Future<void> _submit() async {
    final l10n = BusinL10n.of(context);
    final access = ref.read(accessProvider);
    final stop = _stop;
    final proof = _proof;
    final mobile = _payByMobile;
    if (access is! Allowed || stop == null || (!mobile && proof == null)) return;

    // A form left open past the semester's last day would send a request for a semester that is over. Check the
    // school's own day first, and reload what is open.
    final school = await ref.read(schoolProvider.future);
    final today = _today(school);
    final offers = _offersInstallments(school);
    final monthly = school.billingPeriod == BillingPeriod.month;
    if (widget.semester.endDate.isBefore(calendarDay(today))) {
      ref.invalidate(subscriptionOverviewProvider);
      if (mounted) setState(() => _error = l10n.subscribeErrorEnded);
      return;
    }

    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final mode = offers ? _mode : PaymentMode.full;
      if (mobile) {
        final request = await ref
            .read(subscriptionServiceProvider)
            .requestMobileMoney(
              profile: access.profile,
              semester: widget.semester,
              stop: stop,
              paymentMode: mode,
              month: monthly ? _month : null,
            );
        // The payment opens at once; closing it leaves the request waiting for its payment on the overview.
        if (mounted) await payRequest(context, ref, request);
        widget.onSent?.call();
        ref.invalidate(subscriptionOverviewProvider);
        return;
      }
      await ref
          .read(subscriptionServiceProvider)
          .submit(
            profile: access.profile,
            semester: widget.semester,
            stop: stop,
            proof: proof!,
            paymentMode: mode,
            month: monthly ? _month : null,
            refresh: false,
          );
      // Choosing installments without a saved preference may become the preference, if they want. In full is the default.
      if (offers && access.profile.paymentPreference == null && mode == PaymentMode.installments && mounted) await _offerPreference(mode);
      // The overview reloads and replaces this form with the pending card.
      widget.onSent?.call();
      ref.invalidate(subscriptionOverviewProvider);
    } catch (e) {
      if (!mounted) return;
      final failure = failureFor(e);
      // What was on screen is out of date: read again what is open, so the student can choose again.
      if (failure == SubscribeFailure.mobileMoneyOff) ref.invalidate(priceLinesProvider);
      if (failure == SubscribeFailure.unavailable || failure == SubscribeFailure.semesterEnded || failure == SubscribeFailure.periodEnded) {
        ref.invalidate(subscriptionOverviewProvider);
        ref.invalidate(schoolProvider);
      }
      setState(() {
        _error = switch (failure) {
          SubscribeFailure.alreadyRequested => l10n.subscribeErrorExists,
          SubscribeFailure.offline => l10n.errorOffline,
          SubscribeFailure.rejectedFile => l10n.subscribeErrorType,
          SubscribeFailure.proofRequired => l10n.subscribeErrorProof,
          SubscribeFailure.semesterEnded => l10n.subscribeErrorEnded,
          SubscribeFailure.periodEnded => l10n.subscribeErrorPeriodEnded,
          SubscribeFailure.billingNotSet => l10n.subscribeBillingNotSet,
          SubscribeFailure.unavailable => l10n.subscribeErrorUnavailable,
          SubscribeFailure.mobileMoneyOff => l10n.payErrorUnavailable,
          SubscribeFailure.other => l10n.errorGeneric,
        };
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// Asks once, after a request is sent, whether to keep this way of paying for the next ones.
  Future<void> _offerPreference(PaymentMode mode) async {
    final l10n = BusinL10n.of(context);
    final label = mode == PaymentMode.installments ? l10n.paymentInstallments : l10n.paymentFull;
    final save = await showBusinSheet<bool>(
      context,
      builder: (sheet) => Padding(
        padding: EdgeInsets.all(BusinSheetFrame.contentInset),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(l10n.preferenceSaveTitle, style: Theme.of(sheet).textTheme.titleLarge),
            const SizedBox(height: BusinSpace.x2),
            Text(
              l10n.preferenceSaveBody(label),
              style: Theme.of(sheet).textTheme.bodyMedium?.copyWith(color: BusinPalette.of(sheet).muted),
            ),
            const SizedBox(height: BusinSpace.x5),
            BusinButton(label: l10n.preferenceSave, expand: true, onPressed: () => Navigator.of(sheet).pop(true)),
            const SizedBox(height: BusinSpace.x2),
            BusinButton(
              label: l10n.preferenceNotNow,
              variant: BusinButtonVariant.ghost,
              expand: true,
              onPressed: () => Navigator.of(sheet).pop(false),
            ),
          ],
        ),
      ),
    );
    if (save != true) return;
    try {
      await ref.read(profileRepositoryProvider).setPaymentPreference(mode);
      ref.invalidate(profileProvider);
      if (mounted) BusinToast.show(context, l10n.preferenceSaved, tone: ToastTone.success);
    } catch (_) {
      // The request is sent; the preference can be set from the profile.
    }
  }

  /// Each part with its amount and when it is due, for a request sent today.
  String _schedule(BuildContext context, InstallmentPlan plan, int price, String currency, DateTime today) {
    final l10n = BusinL10n.of(context);
    final dates = plan.dueDates(today, widget.semester.startDate, widget.semester.endDate);
    final amounts = plan.split(price);
    final material = MaterialLocalizations.of(context);
    return [
      for (var i = 0; i < amounts.length; i++)
        i == 0
            ? l10n.installmentPartNow(money(context, amounts[i], currency))
            : l10n.installmentPartBy(money(context, amounts[i], currency), material.formatShortMonthDay(dates[i])),
    ].join(', ');
  }

  @override
  Widget build(BuildContext context) {
    final l10n = BusinL10n.of(context);
    final palette = BusinPalette.of(context);
    final text = Theme.of(context).textTheme;
    final stops = ref.watch(stopsProvider);
    // Loaded while the form shows, so the stop list can say how far each stop is.
    ref.watch(myAreaProvider);
    final school = ref.watch(schoolProvider).value;
    final billingMissing = school != null && !school.billingSet;
    final monthly = school?.billingPeriod == BillingPeriod.month;
    final offers = _offersInstallments(school);
    final plan = _planOf(school);
    final tooLate = plan != null && !offers;
    final months = monthly ? monthChoices(semester: widget.semester, today: _today(school!), live: widget.live) : const <DateTime>[];
    // The month starts on the first one offered, unless one was asked for.
    final month = monthly
        ? (months.any((m) => _month != null && sameMonth(m, _month!)) ? _month : (months.isEmpty ? null : months.first))
        : null;
    if (month != _month && monthly) _month = month;
    // Where the school offers mobile money, it comes first; the student may switch to a receipt (ADR 0029).
    final lines = ref.watch(priceLinesProvider).value ?? const <PriceLine>[];
    final offersMobile = lines.offersMobileMoney && !widget.offline;
    final method = _methodChoice ?? (offersMobile ? PaymentMethod.mobileMoney : PaymentMethod.receipt);
    final mobile = offersMobile && method == PaymentMethod.mobileMoney;
    _payByMobile = mobile;
    final ready = _stop != null && (mobile || _proof != null) && !_busy && school != null && !billingMissing && (!monthly || month != null);
    // What the student pays by receipt, as the server works it out (the school's price, nothing added); the school's own
    // price until that is known.
    final price = lines.receipt?.studentPays ?? school?.priceXaf;
    final currency = school?.currency ?? 'XAF';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(l10n.subscribeIntro, style: text.bodyMedium?.copyWith(color: palette.muted)),
        const SizedBox(height: BusinSpace.x5),
        if (billingMissing) ...[
          Notice(tone: StatusTone.warn, child: Text(l10n.subscribeBillingNotSet)),
          const SizedBox(height: BusinSpace.x4),
        ] else if (price != null) ...[
          Text(
            monthly
                ? l10n.subscribePriceMonth(money(context, price, currency))
                : l10n.subscribePriceSemester(money(context, price, currency)),
            style: text.titleMedium,
          ),
          const SizedBox(height: BusinSpace.x4),
        ],
        if (monthly && months.isNotEmpty) ...[
          Text(l10n.subscribeMonthLabel, style: text.labelLarge),
          const SizedBox(height: BusinSpace.x2),
          BusinSegmented<DateTime?>(
            groupLabel: l10n.subscribeMonthLabel,
            selected: month,
            segments: [for (final m in months) BusinSegment(value: m, label: monthName(context, m))],
            onChanged: _busy ? (_) {} : (m) => setState(() => _month = m),
          ),
          const SizedBox(height: BusinSpace.x4),
        ],
        if (offers && price != null) ...[
          Text(l10n.subscribePaymentLabel, style: text.labelLarge),
          const SizedBox(height: BusinSpace.x2),
          BusinSegmented<PaymentMode?>(
            groupLabel: l10n.subscribePaymentLabel,
            selected: _mode,
            segments: [
              BusinSegment(value: PaymentMode.full, label: l10n.paymentFull),
              BusinSegment(value: PaymentMode.installments, label: l10n.paymentInstallments),
            ],
            onChanged: _busy
                ? (_) {}
                : (mode) {
                    if (mode != null) setState(() => _mode = mode);
                  },
          ),
          const SizedBox(height: BusinSpace.x2),
          Text(
            _mode == PaymentMode.installments
                ? l10n.subscribeInstallmentsNote(_schedule(context, plan!, price, currency, _today(school!)))
                : l10n.subscribeFullNote(money(context, price, currency)),
            style: text.bodySmall?.copyWith(color: palette.muted),
          ),
          const SizedBox(height: BusinSpace.x4),
        ],
        if (tooLate && price != null) ...[
          Notice(tone: StatusTone.info, child: Text(l10n.subscribeInstallmentsTooLate(plan.minDays))),
          const SizedBox(height: BusinSpace.x4),
        ],
        StaggeredIn(
          child: FieldTile(
            label: l10n.subscribeStopLabel,
            icon: HugeIcons.strokeRoundedFlag02,
            value: _stop?.name,
            placeholder: l10n.subscribeStopHint,
            onTap: stops.hasValue && !_busy ? () => _chooseStop(stops.requireValue) : null,
          ),
        ),
        if (stops.hasError) ...[
          const SizedBox(height: BusinSpace.x2),
          Notice(
            tone: StatusTone.bad,
            child: Row(
              children: [
                Expanded(child: Text(l10n.errorGeneric)),
                TextButton(onPressed: () => ref.invalidate(stopsProvider), child: Text(l10n.actionRetry)),
              ],
            ),
          ),
        ],
        const SizedBox(height: BusinSpace.x4),
        if (offersMobile) ...[
          Text(l10n.payMethodLabel, style: text.labelLarge),
          const SizedBox(height: BusinSpace.x2),
          BusinSegmented<PaymentMethod?>(
            groupLabel: l10n.payMethodLabel,
            selected: method,
            segments: [
              BusinSegment(value: PaymentMethod.mobileMoney, label: l10n.payMethodMobileMoney),
              BusinSegment(value: PaymentMethod.receipt, label: l10n.payMethodReceipt),
            ],
            onChanged: _busy
                ? (_) {}
                : (m) {
                    if (m != null) setState(() => _methodChoice = m);
                  },
          ),
          if (mobile) ...[
            const SizedBox(height: BusinSpace.x2),
            Text(l10n.payMethodMobileMoneyNote, style: text.bodySmall?.copyWith(color: palette.muted)),
          ],
          const SizedBox(height: BusinSpace.x4),
        ],
        if (!mobile)
          StaggeredIn(
            index: 1,
            child: FieldTile(
              label: l10n.subscribeProofLabel,
              icon: HugeIcons.strokeRoundedReceiptText,
              value: _proof == null ? null : l10n.proofAdded,
              placeholder: l10n.subscribeProofHint,
              onTap: _busy ? null : _chooseProof,
              preview: _proof == null
                  ? null
                  : Image.memory(_proof!.bytes, height: 180, fit: BoxFit.cover, semanticLabel: l10n.subscribeProofLabel),
            ),
          ),
        if (!mobile) ...[
          const SizedBox(height: BusinSpace.x3),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.only(top: 2),
                child: HugeIcon(icon: HugeIcons.strokeRoundedShield01, size: 16, color: palette.muted),
              ),
              const SizedBox(width: BusinSpace.x2),
              Expanded(
                child: Text(l10n.subscribeProofPrivacy, style: text.bodySmall?.copyWith(color: palette.muted)),
              ),
            ],
          ),
        ],
        if (_error != null) ...[const SizedBox(height: BusinSpace.x4), Notice(tone: StatusTone.bad, child: Text(_error!))],
        const SizedBox(height: BusinSpace.x6),
        BusinButton(
          label: mobile ? l10n.payNow : l10n.subscribeSubmit,
          onPressed: ready && !widget.offline ? _submit : null,
          loading: _busy,
          expand: true,
        ),
        if (widget.offline) ...[
          const SizedBox(height: BusinSpace.x2),
          Text(
            l10n.offlineNeedsConnection,
            style: Theme.of(context).textTheme.bodySmall?.copyWith(color: BusinPalette.of(context).muted),
            textAlign: TextAlign.center,
          ),
        ],
      ],
    );
  }
}
