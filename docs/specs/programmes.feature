# language: fr
Fonctionnalité: Gestion des programmes scolaires et de leurs maquettes pédagogiques
  Afin de définir les enseignements dispensés dans l'établissement
  En tant que responsable pédagogique
  Je veux créer, consulter, modifier et supprimer des programmes ainsi que les enseignements de leur maquette

  # ---------------------------------------------------------------------------
  # 1. Création et consultation de programmes
  # ---------------------------------------------------------------------------

  Scénario: [P1] Consulter la liste lorsqu'aucun programme n'existe
    Étant donné qu'aucun programme n'a été créé
    Quand je consulte la liste des programmes
    Alors la liste retournée est vide

  Scénario: [P2] Créer un programme avec uniquement un libellé
    Quand je crée un programme avec le libellé "Licence 1 Informatique" sans description et sans enseignement
    Alors je retrouve ce programme dans la liste avec un identifiant, le libellé "Licence 1 Informatique", aucune description et une maquette vide

  Scénario: [P3] Créer un programme avec un libellé et une description
    Quand je crée un programme avec le libellé "Master 1 IA" et la description "Parcours intelligence artificielle"
    Alors le programme est enregistré avec le libellé "Master 1 IA" et la description exacte "Parcours intelligence artificielle"

  Scénario: [P4] Nettoyer les espaces superflus autour du libellé à la création
    Quand je crée un programme avec le libellé "  Licence 2 Maths  "
    Alors le programme est enregistré avec le libellé "Licence 2 Maths"

  Scénario: [P5] Rejeter la création d'un programme avec un libellé vide ou uniquement composé d'espaces
    Quand je tente de créer un programme avec le libellé "   "
    Alors l'opération est rejetée avec l'erreur explicite "LIBELLE_PROGRAMME_INVALIDE"
    Et aucun programme n'est enregistré

  Scénario: [P6] Autoriser deux programmes différents à porter le même libellé
    Étant donné un programme créé avec le libellé "Licence 1"
    Quand je crée un deuxième programme avec le libellé "Licence 1"
    Alors les deux programmes reçoivent des identifiants distincts
    Et les deux apparaissent dans la liste des programmes

  Scénario: [P7] Consulter un programme par son identifiant parmi plusieurs programmes
    Étant donné plusieurs programmes enregistrés
    Quand je consulte un programme par son identifiant
    Alors je reçois exactement le programme correspondant

  Scénario: [P8] Rejeter la consultation d'un programme inexistant
    Quand je tente de consulter un programme avec un identifiant inconnu
    Alors l'opération est rejetée avec l'erreur explicite "PROGRAMME_INTROUVABLE"

  # ---------------------------------------------------------------------------
  # 2. Création d'un programme avec sa maquette d'enseignements
  # ---------------------------------------------------------------------------

  Scénario: [P9] Créer un programme avec des enseignements valides
    Étant donné que les cours "MATH-101" et "EPS-101" existent dans le référentiel
    Quand je crée un programme avec les enseignements "MATH-101" (60 heures) et "EPS-101" (1 heure)
    Alors le programme est enregistré avec ces deux enseignements et leurs volumes horaires annuels

  Scénario: [P10] Rejeter un enseignement au volume horaire annuel égal à 0 à la création
    Étant donné que les cours "MATH-101" et "EPS-101" existent dans le référentiel
    Quand je tente de créer un programme avec "MATH-101" (60 heures) suivi de "EPS-101" (0 heure)
    Alors l'opération est rejetée avec l'erreur explicite "VOLUME_HORAIRE_INVALIDE"
    Et aucun programme partiel n'est enregistré

  Scénario: [P11] Rejeter un enseignement au volume horaire annuel négatif à la création
    Étant donné que le cours "MATH-101" existe dans le référentiel
    Quand je tente de créer un programme avec "MATH-101" (-5 heures)
    Alors l'opération est rejetée avec l'erreur explicite "VOLUME_HORAIRE_INVALIDE"
    Et aucun programme partiel n'est enregistré

  Scénario: [P12] Rejeter un enseignement au volume horaire annuel non entier à la création
    Étant donné que le cours "MATH-101" existe dans le référentiel
    Quand je tente de créer un programme avec "MATH-101" (12.5 heures)
    Alors l'opération est rejetée avec l'erreur explicite "VOLUME_HORAIRE_INVALIDE"
    Et aucun programme partiel n'est enregistré

  Scénario: [P13] Rejeter deux enseignements du même cours dans la même maquette à la création
    Étant donné que le cours "MATH-101" existe dans le référentiel
    Quand je tente de créer un programme avec "MATH-101" (60 heures) puis "MATH-101" (30 heures)
    Alors l'opération est rejetée avec l'erreur explicite "MATIERE_DEJA_DANS_PROGRAMME"
    Et aucun programme partiel n'est enregistré

  Scénario: [P14] Rejeter un enseignement portant sur un cours inconnu à la création
    Étant donné que seul le cours "MATH-101" existe dans le référentiel
    Quand je tente de créer un programme avec "MATH-101" (60 heures) suivi de "INCONNU-999" (20 heures)
    Alors l'opération est rejetée avec l'erreur explicite "MATIERE_INTROUVABLE"
    Et aucun programme partiel n'est enregistré

  # ---------------------------------------------------------------------------
  # 3. Gestion ultérieure des enseignements dans la maquette
  # ---------------------------------------------------------------------------

  Scénario: [P15] Ajouter un enseignement valide à un programme existant
    Étant donné que le cours "MATH-101" existe dans le référentiel
    Et qu'un premier programme contient déjà "MATH-101" (60 heures)
    Et qu'un second programme existe sans enseignement
    Quand j'ajoute l'enseignement "MATH-101" (40 heures) au second programme
    Alors le second programme contient "MATH-101" (40 heures)
    Et le premier programme reste inchangé

  Scénario: [P16] Rejeter l'ajout d'un enseignement déjà présent dans la même maquette
    Étant donné un programme contenant l'enseignement "MATH-101" (60 heures)
    Quand je tente d'ajouter "MATH-101" (30 heures) à ce même programme
    Alors l'opération est rejetée avec l'erreur explicite "MATIERE_DEJA_DANS_PROGRAMME"
    Et le programme conserve "MATH-101" (60 heures) inchangé

  Scénario: [P17] Rejeter l'ajout d'un enseignement avec un volume horaire invalide
    Étant donné un programme existant et le cours "EPS-101" présent dans le référentiel
    Quand je tente d'ajouter "EPS-101" (0 heure) à ce programme
    Alors l'opération est rejetée avec l'erreur explicite "VOLUME_HORAIRE_INVALIDE"
    Et la maquette du programme reste inchangée

  Scénario: [P18] Rejeter l'ajout d'un enseignement portant sur un cours inconnu
    Étant donné un programme existant
    Quand je tente d'ajouter "INCONNU-999" (20 heures) à ce programme
    Alors l'opération est rejetée avec l'erreur explicite "MATIERE_INTROUVABLE"
    Et la maquette du programme reste inchangée

  Scénario: [P19] Rejeter l'ajout d'un enseignement sur un programme inexistant
    Étant donné que le cours "MATH-101" existe dans le référentiel
    Quand je tente d'ajouter "MATH-101" (40 heures) à un programme inconnu
    Alors l'opération est rejetée avec l'erreur explicite "PROGRAMME_INTROUVABLE"
    Et les programmes existants restent inchangés

  Scénario: [P20] Modifier le volume horaire d'un enseignement présent dans la maquette
    Étant donné un programme contenant "MATH-101" (60 heures) et "EPS-101" (10 heures)
    Quand je modifie le volume horaire de "MATH-101" à 75 heures
    Alors "MATH-101" passe à 75 heures et "EPS-101" reste à 10 heures

  Scénario: [P21] Rejeter la modification du volume horaire d'un enseignement absent de la maquette
    Étant donné un programme contenant uniquement "MATH-101" (60 heures)
    Quand je tente de modifier le volume horaire de "EPS-101" à 20 heures
    Alors l'opération est rejetée avec l'erreur explicite "MATIERE_ABSENTE_DU_PROGRAMME"
    Et la maquette du programme reste inchangée

  Scénario: [P22] Rejeter la modification du volume horaire avec une valeur invalide
    Étant donné un programme contenant "MATH-101" (60 heures)
    Quand je tente de modifier le volume horaire de "MATH-101" à 0 heure
    Alors l'opération est rejetée avec l'erreur explicite "VOLUME_HORAIRE_INVALIDE"
    Et "MATH-101" conserve son volume de 60 heures

  Scénario: [P23] Rejeter la modification d'un enseignement sur un programme inexistant
    Quand je tente de modifier le volume horaire de "MATH-101" sur un programme inconnu
    Alors l'opération est rejetée avec l'erreur explicite "PROGRAMME_INTROUVABLE"
    Et les programmes existants restent inchangés

  Scénario: [P24] Retirer un enseignement présent dans la maquette
    Étant donné un programme contenant "MATH-101" (60 heures) et "EPS-101" (10 heures)
    Quand je retire l'enseignement "MATH-101" du programme
    Alors seul "EPS-101" (10 heures) subsiste dans la maquette

  Scénario: [P25] Rejeter le retrait d'un enseignement absent de la maquette
    Étant donné un programme contenant uniquement "MATH-101" (60 heures)
    Quand je tente de retirer "EPS-101" du programme
    Alors l'opération est rejetée avec l'erreur explicite "MATIERE_ABSENTE_DU_PROGRAMME"
    Et la maquette du programme reste inchangée

  Scénario: [P26] Rejeter le retrait d'un enseignement sur un programme inexistant
    Quand je tente de retirer "MATH-101" d'un programme inconnu
    Alors l'opération est rejetée avec l'erreur explicite "PROGRAMME_INTROUVABLE"
    Et les programmes existants restent inchangés

  # ---------------------------------------------------------------------------
  # 4. Modification et suppression d'un programme
  # ---------------------------------------------------------------------------

  Scénario: [P27] Modifier le libellé et la description d'un programme existant
    Étant donné un programme existant avec des enseignements dans sa maquette
    Quand je modifie son libellé en "  Master 2 IA  " et sa description en "Parcours avancé"
    Alors son libellé devient "Master 2 IA" et sa description devient "Parcours avancé"
    Et son identifiant ainsi que sa maquette d'enseignements restent inchangés

  Scénario: [P28] Rejeter la modification d'un programme avec un libellé vide ou blanc
    Étant donné un programme existant avec le libellé "Licence 1"
    Quand je tente de modifier son libellé en "   "
    Alors l'opération est rejetée avec l'erreur explicite "LIBELLE_PROGRAMME_INVALIDE"
    Et le programme conserve son libellé "Licence 1"

  Scénario: [P29] Rejeter la modification d'un programme inexistant
    Quand je tente de modifier un programme inconnu
    Alors l'opération est rejetée avec l'erreur explicite "PROGRAMME_INTROUVABLE"
    Et les programmes existants restent inchangés

  Scénario: [P30] Supprimer un programme existant
    Étant donné deux programmes enregistrés
    Quand je supprime le premier programme
    Alors il disparaît de la liste et devient introuvable en consultation
    Et le second programme reste intact

  Scénario: [P31] Rejeter la suppression d'un programme inexistant
    Étant donné un programme existant
    Quand je tente de supprimer un programme inconnu
    Alors l'opération est rejetée avec l'erreur explicite "PROGRAMME_INTROUVABLE"
    Et le programme existant reste intact
