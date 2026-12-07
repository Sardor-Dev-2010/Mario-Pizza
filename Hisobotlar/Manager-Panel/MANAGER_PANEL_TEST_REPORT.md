# MANAGER Panel — Tests
Backend 275 passed (+3 recruitment isolation tests). Frontend 68 passed (+1 ManagerHeader regression test reproducing the paginated-response crash). check/makemigrations/ruff/OpenAPI(0)/tsc/eslint/prettier/build PASS.
Production browser: 12 routes rendered with sidebar+breadcrumb, 0 runtime errors; 9 responsive checks (3 routes × 1440/768/375) with 0 overflow. Real manager JWT from phone+password used.
Bugs found & fixed: (1) ManagerHeader `.data.find` on paginated object → runtime TypeError, fixed with asRows + regression test; (2) Vercel build failed on test TS error, fixed; (3) stale production alias re-pointed to successful deployment.
