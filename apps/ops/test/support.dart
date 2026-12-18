import 'dart:async';

import 'package:busin_app/busin_app.dart';
import 'package:busin_core/busin_core.dart';
import 'dart:typed_data';

import 'package:busin_ops/src/drive/driver_mode.dart';
import 'package:busin_ops/src/keys/roster.dart';
import 'package:busin_ops/src/offline/ops_snapshot.dart';
import 'package:busin_ops/src/providers.dart';
import 'package:busin_ops/src/queue/scan_queue.dart';
import 'package:busin_ops/src/scan/scan_providers.dart';
import 'package:busin_ops/src/scan/scanner_screen.dart';
import 'package:busin_ops/src/scan/scan_sound.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/misc.dart' show Override;

const schoolId = 's1';

Profile staff({String id = 'u1', UserRole role = UserRole.staff, AccountStatus status = AccountStatus.verified}) => Profile(
      id: id,
      schoolId: schoolId,
      email: '$id@school.edu',
      fullName: 'Sam Staff',
      role: role,
      status: status,
      createdAt: DateTime.utc(2026, 9, 1),
      updatedAt: DateTime.utc(2026, 9, 1),
    );

/// 07:00 at the school (Africa/Douala, UTC+1) on 12 November 2026.
final morning = DateTime.utc(2026, 11, 12, 6);

Trip trip(String id, {String bus = 'b1', String? driver, String? assistant, TripStatus status = TripStatus.scheduled, DateTime? at, String? startedBy}) => Trip(
      id: id,
      schoolId: schoolId,
      busId: bus,
      direction: TripDirection.inbound,
      status: status,
      scheduledStart: at ?? morning.add(const Duration(minutes: 30)),
      driverId: driver,
      assistantId: assistant,
      startedBy: startedBy,
    );

class FakeAuth implements AuthService {
  FakeAuth({this.signedInAs});

  String? signedInAs;
  final _changes = StreamController<String?>.broadcast();
  int signOuts = 0;

  @override
  String? get currentUserId => signedInAs;

  @override
  Stream<String?> get userIdChanges async* {
    yield signedInAs;
    yield* _changes.stream;
  }

  @override
  Future<void> signInWithGoogle() async {}

  @override
  Future<void> signOut() async {
    signOuts++;
    signedInAs = null;
    _changes.add(null);
  }
}

class FakeProfiles implements ProfileRepository {
  FakeProfiles(this.byId);
  final Map<String, Profile> byId;

  /// A change the server reports (an administrator suspending the account, changing the role).
  final StreamController<Profile> changes = StreamController<Profile>.broadcast();
  int reads = 0;

  /// When set, the profile is not given until this completes (a slow or unreachable backend).
  Completer<void>? hold;

  /// The backend cannot be reached.
  bool offline = false;

  @override
  Future<Profile> getProfile(String userId) async {
    reads++;
    if (hold != null) await hold!.future;
    if (offline) throw const Offline('test');
    return byId[userId] ?? (throw const NotFound('profile'));
  }

  @override
  Future<void> setPaymentPreference(PaymentMode? preference) => throw UnimplementedError('staff have no payment preference');

  @override
  Future<void> setGender(String userId, Gender? gender) async {}

  @override
  Stream<Profile> watchProfile(String userId) => Stream.multi((controller) {
        // As the real stream: the profile as it is now first, then the changes.
        final now = byId[userId];
        if (now != null) controller.add(now);
        final sub = changes.stream.listen(controller.add);
        controller.onCancel = sub.cancel;
      });

  @override
  dynamic noSuchMethod(Invocation invocation) => throw UnimplementedError();
}

class FakeSchools implements SchoolRepository {
  bool offline = false;

  @override
  Future<School> getSchool(String id) async => offline ? throw const Offline('test') : const School(id: schoolId, name: 'Test School', timezone: 'Africa/Douala', isActive: true);
}

/// Staff access requests (ADR 0026): the schools offered, the request as the server keeps it, and what was asked.
class FakeStaffAccess implements StaffAccessRepository {
  FakeStaffAccess({this.request, this.requestsLeft, List<OpenSchool>? schools})
      : schools = schools ?? const [OpenSchool(id: schoolId, name: 'Test School', city: 'Yaounde')];

  JoinRequest? request;

  /// Requests the account may still send (issue #543), or null to leave the count out as before. A new request uses
  /// one; changing a waiting request or withdrawing it does not.
  int? requestsLeft;
  final List<OpenSchool> schools;
  final List<String?> asked = [];
  Object? error;

