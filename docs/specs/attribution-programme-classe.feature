# language: fr
Fonctionnalité: Attribution et retrait d'un programme pédagogique sur une classe
  Afin d'organiser le parcours pédagogique suivi par chaque classe de l'établissement
  En tant que responsable pédagogique
  Je veux attribuer un programme à une classe, retirer son programme pour pouvoir en changer, et consulter les classes qui suivent un programme donné

  # ---------------------------------------------------------------------------
  # 1. Consultation et attribution d'un programme à une classe
  # ---------------------------------------------------------------------------

  Scénario: [A1] Consulter l'état d'attribution d'une classe nouvellement créée sans programme
    Étant donné une classe active "4ème A" nouvellement créée
    Quand je consulte le programme suivi par "4ème A"
    Alors aucun programme ne lui est attribué

  Scénario: [A2] Attribuer un programme existant (même sans enseignement) à une classe sans programme
    Étant donné une classe active "4ème A" sans programme
    Et un programme existant "Programme 1" ne contenant encore aucun enseignement
    Quand j'attribue "Programme 1" à "4ème A"
    Alors la consultation du programme de "4ème A" restitue "Programme 1"

  Scénario: [A3] Attribuer un autre programme existant à une classe active
    Étant donné une classe active "4ème B" sans programme
    Et deux programmes existants "Programme 1" et "Programme 2"
    Quand j'attribue "Programme 2" à "4ème B"
    Alors la consultation du programme de "4ème B" restitue "Programme 2"

  Scénario: [A4] Partager un même programme entre plusieurs classes tout en isolant l'état de chaque classe
    Étant donné les classes actives "4ème A", "4ème B", "3ème A" et "4ème C"
    Et les programmes existants "Programme 1" et "Programme 2"
    Quand j'attribue "Programme 1" à "4ème A" et à "4ème B"
    Et que j'attribue "Programme 2" à "3ème A"
    Alors "4ème A" et "4ème B" suivent toutes deux "Programme 1"
    Et "3ème A" suit "Programme 2"
    Et "4ème C" reste sans programme attribué

  # ---------------------------------------------------------------------------
  # 2. Règles de rejet à l'attribution et à la consultation
  # ---------------------------------------------------------------------------

  Scénario: [A5] Rejeter l'attribution d'un programme à une classe qui suit déjà un programme
    Étant donné une classe active "4ème A" qui suit déjà "Programme 1"
    Et un autre programme existant "Programme 2"
    Quand je tente d'attribuer "Programme 2" ou de réattribuer "Programme 1" à "4ème A"
    Alors l'opération est rejetée avec l'erreur explicite "CLASSE_A_DEJA_UN_PROGRAMME"
    Et "4ème A" conserve "Programme 1"

  Scénario: [A6] Rejeter l'attribution d'un programme inexistant
    Étant donné une classe active "4ème A" sans programme
    Quand je tente d'attribuer un programme inexistant à "4ème A"
    Alors l'opération est rejetée avec l'erreur explicite "PROGRAMME_INTROUVABLE"
    Et "4ème A" reste sans programme attribué

  Scénario: [A7] Rejeter l'attribution d'un programme à une classe inexistante ou supprimée
    Étant donné un programme existant "Programme 1"
    Et une classe "4ème A" supprimée logiquement
    Quand je tente d'attribuer "Programme 1" à une classe inconnue ou à "4ème A"
    Alors l'opération est rejetée avec l'erreur explicite "CLASSE_INTROUVABLE"

  Scénario: [A8] Rejeter la consultation du programme d'une classe inexistante ou supprimée
    Étant donné une classe "4ème A" supprimée logiquement
    Quand je tente de consulter le programme suivi par une classe inconnue ou par "4ème A"
    Alors l'opération est rejetée avec l'erreur explicite "CLASSE_INTROUVABLE"

  # ---------------------------------------------------------------------------
  # 3. Retrait du programme suivi par une classe
  # ---------------------------------------------------------------------------

  Scénario: [A9] Retirer le programme d'une classe puis lui en attribuer un nouveau sans impacter les autres classes
    Étant donné que "4ème A" et "4ème B" suivent toutes deux "Programme 1"
    Et un autre programme existant "Programme 2"
    Quand je retire le programme suivi par "4ème A"
    Alors "4ème A" n'a plus aucun programme attribué
    Et je peux ensuite attribuer "Programme 2" à "4ème A"
    Et "4ème B" suit toujours "Programme 1"

  Scénario: [A10] Rejeter le retrait de programme sur une classe qui n'en suit aucun
    Étant donné une classe active "4ème C" sans programme attribué
    Quand je tente de retirer le programme de "4ème C"
    Alors l'opération est rejetée avec l'erreur explicite "CLASSE_SANS_PROGRAMME"

  Scénario: [A11] Rejeter le retrait de programme sur une classe inexistante ou supprimée
    Étant donné une classe "4ème A" qui suivait "Programme 1" puis a été supprimée logiquement
    Quand je tente de retirer le programme d'une classe inconnue ou de "4ème A"
    Alors l'opération est rejetée avec l'erreur explicite "CLASSE_INTROUVABLE"

  # ---------------------------------------------------------------------------
  # 4. Consultation inverse : classes actives suivant un programme
  # ---------------------------------------------------------------------------

  Scénario: [A12] Consulter les classes d'un programme qu'aucune classe ne suit encore
    Étant donné un programme existant "Programme 1"
    Et une classe active "4ème C" sans programme
    Quand je consulte les classes qui suivent "Programme 1"
    Alors la liste retournée est vide

  Scénario: [A13] Retourner uniquement les classes actives qui suivent actuellement le programme demandé
    Étant donné que "4ème A" et "4ème B" suivent "Programme 1"
    Et que "4ème D" a suivi "Programme 1" avant que son programme ne soit retiré
    Et que "3ème A" suit "Programme 2"
    Et que "4ème C" n'a aucun programme
    Quand je consulte les classes qui suivent "Programme 1"
    Alors seules les classes "4ème A" et "4ème B" sont retournées

  Scénario: [A14] Exclure une classe supprimée logiquement de la liste des classes suivant un programme
    Étant donné que "4ème A" et "4ème B" suivent "Programme 1"
    Quand la classe "4ème A" est supprimée logiquement
    Et que je consulte les classes qui suivent "Programme 1"
    Alors seule la classe active "4ème B" est retournée

  Scénario: [A15] Rejeter la consultation des classes d'un programme inexistant
    Quand je tente de consulter les classes qui suivent un programme inconnu
    Alors l'opération est rejetée avec l'erreur explicite "PROGRAMME_INTROUVABLE"
