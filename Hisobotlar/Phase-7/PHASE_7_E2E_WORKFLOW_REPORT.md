# PHASE 7 — E2E Workflow Report

Mock ishlatilmagan. Code+API+regressiya verified. **Real Telegram/production E2E BLOCKED.**

## OWNER
3-panel `/owner/*`. Global; branch CRUD; create MANAGER; assign manager; create EMPLOYEE any branch; global analytics; compensation/payroll; `change_role`. (existing+tested). 

## MANAGER
`/manager/*`. assigned branches; create EMPLOYEE own branch; can't create MANAGER/OWNER; can't change role; can't cross-branch; attendance approve; scheduling; tasks; productivity; scoped compensation; analytics. Backend blocks escalation (tested 403/400). 

## EMPLOYEE
`/employee/*`. attendance check-in/out (geofence); shifts; my tasks; checklist; submit; profile; notifications. self-only. 

## Business workflows verified via tests
Employee360, Compensation, Tasks, Analytics, Attendance, Scheduling, Productivity, Notifications. Real-DB tests. 

## GPS/Attendance
frontend sends coords; **backend** `apps/attendance` geofence + policy + worked/late calc + approval + events. No trust client. `gps_verified`. `apps/attendance`. 

## Real E2E status
Frontend+backend+tests PASS; **Telegram Mini App real-device E2E BLOCKED**; GPS real-mobile BLOCKED. 
