// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'busin_l10n.dart';

// ignore_for_file: type=lint

/// The translations for French (`fr`).
class BusinL10nFr extends BusinL10n {
  BusinL10nFr([String locale = 'fr']) : super(locale);

  @override
  String get actionRetry => 'Réessayer';

  @override
  String get actionCancel => 'Annuler';

  @override
  String get actionSave => 'Enregistrer';

  @override
  String get actionClose => 'Fermer';

  @override
  String get actionConfirm => 'Confirmer';

  @override
  String get actionBack => 'Retour';

  @override
  String get actionContinue => 'Continuer';

  @override
  String get actionSignOut => 'Se déconnecter';

  @override
  String get stateLoading => 'Chargement...';

  @override
  String get stateEmpty => 'Rien ici pour l\'instant';

  @override
  String get errorGeneric => 'Une erreur s\'est produite. Réessayez.';

  @override
  String get errorOffline =>
      'Pas de connexion. Vérifiez votre réseau et réessayez.';

  @override
  String get errorNotAllowed => 'Vous n\'avez pas accès à ceci.';

  @override
  String get errorNotFound => 'Introuvable.';

  @override
  String get roleStudent => 'Étudiant';

  @override
  String get roleStaff => 'Personnel';

  @override
  String get roleAdmin => 'Administrateur';

  @override
  String get accountPending => 'En attente';

  @override
  String get accountVerified => 'Actif';

  @override
  String get accountSuspended => 'Suspendu';

  @override
  String get subscriptionPending => 'En attente';

  @override
  String get subscriptionApproved => 'Approuvé';

  @override
  String get subscriptionRejected => 'Refusé';

  @override
  String get subscriptionRevoked => 'Révoqué';

  @override
  String get subscriptionExpired => 'Expiré';

  @override
  String get tripScheduled => 'Planifié';

  @override
  String get tripActive => 'En cours';

  @override
  String get tripCompleted => 'Terminé';

  @override
  String get tripCancelled => 'Annulé';

  @override
  String get directionInbound => 'Vers l\'école';

  @override
  String get directionOutbound => 'Retour à la maison';

  @override
  String get semesterFall => 'Automne';

  @override
  String get semesterSpring => 'Printemps';

  @override
  String get semesterSummer => 'Été';

  @override
  String semesterLabel(String name, int year) {
    return '$name $year';
  }

  @override
  String avatarOf(String name) {
    return 'Photo de $name';
  }

  @override
  String setupWelcome(String name) {
    return 'Bienvenue, $name';
  }

  @override
  String get setupBody =>
      'Dites à votre école qui vous êtes pour que le conducteur puisse vous retrouver. Cela prend une minute.';

  @override
  String get setupSave => 'Enregistrer et continuer';

  @override
  String get setupNotYou => 'Ce n’est pas vous ? Se déconnecter';

  @override
  String get fieldFullName => 'Nom complet';

  @override
  String get fieldFullNameHint => 'Comme sur votre carte d’étudiant';

  @override
  String get fieldMatricule => 'Matricule';

  @override
  String get fieldGender => 'Genre (facultatif)';

  @override
  String get profileGender => 'Genre';

  @override
  String get genderMale => 'Homme';

  @override
  String get genderFemale => 'Femme';

  @override
  String get fieldGenderHint =>
      'Seuls vous et les administrateurs de votre école le voient. Touchez à nouveau votre choix pour l\'effacer.';

  @override
  String get fieldMatriculeHint => 'Par exemple ICT2026-0001';

  @override
  String get fieldPhone => 'Numéro de téléphone';

  @override
  String get fieldPhoneHint =>
      'Choisissez votre pays, puis saisissez votre numéro. Pas besoin de l’indicatif.';

  @override
  String get fieldDepartment => 'Département';

  @override
  String get fieldDepartmentHint => 'Choisissez votre département';

  @override
  String get fieldProgram => 'Programme';

  @override
  String get fieldProgramHint => 'Choisissez votre niveau d\'études';

  @override
  String get fieldFaculty => 'Faculté';

  @override
  String get fieldFacultyHint => 'Choisissez votre faculté';

  @override
  String get fieldDepartmentFirst => 'Choisissez d\'abord une faculté';

  @override
  String get choiceNone => 'Non renseigné';

  @override
  String get fieldTooShort => 'Cela semble trop court.';

  @override
  String get fieldTooLong => 'C’est trop long.';

  @override
  String get fieldInvalid =>
      'Vérifiez ce champ : il contient des caractères non acceptés.';

  @override
  String get profileTitle => 'Votre profil';

  @override
  String get profileOpen => 'Ouvrir votre profil';

  @override
  String get profileDetails => 'Vos informations';

  @override
  String get profileEdit => 'Modifier';

  @override
  String get profileNotSet => 'Non renseigné';

  @override
  String profileMemberSince(String date) {
    return 'Membre depuis le $date';
  }

  @override
  String get profileSaved => 'Informations enregistrées.';

  @override
  String get profileSignOut => 'Se déconnecter';

  @override
  String get profileSignOutTitle => 'Se déconnecter de BusIn ?';

  @override
  String get profileSignOutBody => 'Vous devrez vous reconnecter avec Google.';

  @override
  String get profileCredits => 'Illustrations 3D par Thiings (thiings.co)';

  @override
  String get fieldRequired => 'Ce champ est obligatoire.';

  @override
  String get loadingSlowTitle => 'Cela prend plus de temps que d’habitude';

  @override
  String get loadingSlowBody =>
      'Vérifiez votre connexion. BusIn continue d’essayer.';

  @override
  String get loadingLabel => 'Chargement';

  @override
  String get appName => 'BusIn';

  @override
  String get signInTitle => 'Montez à bord. BusIn s’occupe du reste.';

  @override
  String get signInSubtitle =>
      'Connectez-vous avec votre compte Google de l’école pour vous abonner, présenter votre code d’embarquement et suivre votre bus.';

  @override
  String get signInSchoolEmailTip =>
      'Astuce : si votre école vous a donné une adresse e-mail, connectez-vous avec elle plutôt qu’avec une adresse personnelle.';

  @override
  String get opsSignInNotAllowed =>
      'Ce compte Google n’est pas autorisé ici. Connectez-vous avec votre compte de l’école ou l’adresse que votre école a invitée.';

  @override
  String get navNew => 'nouveau';

  @override
  String get schoolDetailsHint => 'Affiche les informations de l’école';

  @override
  String get schoolAddress => 'Adresse';

  @override
  String get schoolEmail => 'E-mail';

  @override
  String get schoolPhone => 'Téléphone';

  @override
  String get schoolPhoneSecondary => 'Second téléphone';

  @override
  String get schoolWebsite => 'Site web';

  @override
  String get schoolNoDetails =>
      'L’école n’a pas encore ajouté ses informations.';

  @override
  String get schoolLinkFailed =>
      'Aucune application de ce téléphone ne peut ouvrir ceci.';

  @override
  String get opsStaffAsk => 'Demander l’accès du personnel';

  @override
  String get opsStaffChooseSchool => 'Pour quelle école travaillez-vous ?';

  @override
  String get opsStaffChooseHint =>
      'Ses administrateurs décident. Vous pouvez retirer la demande à tout moment.';

  @override
  String get opsStaffWithdraw => 'Retirer la demande';

  @override
  String get opsStaffAskAgain => 'Demander à nouveau';

  @override
  String get opsStaffSent => 'Demande envoyée';

  @override
  String get opsStaffTooSoon =>
      'Attendez quelques secondes avant de demander à nouveau.';

  @override
  String get opsStaffNoSchools =>
      'Aucune école ne peut être sollicitée pour le moment.';

  @override
  String opsStaffWaiting(String school) {
    return 'Votre demande est chez $school. Ses administrateurs vont l’examiner, et l’application s’ouvre dès qu’ils l’approuvent.';
  }

  @override
  String opsStaffDeclined(String school) {
    return '$school a refusé votre demande.';
  }

  @override
  String opsStaffDeclinedNote(String note) {
    return 'Leur note : $note';
  }

  @override
  String opsStaffAskSchool(String school) {
    return 'Demander l’accès du personnel à $school';
  }

  @override
  String get signInWithGoogle => 'Continuer avec Google';

  @override
  String get signInCancelled => 'La connexion a été annulée.';

  @override
  String get signInFailed => 'La connexion n’a pas fonctionné. Réessayez.';

  @override
  String get signInNotAllowed =>
      'Ce compte Google n’est pas autorisé ici. Utilisez votre compte de l’école.';

  @override
  String get blockedStaffTitle =>
      'Cette application est réservée aux étudiants';

  @override
  String get blockedStaffBody =>
      'Votre compte est un compte de personnel ou d’administrateur. Le personnel utilise l’application BusIn Ops et les administrateurs le portail d’administration.';

  @override
  String get blockedPendingTitle => 'Votre compte attend d’être approuvé';

  @override
  String get blockedPendingBody =>
      'Un administrateur de l’école doit vérifier votre compte avant que vous puissiez utiliser BusIn.';

