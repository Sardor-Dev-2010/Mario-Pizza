# First login (unchanged)
Temporary password -> restricted JWT claim pwd_setup -> only first-login-change allowed; all business APIs reject with 401. Frontend password setup screen, RolePanelGuard blocks dashboard. Permanent password via Django hashing. Manager reset issues new temporary credential.
