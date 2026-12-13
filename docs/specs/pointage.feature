# language: fr
Fonctionnalité: Pointer son arrivée à une séance affectée
  Le professeur scanne le QR de la borne.
  L'école décide de la fenêtre autorisée et de l'heure du pointage.

  @actif @adr:ADR-0008-v1
  Scénario: [POIN-ARRI-001-v1] Créditer toute la séance lors d'une arrivée autorisée
    Étant donné un professeur actif affecté à une séance de 120 minutes à 08:00
    Et un QR valide et une fenêtre de 30 minutes avant et après le début
    Quand il scanne à 08:10
    Alors son arrivée est acceptée pour cette séance
    Et 120 minutes lui sont créditées

  @actif @adr:ADR-0008-v1
  Plan du scénario: [POIN-ARRI-002-v1] Inclure les bornes de la fenêtre
    Étant donné une séance à 08:00 et une fenêtre de 30 minutes avant et après
    Quand le professeur affecté scanne un QR valide à <heure>
    Alors son arrivée est acceptée
    Exemples:
      | heure |
      | 07:30 |
      | 08:30 |

  @actif @adr:ADR-0008-v1
  Scénario: [POIN-ARRI-003-v1] Refuser un second pointage de la même séance
    Étant donné que le professeur a déjà pointé sa seule séance éligible
    Quand il scanne à nouveau dans la fenêtre autorisée
    Alors son arrivée est refusée car le pointage est déjà effectué
    Et aucune minute supplémentaire ne lui est créditée

  @actif @adr:ADR-0008-v1
  Scénario: [POIN-ARRI-004-v1] Refuser une arrivée tardive pendant le cours
    Étant donné une séance de 120 minutes à 08:00 et une fermeture du pointage à 08:30
    Quand le professeur affecté scanne un QR valide à 08:31
    Alors son arrivée est refusée car la fenêtre autorisée est dépassée

  @actif @adr:ADR-0008-v1
  Scénario: [POIN-ARRI-005-v1] Refuser un pointage sans séance affectée
    Étant donné un professeur sans séance affectée autour de l'heure actuelle
    Quand il scanne un QR valide
    Alors son arrivée est refusée car aucune séance ne correspond

  @actif @adr:ADR-0008-v1
  Scénario: [POIN-ARRI-006-v1] Choisir la séance non pointée la plus proche
    Étant donné plusieurs séances affectées dont les fenêtres de pointage se recouvrent
    Quand le professeur scanne un QR valide
    Alors la séance non pointée dont le début est le plus proche est retenue
    Et à distance égale le début le plus ancien est prioritaire

  @actif @adr:ADR-0008-v1
  Scénario: [POIN-ARRI-007-v1] Accepter une fenêtre traversant minuit
    Étant donné une séance à 00:15 et une ouverture 30 minutes avant
    Quand le professeur affecté scanne un QR valide à 23:50 la veille
    Alors son arrivée est acceptée pour la séance du lendemain

  @actif @adr:ADR-0008-v1
  Scénario: [POIN-ARRI-008-v1] Consulter uniquement son historique personnel
    Étant donné deux professeurs ayant chacun des pointages
    Quand le premier consulte son historique
    Alors seuls ses pointages lui sont présentés du plus récent au plus ancien
    Et il peut consulter les pages suivantes

  @actif @adr:ADR-0008-v1
  Scénario: [POIN-ARRI-009-v1] Conserver le motif d'un refus
    Étant donné une tentative de pointage refusée
    Quand le refus est communiqué au professeur
    Alors son motif est conservé avec la tentative
    Et aucun pointage accepté n'est créé

  @actif @adr:ADR-0008-v1
  Scénario: [POIN-ARRI-010-v1] Refuser un QR qui n'est plus valide
    Étant donné un professeur qui scanne un QR expiré ou invalide
    Quand son arrivée est examinée
    Alors elle est refusée
    Et aucune minute ne lui est créditée
