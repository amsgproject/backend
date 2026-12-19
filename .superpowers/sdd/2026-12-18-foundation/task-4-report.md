# Task 4 Report

## Statut
**DONE**

## Hash Commit
`322f181f535caadb48c98e8b6b744dd7523ae2d0`

## Codes d'erreur ajoutés
- `ACADEMIC_YEAR_NOT_FOUND` (404)
- `ACADEMIC_YEAR_ALREADY_ACTIVE` (409)
- `ROOM_NOT_FOUND` (404)
- `ROOM_NAME_TAKEN` (409)
- `AFFECTATION_NOT_FOUND` (404)
- `AFFECTATION_TEACHER_CONFLICT` (409)
- `AFFECTATION_CLASS_CONFLICT` (409)
- `AFFECTATION_ROOM_CONFLICT` (409)

Note: `COURSE_NOT_FOUND` existait déjà, non redupliqué.

## Changements CASL effectués

### PermissionSubject
Ajout des sujets manquants:
- `'AcademicYear'`
- `'Room'`

### Permissions par rôle
- **MANAGER**: Suppression de `'Assignment'` des actions `create/update` → `read` uniquement (seul ADMIN peut créer/modifier les affectations)
- **TEACHER**: Ajout de `can('read', ['Course', 'AcademicYear'])`

## Vérification
- ✅ TypeScript: 0 erreur sur les fichiers modifiés
- ✅ Commit créé avec succès
