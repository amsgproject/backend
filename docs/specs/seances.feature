# language: fr
Fonctionnalité: Programmation, consultation, suivi du bilan horaire et cycle de vie des séances d'enseignement d'une classe
  Afin de matérialiser le démarrage et la progression de chaque enseignement du programme suivi par une classe
  En tant que responsable pédagogique
  Je veux programmer, consulter, modifier et annuler des séances d'enseignement pour une classe tout en maîtrisant son agenda et le volume horaire annuel prévu par matière

  # ---------------------------------------------------------------------------
  # 1. Consultation
  # ---------------------------------------------------------------------------

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-CONS-001-v1] Consulter la liste globale des séances d'une classe active sans séance programmée, y compris lorsqu'elle ne suit encore aucun programme
    Étant donné une classe active "4ème A" suivant le programme "Tronc Commun 4ème" mais sans aucune séance programmée
    Et une classe active "4ème C" qui ne suit encore aucun programme pédagogique
    Quand je consulte l'ensemble des séances de "4ème A"
    Alors aucune séance n'est retournée
    Et quand je consulte l'ensemble des séances de "4ème C"
    Alors aucune séance n'est retournée sans générer d'erreur

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-CONS-002-v1] Consulter les séances actives d'une classe par ordre chronologique et rejeter la consultation d'une classe introuvable
    Étant donné une classe active "4ème A" ayant une séance de "Mathématiques" le "2026-10-15" à "14:00" et une séance d'"Anglais" le "2026-10-12" à "08:00"
    Et une classe "4ème Z" supprimée
    Quand je consulte l'ensemble des séances de "4ème A"
    Alors les séances de "4ème A" sont restituées dans l'ordre chronologique du "2026-10-12" à "08:00" puis du "2026-10-15" à "14:00"
    Et quand je tente de consulter l'ensemble des séances d'une classe inconnue ou de "4ème Z"
    Alors l'opération est rejetée avec l'erreur explicite "CLASS_NOT_FOUND"

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-CONS-003-v1] Consulter uniquement les séances programmées pour un enseignement donné du programme d'une classe
    Étant donné une classe active "4ème A" suivant un programme comportant "Anglais" et "Mathématiques"
    Et deux séances d'"Anglais" et une séance de "Mathématiques" programmées pour "4ème A"
    Et une séance d'"Anglais" programmée pour une autre classe "4ème B" suivant le même programme
    Et une classe active "4ème C" sans programme attribué
    Quand je consulte les séances d'"Anglais" de "4ème A"
    Alors seules les deux séances d'"Anglais" de "4ème A" sont retournées
    Et toute demande de séances par enseignement pour une classe inconnue est rejetée avec "CLASS_NOT_FOUND"
    Et toute demande de séances par enseignement pour "4ème C" est rejetée avec "CLASS_WITHOUT_PROGRAM"
    Et toute demande de séances pour une matière "Philosophie" absente du programme de "4ème A" est rejetée avec "COURSE_NOT_IN_PROGRAM"

  # ---------------------------------------------------------------------------
  # 2. Programmation & règles de validité
  # ---------------------------------------------------------------------------

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-PROG-001-v1] Programmer une première séance sans préciser de durée applique la durée par défaut de 120 minutes
    Étant donné une classe active "4ème A" suivant un programme comportant l'enseignement "Anglais" doté de 20 heures annuelles
    Quand je programme une séance d'"Anglais" pour "4ème A" le "2026-10-12" à "08:00" sans préciser de durée
    Alors la séance d'"Anglais" est enregistrée pour "4ème A" le "2026-10-12" de "08:00" à "10:00" pour une durée de 120 minutes

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-PROG-002-v1] Programmer une séance avec une durée personnalisée d'au moins 120 minutes à une date passée ou future
    Étant donné une classe active "4ème A" suivant un programme comportant l'enseignement "Mathématiques" doté de 30 heures annuelles
    Quand je programme une séance de "Mathématiques" pour "4ème A" à une date passée "2026-09-10" à "13:30" pour 150 minutes
    Et que je programme une séance de "Mathématiques" pour "4ème A" à une date future "2027-03-18" à "09:00" pour 180 minutes
    Alors les deux séances sont enregistrées avec leurs dates respectives et leurs durées exactes de 150 minutes et 180 minutes

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-PROG-003-v1] Programmer plusieurs séances sur différentes matières tout en isolant les séances propres à chaque classe
    Étant donné les classes actives "4ème A" et "4ème B" suivant le même programme comportant "Anglais" (20 heures) et "Mathématiques" (30 heures)
    Quand je programme pour "4ème A" une séance d'"Anglais" le "2026-10-12" à "08:00" et une séance de "Mathématiques" le "2026-10-13" à "10:00"
    Et que je programme pour "4ème B" une séance d'"Anglais" le "2026-10-14" à "14:00"
    Alors la consultation des séances de "4ème A" restitue uniquement ses deux séances
    Et la consultation des séances de "4ème B" restitue uniquement sa séance du "2026-10-14"

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-PROG-004-v1] Rejeter la programmation d'une séance sur une classe inexistante ou supprimée
    Étant donné une classe "4ème Z" supprimée qui suivait un programme comportant "Anglais"
    Quand je tente de programmer une séance d'"Anglais" le "2026-10-12" à "08:00" pour une classe inconnue ou pour "4ème Z"
    Alors l'opération est rejetée avec l'erreur explicite "CLASS_NOT_FOUND"

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-PROG-005-v1] Rejeter la programmation d'une séance sur une classe active qui ne suit aucun programme
    Étant donné une classe active "4ème C" sans aucun programme attribué
    Quand je tente de programmer une séance d'"Anglais" pour "4ème C" le "2026-10-12" à "08:00"
    Alors l'opération est rejetée avec l'erreur explicite "CLASS_WITHOUT_PROGRAM"

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-PROG-006-v1] Rejeter la programmation d'une séance pour une matière absente du programme suivi par la classe
    Étant donné une classe active "4ème A" suivant un programme qui contient uniquement "Anglais"
    Quand je tente de programmer une séance d'"Espagnol" pour "4ème A" le "2026-10-12" à "08:00"
    Alors l'opération est rejetée avec l'erreur explicite "COURSE_NOT_IN_PROGRAM"

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-PROG-007-v1] Rejeter la programmation d'une séance dont la date calendaire est invalide
    Étant donné une classe active "4ème A" suivant un programme comportant "Anglais" (20 heures)
    Quand je tente de programmer une séance d'"Anglais" pour "4ème A" à une date inexistante "2026-02-30" ou mal formée "12/10/2026" à "08:00"
    Alors l'opération est rejetée avec l'erreur explicite "TEACHING_SESSION_DATE_INVALID"

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-PROG-008-v1] Rejeter la programmation d'une séance dont l'heure de début est invalide
    Étant donné une classe active "4ème A" suivant un programme comportant "Anglais" (20 heures)
    Quand je tente de programmer une séance d'"Anglais" pour "4ème A" le "2026-10-12" avec une heure de début invalide telle que "24:00", "25:30" ou "08:60"
    Alors l'opération est rejetée avec l'erreur explicite "TEACHING_SESSION_START_TIME_INVALID"

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-PROG-009-v1] Rejeter la programmation d'une séance dont la durée est inférieure à 120 minutes ou non entière
    Étant donné une classe active "4ème A" suivant un programme comportant "Anglais" (20 heures)
    Quand je tente de programmer une séance d'"Anglais" pour "4ème A" le "2026-10-12" à "08:00" avec une durée de 119 minutes, 60 minutes, 0 minute ou 120,5 minutes
    Alors l'opération est rejetée avec l'erreur explicite "TEACHING_SESSION_DURATION_INVALID"

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-PROG-010-v1] Exiger qu'une séance se termine dans la même journée au plus tard à 24:00
    Étant donné une classe active "4ème A" suivant un programme comportant "Anglais" (20 heures)
    Quand je tente de programmer une séance d'"Anglais" pour "4ème A" le "2026-10-12" à "22:01" pour 120 minutes
    Alors l'opération est rejetée avec l'erreur explicite "TEACHING_SESSION_EXCEEDS_DAY"
    Et quand je programme une séance d'"Anglais" pour "4ème A" le "2026-10-12" à "22:00" pour 120 minutes
    Alors la séance se terminant exactement à "24:00" est acceptée

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-PROG-011-v1] Rejeter toute séance chevauchant une autre séance déjà programmée le même jour pour la même classe
    Étant donné une classe active "4ème A" suivant un programme comportant "Anglais" (20 heures) et "Mathématiques" (20 heures)
    Et une séance d'"Anglais" déjà programmée pour "4ème A" le "2026-10-12" de "09:00" à "11:00"
    Quand je tente de programmer pour "4ème A" le "2026-10-12" une séance de "Mathématiques" débutant à "09:00", à "10:00" ou à "08:00" pour 120 minutes
    Alors l'opération est rejetée avec l'erreur explicite "TEACHING_SESSION_OVERLAP"

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-PROG-012-v1] Autoriser les séances consécutives le même jour dans une même classe ainsi que les créneaux simultanés entre classes distinctes
    Étant donné les classes actives "4ème A" et "4ème B" suivant un programme comportant "Anglais" (20 heures) et "Mathématiques" (20 heures)
    Et une séance d'"Anglais" programmée pour "4ème A" le "2026-10-12" de "08:00" à "10:00"
    Quand je programme pour "4ème A" une séance consécutive de "Mathématiques" le "2026-10-12" de "10:00" à "12:00"
    Et que je programme pour "4ème B" une séance d'"Anglais" le "2026-10-12" sur le même créneau de "08:00" à "10:00"
    Alors ces deux séances sont acceptées sans conflit horaire

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-PROG-013-v1] Rejeter dès la première séance une durée dépassant le volume horaire annuel de l'enseignement
    Étant donné une classe active "4ème A" suivant un programme comportant "Initiation Civique" (1 heure annuelle, soit 60 minutes) et "Atelier Lecture" (2 heures annuelles, soit 120 minutes)
    Quand je tente de programmer une première séance d'"Initiation Civique" de 120 minutes pour "4ème A" le "2026-10-12" à "08:00"
    Alors l'opération est rejetée avec l'erreur explicite "TEACHING_SESSION_HOURS_EXCEEDED"
    Et quand je tente de programmer une première séance d'"Atelier Lecture" de 121 minutes pour "4ème A" le "2026-10-12" à "08:00"
    Alors l'opération est rejetée avec l'erreur explicite "TEACHING_SESSION_HOURS_EXCEEDED"

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-PROG-014-v1] Autoriser le cumul de séances jusqu'à épuisement exact du volume annuel puis rejeter tout dépassement
    Étant donné une classe active "4ème A" suivant un programme comportant "Histoire" doté de 4 heures annuelles (240 minutes)
    Et une première séance d'"Histoire" de 120 minutes déjà programmée pour "4ème A" le "2026-10-12" à "08:00"
    Quand je programme une deuxième séance d'"Histoire" de 120 minutes pour "4ème A" le "2026-10-19" à "08:00"
    Alors la deuxième séance est acceptée et porte le cumul programmé à 240 minutes sur 240
    Et quand je tente de programmer une troisième séance d'"Histoire" de 120 minutes pour "4ème A" le "2026-10-26" à "08:00"
    Alors l'opération est rejetée avec l'erreur explicite "TEACHING_SESSION_HOURS_EXCEEDED"

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-PROG-015-v1] Isoler strictement le plafond du volume horaire entre enseignements d'une même classe et entre classes partageant le même programme
    Étant donné les classes actives "4ème A" et "4ème B" suivant le même programme comportant "Atelier Lecture" (2 heures, soit 120 minutes) et "Mathématiques" (10 heures, soit 600 minutes)
    Et une séance d'"Atelier Lecture" de 120 minutes déjà programmée pour "4ème A" le "2026-10-12" à "08:00", épuisant son quota d'"Atelier Lecture"
    Quand je programme une séance de "Mathématiques" de 120 minutes pour "4ème A" le "2026-10-13" à "08:00"
    Et que je programme une séance d'"Atelier Lecture" de 120 minutes pour "4ème B" le "2026-10-12" à "08:00"
    Alors ces deux programmations sont acceptées

  # ---------------------------------------------------------------------------
  # 3. Suivi du bilan horaire
  # ---------------------------------------------------------------------------

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-SUIV-001-v1] Consulter le bilan horaire d'un enseignement non encore démarré pour une classe
    Étant donné une classe active "4ème A" suivant un programme comportant "Anglais" doté de 20 heures annuelles
    Et aucune séance d'"Anglais" n'est encore programmée pour "4ème A"
    Quand je consulte le bilan horaire d'"Anglais" pour "4ème A"
    Alors l'enseignement apparaît comme non démarré avec 1200 minutes prévues au programme, 0 minute programmée, 1200 minutes restantes et 0 séance active

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-SUIV-002-v1] Consulter la progression du bilan horaire d'un enseignement démarré au fil des séances programmées
    Étant donné une classe active "4ème A" suivant un programme comportant "Histoire" doté de 5 heures annuelles (300 minutes)
    Quand je programme pour "4ème A" une séance d'"Histoire" de 120 minutes le "2026-10-12" à "08:00" puis une séance de 150 minutes le "2026-10-19" à "08:00"
    Et que je consulte le bilan horaire d'"Histoire" pour "4ème A"
    Alors l'enseignement apparaît comme démarré avec 300 minutes prévues, 270 minutes programmées, 30 minutes restantes et 2 séances actives

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-SUIV-003-v1] Isoler le bilan horaire par couple classe et enseignement entre plusieurs matières et plusieurs classes
    Étant donné les classes actives "4ème A" et "4ème B" suivant le même programme comportant "Anglais" (10 heures, soit 600 minutes) et "Mathématiques" (8 heures, soit 480 minutes)
    Et une séance d'"Anglais" de 180 minutes programmée uniquement pour "4ème A"
    Quand je consulte le bilan horaire pour "4ème A" et pour "4ème B"
    Alors "4ème A" affiche 180 minutes programmées et 420 minutes restantes en "Anglais", et 0 minute programmée sur 480 en "Mathématiques"
    Et "4ème B" affiche 0 minute programmée et 600 minutes restantes en "Anglais"

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-SUIV-004-v1] Rejeter la consultation du bilan horaire pour une classe introuvable ou une classe sans programme attribué
    Étant donné une classe "4ème Z" supprimée et une classe active "4ème C" sans programme attribué
    Quand je tente de consulter le bilan horaire pour une classe inconnue ou pour "4ème Z"
    Alors l'opération est rejetée avec l'erreur explicite "CLASS_NOT_FOUND"
    Et quand je tente de consulter le bilan horaire pour "4ème C"
    Alors l'opération est rejetée avec l'erreur explicite "CLASS_WITHOUT_PROGRAM"

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-SUIV-005-v1] Rejeter la consultation du bilan horaire d'une matière absente du programme de la classe
    Étant donné une classe active "4ème A" suivant un programme qui contient uniquement "Anglais"
    Quand je tente de consulter le bilan horaire de "Physique-Chimie" pour "4ème A"
    Alors l'opération est rejetée avec l'erreur explicite "COURSE_NOT_IN_PROGRAM"

  # ---------------------------------------------------------------------------
  # 4. Cycle de vie : annulation et modification
  # ---------------------------------------------------------------------------

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-CYCL-001-v1] Annuler une séance programmée restitue son crédit horaire et libère son créneau dans la classe
    Étant donné une classe active "4ème A" suivant un programme comportant "Atelier Lecture" doté de 2 heures annuelles (120 minutes)
    Et une séance d'"Atelier Lecture" de 120 minutes programmée pour "4ème A" le "2026-10-12" de "08:00" à "10:00"
    Quand j'annule cette séance de "4ème A"
    Alors la séance n'apparaît plus dans les séances actives de "4ème A"
    Et le bilan horaire d'"Atelier Lecture" pour "4ème A" revient à 0 minute programmée et 120 minutes disponibles
    Et je peux programmer une nouvelle séance de 120 minutes pour "4ème A" sur le créneau libéré du "2026-10-12" de "08:00" à "10:00"

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-CYCL-002-v1] Rejeter l'annulation d'une séance inexistante, déjà annulée, étrangère à la classe ou sur une classe introuvable
    Étant donné une classe active "4ème A" ayant une séance déjà annulée
    Et une autre classe active "4ème B" ayant une séance active
    Quand je tente d'annuler pour "4ème A" une séance inconnue, la séance déjà annulée ou la séance appartenant à "4ème B"
    Alors l'opération est rejetée avec l'erreur explicite "TEACHING_SESSION_NOT_FOUND"
    Et quand je tente d'annuler une séance sur une classe inconnue ou supprimée
    Alors l'opération est rejetée avec l'erreur explicite "CLASS_NOT_FOUND"

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-CYCL-003-v1] Modifier la date ou l'horaire d'une séance sans redéfinir sa durée conserve sa durée actuelle et exclut toute auto-collision
    Étant donné une classe active "4ème A" suivant un programme comportant "Mathématiques" doté de 10 heures annuelles (600 minutes)
    Et une séance de "Mathématiques" programmée pour "4ème A" le "2026-10-12" de "08:00" à "11:00" pour une durée de 180 minutes
    Quand je décale cette séance le même jour "2026-10-12" à "09:00" sans redéfinir sa durée
    Alors la modification est acceptée sans conflit avec son ancien créneau et la séance conserve sa durée actuelle de 180 minutes (de "09:00" à "12:00")
    Et quand je déplace ensuite cette séance au "2026-10-14" à "13:30" sans redéfinir sa durée
    Alors la séance est positionnée le "2026-10-14" de "13:30" à "16:30" avec sa durée conservée de 180 minutes

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-CYCL-004-v1] Modifier la durée d'une séance recalcule exactement le bilan horaire sans compter deux fois son ancienne durée
    Étant donné une classe active "4ème A" suivant un programme comportant "Histoire" doté de 4 heures annuelles (240 minutes)
    Et une séance d'"Histoire" de 180 minutes programmée pour "4ème A" le "2026-10-12" à "08:00"
    Quand je modifie cette séance pour porter sa durée à 240 minutes
    Alors la modification est acceptée
    Et le bilan horaire d'"Histoire" pour "4ème A" indique 240 minutes programmées et 0 minute restante

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-CYCL-005-v1] Rejeter toute modification violant les règles intrinsèques de date, d'heure de début, de durée minimale ou de fin dans la journée
    Étant donné une classe active "4ème A" ayant une séance d'"Anglais" programmée le "2026-10-12" de "08:00" à "10:00" (120 minutes)
    Quand je tente de modifier cette séance avec une date invalide "2026-02-30"
    Alors l'opération est rejetée avec "TEACHING_SESSION_DATE_INVALID"
    Et quand je tente de modifier cette séance avec une heure de début invalide "25:00"
    Alors l'opération est rejetée avec "TEACHING_SESSION_START_TIME_INVALID"
    Et quand je tente de modifier cette séance avec une durée de 90 minutes
    Alors l'opération est rejetée avec "TEACHING_SESSION_DURATION_INVALID"
    Et quand je tente de modifier cette séance avec une heure de début à "22:30" pour 120 minutes
    Alors l'opération est rejetée avec "TEACHING_SESSION_EXCEEDS_DAY"
    Et la séance initiale du "2026-10-12" de "08:00" à "10:00" demeure inchangée

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-CYCL-006-v1] Rejeter toute modification provoquant un chevauchement avec une autre séance active ou un dépassement du volume horaire annuel
    Étant donné une classe active "4ème A" suivant un programme comportant "Histoire" doté de 5 heures annuelles (300 minutes) et "Anglais" doté de 10 heures annuelles
    Et une séance d'"Histoire" de 120 minutes programmée le "2026-10-12" de "08:00" à "10:00"
    Et une séance d'"Anglais" de 120 minutes programmée le "2026-10-12" de "10:00" à "12:00"
    Et une seconde séance d'"Histoire" de 120 minutes programmée le "2026-10-19" de "08:00" à "10:00"
    Quand je tente de décaler la première séance d'"Histoire" le "2026-10-12" à "09:00"
    Alors l'opération est rejetée avec "TEACHING_SESSION_OVERLAP"
    Et quand je tente d'allonger la seconde séance d'"Histoire" du "2026-10-19" à 200 minutes (soit un cumul de 320 minutes pour 300 prévues)
    Alors l'opération est rejetée avec "TEACHING_SESSION_HOURS_EXCEEDED"
    Et les séances initiales demeurent inchangées

  @actif @adr:ADR-0006-v1
  Scénario: [SEAN-CYCL-007-v1] Rejeter la modification d'une séance inexistante, déjà annulée, étrangère à la classe ou sur une classe introuvable
    Étant donné une classe active "4ème A" ayant une séance déjà annulée
    Et une autre classe active "4ème B" ayant une séance active
    Quand je tente de modifier pour "4ème A" une séance inconnue, la séance déjà annulée ou la séance appartenant à "4ème B"
    Alors l'opération est rejetée avec l'erreur explicite "TEACHING_SESSION_NOT_FOUND"
    Et quand je tente de modifier une séance sur une classe inconnue ou supprimée
    Alors l'opération est rejetée avec l'erreur explicite "CLASS_NOT_FOUND"

  # ---------------------------------------------------------------------------
  # 5. Affectation d'un professeur et disponibilité sur créneau
  # ---------------------------------------------------------------------------

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-001-v1] Constater qu'une séance programmée sans désigner de professeur démarre sans professeur affecté
    Étant donné une classe active "4ème A" suivant un programme comportant "Anglais" (20 heures)
    Quand je programme une séance d'"Anglais" pour "4ème A" le "2026-10-12" à "08:00" sans désigner de professeur
    Alors la séance enregistrée apparaît sans aucun professeur affecté

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-002-v1] Affecter un professeur actif à une séance active sans professeur
    Étant donné une classe active "4ème A" ayant une séance d'"Anglais" programmée le "2026-10-12" de "08:00" à "10:00" sans professeur affecté
    Et un professeur actif "Claire Martin"
    Quand j'affecte le professeur "Claire Martin" à cette séance d'"Anglais"
    Alors le professeur "Claire Martin" apparaît comme affecté à cette séance

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-003-v1] Affecter n'importe quel professeur actif à une séance quelle que soit la matière enseignée
    Étant donné une classe active "4ème A" ayant une séance de "Mathématiques" programmée le "2026-10-13" de "10:00" à "12:00" sans professeur affecté
    Et un professeur actif "Karim Benali"
    Quand j'affecte le professeur "Karim Benali" à cette séance de "Mathématiques"
    Alors le professeur "Karim Benali" apparaît comme affecté à cette séance sans restriction d'habilitation par matière

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-004-v1] Affecter un même professeur actif sur plusieurs séances aux créneaux distincts tout en isolant chaque séance
    Étant donné les classes actives "4ème A" et "4ème B" suivant un programme comportant "Anglais" (20 heures) et "Histoire" (20 heures)
    Et une séance d'"Anglais" pour "4ème A" le "2026-10-12" de "08:00" à "10:00"
    Et une séance d'"Histoire" pour "4ème B" le "2026-10-12" de "14:00" à "16:00"
    Et une séance d'"Anglais" pour "4ème B" le "2026-10-13" de "08:00" à "10:00"
    Et les professeurs actifs "Claire Martin" et "Paul Durand"
    Quand j'affecte "Claire Martin" à la séance du "2026-10-12" de "08:00" à "10:00" de "4ème A" ainsi qu'à la séance du "2026-10-12" de "14:00" à "16:00" de "4ème B"
    Alors ces deux séances portent l'affectation de "Claire Martin" tandis que la séance du "2026-10-13" de "4ème B" demeure sans professeur

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-005-v1] Rejeter toute double affectation d'un autre ou du même professeur sur une séance déjà pourvue
    Étant donné une séance active d'"Anglais" de "4ème A" le "2026-10-12" de "08:00" à "10:00" déjà affectée au professeur actif "Claire Martin"
    Et un autre professeur actif "Paul Durand"
    Quand je tente d'affecter "Paul Durand" ou à nouveau "Claire Martin" à cette même séance
    Alors l'opération est rejetée avec l'erreur explicite "SEANCE_A_DEJA_UN_PROFESSEUR"
    Et le professeur "Claire Martin" demeure affecté à la séance

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-006-v1] Rejeter l'affectation d'un professeur inexistant, supprimé ou désactivé à une séance active
    Étant donné une séance active d'"Anglais" de "4ème A" le "2026-10-12" de "08:00" à "10:00" sans professeur affecté
    Et un professeur "Luc Moreau" désactivé et un professeur "Jean Dupuis" supprimé
    Quand je tente d'affecter à cette séance un professeur inconnu, "Luc Moreau" ou "Jean Dupuis"
    Alors l'opération est rejetée avec l'erreur explicite "PROFESSEUR_INTROUVABLE"
    Et la séance demeure sans professeur affecté

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-007-v1] Rejeter l'affectation d'un professeur sur une séance inexistante ou déjà annulée
    Étant donné un professeur actif "Claire Martin"
    Et une séance d'"Anglais" de "4ème A" déjà annulée
    Quand je tente d'affecter "Claire Martin" à une séance inconnue ou à cette séance déjà annulée
    Alors l'opération est rejetée avec l'erreur explicite "SEANCE_INTROUVABLE"

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-008-v1] Retirer explicitement le professeur d'une séance active permet ensuite d'y affecter un autre professeur sans impacter ses autres séances
    Étant donné le professeur actif "Claire Martin" affecté à une séance de "4ème A" le "2026-10-12" de "08:00" à "10:00" et à une séance de "4ème B" le "2026-10-13" de "08:00" à "10:00"
    Et un autre professeur actif "Paul Durand"
    Quand je retire le professeur de la séance de "4ème A" du "2026-10-12"
    Alors la séance de "4ème A" du "2026-10-12" redevient sans professeur affecté tandis que "Claire Martin" reste affectée à la séance de "4ème B" du "2026-10-13"
    Et je peux désormais affecter "Paul Durand" à la séance de "4ème A" du "2026-10-12"

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-009-v1] Rejeter le retrait de professeur sur une séance active qui n'a aucun professeur affecté
    Étant donné une séance active d'"Anglais" de "4ème A" le "2026-10-12" de "08:00" à "10:00" sans professeur affecté
    Quand je tente de retirer le professeur de cette séance
    Alors l'opération est rejetée avec l'erreur explicite "SEANCE_SANS_PROFESSEUR"

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-010-v1] Rejeter le retrait de professeur sur une séance inexistante ou déjà annulée
    Étant donné une séance d'"Anglais" de "4ème A" déjà annulée
    Quand je tente de retirer le professeur d'une séance inconnue ou de cette séance déjà annulée
    Alors l'opération est rejetée avec l'erreur explicite "SEANCE_INTROUVABLE"

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-011-v1] Rejeter l'affectation d'un professeur déjà occupé sur une autre séance active au créneau chevauchant le même jour
    Étant donné le professeur actif "Claire Martin" déjà affecté à une séance d'"Anglais" de "4ème A" le "2026-10-12" de "09:00" à "11:00"
    Et une séance de "Mathématiques" programmée pour une autre classe "4ème B" le même jour "2026-10-12" de "10:00" à "12:00" sans professeur affecté
    Quand je tente d'affecter "Claire Martin" à cette séance de "4ème B" du "2026-10-12" de "10:00" à "12:00"
    Alors l'opération est rejetée avec l'erreur explicite "PROFESSEUR_CHEVAUCHEMENT_HORAIRE"
    Et la séance de "4ème B" demeure sans professeur affecté

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-012-v1] Autoriser un même professeur sur deux séances consécutives le même jour ainsi que deux professeurs distincts sur un même créneau dans deux classes
    Étant donné le professeur actif "Claire Martin" affecté à une séance d'"Anglais" de "4ème A" le "2026-10-12" de "08:00" à "10:00"
    Et un autre professeur actif "Paul Durand"
    Et une séance d'"Anglais" pour "4ème B" le "2026-10-12" de "08:00" à "10:00" sans professeur
    Et une séance d'"Histoire" pour "4ème B" le "2026-10-12" de "10:00" à "12:00" sans professeur
    Quand j'affecte "Claire Martin" à la séance consécutive de "4ème B" de "10:00" à "12:00"
    Et que j'affecte "Paul Durand" à la séance simultanée de "4ème B" de "08:00" à "10:00"
    Alors ces deux affectations sont acceptées sans conflit de disponibilité

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-013-v1] Programmer une nouvelle séance en lui affectant d'emblée un professeur actif disponible
    Étant donné une classe active "4ème A" suivant un programme comportant "Anglais" (20 heures)
    Et un professeur actif "Claire Martin" libre le "2026-10-15" de "08:00" à "10:00"
    Quand je programme une séance d'"Anglais" pour "4ème A" le "2026-10-15" à "08:00" pour 120 minutes en désignant le professeur "Claire Martin"
    Alors la séance est créée et immédiatement affectée au professeur "Claire Martin"

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-014-v1] Rejeter sans séance orpheline la programmation d'une séance avec un professeur inexistant, supprimé ou désactivé
    Étant donné une classe active "4ème A" suivant un programme comportant "Anglais" (20 heures) sans aucune séance programmée
    Et un professeur "Luc Moreau" désactivé
    Quand je tente de programmer une séance d'"Anglais" pour "4ème A" le "2026-10-15" à "08:00" en désignant un professeur inconnu ou "Luc Moreau"
    Alors l'opération est rejetée avec l'erreur explicite "PROFESSEUR_INTROUVABLE"
    Et aucune séance orpheline n'est enregistrée pour "4ème A" et 0 minute n'est consommée sur le bilan horaire d'"Anglais"

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-015-v1] Rejeter sans séance orpheline la programmation d'une séance avec un professeur déjà occupé sur un créneau chevauchant
    Étant donné le professeur actif "Claire Martin" déjà affecté à une séance de "4ème A" le "2026-10-15" de "08:00" à "10:00"
    Et une autre classe active "4ème B" suivant un programme comportant "Anglais" (20 heures) sans aucune séance programmée
    Quand je tente de programmer une séance d'"Anglais" pour "4ème B" le "2026-10-15" à "09:00" pour 120 minutes en désignant "Claire Martin"
    Alors l'opération est rejetée avec l'erreur explicite "PROFESSEUR_CHEVAUCHEMENT_HORAIRE"
    Et aucune séance orpheline n'est enregistrée pour "4ème B" et 0 minute n'est consommée sur son bilan horaire

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-016-v1] Libérer immédiatement le créneau horaire d'un professeur lors de son retrait ou de l'annulation de la séance
    Étant donné le professeur actif "Claire Martin" affecté à une séance de "4ème A" le "2026-10-12" de "08:00" à "10:00" et à une séance de "4ème A" le "2026-10-13" de "08:00" à "10:00"
    Et deux séances sans professeur pour "4ème B" le "2026-10-12" de "08:00" à "10:00" et le "2026-10-13" de "08:00" à "10:00"
    Quand je retire "Claire Martin" de la séance de "4ème A" du "2026-10-12"
    Et que j'annule la séance de "4ème A" du "2026-10-13"
    Alors je peux affecter "Claire Martin" aux deux séances de "4ème B" du "2026-10-12" et du "2026-10-13" de "08:00" à "10:00"

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-017-v1] Conserver l'affectation du professeur et exclure tout auto-conflit lors de la modification horaire ou de durée d'une séance affectée
    Étant donné une séance active d'"Anglais" de "4ème A" programmée le "2026-10-12" de "08:00" à "10:00" (120 minutes) et affectée au professeur actif "Claire Martin"
    Quand je modifie cette séance le même jour "2026-10-12" pour la placer à "09:00" avec une durée de 180 minutes
    Alors la modification est acceptée sans auto-conflit sur "09:00"–"10:00"
    Et la séance du "2026-10-12" de "09:00" à "12:00" conserve le professeur "Claire Martin"

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-018-v1] Rejeter la modification d'une séance affectée lorsque son nouveau créneau chevauche une autre séance active du même professeur
    Étant donné le professeur actif "Claire Martin" affecté à une séance de "4ème A" le "2026-10-12" de "08:00" à "10:00" ainsi qu'à une séance de "4ème B" le "2026-10-12" de "11:00" à "13:00"
    Quand je tente de décaler la séance de "4ème A" le "2026-10-12" à "10:00" pour 120 minutes ou d'allonger sa durée initiale de "08:00" à 240 minutes
    Alors l'opération est rejetée avec l'erreur explicite "PROFESSEUR_CHEVAUCHEMENT_HORAIRE"
    Et la séance de "4ème A" demeure le "2026-10-12" de "08:00" à "10:00" avec le professeur "Claire Martin"

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-019-v1] Consulter le planning d'un professeur actif sans aucune séance affectée retourne une liste vide
    Étant donné un professeur actif "Claire Martin" qui n'est affecté à aucune séance
    Quand je consulte le planning du professeur "Claire Martin"
    Alors aucune séance n'est retournée et le total de séances du planning est de 0

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-020-v1] Consulter le planning d'un professeur actif restitue par ordre chronologique ses seules séances actives actuellement affectées
    Étant donné les professeurs actifs "Claire Martin" et "Paul Durand"
    Et une séance de "4ème B" le "2026-10-15" de "14:00" à "16:00" affectée à "Claire Martin"
    Et une séance de "4ème A" le "2026-10-12" de "10:00" à "12:00" affectée à "Claire Martin"
    Et une séance de "4ème A" le "2026-10-12" de "08:00" à "10:00" affectée à "Claire Martin"
    Et une séance annulée du "2026-10-11" qui était affectée à "Claire Martin"
    Et une séance active du "2026-10-14" dont "Claire Martin" a été retirée
    Et une séance active du "2026-10-16" affectée à "Paul Durand"
    Quand je consulte le planning du professeur "Claire Martin"
    Alors seules ses 3 séances actives actuelles sont retournées dans l'ordre chronologique du "2026-10-12" à "08:00", puis du "2026-10-12" à "10:00", puis du "2026-10-15" à "14:00"

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-021-v1] Consulter le planning d'un professeur actif de façon paginée dans l'ordre chronologique
    Étant donné un professeur actif "Claire Martin" affecté à trois séances actives les "2026-10-12" à "08:00", "2026-10-13" à "08:00" et "2026-10-14" à "08:00"
    Quand je consulte la page 1 du planning de "Claire Martin" avec une taille de page de 2 séances
    Alors 2 séances sont retournées ("2026-10-12" puis "2026-10-13") avec un total global de 3 séances
    Et quand je consulte la page 2 du planning de "Claire Martin" avec une taille de page de 2 séances
    Alors la dernière séance ("2026-10-14") est retournée avec un total global de 3 séances

  @actif @adr:ADR-0007-v1
  Scénario: [SEAN-AFFE-022-v1] Rejeter la consultation du planning d'un professeur inexistant, supprimé ou désactivé
    Étant donné un professeur "Luc Moreau" désactivé et un professeur "Jean Dupuis" supprimé
    Quand je tente de consulter le planning d'un professeur inconnu, de "Luc Moreau" ou de "Jean Dupuis"
    Alors l'opération est rejetée avec l'erreur explicite "PROFESSEUR_INTROUVABLE"
