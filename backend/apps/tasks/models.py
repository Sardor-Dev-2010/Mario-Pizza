"""Task domain models. Operational history is never physically deleted."""

from django.db import models
from django.db.models import Q

from common.models.base import BaseModel


class TaskPriority(models.TextChoices):
    LOW = "LOW", "Past"
    NORMAL = "NORMAL", "Oddiy"
    HIGH = "HIGH", "Yuqori"
    URGENT = "URGENT", "Shoshilinch"


class TaskStatus(models.TextChoices):
    DRAFT = "DRAFT", "Qoralama"
    OPEN = "OPEN", "Ochiq"
    IN_PROGRESS = "IN_PROGRESS", "Bajarilmoqda"
    SUBMITTED = "SUBMITTED", "Tekshiruvda"
    COMPLETED = "COMPLETED", "Bajarildi"
    REJECTED = "REJECTED", "Rad etildi"
    CANCELLED = "CANCELLED", "Bekor qilindi"


class TaskCategory(models.TextChoices):
    DAILY_OPERATIONS = "DAILY_OPERATIONS", "Kundalik ishlar"
    CLEANING = "CLEANING", "Tozalash"
    EQUIPMENT = "EQUIPMENT", "Uskuna"
    INVENTORY = "INVENTORY", "Ombor"
    CUSTOMER_SERVICE = "CUSTOMER_SERVICE", "Mijozlarga xizmat"
    QUALITY_CONTROL = "QUALITY_CONTROL", "Sifat nazorati"
    OTHER = "OTHER", "Boshqa"


class AssignmentStatus(models.TextChoices):
    ASSIGNED = "ASSIGNED", "Tayinlangan"
    ACCEPTED = "ACCEPTED", "Qabul qilingan"
    SUBMITTED = "SUBMITTED", "Yuborilgan"
    COMPLETED = "COMPLETED", "Bajarilgan"
    REJECTED = "REJECTED", "Rad etilgan"
    CANCELLED = "CANCELLED", "Bekor qilingan"


class Task(BaseModel):
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    branch = models.ForeignKey("branches.Branch", on_delete=models.PROTECT, related_name="tasks")
    created_by = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="tasks_created"
    )
    category = models.CharField(
        max_length=32, choices=TaskCategory.choices, default=TaskCategory.DAILY_OPERATIONS
    )
    priority = models.CharField(
        max_length=16, choices=TaskPriority.choices, default=TaskPriority.NORMAL
    )
    status = models.CharField(max_length=16, choices=TaskStatus.choices, default=TaskStatus.DRAFT)
    start_at = models.DateTimeField()
    due_at = models.DateTimeField()
    completed_at = models.DateTimeField(null=True, blank=True)
    verified_at = models.DateTimeField(null=True, blank=True)
    verified_by = models.ForeignKey(
        "accounts.User",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="tasks_verified",
    )
    rejection_reason = models.TextField(blank=True)

    class Meta:
        db_table = "tasks_task"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(condition=~Q(title=""), name="tasks_title_required"),
            models.CheckConstraint(
                condition=Q(due_at__gt=models.F("start_at")), name="tasks_due_after_start"
            ),
            models.CheckConstraint(
                condition=Q(status__in=TaskStatus.values), name="tasks_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(priority__in=TaskPriority.values), name="tasks_priority_valid"
            ),
            models.CheckConstraint(
                condition=Q(category__in=TaskCategory.values), name="tasks_category_valid"
            ),
        ]
        indexes = [
            models.Index(fields=["branch", "status"], name="tasks_branch_status_idx"),
            models.Index(fields=["branch", "due_at"], name="tasks_branch_due_idx"),
            models.Index(fields=["status", "priority"], name="tasks_status_priority_idx"),
        ]

    def __str__(self) -> str:
        return self.title


class TaskAssignment(BaseModel):
    task = models.ForeignKey("tasks.Task", on_delete=models.CASCADE, related_name="assignments")
    employee = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="task_assignments"
    )
    assigned_by = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="task_assignments_created"
    )
    assigned_at = models.DateTimeField(auto_now_add=True)
    accepted_at = models.DateTimeField(null=True, blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(
        max_length=16, choices=AssignmentStatus.choices, default=AssignmentStatus.ASSIGNED
    )

    class Meta:
        db_table = "tasks_assignment"
        ordering = ["-assigned_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["task", "employee"], name="tasks_one_assignment_per_employee"
            ),
            models.CheckConstraint(
                condition=Q(status__in=AssignmentStatus.values),
                name="tasks_assignment_status_valid",
            ),
        ]
        indexes = [
            models.Index(fields=["employee", "status"], name="tasks_assignment_employee_idx"),
            models.Index(fields=["task", "status"], name="tasks_assignment_task_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.employee.full_name} — {self.task.title}"


class TaskChecklistItem(BaseModel):
    task = models.ForeignKey("tasks.Task", on_delete=models.CASCADE, related_name="checklist")
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    position = models.PositiveIntegerField(default=0)
    is_required = models.BooleanField(default=True)
    created_by = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="task_checklist_created"
    )

    class Meta:
        db_table = "tasks_checklist_item"
        ordering = ["position", "created_at"]
        constraints = [
            models.CheckConstraint(condition=~Q(title=""), name="tasks_checklist_title_required")
        ]
        indexes = [models.Index(fields=["task", "position"], name="tasks_checklist_task_idx")]

    def __str__(self) -> str:
        return self.title


class TaskChecklistProgress(BaseModel):
    item = models.ForeignKey(
        "tasks.TaskChecklistItem", on_delete=models.CASCADE, related_name="progress"
    )
    assignment = models.ForeignKey(
        "tasks.TaskAssignment", on_delete=models.CASCADE, related_name="checklist_progress"
    )
    completed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "tasks_checklist_progress"
        constraints = [
            models.UniqueConstraint(
                fields=["item", "assignment"], name="tasks_one_progress_per_item_assignment"
            )
        ]
        indexes = [models.Index(fields=["assignment"], name="tasks_progress_assignment_idx")]


class TaskComment(BaseModel):
    task = models.ForeignKey("tasks.Task", on_delete=models.CASCADE, related_name="comments")
    author = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="task_comments"
    )
    message = models.TextField()
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "tasks_comment"
        ordering = ["created_at"]
        constraints = [
            models.CheckConstraint(condition=~Q(message=""), name="tasks_comment_message_required")
        ]
        indexes = [models.Index(fields=["task", "created_at"], name="tasks_comment_task_idx")]

    def __str__(self) -> str:
        return f"{self.author.full_name}: {self.message[:40]}"
