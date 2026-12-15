import '../json.dart';
import '../value_object.dart';

/// What the server noticed on a running trip.
enum TripEventKind {
  started('started'),
  leftCampus('left_campus'),
  atCampus('at_campus'),
  atStop('at_stop'),
  leftStop('left_stop');

  const TripEventKind(this.wire);
  final String wire;
}

/// One thing that happened on a trip (`trip_updates()`): its start, a stop reached or left, the campus left or reached.
class TripEvent extends ValueObject {
  const TripEvent(this.kind, {required this.at, this.stopId, this.stopName});

  /// Reads a row, or null for a kind this version does not know.
  static TripEvent? fromRow(Map<String, dynamic> row) {
    final wire = reqString(row, 'kind');
    for (final kind in TripEventKind.values) {
      if (kind.wire == wire) {
        return TripEvent(kind, at: reqTimestamp(row, 'at'), stopId: optString(row, 'stop_id'), stopName: optString(row, 'stop_name'));
      }
    }
    return null;
  }

  final TripEventKind kind;
  final DateTime at;
  final String? stopId;
  final String? stopName;

  @override
  List<Object?> get props => [kind, at, stopId, stopName];
}
