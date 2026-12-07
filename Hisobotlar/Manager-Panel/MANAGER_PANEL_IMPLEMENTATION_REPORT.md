# MANAGER Panel — Implementation
Changed files: `src/app/navigation/manager.ts`, `src/app/layouts/ManagerHeader.tsx`, `src/app/layouts/ManagerLayout.tsx`, `src/features/manager/pages/ManagerRecruitmentPage.tsx`, `src/test/managerLayout.test.tsx`.
Backend new app `apps/recruitment/` (apps, models, api_views, urls, migrations/0001_initial) with Candidate model (NEW/REVIEWING/INTERVIEW/APPROVED/REJECTED/HIRED), OWNER/MANAGER permissions, branch scope, audit events. Wired into INSTALLED_APPS + /api/v1/recruitment/candidates/. No migration for other modules.