  @override
  String get blockedSuspendedTitle => 'Votre compte est suspendu';

  @override
  String get blockedSuspendedBody =>
      'Contactez le service transport de votre école pour en connaître la raison.';

  @override
  String get navSubscription => 'Abonnement';

  @override
  String get navQr => 'Code d’embarquement';

  @override
  String get navHistory => 'Historique';

  @override
  String get navProfile => 'Profil';

  @override
  String get profileAppearance => 'Apparence';

  @override
  String get profileAppearanceHint => 'Conservé sur ce téléphone.';

  @override
  String get profileTheme => 'Thème';

  @override
  String get themeSystem => 'Système';

  @override
  String get themeLight => 'Clair';

  @override
  String get themeDark => 'Sombre';

  @override
  String get profileLanguage => 'Langue';

  @override
  String get languageSystem => 'Système';

  @override
  String get profileHistory => 'Historique des trajets';

  @override
  String get profileHistoryBody =>
      'Chacune de vos montées, de la plus récente à la plus ancienne.';

  @override
  String get navBus => 'Mon bus';

  @override
  String get comingSoonTitle => 'Bientôt disponible';

  @override
  String get comingSoonBody =>
      'Cette partie de l’application est en cours de création.';

  @override
  String get subscriptionNoSemesterTitle =>
      'Aucun semestre ouvert pour le moment';

  @override
  String get subscriptionNoSemesterBody =>
      'Vous pourrez vous abonner dès que votre école aura ajouté le semestre.';

  @override
  String subscriptionStarts(String date) {
    return 'Commence le $date';
  }

  @override
  String subscribeHeading(String semester) {
    return 'S’abonner pour $semester';
  }

  @override
  String get subscribeIntro =>
      'Choisissez où vous montez et ajoutez une photo de votre reçu de paiement. Votre école la vérifie et approuve votre demande.';

  @override
  String get subscribeStopLabel => 'Votre arrêt';

  @override
  String get subscribeStopHint => 'Choisissez où vous montez';

  @override
  String get subscribeStopSearch => 'Rechercher un arrêt';

  @override
  String get subscribeStopNone => 'Aucun arrêt ne correspond.';

  @override
  String get subscribeProofLabel => 'Preuve de paiement';

  @override
  String get subscribeProofHint => 'Ajoutez une photo nette de votre reçu';

  @override
  String get subscribeProofPrivacy =>
      'Seuls vous et les administrateurs de votre école peuvent la voir.';

  @override
  String get proofTakePhoto => 'Prendre une photo';

  @override
  String get proofChoosePhoto => 'Choisir dans la galerie';

  @override
  String get proofChange => 'Changer de photo';

  @override
  String get subscribeSubmit => 'Envoyer la demande';

  @override
  String get subscribeErrorType => 'Utilisez une photo JPEG, PNG ou WebP.';

  @override
  String get subscribeErrorProof =>
      'La preuve de paiement est manquante. Ajoutez une photo nette de votre reçu et renvoyez la demande.';

  @override
  String get subscribeErrorEnded =>
      'Ce semestre est terminé. Tirez vers le bas pour actualiser et voir ce qui est ouvert.';

  @override
  String get subscribeErrorUnavailable =>
      'Ce semestre ou cet arrêt n’est plus ouvert. La liste a été actualisée : choisissez à nouveau.';

  @override
  String get subscribeErrorTooLarge =>
      'Cette photo est trop volumineuse. Choisissez-en une de moins de 5 Mo.';

  @override
  String get subscribeErrorExists =>
      'Vous avez déjà une demande pour ce semestre. Tirez vers le bas pour actualiser.';

  @override
  String get subscriptionStop => 'Arrêt';

  @override
  String subscriptionSent(String date) {
    return 'Envoyée le $date';
  }

  @override
  String get proofView => 'Voir votre preuve de paiement en plein écran';

  @override
  String get proofClose => 'Fermer';

  @override
  String get requestsTitle => 'Vos demandes ce semestre';

  @override
  String get requestsHint =>
      'Tout ce qui s’est passé, le plus récent en premier.';

  @override
  String requestOf(String date) {
    return 'Demande du $date';
  }

  @override
  String get requestEventRequested => 'Vous avez envoyé la demande';

  @override
  String get requestEventApproved => 'Votre école l’a approuvée';

  @override
  String get requestEventRejected => 'Votre école l’a refusée';

  @override
  String get requestEventRevoked => 'Votre école y a mis fin';

  @override
  String get requestEventReinstated => 'Votre école vous l’a rendue';

  @override
  String get subscriptionProofTitle => 'Votre preuve de paiement';

  @override
  String get statusPendingTitle => 'Demande envoyée';

  @override
  String get statusPendingBody =>
      'Votre école vérifie votre preuve de paiement. Tirez vers le bas pour voir si une décision a été prise.';

  @override
  String get statusApprovedTitle => 'Vous êtes abonné';

  @override
  String statusApprovedBody(String stop) {
    return 'Vous pouvez monter à l’arrêt $stop.';
  }

  @override
  String get statusApprovedAction => 'Afficher le code d’embarquement';

  @override
  String get statusRejectedTitle => 'Demande non approuvée';

  @override
  String get statusRejectedReason => 'Motif de votre école :';

  @override
  String get statusRejectedNoReason => 'Votre école n’a pas donné de motif.';

  @override
  String get statusRequestAgain => 'Refaire une demande';

  @override
  String get statusRevokedTitle => 'Abonnement terminé par votre école';

  @override
  String get statusRevokedReason => 'Motif de votre école :';

  @override
  String get statusExpiredTitle => 'Abonnement terminé';

  @override
  String get statusExpiredBody =>
      'Cet abonnement n’est plus valide. Vous pouvez envoyer une nouvelle demande.';

  @override
  String get qrChecking => 'Vérification de votre abonnement';

  @override
  String get qrTitle => 'Code d’embarquement';

  @override
  String get qrHint =>
      'Présentez ce code au conducteur ou au personnel au moment de monter.';

  @override
  String get qrImageLabel =>
      'Votre code d’embarquement. Il change toutes les 30 secondes.';

  @override
  String get qrLive => 'Code en direct';

  @override
  String get qrPrivateTitle => 'Gardez votre code pour vous';

  @override
  String get qrPrivateBodyProtected =>
      'Il change tout seul, et les captures d’écran sont désactivées ici.';

  @override
  String get qrPrivateBody =>
      'Il change tout seul et ne fonctionne que pour vous.';

  @override
  String get qrRefreshed => 'Code actualisé.';

  @override
  String get boardTitle => 'Comment monter';

  @override
  String get boardStep1 => 'Ayez cet écran ouvert en arrivant à la porte.';

  @override
  String get boardStep2 =>
      'Approchez votre téléphone du lecteur jusqu’à la confirmation.';

  @override
  String get boardStep3 =>
      'Prenez n’importe quelle place. Votre trajet est enregistré dans l’historique.';

  @override
  String get qrNoSubscriptionTitle => 'Aucun abonnement actif';

  @override
  String get qrNoSubscriptionBody =>
      'Votre code d’embarquement apparaît dès que votre abonnement est approuvé.';

  @override
  String get qrGoToSubscription => 'Aller à l’abonnement';

  @override
  String get qrOfflineTitle =>
      'Connectez-vous une fois pour configurer votre code';

  @override
  String get qrOfflineBody =>
      'Votre téléphone a besoin d’internet une seule fois pour obtenir votre code d’embarquement. Ensuite, il fonctionne sans connexion.';

  @override
  String get historyTitle => 'Vos embarquements';

  @override
  String get historyStatWeek => 'Montées cette semaine';

  @override
  String get historyStatStop => 'Arrêt le plus utilisé';

  @override
  String get historyStatStopNone => 'Aucun pour l’instant';

