"""Strict three-role cleanup.

Removes legacy ADMIN and SYSTEM_ADMIN roles. Only OWNER, MANAGER, EMPLOYEE remain.

Safety:
- No user is deleted.
- Legacy roles are NOT auto-promoted to OWNER. Only previously-confirmed OWNER stays OWNER.
- Unknown legacy roles are safe-downgraded to EMPLOYEE (never privilege escalation)
  and recorded in a printed review list + ``role_migration_review.json`` for explicit
  manual promotion to OWNER/MANAGER afterwards. Nothing is silently granted access.
- Existing OWNER accounts are untouched.
- Branch-level membership role ADMIN is mapped to MANAGER (membership is not a user role).
- Reverse does not restore removed role values.
"""

import json
from pathlib import Path

from django.db import migrations, models

ALLOWED_ROLES = ("EMPLOYEE", "MANAGER", "OWNER")
LEGACY_USER_ROLES = ("ADMIN", "SYSTEM_ADMIN", "DIRECTOR", "SUPER_ADMIN", "ROOT")


def map_legacy_roles(apps, schema_editor):
    User = apps.get_model("accounts", "User")
    review = []
    for user in User.objects.all():
        role = user.role
        if role in ALLOWED_ROLES:
            continue
        review.append(
            {
                "id": str(user.id),
                "username": user.username,
                "previous_role": role,
                "assigned_role": "EMPLOYEE",
                "requires_manual_review": True,
                "note": (
                    "Not auto-promoted to OWNER. Explicitly confirm business ownership "
                    "before assigning OWNER; assign MANAGER per-branch if appropriate."
                ),
            }
        )
        user.role = "EMPLOYEE"
        user.save(update_fields=["role"])

    # Branch membership legacy admin level -> manager (membership, not user role).
    try:
        BranchMembership = apps.get_model("accounts", "BranchMembership")
        BranchMembership.objects.filter(role="ADMIN").update(role="MANAGER")
    except LookupError:
        pass

    print(f"\n[strict-three-roles] reviewed {len(review)} legacy-role account(s); none auto-promoted to OWNER")
    for item in review:
        print(f"  - {item['username']}: {item['previous_role']} -> EMPLOYEE (REVIEW)")
    try:
        out = Path.cwd() / "role_migration_review.json"
        out.write_text(json.dumps({"ambiguous_accounts": review}, indent=2))
    except OSError:
        pass


def noop(apps, schema_editor):
    """Reverse is intentionally a no-op; removed roles are not restored."""


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0005_remove_user_accounts_user_role_valid_alter_user_role_and_more"),
    ]

    operations = [
        migrations.RemoveConstraint(model_name="user", name="accounts_user_role_valid"),
        migrations.RemoveConstraint(model_name="branchmembership", name="accounts_membership_role_valid"),
        migrations.RunPython(map_legacy_roles, noop),
        migrations.AlterField(
            model_name="user",
            name="role",
            field=models.CharField(
                choices=[("EMPLOYEE", "Xodim"), ("MANAGER", "Menejer"), ("OWNER", "Biznes egasi")],
                default="EMPLOYEE",
                max_length=16,
            ),
        ),
        migrations.AlterField(
            model_name="branchmembership",
            name="role",
            field=models.CharField(
                choices=[("MEMBER", "Xodim"), ("MANAGER", "Menejer")],
                default="MEMBER",
                max_length=16,
            ),
        ),
        migrations.AddConstraint(
            model_name="user",
            constraint=models.CheckConstraint(
                condition=models.Q(("role__in", list(ALLOWED_ROLES))),
                name="accounts_user_role_valid",
            ),
        ),
        migrations.AddConstraint(
            model_name="branchmembership",
            constraint=models.CheckConstraint(
                condition=models.Q(("role__in", ["MEMBER", "MANAGER"])),
                name="accounts_membership_role_valid",
            ),
        ),
    ]
