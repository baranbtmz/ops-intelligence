# Build from the repository root. PostgreSQL 17 (as in production) is only for the restore drill.
FROM postgres:17-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends python3-venv ca-certificates && rm -rf /var/lib/apt/lists/*
COPY backup/requirements.txt /app/backup/requirements.txt
RUN python3 -m venv /app/venv && /app/venv/bin/pip install --no-cache-dir -r /app/backup/requirements.txt
COPY backup /app/backup
COPY migrations /app/migrations
USER postgres
ENTRYPOINT []
CMD ["/app/venv/bin/python", "/app/backup/ops_backup.py", "daily"]