  @override
  Future<List<OpenSchool>> listSchools() async => schools;

  @override
  Future<JoinRequest?> myRequest() async => request;

  @override
  Future<void> requestStaffAccess(String? id) async {
    if (error != null) throw error!;
    asked.add(id);
    if (id != null && !(request?.isWaiting ?? false) && requestsLeft != null) requestsLeft = requestsLeft! - 1;
    request = id == null
        ? (requestsLeft == null ? null : JoinRequest(requestsLeft: requestsLeft))
        : JoinRequest(schoolId: id, schoolName: schools.firstWhere((s) => s.id == id).name, requestedAt: DateTime.utc(2026, 11, 15), requestsLeft: requestsLeft);
  }
}

class FakeTrips implements TripsRepository {
  FakeTrips(this.trips);

  /// Trips that become news for the crew, as the live feed delivers them.
  final crewNews = StreamController<String>.broadcast();
  int crewListeners = 0;

  @override
  Stream<String> watchCrewNews(String staffId) {
    crewListeners++;
    return crewNews.stream;
  }

  final List<Trip> trips;
  final List<String> started = [];
  final List<String> ended = [];
  Object? startError;
  List<ManifestEntry> boarded = const [];

  /// What the sheet that starts a trip nobody scheduled offers, and what it was asked to start.
  FieldTripOptions fieldOptions = const FieldTripOptions(
    allowed: true,
    buses: [FieldTripBus(id: 'b1', plate: 'B1'), FieldTripBus(id: 'b2', plate: 'B2', name: 'Express')],
    staff: [StaffOption(id: 'u2', name: 'Dina Driver')],
  );
  final List<({String busId, TripDirection direction, CrewRole role, String? otherId})> fieldStarts = [];
  Object? fieldError;

  /// The backend cannot be reached.
  bool offline = false;

  @override
  Future<List<Trip>> listBetween({required DateTime from, required DateTime to}) async => offline
      ? throw const Offline('test')
      : trips.where((t) => !t.scheduledStart.isBefore(from) && t.scheduledStart.isBefore(to)).toList();

  /// The signed-in staff member's past trips and weekly stats, as the server would give them.
  List<TripHistoryEntry> history = const [];
  List<WeekStats> stats = const [];
  final List<DateTime> historyAsked = [];

  @override
  Future<List<Trip>> listForCrew(String staffId, {required DateTime from, required DateTime to}) async => offline
      ? throw const Offline('test')
      : trips.where((t) => t.isCrew(staffId) && !t.scheduledStart.isBefore(from) && t.scheduledStart.isBefore(to)).toList();

  @override
  Future<List<TripHistoryEntry>> myHistory({required DateTime before, int limit = 20}) async {
    if (offline) throw const Offline('test');
    historyAsked.add(before);
    return history.where((e) => e.scheduledStart.isBefore(before)).take(limit).toList();
  }

  @override
  Future<List<WeekStats>> myStats({int weeks = 12}) async => offline ? throw const Offline('test') : stats;

  @override
  Future<Trip> getTrip(String tripId) async => offline ? throw const Offline('test') : trips.firstWhere((t) => t.id == tripId);

  @override
  Future<void> start(String tripId) async {
    if (startError != null) throw startError!;
    started.add(tripId);
    final i = trips.indexWhere((t) => t.id == tripId);
    final t = trips[i];
    trips[i] = trip(t.id, bus: t.busId, driver: t.driverId, assistant: t.assistantId, status: TripStatus.active, at: t.scheduledStart, startedBy: 'u1');
  }

  @override
  Future<FieldTripOptions> fieldTripOptions() async => fieldOptions;

  @override
  Future<String> startFieldTrip({required String busId, required TripDirection direction, required CrewRole role, String? otherId}) async {
    if (fieldError != null) throw fieldError!;
    fieldStarts.add((busId: busId, direction: direction, role: role, otherId: otherId));
    final id = 'field${fieldStarts.length}';
    trips.add(Trip(
      id: id,
      schoolId: 's1',
      busId: busId,
      direction: direction,
      status: TripStatus.active,
      scheduledStart: DateTime.now().toUtc(),
      startedAt: DateTime.now().toUtc(),
      driverId: role == CrewRole.driver ? 'u1' : otherId,
      assistantId: role == CrewRole.assistant ? 'u1' : otherId,
      startedBy: 'u1',
      origin: 'field',
      createdBy: 'u1',
    ));
    return id;
  }

