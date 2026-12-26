"""Shared settings. Environment-specific files override these values."""

import os
from datetime import timedelta
from pathlib import Path

from celery.schedules import crontab

BASE_DIR = Path(__file__).resolve().parent.parent.parent


def env_bool(name: str, default: bool = False) -> bool:
    return os.environ.get(name, str(default)).strip().lower() in {"1", "true", "yes", "on"}


def env_list(name: str, default: str = "") -> list[str]:
    return [item.strip() for item in os.environ.get(name, default).split(",") if item.strip()]


SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "insecure-development-key-change-me")
DEBUG = env_bool("DEBUG", False)
ALLOWED_HOSTS = env_list("ALLOWED_HOSTS", "localhost,127.0.0.1")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "django.contrib.postgres",
    "rest_framework",
    "rest_framework_simplejwt",
    "rest_framework_simplejwt.token_blacklist",
    "drf_spectacular",
    "corsheaders",
    "django_filters",
    "apps.accounts.apps.AccountsConfig",
    "apps.branches.apps.BranchesConfig",
    "apps.scheduling.apps.SchedulingConfig",
    "apps.attendance.apps.AttendanceConfig",
    "apps.productivity.apps.ProductivityConfig",
    "apps.notifications.apps.NotificationsConfig",
    "apps.audit.apps.AuditConfig",
    "apps.compensation.apps.CompensationConfig",
    "apps.tasks.apps.TasksConfig",
    "apps.analytics.apps.AnalyticsConfig",
    "apps.recruitment.apps.RecruitmentConfig",
    "apps.departments.apps.DepartmentsConfig",
    "apps.dayoffs.apps.DayoffsConfig",
    "apps.advances.apps.AdvancesConfig",
    "apps.faceverification.apps.FaceVerificationConfig",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "common.middleware.RequestIdMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.environ.get("POSTGRES_DB", "mario_pizza"),
        "USER": os.environ.get("POSTGRES_USER", "mario"),
        "PASSWORD": os.environ.get("POSTGRES_PASSWORD", ""),
        "HOST": os.environ.get("POSTGRES_HOST", "db"),
        "PORT": os.environ.get("POSTGRES_PORT", "5432"),
        "CONN_MAX_AGE": 60,
        "OPTIONS": {"connect_timeout": 5},
    }
}

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.redis.RedisCache",
        "LOCATION": os.environ.get("REDIS_URL", "redis://redis:6379/0"),
    }
}

AUTH_USER_MODEL = "accounts.User"

AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
    },
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "media/"
MEDIA_ROOT = BASE_DIR / "media"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Biometric frames arrive as base64 JSON; Django's 2.5 MB default rejects a
# normal phone photo. The client downscales, and this is the hard server cap.
DATA_UPLOAD_MAX_MEMORY_SIZE = int(os.environ.get("DATA_UPLOAD_MAX_MEMORY_SIZE", 8 * 1024 * 1024))

REST_FRAMEWORK = {
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "EXCEPTION_HANDLER": "common.api.domain_exception_handler",
    "DEFAULT_PAGINATION_CLASS": "common.pagination.pagination.StandardPagination",
    "PAGE_SIZE": 20,
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "common.auth.PasswordSetupAwareJWTAuthentication",
    ],
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": "120/min",
        "user": "600/min",
        "telegram": "20/min",
        "password_auth": "10/min",
        "auth": "30/min",
    },
    "DEFAULT_FILTER_BACKENDS": [
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ],
}

SPECTACULAR_SETTINGS = {
    "TITLE": "Mario Pizza WorkTime API",
    "DESCRIPTION": "Workforce management API. All endpoints are under /api/v1/.",
    "VERSION": "v1",
    "SERVE_INCLUDE_SCHEMA": False,
    "COMPONENT_SPLIT_REQUEST": True,
    "SECURITY_SCHEMA": {
        "JWTAuth": {"type": "http", "scheme": "bearer", "bearerFormat": "JWT"},
    },
    "ENUM_NAME_OVERRIDES": {
        "AttendanceRecordStatusEnum": "apps.attendance.models.AttendanceRecordStatus",
        "AttendanceEventStatusEnum": "apps.attendance.models.AttendanceEventStatus",
        "AttendanceEventTypeEnum": "apps.attendance.models.AttendanceEventType",
        "AttendanceGPSStatusEnum": "apps.attendance.models.GPSStatus",
        "AttendanceVerificationStatusEnum": "apps.attendance.models.VerificationStatus",
        "AttendanceApprovalDecisionEnum": "apps.attendance.models.ApprovalDecision",
        "TaskStatusEnum": "apps.tasks.models.TaskStatus",
        "TaskAssignmentStatusEnum": "apps.tasks.models.AssignmentStatus",
        "TaskPriorityEnum": "apps.tasks.models.TaskPriority",
        "TaskCategoryEnum": "apps.tasks.models.TaskCategory",
        "PayrollStatusEnum": "apps.compensation.models.PayrollStatus",
        "AdjustmentStatusEnum": "apps.compensation.models.AdjustmentStatus",
        "AdjustmentTypeEnum": "apps.compensation.models.AdjustmentType",
        "SalaryStatusEnum": "apps.compensation.models.SalaryStatus",
        "SalaryTypeEnum": "apps.compensation.models.SalaryType",
        "DayOffStatusEnum": "apps.dayoffs.models.DayOffStatus",
        "DayOffTypeEnum": "apps.dayoffs.models.DayOffType",
        "AdvanceStatusEnum": "apps.advances.models.AdvanceStatus",
        "NotificationStatusEnum": "apps.notifications.models.NotificationStatus",
        "NotificationTypeEnum": "apps.notifications.models.NotificationType",
        "NotificationChannelEnum": "apps.notifications.models.NotificationChannel",
        "CandidateStatusEnum": "apps.recruitment.models.CandidateStatus",
        "ShiftStatusEnum": "apps.scheduling.models.ShiftStatus",
        "MonthlyScheduleStatusEnum": "apps.scheduling.models.MonthlyScheduleStatus",
        "FaceEnrollmentStatusEnum": "apps.faceverification.models.EnrollmentStatus",
        "FaceVerificationStatusEnum": "apps.faceverification.models.VerificationStatus",
        "FaceLivenessStatusEnum": "apps.faceverification.models.LivenessStatus",
        "BiometricConsentStatusEnum": "apps.faceverification.models.ConsentStatus",
        "BiometricConsentMethodEnum": "apps.faceverification.models.ConsentMethod",
        "UserRoleEnum": "apps.accounts.models.Role",
        "BranchRoleEnum": "apps.accounts.models.BranchRole",
        "EmploymentStatusEnum": "apps.accounts.models.EmploymentStatus",
        "InvitationStatusEnum": "apps.accounts.models.InvitationStatus",
    },
}