  @override
  String historyDayCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count montées',
      one: '1 montée',
    );
    return '$_temp0';
  }

  @override
  String get historyDayFirst => 'Première montée';

  @override
  String get historyDayLast => 'Dernière montée';

  @override
  String get historyDayStops => 'Arrêts utilisés';

  @override
  String get historySelectedDay => 'Jour choisi';

  @override
  String get historyEmptyTitle => 'Aucun embarquement pour le moment';

  @override
  String get historyEmptyBody =>
      'Chaque fois que vous montez avec votre code, il apparaît ici.';

  @override
  String get historyStopUnknown => 'Arrêt non enregistré';

  @override
  String get historyLoadMoreFailed =>
      'Impossible de charger la suite. Touchez pour réessayer.';

  @override
  String get busLockedTitle => 'Le suivi du bus est réservé aux abonnés';

  @override
  String get busLockedBody =>
      'Dès que votre abonnement est approuvé, vous voyez où est votre bus, en direct.';

  @override
  String get busLockedAction => 'Aller à l’abonnement';

  @override
  String get busNoneTitle => 'Aucun bus n’est en service pour le moment';

  @override
  String get busNoneBody =>
      'Dès qu’un trajet démarre, vous pouvez suivre son bus ici.';

  @override
  String get busWaiting => 'En attente de la position du bus.';

  @override
  String busUpdatedSeconds(String seconds) {
    return 'Mis à jour il y a $seconds s';
  }

  @override
  String busUpdatedMinutes(String minutes) {
    return 'Mis à jour il y a $minutes min';
  }

  @override
  String busStale(String minutes) {
    return 'Dernière position il y a $minutes min. Le bus est peut-être hors réseau.';
  }

  @override
  String busSpeed(String kmh) {
    return '$kmh km/h';
  }

  @override
  String busEtaMinutes(String minutes) {
    return '$minutes min';
  }

  @override
  String get busEtaArriving => 'Arrive';

  @override
  String busEtaCaption(String km, String stop) {
    return '$km km de $stop';
  }

  @override
  String busDistanceKm(String km) {
    return '$km km';
  }

  @override
  String get busEtaLabel => 'Arrivée estimée';

  @override
  String get busRunning => 'Bus en service';

  @override
  String get busYourStop => 'Votre arrêt';

  @override
  String get busRecenter => 'Afficher le bus';

  @override
  String get busLiveFailed =>
      'Les mises à jour en direct ne sont pas disponibles pour le moment.';

  @override
  String get busMapLabel => 'Carte du bus et des arrêts';

  @override
  String busUpdateFollowing(String bus, String direction) {
    return 'Suivi de $bus · $direction';
  }

  @override
  String busUpdateAtStop(String stop) {
    return 'À $stop';
  }

  @override
  String busUpdateLeftStop(String stop) {
    return 'A quitté $stop';
  }

  @override
  String busUpdateStopped(String minutes) {
    return 'À l’arrêt depuis $minutes min';
  }

  @override
  String busUpdateTripStarted(String bus, String direction) {
    return '$bus a commencé son trajet · $direction';
  }

  @override
  String get busUpdateLeftCampus => 'A quitté le campus';

  @override
  String get busUpdateAtCampus => 'Au campus';

  @override
  String get busUpdateMoving => 'Repart';

  @override
  String busUpdateNearMyStop(String minutes) {
    return 'Presque à votre arrêt, à environ $minutes min';
  }

  @override
  String get busUpdatePassedMyStop => 'Le bus a passé votre arrêt';

  @override
  String busUpdateSignalLost(String minutes) {
    return 'Pas de nouvelles du bus depuis $minutes min';
  }

  @override
  String get busUpdateSignalBack => 'Le bus donne de nouveau sa position';

  @override
  String busUpdateEnded(String bus) {
    return 'Le trajet de $bus est terminé';
  }

  @override
  String get busUpdateDismiss => 'Masquer cette info';

  @override
  String get busUpdatesTitle => 'En direct';

  @override
  String get busUpdatesEmpty =>
      'Ce que fait le bus s’affiche ici pendant que vous le suivez.';

  @override
  String get busLegendOpen => 'Ce que montre la carte';

  @override
  String get busLegendTitle => 'Lire la carte';

  @override
  String get busLegendMyStop =>
      'Votre arrêt. Il clignote pour que vous le repériez vite.';

  @override
  String get busLegendStop => 'Les autres arrêts, avec leur nom.';

  @override
  String get busLegendBus =>
      'Le bus, en direct. Il se déplace en douceur entre les positions qu\'il envoie toutes les quelques secondes.';

  @override
  String get busLegendMe =>
      'Vous, quand « Me montrer » est activé. Votre position reste sur votre téléphone.';

  @override
  String get busLegendCampus => 'Le campus, où le trajet se termine.';

  @override
  String get busLegendRoute => 'Le trajet prévu, le long des routes.';

  @override
  String get busLegendTrail => 'Là où le bus est passé pendant ce trajet.';

  @override
  String get busLegendHow =>
      'La carte en bas indique quand le bus devrait arriver à votre arrêt. Ouvrez ses mises à jour pour voir ce que le bus a fait, arrêt par arrêt. Une notification vous prévient quand il approche de votre arrêt.';

  @override
  String busUpdatesToggle(int count) {
    return 'Mises à jour en direct, $count';
  }

  @override
  String get busMeShow => 'Me montrer';

  @override
  String get busMeHide => 'Me masquer';

  @override
  String get busMeFind => 'Me trouver';

  @override
  String get busMeWhyTitle => 'Vous voir sur la carte';

  @override
  String get busMeWhyBody =>
      'BusIn utilisera la position précise de votre téléphone tant que cet onglet est ouvert, pour vous montrer près de votre arrêt et du bus. Elle reste sur votre téléphone : elle n’est jamais envoyée ni conservée.';

  @override
  String get busMeContinue => 'Continuer';

  @override
  String get busMeNotNow => 'Pas maintenant';

  @override
  String get busMeDenied =>
      'La localisation n’est pas autorisée pour BusIn, vous n’êtes donc pas affiché.';

  @override
  String get busMeDeniedForever =>
      'La localisation est désactivée pour BusIn. Vous pouvez l’autoriser dans les réglages du téléphone.';

  @override
  String get busMeOff => 'La localisation est désactivée sur votre téléphone.';

  @override
  String get busMeSettings => 'Ouvrir les réglages';

  @override
  String get busMeApproximate =>
      'Votre téléphone ne partage qu’une position approximative. Autorisez la position précise pour BusIn pour voir exactement où vous êtes.';

  @override
  String busMeWalkM(String distance, String minutes) {
    return 'À $distance m de votre arrêt, environ $minutes min à pied';
  }

  @override
  String busMeWalkKm(String distance, String minutes) {
    return 'À $distance km de votre arrêt, environ $minutes min à pied';
  }

  @override
  String get pushPromptTitle => 'Soyez prévenu';

  @override
  String get pushPromptBody =>
      'Nous pouvons vous prévenir dès que votre école statue sur votre demande, même lorsque l’application est fermée.';

  @override
  String get pushPromptEnable => 'Activer les notifications';

  @override
  String get pushPromptLater => 'Plus tard';

  @override
  String get pushPromptDenied =>
      'Les notifications sont désactivées. Vous pouvez les activer dans les réglages de votre téléphone.';

  @override
  String get pushForegroundApproved => 'Votre abonnement a été approuvé.';

  @override
  String get pushForegroundRejected =>
      'Votre école a statué sur votre abonnement.';

  @override
  String get liveReinstated => 'Votre école vous a rendu votre abonnement.';

  @override
  String get liveRevoked => 'Votre école a mis fin à votre abonnement.';

  @override
  String get pushForegroundView => 'Voir';

  @override
  String get navQrShort => 'Code';

  @override
  String get greetMorning => 'Bonjour';

  @override
  String get greetAfternoon => 'Bon après-midi';

  @override
  String get greetEvening => 'Bonsoir';

  @override
  String get stageSent => 'Envoyée';

  @override
  String get stageChecking => 'Vérification';

  @override
  String get stageDecided => 'Décision';

  @override
  String stageSemantics(String number, String total, String label) {
    return 'Étape $number sur $total : $label';
  }

  @override
  String get howTitle => 'Comment ça marche';

  @override
  String get howStep1 => 'Choisissez où vous montez.';

  @override
  String get howStep2 => 'Ajoutez une photo de votre reçu de paiement.';

  @override
  String get howStep3 => 'Votre école la vérifie et décide.';

  @override
  String get howStep4 => 'Présentez votre code d’embarquement et voyagez.';

  @override
  String get proofAdded => 'Photo ajoutée';

  @override
  String get legalTitle => 'Mentions légales';

  @override
  String get legalHint =>
      'Conditions et confidentialité. Elles sont dans l’application, donc lisibles hors connexion.';

  @override
  String get legalTerms => 'Conditions d’utilisation';

  @override
  String get legalTermsBody => 'Les règles pour utiliser BusIn';

  @override
  String get legalPrivacy => 'Politique de confidentialité';

  @override
  String get legalPrivacyBody => 'Ce que nous gardons sur vous, et pourquoi';

  @override
  String get legalAcceptable => 'Usage acceptable';

  @override
  String get legalAcceptableBody => 'Ce qui est permis et ce qui ne l’est pas';

  @override
  String get legalInShort => 'En bref';

  @override
  String legalUpdated(String date) {
    return 'Mis à jour le $date';
  }

  @override
  String legalAppliesTo(String school) {
    return 'S’applique à $school';
  }

  @override
  String get legalAlsoRead => 'À lire aussi';

  @override
  String get legalQuestionsTitle => 'Des questions sur vos données ?';

  @override
  String get legalQuestionsBody =>
      'Adressez-vous à l’administration de votre école. Elle peut corriger vos informations et répondre aux demandes concernant votre compte.';

  @override
  String legalReadTime(int minutes) {
    return '$minutes min de lecture';
  }

  @override
  String get legalOnThisPage => 'Sur cette page';

  @override
  String get offlineTitle => 'Pas de connexion';

  @override
  String offlineBody(String when) {
    return 'Votre pass enregistré fonctionne toujours à la porte. Dernière mise à jour : $when.';
  }

  @override
  String offlineSavedCopy(String when) {
    return 'Ceci est la copie enregistrée sur ce téléphone ($when). Connectez-vous à Internet pour envoyer ou modifier une demande.';
  }

  @override
  String get offlineNeedsConnection =>
      'Connectez-vous à Internet pour envoyer votre demande.';

  @override
  String get proofUnavailable => 'Votre preuve de paiement';

  @override
  String get proofUnavailableHint =>
      'Elle n’a pas pu être chargée. Touchez pour réessayer.';

  @override
  String get joinTitle => 'Choisissez votre école';

  @override
  String get joinBody =>
      'Votre compte Google n\'est pas un e-mail d\'école : demandez à votre école de vous accepter. Un administrateur vérifiera que c\'est bien vous.';

  @override
  String get joinSearch => 'Rechercher votre école';

  @override
  String get joinSearchHint => 'Nom ou ville';

  @override
  String get joinEmptyTitle => 'Aucune école n\'accepte encore votre e-mail';

  @override
  String get joinEmptyBody =>
      'Connectez-vous avec l\'e-mail de votre école, ou demandez à votre école d\'accepter les étudiants avec d\'autres adresses.';

  @override
  String get joinNoMatch => 'Aucune école ne correspond à votre recherche.';

  @override
  String joinConfirmTitle(String school) {
    return 'Demander à rejoindre $school ?';
  }

  @override
  String joinConfirmBody(String school) {
    return 'Un administrateur de $school vérifiera que vous êtes bien son étudiant. Vous pouvez changer votre demande pendant l\'attente.';
  }

  @override
  String get joinConfirmAction => 'Demander à rejoindre';

  @override
  String get joinSent => 'Demande envoyée.';

  @override
  String get joinTooSoon =>
      'Attendez quelques secondes avant de changer votre demande.';

  @override
  String joinDeclinedTitle(String school) {
    return '$school a refusé votre demande';
  }

  @override
  String get joinDeclinedNoReason =>
      'Aucune raison n\'a été donnée. Vous pouvez demander une autre école, ou la contacter.';

  @override
  String joinDeclinedReason(String reason) {
    return 'Leur raison : $reason';
  }

  @override
  String waitingTitle(String school) {
    return 'En attente de $school';
  }

  @override
  String waitingBody(String date) {
    return 'Vous avez demandé à rejoindre le $date. Un administrateur de votre école vérifiera votre demande ; vous pourrez utiliser BusIn dès qu\'il l\'acceptera.';
  }

  @override
  String get waitingCheck => 'Vérifier à nouveau';

  @override
  String get waitingStill =>
      'Toujours en attente. Nous vérifierons à nouveau quand vous reviendrez dans l\'application.';

  @override
  String get waitingChange => 'Choisir une autre école';

  @override
  String joiningTitle(String school) {
    return 'Vous rejoignez $school';
  }

  @override
  String get joiningBody =>
      'L\'e-mail de votre école vous place dans cette école.';

  @override
  String get joiningNotMine => 'Pas mon école ?';

  @override
  String get joiningNotMineTitle => 'Pas votre école ?';

  @override
  String joiningNotMineBody(String school) {
    return 'Vous vous êtes connecté avec un e-mail de $school. Si vous étudiez ailleurs, déconnectez-vous et connectez-vous avec le compte de votre école.';
  }

  @override
  String get notificationsTitle => 'Notifications';

  @override
  String get notificationsHint =>
      'Choisissez vos jours de bus et ce que BusIn vous rappelle.';

  @override
  String get notificationsDays => 'Mes jours de bus';

  @override
  String get notificationsDaysHint =>
      'Les rappels ne viennent que ces jours-là.';

  @override
  String get notificationsMorning => 'Rappel du matin';

  @override
  String get notificationsMorningHint => 'Un petit signe avant de partir.';

  @override
  String get notificationsEvening => 'Rappel du soir';

  @override
  String get notificationsEveningHint =>
      'Bientôt l\'heure de reprendre le bus.';

  @override
  String get notificationsBusNear => 'Bus proche de mon arrêt';

  @override
  String get notificationsBusNearHint =>
      'Quand votre bus est à peu près à ce temps de votre arrêt, au retour aussi.';

  @override
  String get notificationsTripStarted => 'Quand un bus commence son trajet';

  @override
  String get notificationsTripStartedHint =>
      'Le premier bus vers l\'école chaque jour, et les bus sur le point de quitter l\'école.';

  @override
  String get notificationsStopAlerts => 'À mon arrêt et au campus';

  @override
  String get notificationsStopAlertsHint =>
      'Quand le bus est à votre arrêt, quand il le quitte, quand il arrive au campus et quand un bus du retour en part.';

  @override
  String notificationsBusNearMinutes(int minutes) {
    return '$minutes min';
  }

  @override
  String get notificationsBoarding => 'Un mot quand je monte';

  @override
  String get notificationsBoardingHint =>
      'Un court message à l\'écran quand votre code est scanné.';

  @override
  String get notificationsSchool => 'De votre école';

  @override
  String get notificationsSchoolHint =>
      'Changements de votre semestre ou du service. Toujours activé.';

  @override
  String notificationsAt(String time) {
    return 'À $time';
  }

  @override
  String get notificationsSaved => 'Enregistré.';

  @override
  String get notificationsPermission =>
      'Autorisez les notifications dans les réglages de votre téléphone pour voir les rappels.';

  @override
  String get reminderMorningTitle => 'Jour de bus';

  @override
  String get reminderMorningBody =>
      'Votre pass est prêt. Ouvrez BusIn pour voir où est le bus.';

  @override
  String get reminderEveningTitle => 'Vous rentrez ?';

  @override
  String get reminderEveningBody =>
      'C\'est bientôt l\'heure du bus. Ouvrez BusIn pour voir où il est.';

  @override
  String get boardedTitle => 'À bord';

  @override
  String boardedEarlier(String time) {
    return 'Vous êtes monté à $time';
  }

  @override
  String get boardedClose => 'Fermer';

  @override
  String get streakTitle => 'Séries';

  @override
  String get streakHint =>
      'Comptez les jours où vous prenez le bus, et rejoignez le classement de votre école.';

  @override
  String get streakOnTitle => 'Garder une série ?';

  @override
  String streakOnBody(String name) {
    return 'BusIn compte les jours où vous montez. Les jours de repos et les jours sans bus ne la cassent pas ; seul un jour de bus manqué la casse. Vous apparaîtrez aussi dans le classement de votre école sous le nom $name. Vous pouvez la désactiver à tout moment.';
  }

  @override
  String get streakOnAction => 'Activer les séries';

  @override
  String streakDays(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Série de $count jours',
      one: 'Série de 1 jour',
      zero: 'Pas encore de série',
    );
    return '$_temp0';
  }

  @override
  String streakBest(int count) {
    return 'Record $count';
  }

  @override
  String streakRides(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count trajets ce semestre',
      one: '1 trajet ce semestre',
    );
    return '$_temp0';
  }

  @override
  String get streakSheetTitle => 'Votre série';

  @override
  String get streakRode => 'Monté';

  @override
  String get streakMissed => 'Manqué';

  @override
  String get streakRest => 'Repos ou pas de bus';

  @override
  String get streakToday => 'Aujourd\'hui';

  @override
  String get streakViewLabel => 'Vue de la série';

  @override
  String get streakTabCalendar => 'Calendrier';

  @override
  String get streakTabBoard => 'Classement';

  @override
  String get leaderboardNote =>
      'Les étudiants de votre école qui tiennent une série, par série en cours.';

  @override
  String get leaderboardEmpty => 'Personne n’est encore au classement.';

  @override
  String get leaderboardYou => 'Vous';

  @override
  String leaderboardRank(int rank) {
    return 'Rang $rank';
  }

  @override
  String get pushForegroundBusNear =>
      'Votre bus est à quelques minutes de votre arrêt.';

  @override
  String get pushForegroundTripStarted =>
      'Un bus vers l\'école a commencé son trajet.';

  @override
  String get pushForegroundAtStop => 'Le bus est à votre arrêt.';

  @override
  String get pushForegroundLeftStop => 'Le bus a quitté votre arrêt.';

  @override
  String get pushForegroundAtCampus => 'Bienvenue sur le campus.';

  @override
  String get pushForegroundTripHomeStarted =>
      'Un bus au départ de l\'école a commencé son trajet.';

  @override
  String get pushForegroundLeftCampus => 'Un bus du retour a quitté le campus.';

  @override
  String get pushForegroundNearHome => 'Votre arrêt approche.';

  @override
  String get areaTitle => 'Ma zone';

  @override
  String get areaHint =>
      'À peu près où vous habitez, pour aider votre école à placer les arrêts. Facultatif.';

  @override
  String get areaLaterHint => 'Ajoutez-la quand vous serez chez vous.';

  @override
  String get areaIntro =>
      'Indiquez à votre école à peu près où vous habitez, pour qu\'elle place les arrêts et prévoie les trajets près des étudiants. C\'est arrondi à environ 500 mètres, jamais suivi, et vous seul pouvez le voir. Votre école ne voit que le nombre d\'étudiants par zone, et la distance aux arrêts de groupes d\'au moins cinq.';

  @override
  String get areaAtHome => 'Êtes-vous chez vous en ce moment ?';

  @override
  String get areaYesHome => 'Oui, je suis chez moi';

  @override
  String get areaNoSearch => 'Non, chercher un lieu';

  @override
  String get areaExplainTitle => 'Une seule lecture, approximative';

  @override
  String get areaExplainBody =>
      'BusIn va demander votre position approximative et la lire une fois. Elle est arrondie à environ 500 mètres avant d\'être enregistrée, et l\'application ne la relit jamais sans que vous le demandiez.';

  @override
  String get areaContinue => 'Continuer';

  @override
  String get areaNameLabel => 'Comment appelez-vous ce coin ?';

  @override
  String get areaNameHint => 'Par exemple votre quartier';

  @override
  String get areaDefaultName => 'Maison';

  @override
  String get areaSave => 'Enregistrer ma zone';

  @override
  String get areaSearchLabel => 'Chercher un quartier ou une rue';

  @override
  String get areaSearchEmpty => 'Aucun lieu trouvé.';

  @override
  String get areaNotSeeing => 'Vous ne trouvez pas votre rue ?';

  @override
  String get areaNotSeeingBody =>
      'Faites-le plutôt depuis chez vous : BusIn lira alors votre position approximative une fois. Votre profil vous le rappellera.';

  @override
  String get areaRemindMe => 'Me le rappeler à la maison';

  @override
  String get areaSaved => 'Votre zone est enregistrée.';

  @override
  String get areaRemoved => 'Votre zone a été supprimée.';

  @override
  String get areaRemove => 'Supprimer ma zone';

  @override
  String get areaChange => 'Modifier';

  @override
  String get areaRounded =>
      'Arrondie à environ 500 mètres. Vous seul pouvez la voir.';

  @override
  String get areaTooFar => 'Ce lieu est trop loin des bus de votre école.';

  @override
  String get areaDenied =>
      'BusIn ne peut pas lire votre position. Vous pouvez chercher un lieu à la place.';

  @override
  String get areaDeniedForever =>
      'La position est bloquée pour BusIn. Autorisez-la dans les réglages du téléphone, ou cherchez un lieu.';

  @override
  String get areaOpenSettings => 'Ouvrir les réglages';

  @override
  String get areaOff => 'La localisation est désactivée sur votre téléphone.';

  @override
  String get areaFailed =>
      'Votre position n\'a pas pu être lue. Réessayez ou cherchez un lieu.';

  @override
  String get areaTooMany =>
      'Trop de recherches. Attendez une minute et réessayez.';

  @override
  String get notificationsSampleSent =>
      'Nous vous avons envoyé un exemple, pour que vous voyiez à quoi il ressemble.';

  @override
  String get sampleBusNearTitle => 'Votre bus arrive';

  @override
  String get sampleBusNearBody =>
      'Il est à quelques minutes de votre arrêt. Ouvrez BusIn pour le suivre.';

  @override
  String get sampleTripStartedTitle => 'Votre bus est en route';

  @override
  String get sampleTripStartedBody =>
      'Un bus vers l\'école a commencé son trajet. Ouvrez BusIn pour le suivre.';

  @override
  String get sampleAtStopTitle => 'Le bus est à votre arrêt';

  @override
  String get sampleAtStopBody =>
      'Votre bus est arrivé à votre arrêt. Allez-y maintenant si vous n\'y êtes pas encore.';

  @override
  String get areaOsmCredit => 'Lieux issus des contributeurs OpenStreetMap';

  @override
  String get placeKindArea => 'Quartier';

  @override
  String get placeKindVillage => 'Village ou lieu-dit';

  @override
  String get placeKindStreet => 'Rue';

  @override
  String get placeKindLandmark => 'Lieu connu';

  @override
  String get opsAppName => 'BusIn Ops';

  @override
  String get opsSignInTitle =>
      'Faites rouler les trajets. Vérifiez chaque embarquement.';

  @override
  String get opsSignInSubtitle =>
      'Connexion du personnel. Utilisez votre compte Google de l\'école pour démarrer les trajets, scanner les codes d\'embarquement et partager la position du bus.';

  @override
  String get opsNotStaffTitle => 'Cette application est réservée au personnel';

  @override
  String get opsNotStaffBody =>
      'Les étudiants utilisent l’application BusIn pour montrer leur code d’embarquement. Si vous travaillez pour une école, demandez-lui l’accès du personnel ci-dessous.';

  @override
  String get opsProblemTitle => 'BusIn Ops n\'a pas pu charger votre compte';

  @override
  String get opsTodayTitle => 'Trajets du jour';

  @override
  String get opsTodayEmpty => 'Aucun trajet n\'est prévu aujourd\'hui.';

  @override
  String opsOfflineBody(String when) {
    return 'Affichage de ce que ce téléphone a enregistré ($when). Les scans sont gardés et envoyés au retour de la connexion.';
  }

  @override
  String get opsTodayMine => 'Qui vous sont confiés';

  @override
  String get opsTodayOthers => 'Autres trajets';

  @override
  String opsDeparts(String time) {
    return 'Départ à $time';
  }

  @override
  String get opsTripTitle => 'Trajet';

  @override
  String get opsStart => 'Démarrer le trajet';

  @override
  String get opsEnd => 'Terminer le trajet';

  @override
  String get opsEndTitle => 'Terminer ce trajet ?';

  @override
  String get opsEndBody =>
      'Plus personne ne pourra y monter, et la position du bus ne sera plus partagée.';

  @override
  String get opsStarted => 'Trajet démarré.';

  @override
  String get opsEnded => 'Trajet terminé.';

  @override
  String get opsAssignedElsewhere =>
      'Confié à d\'autres membres du personnel. Seuls le chauffeur, l\'assistant ou un administrateur peuvent le démarrer.';

  @override
  String get opsBusBusy =>
      'Ce bus est déjà sur un autre trajet. Terminez d\'abord celui-là.';

  @override
  String get opsNotToday => 'Ce trajet n\'est pas prévu aujourd\'hui.';

  @override
  String get opsNotScheduled => 'Ce trajet a déjà commencé ou est terminé.';

  @override
  String opsBoarded(int count, int capacity) {
    return '$count sur $capacity à bord';
  }

  @override
  String get opsScannerSoon =>
      'Démarrez le trajet pour scanner les codes d\'embarquement.';

  @override
  String get opsProblemBody =>
      'Vérifiez la connexion et réessayez. La première connexion sur un téléphone a besoin d\'une connexion.';

  @override
  String get opsScan => 'Scanner les codes d\'embarquement';

  @override
  String get opsScanHint =>
      'Visez le code d\'embarquement de l\'étudiant avec l\'appareil photo.';

  @override
  String get opsResultBoarded => 'À bord';

  @override
  String get opsResultAlready => 'Déjà à bord';

  @override
  String get opsResultInvalid => 'Code d\'embarquement non valide';

  @override
  String get opsResultExpired =>
      'Ce code a expiré. Demandez à l\'étudiant de rouvrir son code.';

  @override
  String get opsResultNotOnList =>
      'Absent de la liste du jour. Aucun abonnement valide aujourd\'hui.';

  @override
  String get opsResultNoKeys =>
      'La liste du jour manque. Connectez-vous à internet pour la télécharger.';

  @override
  String get opsResultChecking => 'Vérification auprès du serveur...';

  @override
  String get opsResultNotVerified => 'Ce compte n\'est pas actif.';

  @override
  String get opsResultNoSubscription => 'Aucun abonnement valide aujourd\'hui.';

  @override
  String get opsResultUnknown => 'Pas un étudiant de cette école.';

  @override
  String opsKeysStatus(int count, String time) {
    return 'Liste du jour : $count passagers, mise à jour à $time';
  }

  @override
  String get opsKeysMissing =>
      'Pas encore de liste pour aujourd\'hui. Connectez-vous pour la télécharger.';

  @override
  String get opsKeysRefresh => 'Mettre la liste à jour';

  @override
  String get opsOnBoardTitle => 'À bord';

  @override
  String get opsOnBoardEmpty =>
      'Personne n\'a encore été scanné sur ce trajet.';

  @override
  String get opsOnBoardWaiting => 'En attente d\'envoi';

  @override
  String get opsOnBoardPartial =>
      'Pas de connexion : les scans faits sur un autre téléphone peuvent manquer.';

  @override
  String get opsOnBoardOpen => 'Voir qui est à bord';

  @override
  String opsPending(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count scans en attente d\'envoi',
      one: '1 scan en attente d\'envoi',
      zero: 'Tous les scans sont envoyés',
    );
    return '$_temp0';
  }

  @override
  String get opsRefusedLaterTitle =>
      'Refusés par le serveur après l\'embarquement';

  @override
  String get opsRefusedLaterBody =>
      'Le téléphone a laissé monter ces étudiants, mais le serveur n\'a pas accepté l\'embarquement (par exemple un abonnement révoqué depuis ce matin).';

  @override
  String get opsCameraDenied =>
      'Autorisez l\'appareil photo pour scanner les codes d\'embarquement.';

  @override
  String get opsLocationWhyTitle => 'Où chaque embarquement a lieu';

  @override
  String get opsLocationWhyBody =>
      'BusIn Ops enregistre l\'arrêt où chaque étudiant monte, à partir de la position de ce téléphone pendant que le scanner est ouvert. Elle sert à ce trajet et à la planification des arrêts, jamais à vous suivre.';

  @override
  String get opsLocationContinue => 'Continuer';

  @override
  String opsSignOutPending(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other:
          '$count scans attendent encore d\'être envoyés. Connectez-vous d\'abord à internet, puis déconnectez-vous.',
      one: '1 scan attend encore d\'être envoyé. Connectez-vous d\'abord à internet, puis déconnectez-vous.',
    );
    return '$_temp0';
  }

  @override
  String get opsProfileOpen => 'Profil et réglages';

  @override
  String get opsSettingsScanning => 'Scan';

  @override
  String get opsSettingsVibrate => 'Vibrer à chaque scan';

  @override
  String get opsSettingsSound => 'Son à chaque scan';

  @override
  String get opsSettingsSoundHint =>
      'Un son différent pour accepté, déjà à bord, refusé et code suspect.';

  @override
  String get opsSettingsDriving => 'Mode chauffeur';

  @override
  String get opsSettingsOfferShare =>
      'Proposer de partager la position du bus quand je démarre un trajet';

  @override
  String get opsSettingsOfferShareHint =>
      'Vous pouvez toujours activer le partage depuis le trajet.';

  @override
  String get opsSettingsPhone => 'Sur ce téléphone';

  @override
  String get opsSettingsSendNow => 'Envoyer maintenant';

  @override
  String get opsSettingsAllSent => 'Tout est envoyé.';

  @override
  String get opsSettingsNotSent =>
      'Pas encore envoyé : pas de connexion. Ce sera fait au retour du réseau.';

  @override
  String opsAtStop(String stop) {
    return 'À $stop';
  }

  @override
  String get opsShareTitle => 'Partager la position du bus';

  @override
  String get opsShareBody =>
      'Les étudiants qui suivent ce bus voient où il est, et ceux qui attendent reçoivent une notification quand il est à quelques minutes.';

  @override
  String opsShareLast(String time) {
    return 'Partage en cours. Dernier envoi à $time';
  }

  @override
  String get opsShareStarting =>
      'Partage en cours. En attente de la première position...';

  @override
  String get opsShareWaiting =>
      'Pas de connexion. Le partage reprend tout seul.';

  @override
  String get opsShareOff => 'Pas de partage';

  @override
  String get opsShareDenied =>
      'Autorisez la localisation pour partager la position du bus.';

  @override
  String get opsShareWhyTitle => 'Partager la position du bus';

  @override
  String get opsShareWhyBody =>
      'Pendant le trajet, ce téléphone envoie sa position toutes les 10 secondes, même écran éteint. Une notification s\'affiche pendant ce temps. Le partage s\'arrête à la fin du trajet ou quand vous le désactivez.';

  @override
  String get opsShareNotificationTitle =>
      'BusIn Ops partage la position du bus';

  @override
  String get opsShareNotificationText =>
      'Les étudiants peuvent suivre ce bus jusqu\'à la fin du trajet.';

  @override
  String get opsShareNotYours =>
      'Le chauffeur ou l\'assistant de ce trajet partage sa position.';

  @override
  String get opsPendingTitle => 'Votre compte attend une validation';

  @override
  String get opsPendingBody =>
      'Un administrateur de l\'école doit valider votre compte avant que vous puissiez utiliser BusIn Ops. Demandez-lui, puis rouvrez l\'application.';

  @override
  String get opsFieldStart => 'Démarrer un trajet qui n\'est pas dans la liste';

  @override
  String get opsFieldTitle => 'Démarrer un trajet';

  @override
  String get opsFieldBody =>
      'À utiliser quand personne n\'a planifié le trajet. Il est marqué comme démarré sur le terrain, et les administrateurs de votre école peuvent le voir.';

  @override
  String get opsFieldBus => 'Bus';

  @override
  String get opsFieldNoBuses =>
      'Aucun bus n\'est libre pour l\'instant. Les bus hors service ou déjà sur un trajet ne sont pas listés.';

  @override
  String get opsFieldDirection => 'Sens';

  @override
  String get opsFieldRole => 'Vous êtes';

  @override
  String get opsFieldRoleDriver => 'Le chauffeur';

  @override
  String get opsFieldRoleAssistant => 'L\'assistant';

  @override
  String get opsFieldOtherDriver => 'Qui est le chauffeur ?';

  @override
  String get opsFieldOtherAssistant => 'Qui est l\'assistant ?';

  @override
  String get opsFieldOtherNone => 'Personne pour l\'instant';

  @override
  String get opsFieldOtherHint =>
      'Cette personne est ajoutée au trajet et prévenue, et peut le démarrer, scanner et partager la position.';

  @override
  String get opsFieldConfirm => 'Démarrer le trajet';

  @override
  String get opsFieldStarted =>
      'Trajet démarré. Il est marqué comme démarré sur le terrain.';

  @override
  String get opsFieldBadge => 'Démarré sur le terrain';

  @override
  String get opsFieldScheduled =>
      'Un trajet pour ce bus et ce sens est déjà planifié aujourd\'hui. Démarrez-le depuis la liste.';

  @override
  String get opsFieldBusBusy => 'Ce bus est déjà sur un trajet.';

  @override
  String get opsFieldOutOfService => 'Ce bus est hors service.';

  @override
  String get opsFieldLimit =>
      'Vous avez démarré le maximum de trajets autorisé aujourd\'hui. Demandez à un administrateur de planifier le suivant.';

  @override
  String get opsFieldOff => 'Votre école a désactivé cette option.';

  @override
  String get opsFieldCrew =>
      'Ce collègue ne peut pas être ajouté. Choisissez quelqu\'un d\'autre.';

  @override
  String opsShareStandby(String name) {
    return 'Le téléphone de $name partage la position du bus. Ce téléphone prend le relais tout seul s\'il se tait.';
  }

  @override
  String get navTrips => 'Trajets';

  @override
  String get navStats => 'Stats';

  @override
  String get opsTodayEmptyMine =>
      'Aucun trajet ne vous est attribué aujourd\'hui.';

  @override
  String get opsUpcomingTitle => 'À venir';

  @override
  String get opsUpcomingEmpty =>
      'Rien d\'autre ne vous est attribué dans les quatre prochaines semaines.';

  @override
  String get opsWeekThis => 'Cette semaine';

  @override
  String get opsWeekNext => 'La semaine prochaine';

  @override
  String get opsWeekLast => 'La semaine dernière';

  @override
  String opsWeekOf(String date) {
    return 'Semaine du $date';
  }

  @override
  String get opsHistoryTitle => 'Vos trajets';

  @override
  String get opsHistoryEmpty => 'Vos trajets passés apparaîtront ici.';

  @override
  String get opsHistoryEnd => 'C\'est tout.';

  @override
  String get opsRoleDriver => 'Chauffeur';

  @override
  String get opsRoleAssistant => 'Assistant';

  @override
  String get opsRoleStarter => 'Lancé par vous';

  @override
  String opsBoardedCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count montés',
      one: '1 monté',
      zero: 'Personne n\'est monté',
    );
    return '$_temp0';
  }

  @override
  String get opsOnTime => 'À l\'heure';

  @override
  String opsLateBy(int minutes) {
    return '$minutes min de retard';
  }

  @override
  String get opsNotRun => 'Pas effectué';

  @override
  String opsDuration(String duration) {
    return '$duration sur la route';
  }

  @override
  String opsMinutes(int minutes) {
    return '$minutes min';
  }

  @override
  String opsHoursMinutes(int hours, int minutes) {
    return '$hours h $minutes min';
  }

  @override
  String get opsStatsTitle => 'Vos stats';

  @override
  String get opsStatsPeriod => '12 dernières semaines';

  @override
  String get opsStatsEmpty =>
      'Vos stats apparaissent après vos premiers trajets.';

  @override
  String get opsStatsTrips => 'Trajets';

  @override
  String get opsStatsOnTime => 'À l\'heure';

  @override
  String get opsStatsAvgDelay => 'Retard moyen';

  @override
  String get opsStatsBoarded => 'Élèves montés';

  @override
  String get opsStatsOnRoad => 'Sur la route';

  @override
  String opsStatsPerTrip(String count) {
    return '$count par trajet';
  }

  @override
  String get opsStatsNoData => 'Pas encore';

  @override
  String get opsStatsTripsChart => 'Trajets par semaine';

  @override
  String get opsStatsPunctualityChart => 'À l\'heure par semaine';

  @override
  String get opsStatsBoardedChart => 'Élèves montés par semaine';

  @override
  String get opsStatsLegendOnTime => 'À l\'heure';

  @override
  String get opsStatsLegendLate => 'En retard';

  @override
  String get opsStatsLegendField => 'Lancé sur le terrain';

  @override
  String get opsStatsLegendNotRun => 'Annulé ou manqué';

  @override
  String opsStatsTripsSummary(
    int trips,
    int onTime,
    int late,
    int field,
    int notRun,
  ) {
    return '$trips trajets en 12 semaines : $onTime à l\'heure, $late en retard, $field lancés sur le terrain, $notRun annulés ou manqués.';
  }

  @override
  String opsStatsPunctualitySummary(String percent, String best, String worst) {
    return 'À l\'heure sur 12 semaines : $percent. Meilleure semaine $best, semaine la plus faible $worst.';
  }

  @override
  String opsStatsBoardedSummary(int count) {
    return '$count élèves montés en 12 semaines.';
  }

  @override
  String opsStatsRoles(int driver, int assistant) {
    return 'Comme chauffeur : $driver. Comme assistant : $assistant.';
  }

  @override
  String opsStatsBreakdown(int completed, int cancelled, int missed) {
    return 'Terminés $completed · annulés $cancelled · manqués $missed';
  }

  @override
  String get opsStatsPunctualityHint =>
      'À l\'heure signifie parti au plus 10 minutes après l\'heure prévue. Les trajets lancés sur le terrain n\'ont pas d\'horaire et ne sont pas chronométrés.';

  @override
  String get opsStatsTrendUp => 'Mieux que les 4 semaines d\'avant';

  @override
  String get opsStatsTrendDown => 'En dessous des 4 semaines d\'avant';

  @override
  String get opsStatsTrendSame => 'Stable sur les 8 dernières semaines';

  @override
  String get opsPushCrewAssigned =>
      'Vous avez été ajouté à un trajet. Il est dans vos trajets.';

  @override
  String get phoneCountry => 'Pays';

  @override
  String get phoneSearch => 'Rechercher un pays';

  @override
  String get phoneNoMatch => 'Aucun pays ne correspond.';

  @override
  String get areaIntroTitle => 'Une dernière chose : où habitez-vous ?';

  @override
  String get areaIntroSkip => 'Plus tard';

  @override
  String get areaPromptTitle => 'Ajoutez votre zone';

  @override
  String get areaPromptBody =>
      'Indiquez à peu près où vous habitez pour que votre école place les arrêts près des étudiants. Arrondi à environ 500 mètres, jamais suivi.';

  @override
  String get areaPromptAdd => 'Ajouter ma zone';

  @override
  String subscribePriceSemester(String price) {
    return '$price pour le semestre';
  }

  @override
  String subscribePriceMonth(String price) {
    return '$price par mois';
  }

  @override
  String get subscribeBillingNotSet =>
      'Votre école configure encore les paiements. Vous pourrez demander un abonnement dès que ce sera fait.';

  @override
  String get subscribeMonthLabel => 'Mois';

  @override
  String get subscribePaymentLabel => 'Comment vous payez';

  @override
  String get paymentFull => 'En une fois';

  @override
  String get paymentInstallments => 'En plusieurs fois';

  @override
  String subscribeFullNote(String amount) {
    return '$amount avec cette demande.';
  }

  @override
  String installmentPartNow(String amount) {
    return '$amount avec cette demande';
  }

  @override
  String installmentPartBy(String amount, String date) {
    return '$amount au plus tard le $date';
  }

  @override
  String subscribeInstallmentsTooLate(int days) {
    return 'Le paiement en plusieurs fois demande au moins $days jours restants dans le semestre : cette demande se paie en une fois.';
  }

  @override
  String subscribeInstallmentsNote(String parts) {
    return '$parts. Les dates suivent votre propre temps de bus, jusqu’à la fin du semestre.';
  }

  @override
  String get subscribePaymentRequired => 'Choisissez comment vous payez.';

  @override
  String get subscribeErrorPeriodEnded =>
      'Ce mois est terminé. Tirez vers le bas pour actualiser et choisissez à nouveau.';

  @override
  String get preferenceSaveTitle => 'Payer ainsi la prochaine fois ?';

  @override
  String preferenceSaveBody(String mode) {
    return 'BusIn peut remplir « $mode » pour vos prochaines demandes. Vous pouvez le changer dans votre profil.';
  }

  @override
  String get preferenceSave => 'Enregistrer comme préférence';

  @override
  String get preferenceNotNow => 'Plus tard';

  @override
  String get preferenceSaved => 'Enregistré comme votre façon de payer.';

  @override
  String get profilePaymentTitle => 'Comment vous préférez payer';

  @override
  String get profilePaymentHint => 'Rempli quand vous demandez un abonnement.';

  @override
  String profilePaymentFullHint(String amount) {
    return 'Payez $amount en une fois, avec votre demande. Plus rien à payer pour le semestre.';
  }

  @override
  String profilePaymentPartsHint(String parts) {
    return 'Payez $parts. La première partie avec votre demande, le reste à des dates ultérieures.';
  }

  @override
  String get profilePaymentThen => ', puis ';

  @override
  String get partsTitle => 'Tranches';

  @override
  String partLabel(String n) {
    return 'Tranche $n';
  }

  @override
  String partDue(String date) {
    return 'À payer le $date';
  }

  @override
  String get partStatusDue => 'Pas encore payée';

  @override
  String get partStatusSubmitted => 'Preuve envoyée, en attente de l’école';

  @override
  String get partStatusPaid => 'Payée';

  @override
  String get partStatusRejected => 'Preuve refusée';

  @override
  String get partLate => 'En retard';

  @override
  String get partSendProof => 'Envoyer la preuve de paiement';

  @override
  String get partSent => 'Preuve envoyée. Votre école va la vérifier.';

  @override
  String nextMonthAsk(String month) {
    return 'Demander $month';
  }

  @override
  String nextMonthState(String month, String status) {
    return '$month : $status';
  }

  @override
  String get pushForegroundInstallmentPaid =>
      'Votre école a marqué un paiement comme reçu.';

  @override
  String get pushForegroundInstallmentRejected =>
      'Votre école n’a pas pu accepter une preuve de paiement.';

  @override
  String get pushForegroundInstallmentDue => 'Un paiement arrive à échéance.';

  @override
  String receiptSent(String n) {
    return 'Preuve de la tranche $n envoyée';
  }

  @override
  String receiptPaid(String n) {
    return 'Tranche $n payée';
  }

  @override
  String receiptRejected(String n) {
    return 'Preuve de la tranche $n refusée';
  }

  @override
  String stopDistance(String km) {
    return 'à environ $km km de votre zone';
  }

  @override
  String get stopClosest => 'Le plus proche de votre zone';

  @override
  String get stopAddArea =>
      'Ajoutez votre zone pour voir l’arrêt le plus proche';

  @override
  String get accountDeleteTitle => 'Supprimer mon compte';

  @override
  String get accountDeleteBody =>
      'Votre compte et ce qui vous identifie sont effacés 7 jours après votre demande. Vous pouvez annuler jusque-là.';

  @override
  String get accountDeleteOpen => 'Supprimer mon compte';

  @override
  String accountDeleteScheduled(String date) {
    return 'Votre compte sera supprimé le $date.';
  }

  @override
  String accountDeleteScheduledByPlatform(String date) {
    return 'BusIn a programmé la suppression de votre compte pour le $date, comme vous l\'avez demandé.';
  }

  @override
  String get accountDeleteKeep => 'Garder mon compte';

  @override
  String get accountDeleteConfirmTitle => 'Supprimer votre compte ?';

  @override
  String get accountDeleteConfirmIntro => 'Dans 7 jours, BusIn efface :';

  @override
  String get accountDeleteErased1 => 'Votre nom, email, téléphone et photo';

  @override
  String get accountDeleteErased2 =>
      'Votre matricule et votre zone de domicile';

  @override
  String get accountDeleteErased3 => 'Vos preuves de paiement et reçus';

  @override
  String get accountDeleteErased4 =>
      'Vos appareils et réglages de notifications';

  @override
  String get accountDeleteKept =>
      'Votre école garde ses registres sans votre nom : vos abonnements et paiements, vos embarquements, les trajets que vous avez conduits.';

  @override
  String get accountDeletePass =>
      'Votre pass cesse de fonctionner quand votre compte est effacé. Un éventuel remboursement dépend de votre école.';

  @override
  String get accountDeleteSignInAgain =>
      'Vous pourrez vous reconnecter plus tard avec le même compte Google : ce sera un nouveau compte.';

  @override
  String get accountDeleteConfirm => 'Supprimer dans 7 jours';

  @override
  String get accountDeleteRequested =>
      'Votre compte sera supprimé dans 7 jours.';

  @override
  String get accountDeleteCancelled =>
      'Suppression annulée. Votre compte reste.';

  @override
  String get accountDeleteLastAdmin =>
      'Vous êtes le dernier administrateur de votre école. Nommez d\'abord quelqu\'un d\'autre administrateur.';

  @override
  String get accountDeleteActiveTrip =>
      'Vous êtes sur un trajet en cours. Terminez-le, puis redemandez.';

  @override
  String get payMethodLabel => 'Comment allez-vous payer ?';

  @override
  String get payMethodMobileMoney => 'Mobile money';

  @override
  String get payMethodReceipt => 'Envoyer un reçu';

  @override
  String get payMethodMobileMoneyNote =>
      'Payez maintenant avec MTN Mobile Money ou Orange Money. Votre pass est actif dès que le paiement passe.';

  @override
  String get payPhoneLabel => 'Numéro mobile money';

  @override
  String get payPhoneHint => '6XX XX XX XX';

  @override
  String get payPhoneInvalid =>
      'Saisissez un numéro mobile camerounais, par exemple 6 53 45 67 89.';

  @override
  String get payOperatorUnknown =>
      'L\'opérateur sera vérifié au moment du paiement.';

  @override
  String get payOperatorChange => 'Changer d\'opérateur';

  @override
  String get payOperatorPick => 'Chez quel opérateur est ce numéro ?';

  @override
  String payOperatorUnavailable(String operator) {
    return '$operator n\'est pas disponible pour le moment.';
  }

  @override
  String get payLinePrice => 'Prix';

  @override
  String get payLineFee => 'Frais mobile money';

  @override
  String get payLineTotal => 'Total';

  @override
  String get payFeeNote =>
      'Les frais couvrent le coût du transfert de l\'argent.';

  @override
  String get payTitleSubscription => 'Payer votre pass de bus';

  @override
  String payTitleInstallment(String part) {
    return 'Payer la tranche $part';
  }

  @override
  String paySubmit(String amount) {
    return 'Payer $amount';
  }

  @override
  String get payWaitingTitle => 'Regardez votre téléphone';

  @override
  String payWaitingBody(String amount, String operator) {
    return 'Confirmez le paiement de $amount avec votre code $operator.';
  }

  @override
  String get payWaitingNote =>
      'Cet écran se met à jour tout seul. Vous pouvez fermer l\'application : nous vous préviendrons quand ce sera fait.';

  @override
  String get payUssdTitle => 'Rien sur votre téléphone ?';

  @override
  String payUssdDial(String code) {
    return 'Sur le téléphone qui paie, composez $code';
  }

  @override
  String get payUssdPin => 'Saisissez votre code PIN pour valider le paiement.';

  @override
  String get payUssdBack => 'Revenez ici et vérifiez à nouveau.';

  @override
  String payUssdCall(String code) {
    return 'Composer $code';
  }

  @override
  String payUssdCopy(String code) {
    return 'Copier $code';
  }

  @override
  String get payUssdCopied => 'Code copié.';

  @override
  String get payReceiptPaid => 'Payé';

  @override
  String get payReceiptRefunding => 'En cours de remboursement';

  @override
  String get payReceiptOperator => 'Réseau';

  @override
  String get payReceiptPayer => 'Payé depuis';

  @override
  String get payReceiptDate => 'Date';

  @override
  String get payReceiptTxn => 'Identifiant de transaction';

  @override
  String get payWaitingCheck => 'J\'ai confirmé, vérifier';

  @override
  String get payDoneTitle => 'Paiement reçu';

  @override
  String get payDoneSubscription => 'Votre pass de bus est actif.';

  @override
  String get payDoneInstallment => 'Cette tranche est payée.';

  @override
  String get payFailedTitle => 'Paiement non abouti';

  @override
  String get payFailedNothingTaken => 'Rien n\'a été prélevé sur votre compte.';

  @override
  String get payFailNotApproved =>
      'Le paiement n\'a pas été confirmé avec votre code à temps.';

  @override
  String get payFailBalance => 'Le solde du compte est insuffisant.';

  @override
  String get payFailNotFound =>
      'Ce numéro n\'a pas de compte chez cet opérateur. Vérifiez le numéro ou l\'opérateur.';

  @override
  String get payFailLimit => 'Le compte a atteint sa limite.';

  @override
  String get payFailOtherPending =>
      'Un autre paiement attend sur ce téléphone. Terminez-le ou annulez-le d\'abord.';

  @override
  String get payFailOperatorDown =>
      'L\'opérateur n\'est pas disponible pour le moment. Réessayez plus tard, ou utilisez l\'autre opérateur.';

  @override
  String get payFailAmount => 'L\'opérateur n\'accepte pas ce montant.';

  @override
  String get payFailNumber => 'Ce numéro a été refusé.';

  @override
  String get payFailGeneric => 'Le paiement n\'a pas pu aboutir.';

  @override
  String get payRetry => 'Réessayer';

  @override
  String get paySendReceiptInstead => 'Envoyer un reçu à la place';

  @override
  String get payAttention =>
      'Nous vérifions ce paiement. Vous n\'avez rien d\'autre à faire.';

  @override
  String get payRefunding =>
      'Ce paiement n\'a pas pu être utilisé et vous est remboursé en entier.';

  @override
  String get payErrorUnavailable =>
      'Le mobile money n\'est pas disponible pour le moment. Vous pouvez envoyer un reçu à la place.';

  @override
  String get payErrorInProgress => 'Un paiement est déjà en cours pour ceci.';

  @override
  String get payErrorTooMany => 'Trop de tentatives. Réessayez dans une heure.';

  @override
  String get payErrorNotPayable => 'Ceci ne peut plus être payé.';

  @override
  String get payAwaitingTitle => 'En attente de votre paiement';

  @override
  String get payAwaitingBody =>
      'Payez par mobile money pour activer votre pass, ou envoyez un reçu à la place.';

  @override
  String get payNow => 'Payer maintenant';

  @override
  String get payInstallmentMobile => 'Payer par mobile money';

  @override
  String get paymentsTitle => 'Paiements';

  @override
  String paymentReceiptNo(String number) {
    return 'Reçu $number';
  }

  @override
  String get accountDeletePaymentInProgress =>
      'Un paiement ou un remboursement à votre nom est encore en cours. Attendez qu\'il soit terminé, puis redemandez.';

  @override
  String get refundAsk => 'Demander un remboursement';

  @override
  String get refundAskTitle => 'Demander un remboursement à votre école';

  @override
  String get refundAskBody =>
      'Votre école décide, et peut rembourser tout ou partie du prix. Les frais mobile money ne sont pas remboursés : ils ont payé les transferts.';

  @override
  String get refundReasonLabel => 'Pourquoi le demandez-vous ?';

  @override
  String get refundReasonHint => 'Par exemple : je quitte l\'école ce mois-ci';

  @override
  String get refundReasonShort => 'Écrivez au moins 10 caractères.';

  @override
  String get refundSend => 'Envoyer la demande';

  @override
  String get refundSent => 'Votre demande a été envoyée à votre école.';

  @override
  String get refundNotRefundable => 'Ce paiement ne peut plus être remboursé.';

  @override
  String get refundRequested =>
      'Remboursement demandé : votre école va décider.';

  @override
  String refundOnItsWay(String amount) {
    return 'Remboursement de $amount en route vers votre compte mobile money.';
  }

  @override
  String refundDone(String amount) {
    return 'Remboursé : $amount.';
  }

  @override
  String get refundDeclined => 'Remboursement non accordé.';

  @override
  String get refundDelayed =>
      'Le remboursement n\'a pas encore pu être envoyé. Votre école peut le renvoyer.';

  @override
  String refundReceiptNo(String number) {
    return 'Reçu de remboursement $number';
  }

  @override
  String get pushForegroundRefund => 'Du nouveau sur votre remboursement.';

  @override
  String get legalPayments => 'Paiements et remboursements';

  @override
  String get legalPaymentsBody =>
      'Payer dans l\'application, frais et remboursements';

  @override
  String opsStaffRequestsLeft(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Vous pouvez encore demander $count fois.',
      one: 'Vous pouvez encore demander 1 fois.',
    );
    return '$_temp0';
  }

  @override
  String get opsStaffRequestsUsedUp =>
      'Vous avez utilisé toutes vos demandes d’accès du personnel. Demandez à l’administrateur de votre école de vous inviter : l’application s’ouvre dès qu’il le fait.';

  @override
  String get opsTripReminderTitle => 'Votre trajet est-il terminé ?';

  @override
  String get opsTripReminderBody =>
      'Votre trajet est toujours en cours. S\'il est terminé, arrêtez-le pour que les étudiants voient que le bus s\'est arrêté.';

  @override
  String get opsTripAtCampusTitle => 'Vous êtes au campus';

  @override
  String get opsTripAtCampusBody =>
      'Votre trajet est arrivé au campus. Si tout le monde est descendu, terminez le trajet.';

  @override
  String get opsTripReminderAction => 'Terminer le trajet';

  @override
  String get opsTripEndedFromReminder => 'Trajet terminé.';

  @override
  String get opsTripEndFromReminderFailed =>
      'Le trajet n\'a pas pu être terminé. Ouvrez-le pour réessayer.';
}
