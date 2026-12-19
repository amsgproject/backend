# SDD ledger — plan: docs/superpowers/plans/2026-12-18-affectations.md

Branch: feature/affectations-pointages-facturation

## Pre-flight rulings

| Finding | Ruling |
|---------|--------|
| Migration 1797500000000 prise par AddAcademicYearsRooms | AddAffectations → 1797600000000 |
| ClassEntity n'est pas à src/classes/entities/ | Utiliser SchoolClassOrmEntity à src/classes/persistence/school-class.orm-entity.ts (FK UUID sur classes.id) |
| TS2589 TypeORM deep type dans parametres.repository.ts | @ts-ignore ajouté ; repo cast en (this.repo as any) pour affectations.repository.ts |
| CASL Assignment : ADMIN manage('all'), MANAGER read seulement | Conforme — pas de modification nécessaire |
| Error codes AFFECTATION_* déjà présents (Foundation Task 4) | Task 5 : uniquement TIMETABLE settings |

## Tasks

| Task | Status | Commit |
|------|--------|--------|
| Task 1: Migration AddAffectations | done | 8f6664e |
| Task 2: Entity Affectation | done | 554b2aa |
| Task 3: Domain overlap detection + tests (7/7) | done | b423bf9 |
| Task 4: Repository AffectationsRepository | done | 144b761 |
| Task 5: Settings parametres-affectations.ts | done | f08c97b |
| Task 6: Service + tests (4/4) | done | cac16a8 |
| Task 7: Resolver Affectations | done | 075ce69 |
| Task 8: Module + AppModule | done | 075ce69 |
| Task 9: Frontend timetable page | done | edb1662 (web-app) |
