import 'dart:convert';

import 'package:busin_core/busin_core.dart';

import 'bus_updates.dart';

/// Enough for a whole trip's stops to stay listed, each reached and left.
const keptUpdates = 60;

/// Said once per trip: the first time counts. (The detector starts afresh when the app is opened again.)
const _once = {BusUpdateKind.following, BusUpdateKind.nearMyStop, BusUpdateKind.passedMyStop};

/// What the server noticed, as updates. Leaving the student's own stop reads as having passed it.
BusUpdate _fromEvent(TripEvent e, Stop? myStop) => BusUpdate(
      switch (e.kind) {
        TripEventKind.started => BusUpdateKind.tripStarted,
        TripEventKind.leftCampus => BusUpdateKind.leftCampus,
        TripEventKind.atCampus => BusUpdateKind.atCampus,
        TripEventKind.atStop => BusUpdateKind.atStop,
        TripEventKind.leftStop => myStop != null && e.stopId == myStop.id ? BusUpdateKind.passedMyStop : BusUpdateKind.leftStop,
      },
      at: e.at,
      seq: 0,
      stopName: e.stopName,
    );

/// One trip's updates, newest first: what the server noticed ([events], also while the app was closed) and what this
/// phone did ([local]). The same thing at the same stop shows once, with the server's time.
List<BusUpdate> mergeUpdates({required List<TripEvent> events, required List<BusUpdate> local, Stop? myStop}) {
  final server = [for (final e in events) _fromEvent(e, myStop)];
  final known = {for (final u in server) (u.kind, u.stopName)};
  final passedAt = server.where((u) => u.kind == BusUpdateKind.passedMyStop).firstOrNull?.at;
  final said = <BusUpdateKind>{};
  final mine = [...local]..sort((a, b) => a.at.compareTo(b.at));
  final merged = [
    ...server,
    for (final u in mine)
      if (!known.contains((u.kind, u.stopName)) &&
          // "Following" only fills an empty list.
          !(u.kind == BusUpdateKind.following && server.isNotEmpty) &&
          // Driving away from the stop is not coming near it.
          !(u.kind == BusUpdateKind.nearMyStop && ((passedAt != null && u.at.isAfter(passedAt)) || said.contains(BusUpdateKind.passedMyStop))) &&
          (!_once.contains(u.kind) || said.add(u.kind)))
        u,
  ];
  // Newest first; at the same moment, the one noticed last.
  merged.sort((a, b) => b.at.compareTo(a.at) != 0 ? b.at.compareTo(a.at) : b.seq.compareTo(a.seq));
  return merged.take(keptUpdates).toList(growable: false);
}

/// The phone's own updates as saved text, with whose they are.
String encodeUpdates(String userId, Map<String, List<BusUpdate>> trips) => jsonEncode({
      'user': userId,
      'trips': {
        for (final MapEntry(:key, :value) in trips.entries)
          key: [
            for (final u in value)
              {
                'kind': u.kind.name,
                'at': u.at.toUtc().toIso8601String(),
                'seq': u.seq,
                'stop': ?u.stopName,
                'since': ?u.since?.toUtc().toIso8601String(),
                'minutes': ?u.minutes,
              },
          ],
      },
    });

/// Reads [encodeUpdates] back. Nothing for another person's, or for text this version cannot read.
Map<String, List<BusUpdate>> decodeUpdates(String? saved, String userId) {
  if (saved == null) return const {};
  try {
    final json = jsonDecode(saved) as Map<String, dynamic>;
    if (json['user'] != userId) return const {};
    final kinds = BusUpdateKind.values.asNameMap();
    return {
      for (final MapEntry(:key, :value) in (json['trips'] as Map<String, dynamic>).entries)
        key: [
          for (final u in (value as List).cast<Map<String, dynamic>>())
            if (kinds[u['kind']] case final kind?)
              BusUpdate(
                kind,
                at: DateTime.parse(u['at'] as String),
                seq: u['seq'] as int,
                stopName: u['stop'] as String?,
                since: u['since'] == null ? null : DateTime.parse(u['since'] as String),
                minutes: u['minutes'] as int?,
              ),
        ],
    };
  } on Object {
    return const {};
  }
}
