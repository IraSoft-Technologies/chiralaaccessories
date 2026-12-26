#!/usr/bin/env bash
# Daily automated PostgreSQL backup script with 14-day retention
# Schedule via crontab: 0 2 * * * /opt/chirala/deploy/scripts/backup-postgres.sh

set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/opt/chirala/backups}"
CONTAINER_NAME="${CONTAINER_NAME:-chirala_postgres}"
POSTGRES_DB="${POSTGRES_DB:-chirala_accessories}"
POSTGRES_USER="${POSTGRES_USER:-chirala_app}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/${POSTGRES_DB}_${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"
docker exec "${CONTAINER_NAME}" pg_dump -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" --no-owner --clean --if-exists | gzip > "${OUT_FILE}"

# Prune backups older than retention period
find "${BACKUP_DIR}" -type f -name "*.sql.gz" -mtime +"${RETENTION_DAYS}" -delete

echo "[$(date -u)] Backup saved: ${OUT_FILE} ($(du -h "${OUT_FILE}" | cut -f1))"
