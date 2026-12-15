import 'package:busin_core/busin_core.dart';
import 'package:busin_student/src/bus/bus_history.dart';
import 'package:busin_student/src/bus/bus_updates.dart';
import 'package:flutter_test/flutter_test.dart';

final t0 = DateTime.utc(2026, 12, 15, 7);
DateTime min(int n) => t0.add(Duration(minutes: n));
BusUpdate mine(BusUpdateKind kind, int at, {String? stop, int seq = 1}) => BusUpdate(kind, at: min(at), seq: seq, stopName: stop);
final home = Stop(id: 's1', schoolId: 'x', name: 'Home', location: GeoPoint(3.8, 11.5), active: true);

List<(BusUpdateKind, String?, int)> look(List<BusUpdate> all) => [for (final u in all) (u.kind, u.stopName, u.at.difference(t0).inMinutes)];

void main() {
  test('what happened while the app was closed is listed, newest first, once, at the server\'s time', () {
    final merged = mergeUpdates(
      events: [
        TripEvent(TripEventKind.started, at: t0),
        TripEvent(TripEventKind.atStop, at: min(5), stopId: 's2', stopName: 'Market'),
        TripEvent(TripEventKind.leftStop, at: min(6), stopId: 's2', stopName: 'Market'),
      ],
      local: [mine(BusUpdateKind.stopped, 8), mine(BusUpdateKind.atStop, 7, stop: 'Market'), mine(BusUpdateKind.following, 7)],
    );
    expect(look(merged), [
      (BusUpdateKind.stopped, null, 8),
      (BusUpdateKind.leftStop, 'Market', 6),
      (BusUpdateKind.atStop, 'Market', 5),
      (BusUpdateKind.tripStarted, null, 0),
    ]);
  });

  test('leaving my own stop reads as passed, and driving away from it is not coming near', () {
    final merged = mergeUpdates(
      events: [TripEvent(TripEventKind.leftStop, at: min(6), stopId: 's1', stopName: 'Home')],
      local: [mine(BusUpdateKind.passedMyStop, 7, stop: 'Home'), mine(BusUpdateKind.nearMyStop, 7, stop: 'Home'), mine(BusUpdateKind.nearMyStop, 3, stop: 'Home')],
      myStop: home,
    );
    expect(look(merged), [(BusUpdateKind.passedMyStop, 'Home', 6), (BusUpdateKind.nearMyStop, 'Home', 3)]);
  });

  test('without the server, the phone\'s own updates show, each "once per trip" one once', () {
    final merged = mergeUpdates(events: const [], local: [mine(BusUpdateKind.following, 4), mine(BusUpdateKind.moving, 2), mine(BusUpdateKind.following, 1)]);
    expect(look(merged), [(BusUpdateKind.moving, null, 2), (BusUpdateKind.following, null, 1)]);
  });

  test('a long trip keeps at most the newest 60', () {
    final merged = mergeUpdates(events: const [], local: [for (var i = 0; i < 80; i++) mine(BusUpdateKind.moving, i)]);
    expect(merged, hasLength(60));
    expect(merged.first.at, min(79));
  });

  test('saved updates come back for their owner only, and damaged text is ignored', () {
    final text = encodeUpdates('u1', {
      't1': [BusUpdate(BusUpdateKind.stopped, at: min(3), seq: 4, since: min(1)), BusUpdate(BusUpdateKind.nearMyStop, at: min(2), seq: 3, stopName: 'Home', minutes: 2)],
    });
    final back = decodeUpdates(text, 'u1')['t1']!;
    expect(back.map((u) => (u.kind, u.at, u.seq, u.stopName, u.since, u.minutes)), [
      (BusUpdateKind.stopped, min(3), 4, null, min(1), null),
      (BusUpdateKind.nearMyStop, min(2), 3, 'Home', null, 2),
    ]);
    expect(decodeUpdates(text, 'u2'), isEmpty);
    expect(decodeUpdates('{oops', 'u1'), isEmpty);
    expect(decodeUpdates(null, 'u1'), isEmpty);
  });
}