  @override
  Future<void> end(String tripId) async {
    ended.add(tripId);
    final i = trips.indexWhere((t) => t.id == tripId);
    final t = trips[i];
    trips[i] = trip(t.id, bus: t.busId, driver: t.driverId, assistant: t.assistantId, status: TripStatus.completed, at: t.scheduledStart, startedBy: t.startedBy);
  }

  @override
  Future<List<ManifestEntry>> manifest(String tripId) async => boarded;

  @override
  dynamic noSuchMethod(Invocation invocation) => throw UnimplementedError();
}

class FakeBuses implements BusesRepository {
  bool offline = false;

  @override
  Future<List<Bus>> listByIds(List<String> busIds) async => offline ? throw const Offline('test') : [
        for (final id in busIds) Bus(id: id, schoolId: schoolId, plate: 'LT-$id', name: 'Bus ${id.toUpperCase()}', capacity: 50, inService: true),
      ];
}

/// A student's secret, made from a seed.
Uint8List secretOf(int seed) => Uint8List.fromList(List<int>.generate(32, (i) => (i + seed) % 256));

DateTime doualaDate(DateTime instant) {
  final local = instant.toUtc().add(const Duration(hours: 1));
  return DateTime(local.year, local.month, local.day);
}

/// The code a student shows at [at].
String codeOf(String studentId, int seed, {DateTime? at}) =>
    QrCodeGenerator.generate(secret: secretOf(seed), studentId: studentId, now: at ?? morning, schoolDate: doualaDate);

RiderKey riderKey(String studentId, int seed, String name) => RiderKey(
      studentId: studentId,
      dayKey: QrCodeGenerator.dayKey(secret: secretOf(seed), date: DateTime(2026, 11, 12)),
      fullName: name,
      matricule: 'M$seed',
      day: DateTime.utc(2026, 11, 12),
    );

class FakeQr implements QrRepository {
  FakeQr(this.riders);
  List<RiderKey> riders;
  Object? error;
  int downloads = 0;

  @override
  Future<List<RiderKey>> staffDayKeys() async {
    downloads++;
    if (error != null) throw error!;
    return riders;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => throw UnimplementedError();
}

class FakeRosterStore implements RosterStore {
  final Map<String, Roster> saved = {};
  int clears = 0;

  @override
  Future<Roster?> load(String userId) async => saved[userId];

  @override
  Future<void> save(String userId, Roster roster) async => saved[userId] = roster;

  @override
  Future<void> clear() async {
    clears++;
    saved.clear();
  }
}

class FakeScans implements ScansRepository {
  ScanOutcome answer = const ScanRefused(ScanFailure.noActiveSubscription);
  Object? error;
  final List<({String code, DateTime? at, String? clientId, String? stopId})> sent = [];

  @override
  Future<ScanOutcome> recordScan({
    required String tripId,
    required String code,
    String? stopId,
    GeoPoint? location,
    double? accuracyMeters,
    DateTime? scannedAt,
    String? clientId,
  }) async {
    if (error != null) throw error!;
    sent.add((code: code, at: scannedAt, clientId: clientId, stopId: stopId));
    return answer;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => throw UnimplementedError();
}

class FakeStops implements StopsRepository {
  @override
  Future<List<Stop>> listActiveStops() async => [Stop(id: 'stop1', schoolId: schoolId, name: 'Poste Centrale', location: GeoPoint(3.82, 11.477), active: true)];

  @override
  dynamic noSuchMethod(Invocation invocation) => throw UnimplementedError();
}

class FakeLive implements LivePositionsRepository {
  final List<GeoPoint> sent = [];
  Object? error;

  /// What the server does with a fix: kept, or set aside because another phone leads.
  bool keep = true;

  /// Who leads right now, as `trip_position_holder` answers.
  PositionHolder? holder;

  @override
  Future<bool> publish({required String tripId, required GeoPoint position, double? speedMps, double? headingDeg, double? accuracyM}) async {
    if (error != null) throw error!;
    sent.add(position);
    return keep;
  }

  @override
  Future<PositionHolder?> positionHolder(String tripId) async => holder;

  @override
  dynamic noSuchMethod(Invocation invocation) => throw UnimplementedError();

  @override
  Future<RouteLine?> schoolRoute() async => null;

  @override
  Future<List<GeoPoint>> tripTrail(String tripId) async => const [];

  @override
  Future<List<TripEvent>> tripUpdates(String tripId) async => const [];
}

class FakePositions implements LocationFeed {
  @override
  Future<bool> hasPermission() async => true;

