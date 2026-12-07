# Manager RBAC & Security
Roles: exactly OWNER/MANAGER/EMPLOYEE. Panels: exactly /owner|manager|employee/*. is_business_owner == OWNER; manager via BranchMembership(role=MANAGER) + user.role==MANAGER; employee self.
Manager CANNOT: create OWNER/MANAGER, change own role, view other branches, escalate. change_role owner-only; assign_branch(MANAGER) owner-only; create_employee forces EMPLOYEE. Backend independent of frontend guards.
Tests: IDOR, cross-branch, escalation, unknown-role 400 all PASS. Django is_superuser technical only. No secrets printed. CORS exact origins. OpenAPI 0 errors.
