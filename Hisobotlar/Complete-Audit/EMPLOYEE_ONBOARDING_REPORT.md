# Employee Onboarding
`POST /api/v1/employees/` + `create_employee()`: OWNER any branch, MANAGER own branches only; role forced EMPLOYEE, branch validated, membership MEMBER, audit event. Client role/branch not trusted (tests PASS).
`resolve_telegram_user` links/unique `telegram_id`, creates deterministic tg_ username, EMPLOYEE by default; OWNER/MANAGER never auto-created. Invitation-token flow: not implemented — GAP/BLOCKED (no confirmed business spec). Duplicate identity handled via unique constraint + lookup.
Employee 360: profile, attendance, salary, tasks, shifts, productivity, activity, status, role endpoints present; CRUD/search/filter/pagination tests PASS.
