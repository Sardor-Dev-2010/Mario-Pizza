"""Idempotent local/staging test data seed. Refuses to run in production.

Usage: python manage.py seed_test_accounts
Creates 3 users with known local-only credentials, 2 branches, memberships,
profiles, salary, attendance, task and payroll period. Re-running is safe.
"""

from datetime import date, timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import (
    BranchMembership,
    BranchRole,
    EmployeeProfile,
    EmploymentStatus,
    Role,
    User,
)
from apps.attendance.models import AttendanceRecord, AttendanceRecordStatus
from apps.branches.models import Branch
from apps.compensation.models import (
    PayrollPeriod,
    PayrollStatus,
    SalaryProfile,
    SalaryStatus,
    SalaryType,
)
from apps.tasks.models import Task, TaskPriority, TaskStatus

ACCOUNTS = [
    ("+998900000001", "OwnerTest@2026", Role.OWNER, "Test OWNER", "owner"),
    ("+998900000002", "ManagerTest@2026", Role.MANAGER, "Test MANAGER", "manager"),
    ("+998900000003", "EmployeeTest@2026", Role.EMPLOYEE, "Test EMPLOYEE", "employee"),
]
BRANCH_NAMES = ("TEST COMPANY — Markaziy", "TEST COMPANY — Shimoliy")


def is_safe_environment() -> bool:
    """Never seed production; local dev and pytest settings are allowed."""
    module = getattr(settings, "SETTINGS_MODULE", "")
    return "production" not in module and "prod" not in module.lower()


class Command(BaseCommand):
    help = "Seed local/staging test accounts and data (production requires explicit flag)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--confirm-production",
            action="store_true",
            help="Explicitly allow seeding a production environment (operator use only).",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if not is_safe_environment() and not options.get("confirm_production"):
            raise CommandError(
                "seed_test_accounts is blocked in production. Pass --confirm-production explicitly."
            )

        branches = []
        for name in BRANCH_NAMES:
            branch, _ = Branch.objects.get_or_create(
                name=name, defaults={"timezone": "Asia/Tashkent", "is_active": True}
            )
            branches.append(branch)

        users = {}
        for phone, password, role, full_name, username in ACCOUNTS:
            user, created = User.objects.get_or_create(
                phone=phone,
                defaults={
                    "username": f"test_{username}",
                    "full_name": full_name,
                    "role": role,
                    "is_active": True,
                    "must_change_password": False,
                },
            )
            # Idempotent: enforce expected state even if the user already existed.
            user.username = f"test_{username}"
            user.full_name = full_name
            user.role = role
            user.is_active = True
            user.must_change_password = False
            user.temporary_password_expires_at = None
            user.set_password(password)
            user.save()
            users[role] = user
            self.stdout.write(f"{'created' if created else 'updated'} {role}: {phone}")

        owner = users[Role.OWNER]
        manager = users[Role.MANAGER]
        employee = users[Role.EMPLOYEE]

        for user, branch, br in (
            (owner, branches[0], BranchRole.MANAGER),
            (manager, branches[0], BranchRole.MANAGER),
            (employee, branches[0], BranchRole.MEMBER),
        ):
            BranchMembership.objects.get_or_create(
                user=user,
                branch=branch,
                defaults={"role": br, "is_active": True},
            )
            profile, _ = EmployeeProfile.objects.get_or_create(
                user=user,
                defaults={
                    "position": {"OWNER": "Direktor", "MANAGER": "Menejer", "EMPLOYEE": "Pizzachi"}[
                        user.role
                    ],
                    "hire_date": date.today() - timedelta(days=30),
                    "employment_status": EmploymentStatus.ACTIVE,
                    "phone": user.phone,
                },
            )
            profile.phone = user.phone
            profile.employment_status = EmploymentStatus.ACTIVE
            profile.save()

        SalaryProfile.objects.get_or_create(
            employee=employee,
            branch=branches[0],
            effective_from=date.today() - timedelta(days=30),
            defaults={
                "salary_type": SalaryType.MONTHLY,
                "base_salary": "5000000.00",
                "currency": "UZS",
                "status": SalaryStatus.ACTIVE,
                "created_by": owner,
                "updated_by": owner,
            },
        )

        AttendanceRecord.objects.get_or_create(
            idempotency_key="seed-attendance-employee-today",
            defaults={
                "employee": employee,
                "branch": branches[0],
                "work_date": date.today(),
                "status": AttendanceRecordStatus.CLOSED,
            },
        )

        Task.objects.get_or_create(
            title="Test vazifa: zalni tayyorlash",
            branch=branches[0],
            created_by=manager,
            defaults={
                "description": "Seed task for local QA",
                "priority": TaskPriority.NORMAL,
                "status": TaskStatus.OPEN,
                "start_at": timezone.now(),
                "due_at": timezone.now() + timedelta(days=1),
            },
        )

        PayrollPeriod.objects.get_or_create(
            branch=branches[0],
            period_start=date.today().replace(day=1),
            period_end=date.today(),
            defaults={
                "status": PayrollStatus.DRAFT,
                "currency": "UZS",
                "created_by": owner,
            },
        )

        self.stdout.write(self.style.SUCCESS("Seed complete (idempotent)."))
