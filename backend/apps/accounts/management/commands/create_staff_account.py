"""Create or update one real staff account (production-safe, idempotent).

Unlike `seed_test_accounts`, this never creates demo branches, salary or
attendance data: it only manages the identity, its employee profile and an
optional branch membership.

Usage (production container):
    python manage.py create_staff_account \
        --phone +998990304151 --full-name "Bahodir Nurboyev" \
        --role OWNER --password '...'
"""

from datetime import date

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.accounts.models import (
    BranchMembership,
    BranchRole,
    EmployeeProfile,
    EmploymentStatus,
    Role,
    User,
)
from apps.accounts.services.password_auth import normalize_phone
from apps.branches.models import Branch

MIN_PASSWORD_LENGTH = 8


class Command(BaseCommand):
    help = "Create or update a real staff account (no test data)."

    def add_arguments(self, parser):
        parser.add_argument("--phone", required=True, help="Uzbek phone, e.g. +998901234567")
        parser.add_argument("--full-name", required=True)
        parser.add_argument("--role", required=True, choices=[r.value for r in Role])
        parser.add_argument(
            "--password",
            required=True,
            help="Initial password. Never echoed; the user changes it after first login.",
        )
        parser.add_argument(
            "--username", default="", help="Defaults to a stable phone-derived name."
        )
        parser.add_argument("--branch", default="", help="Existing branch name for the membership.")
        parser.add_argument(
            "--branch-role",
            default="",
            choices=["", *[r.value for r in BranchRole]],
            help="Defaults to MANAGER for managers, MEMBER otherwise.",
        )
        parser.add_argument("--position", default="")
        parser.add_argument(
            "--must-change-password",
            action="store_true",
            help="Force a password change on first login (recommended for production).",
        )
        parser.add_argument(
            "--allow-weak-password",
            action="store_true",
            help=f"Accept passwords shorter than {MIN_PASSWORD_LENGTH} characters.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        try:
            phone = normalize_phone(options["phone"])
        except Exception as exc:  # domain ValidationError -> readable command error
            raise CommandError(str(exc)) from exc
        password = options["password"]
        if len(password) < MIN_PASSWORD_LENGTH and not options["allow_weak_password"]:
            raise CommandError(
                f"Password must be at least {MIN_PASSWORD_LENGTH} characters "
                "(or pass --allow-weak-password explicitly)."
            )
        role = options["role"]
        branch = None
        if options["branch"]:
            branch = Branch.objects.filter(name=options["branch"]).first()
            if branch is None:
                raise CommandError(f"Branch not found: {options['branch']!r}")

        username = options["username"].strip() or f"staff_{phone.lstrip('+')}"
        user = User.objects.filter(phone=phone).first()
        created = user is None
        if created:
            user = User(phone=phone)
        user.username = username
        user.full_name = options["full_name"].strip()
        user.role = role
        user.is_active = True
        user.must_change_password = options["must_change_password"]
        user.temporary_password_expires_at = None
        user.set_password(password)
        user.save()

        EmployeeProfile.objects.update_or_create(
            user=user,
            defaults={
                "position": options["position"] or dict(Role.choices).get(role, ""),
                "hire_date": date.today(),
                "employment_status": EmploymentStatus.ACTIVE,
                "phone": phone,
            },
        )

        branch_role = ""
        if branch is not None:
            branch_role = options["branch_role"] or (
                BranchRole.MANAGER if role == Role.MANAGER else BranchRole.MEMBER
            )
            BranchMembership.objects.update_or_create(
                user=user, branch=branch, defaults={"role": branch_role, "is_active": True}
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"{'created' if created else 'updated'} {role}: {phone} "
                f"({user.full_name})"
                + (f" @ {branch.name} [{branch_role}]" if branch is not None else "")
            )
        )
