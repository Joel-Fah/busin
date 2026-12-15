import 'dart:async';

import 'package:busin_app/busin_app.dart';
import 'package:busin_core/busin_core.dart';
import 'package:busin_ui/busin_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../keys/roster.dart';
import '../providers.dart';
import '../queue/scan_queue.dart';
import '../scan/scan_providers.dart';
import 'trip_providers.dart';

/// A student on board a trip.
class OnBoard {
  const OnBoard({required this.studentId, required this.name, required this.scannedAt, this.avatarUrl, this.matricule, this.stopId, this.waiting = false});

  final String studentId;
  final String name;
  final DateTime scannedAt;
  final String? avatarUrl;
  final String? matricule;

  /// The student's own stop (from today's list), not where they were scanned.
  final String? stopId;

  /// Let on by this phone, not sent yet.
  final bool waiting;
}

/// Who is on board: what the server has, plus what this phone let on and the server does not show yet. One row per
/// student, the last to board first. Names and stops come from today's list, so it works without a connection.
List<OnBoard> onBoardOf({required List<ManifestEntry> manifest, required List<QueuedScan> mine, required Roster? roster}) {
  final byId = <String, OnBoard>{};
  for (final m in manifest) {
    byId.putIfAbsent(
      m.studentId,
      () => OnBoard(
        studentId: m.studentId,
        name: m.fullName,
        scannedAt: m.scannedAt,
        avatarUrl: m.avatarUrl,
        matricule: m.matricule,
        stopId: roster?.rider(m.studentId)?.stopId,
      ),
    );
  }
  for (final s in mine) {
    if (s.state == QueuedState.refused) continue;
    byId.putIfAbsent(s.studentId, () {
      final rider = roster?.rider(s.studentId);
      return OnBoard(
        studentId: s.studentId,
        name: rider?.fullName ?? s.studentId.substring(0, 8),
        scannedAt: s.scannedAt,
        avatarUrl: rider?.avatarUrl,
        matricule: rider?.matricule,
        stopId: rider?.stopId,
        waiting: s.state == QueuedState.pending,
      );
    });
  }
  return byId.values.toList()..sort((a, b) => b.scannedAt.compareTo(a.scannedAt));
}

/// The students on board [tripId], and whether the list may miss the other crew member's scans (the server could not
/// be read).
final onBoardProvider = Provider.autoDispose.family<({List<OnBoard> students, bool partial}), String>((ref, tripId) {
  final manifest = ref.watch(manifestProvider(tripId));
  return (
    students: onBoardOf(
      manifest: manifest.value ?? const [],
      mine: ref.watch(tripScansProvider(tripId)).value ?? const [],
      roster: ref.watch(rosterProvider).value,
    ),
    partial: manifest.hasError || ref.watch(connectivityProvider).value == false,
  );
});

/// How often the list is read again while it shows, for what the other crew member scans.
const onBoardRefresh = Duration(seconds: 20);

/// The list itself: photo, name, matricule and stop, and the time of each boarding. [live] reads it again every
/// [onBoardRefresh] while it is on screen (a running trip).
class OnBoardList extends ConsumerStatefulWidget {
  const OnBoardList({super.key, required this.tripId, this.live = true});

  final String tripId;
  final bool live;

  @override
  ConsumerState<OnBoardList> createState() => _OnBoardListState();
}

class _OnBoardListState extends ConsumerState<OnBoardList> {
  late final Timer _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(onBoardRefresh, (_) {
      if (!mounted || !widget.live || !TickerMode.valuesOf(context).enabled) return;
      ref.invalidate(tripScansProvider(widget.tripId));
      if (ref.read(connectivityProvider).value != false) ref.invalidate(manifestProvider(widget.tripId));
    });
  }

  @override
  void dispose() {
    _timer.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = BusinL10n.of(context);
    final p = BusinPalette.of(context);
    final text = Theme.of(context).textTheme;
    final (:students, :partial) = ref.watch(onBoardProvider(widget.tripId));
    final stops = {for (final s in ref.watch(stopsProvider).value ?? const <Stop>[]) s.id: s.name};
    final zone = ref.watch(schoolProvider).value?.timezone ?? 'UTC';
    String time(DateTime at) =>
        MaterialLocalizations.of(context).formatTimeOfDay(TimeOfDay.fromDateTime(const SchoolClock().wallClock(zone, at)));

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (partial) ...[
          Notice(child: Text(l10n.opsOnBoardPartial)),
          const SizedBox(height: BusinSpace.x2),
        ],
        if (students.isEmpty) Text(l10n.opsOnBoardEmpty, style: text.bodyMedium?.copyWith(color: p.muted)),
        for (final s in students)
          MergeSemantics(
            key: ValueKey(s.studentId),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: BusinSpace.x2),
              child: Row(
                children: [
                  UserAvatar(name: s.name, imageUrl: s.avatarUrl, size: 40),
                  const SizedBox(width: BusinSpace.x3),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(s.name, style: text.titleSmall),
                        if ([s.matricule, stops[s.stopId]].any((v) => v != null && v.isNotEmpty))
                          Text(
                            [s.matricule, stops[s.stopId]].where((v) => v != null && v.isNotEmpty).join(' · '),
                            style: text.bodySmall?.copyWith(color: p.muted),
                          ),
                        if (s.waiting) Text(l10n.opsOnBoardWaiting, style: text.bodySmall?.copyWith(color: p.warn, fontWeight: FontWeight.w600)),
                      ],
                    ),
                  ),
                  const SizedBox(width: BusinSpace.x2),
                  Text(time(s.scannedAt), style: text.bodySmall?.copyWith(color: p.muted)),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

/// The list over the scanner, which keeps reading codes behind it.
Future<void> showOnBoardSheet(BuildContext context, String tripId) => showBusinSheet<void>(
      context,
      isScrollControlled: true,
      builder: (context) => ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.6),
        child: SingleChildScrollView(
          padding: EdgeInsets.all(BusinSheetFrame.contentInset),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(BusinL10n.of(context).opsOnBoardTitle, style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: BusinSpace.x3),
              OnBoardList(tripId: tripId),
            ],
          ),
        ),
      ),
    );