  @override
  Future<bool> requestPermission() async => true;

  @override
  Stream<Fix> watch() => Stream.value((point: GeoPoint(3.8201, 11.4771), accuracy: 8.0, speed: null, heading: null));

  /// What driving mode reads; tests add readings to it.
  final driving = StreamController<Fix>.broadcast();
  String? notification;

  @override
  Stream<Fix> watchDriving({required String title, required String text}) {
    notification = '$title / $text';
    return driving.stream;
  }
}

/// Records the scan sounds instead of playing them.
class FakeSoundPlayer implements ScanSoundPlayer {
  final played = <ScanSound>[];
  var preloads = 0;

  @override
  Future<void> preload() async => preloads++;

  @override
  Future<void> play(ScanSound sound) async => played.add(sound);

  @override
  Future<void> dispose() async {}
}

/// The stand-in camera: tests call [feed] with what it "reads".
late void Function(String code) feed;

Widget fakeCamera(BuildContext context, void Function(String code) onCode) {
  feed = onCode;
  return const SizedBox.expand();
}

List<Override> overridesFor({
  required FakeAuth auth,
  required Map<String, Profile> profiles,
  required FakeTrips trips,
  FakeQr? qr,
  FakeRosterStore? rosters,
  ScanQueue? queue,
  FakeScans? scans,
  FakePositions? positions,
  FakeLive? live,
  FakeProfiles? profileRepository,
  FakeSchools? schools,
  FakeBuses? buses,
  FakeStaffAccess? staffAccess,
  OpsSnapshotStore? snapshots,
  FakeSoundPlayer? sounds,
  Duration? gateTimeout = const Duration(seconds: 15),
  bool online = true,
  /// The network as the system reports it, when a test changes it while the app is open (else [online], fixed).
  Stream<bool>? connectivity,
}) =>
    [
      livePositionsRepositoryProvider.overrideWithValue(live ?? FakeLive()),
      qrRepositoryProvider.overrideWithValue(qr ?? FakeQr(const [])),
      rosterStoreProvider.overrideWithValue(rosters ?? FakeRosterStore()),
      scanQueueProvider.overrideWithValue(queue ?? MemoryScanQueue()),
      scansRepositoryProvider.overrideWithValue(scans ?? FakeScans()),
      stopsRepositoryProvider.overrideWithValue(FakeStops()),
      locationFeedProvider.overrideWithValue(positions ?? FakePositions()),
      scannerViewProvider.overrideWithValue(fakeCamera),
      scanSoundPlayerProvider.overrideWithValue(sounds ?? FakeSoundPlayer()),
      connectivityProvider.overrideWith((ref) => connectivity ?? Stream.value(online)),
      authServiceProvider.overrideWithValue(auth),
      introEnabledProvider.overrideWithValue(false),
      appConfigProvider.overrideWithValue(const AppConfig(supabaseUrl: 'http://127.0.0.1:54321', publishableKey: 'test', googleServerClientId: 'test', environment: 'test')),
      profileRepositoryProvider.overrideWithValue(profileRepository ?? FakeProfiles(profiles)),
      accountDeletionRepositoryProvider.overrideWithValue(FakeAccountDeletion()),
      schoolRepositoryProvider.overrideWithValue(schools ?? FakeSchools()),
      staffAccessRepositoryProvider.overrideWithValue(staffAccess ?? FakeStaffAccess()),
      opsSnapshotStoreProvider.overrideWithValue(snapshots ?? MemoryOpsSnapshotStore()),
      gateTimeoutProvider.overrideWithValue(gateTimeout),
      tripsRepositoryProvider.overrideWithValue(trips),
      busesRepositoryProvider.overrideWithValue(buses ?? FakeBuses()),
      nowProvider.overrideWithValue(() => morning),
    ];

/// Deleting one's own account (ADR 0028): nothing scheduled, and asking or cancelling is remembered.
class FakeAccountDeletion implements AccountDeletionRepository {
  FakeAccountDeletion({this.scheduled});

  ScheduledDeletion? scheduled;

  @override
  Future<ScheduledDeletion?> mine() async => scheduled;

  @override
  Future<DateTime> request() async {
    scheduled = ScheduledDeletion(dueAt: DateTime.now().toUtc().add(const Duration(days: 7)), byPlatform: false);
    return scheduled!.dueAt;
  }

  @override
  Future<void> cancel() async => scheduled = null;
}