CORS_ALLOWED_ORIGINS = env_list(
    "CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
)

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=30),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "UPDATE_LAST_LOGIN": False,
    "ALGORITHM": "HS256",
    "SIGNING_KEY": SECRET_KEY,
    "AUTH_HEADER_TYPES": ("Bearer",),
    "USER_ID_FIELD": "id",
    "USER_ID_CLAIM": "user_id",
}

CELERY_BROKER_URL = os.environ.get("CELERY_BROKER_URL", "redis://redis:6379/1")
CELERY_RESULT_BACKEND = os.environ.get("CELERY_RESULT_BACKEND", "redis://redis:6379/2")
CELERY_TIMEZONE = "UTC"
CELERY_TASK_TRACK_STARTED = True
CELERY_TASK_ACKS_LATE = True
CELERY_BEAT_SCHEDULE = {
    "send-pending-approval-notifications": {
        "task": "apps.notifications.tasks.send_pending_approval_notifications",
        "schedule": timedelta(minutes=10),
    },
    "send-shift-reminders": {
        "task": "apps.notifications.tasks.send_shift_reminders",
        "schedule": timedelta(minutes=5),
    },
    "send-attendance-status-notifications": {
        "task": "apps.notifications.tasks.send_attendance_status_notifications",
        "schedule": timedelta(minutes=5),
    },
    # 04:15 UTC = 09:15 Asia/Tashkent: automatic daily "keldi / kelmadi" digest
    # for owners and managers, without opening the Mini App or pressing refresh.
    "send-daily-attendance-digest": {
        "task": "apps.notifications.tasks.send_daily_attendance_digest",
        "schedule": crontab(hour=4, minute=15),
    },
}

TELEGRAM_BOT_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "")
TELEGRAM_AUTH_MAX_AGE_SECONDS = int(os.environ.get("TELEGRAM_AUTH_MAX_AGE_SECONDS", "3600"))
MINI_APP_URL = os.environ.get("MINI_APP_URL", "http://localhost:5173")
TELEGRAM_WEBAPP_URL = os.environ.get(
    "TELEGRAM_WEBAPP_URL", os.environ.get("MINI_APP_URL", "http://localhost:5173")
)
TELEGRAM_BOT_USERNAME = os.environ.get("TELEGRAM_BOT_USERNAME", "")
FACE_CONSENT_TEXT_PATH = os.environ.get("FACE_CONSENT_TEXT_PATH", "")
# Biometric provider selection. The mock adapter is only accepted when DEBUG is on
# (tests/local development) or when explicitly allowed; otherwise verification fails closed.
FACE_VERIFICATION_ADAPTER = os.environ.get("FACE_VERIFICATION_ADAPTER", "")
FACE_VERIFICATION_ALLOW_MOCK = env_bool("FACE_VERIFICATION_ALLOW_MOCK", False)
# AWS Rekognition: a real biometric provider. Requires an existing Collection.
FACE_REKOGNITION_COLLECTION_ID = os.environ.get("FACE_REKOGNITION_COLLECTION_ID", "")
FACE_REKOGNITION_REGION = os.environ.get("FACE_REKOGNITION_REGION", "")
FACE_REKOGNITION_THRESHOLD = float(os.environ.get("FACE_REKOGNITION_THRESHOLD", "90"))
# STS role assumed by the client to stream the liveness video to Rekognition.
FACE_LIVENESS_ROLE_ARN = os.environ.get("FACE_LIVENESS_ROLE_ARN", "")
# Optional STS ExternalId to bind the role trust to this backend only.
FACE_LIVENESS_EXTERNAL_ID = os.environ.get("FACE_LIVENESS_EXTERNAL_ID", "")
# Open-source adapter (InsightFace ONNX on CPU): free matching without a cloud provider.
FACE_OSS_MODEL_ROOT = os.environ.get("FACE_OSS_MODEL_ROOT", "") or str(BASE_DIR / "face_models")
FACE_OSS_MATCH_THRESHOLD = float(os.environ.get("FACE_OSS_MATCH_THRESHOLD", "0.42"))

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "filters": {
        "redact": {"()": "common.logging.RedactionFilter"},
        "request_context": {"()": "common.logging.RequestContextFilter"},
    },
    "formatters": {
        "json": {"()": "common.logging.JsonFormatter"},
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "json",
            "filters": ["request_context", "redact"],
        },
    },
    "root": {"handlers": ["console"], "level": "INFO"},
}
