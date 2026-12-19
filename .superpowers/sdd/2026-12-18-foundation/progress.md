# SDD ledger — plan: docs/superpowers/plans/2026-12-18-foundation.md

Branch: feature/affectations-pointages-facturation
Base commit (branch point): 4cab242

## Pre-flight rulings

| Finding | Ruling |
|---------|--------|
| Migration 1797300000000 déjà prise par AssignTeacherToSessions | FixCourses → 1797400000000 ; AcademicYearsRooms → 1797500000000 |
| CASL permissions.ts : Clocking/Assignment/Invoice déjà présents | Task 4 : ajouter uniquement AcademicYear et Room ; ajuster MANAGER Assignment → read-only |
| Module src/pointages/ existe avec archi différente (sessions-based) | Laisser intact pendant Foundation ; rearchitecturer dans le plan pointages |
| MANAGER a create/update Assignment dans permissions.ts | Corriger → ADMIN uniquement pour create/update/delete Assignment (spec user) |
| courses.service.ts : toujours en mémoire | Task 3 : migrer vers TypeORM comme prévu |

## Tasks

| Task | Status |
|------|--------|
| Task 1: Migration FixCourses | pending |
| Task 2: Course entity update | pending |
| Task 3: Repository + Service courses (TypeORM) | pending |
| Task 4: Erreurs + CASL nouveaux sujets | pending |
| Task 5: Module Années Scolaires (backend) | pending |
| Task 6: Module Salles (backend) | pending |
| Task 7: Frontend pages | pending |
