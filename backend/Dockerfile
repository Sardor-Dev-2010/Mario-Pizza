FROM python:3.14-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends libpq5 libxcb1 libglib2.0-0 libgl1 libgomp1 \
    && rm -rf /var/lib/apt/lists/*
COPY requirements/ ./requirements/

FROM base AS dev
RUN pip install -r requirements/development.txt
# Compose runs the dev container as the host user (uid 1000 by default).
RUN chown -R 1000:1000 /app
COPY . .
RUN useradd --create-home --uid 10001 appuser && chown -R appuser:appuser /app
USER appuser
EXPOSE 8000
CMD ["python", "manage.py", "runserver", "0.0.0.0:8000"]

FROM base AS production
RUN pip install -r requirements/production.txt
COPY . .
# Face verification models for the open-source adapter (~16 MB). They are not
# committed to git, so without this step FACE_VERIFICATION_ADAPTER=opensource
# silently fails closed in production (adapter.available == False).
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl unzip \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /tmp/face \
    && curl -fsSL https://github.com/deepinsight/insightface/releases/download/v0.7/buffalo_s.zip -o /tmp/face/buffalo_s.zip \
    && unzip -oq /tmp/face/buffalo_s.zip -d /tmp/face \
    && mkdir -p /app/face_models/models/buffalo_s \
    && find /tmp/face \( -name 'det_500m.onnx' -o -name 'w600k_mbf.onnx' \) -exec cp {} /app/face_models/models/buffalo_s/ \; \
    && rm -rf /tmp/face
# Legal documents live outside the build context; the mirror is copied to the
# path the settings and consent payload expect (/docs/legal/...).
COPY legal_docs/ /docs/legal/
RUN DJANGO_SETTINGS_MODULE=config.settings.base python manage.py collectstatic --noinput
RUN useradd --create-home --uid 10001 appuser && chown -R appuser:appuser /app
USER appuser
EXPOSE 8000
CMD ["sh", "-c", "python manage.py migrate --noinput && gunicorn config.wsgi:application --bind 0.0.0.0:${PORT:-8000} --workers 3 --timeout 60 --access-logfile -"]
