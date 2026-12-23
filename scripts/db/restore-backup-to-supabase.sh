#!/usr/bin/env bash
#
# Відновлення даних з бекапу scripts/db/backup-database.sh (.migration-backup/*.sql) у БД Supabase.
# Схема має вже існувати (міграції застосовані). Використовуй порт 5432 (Direct або Session pooler).
#
# Використання:
#   ./scripts/db/restore-backup-to-supabase.sh [--clean] [файл.sql]
#   Якщо файл не вказано — береться останній backup_*.sql з .migration-backup/
#   --clean — спочатку очистити всі таблиці public і auth цільової БД
#
# Очищення та імпорт — одна транзакція: після будь-якої помилки цільова БД лишається без змін.
# Перед імпортом скрипт показує ціль і просить ввести її хост.
#
# Ціль: RESTORE_DATABASE_URL з оточення; інакше RESTORE_DATABASE_URL або DATABASE_URL з .env.local / .env.
#   postgresql://postgres:[PASSWORD]@db.[PROJECT_REF].supabase.co:5432/postgres?sslmode=require

set -eo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

die() {
  echo "❌ $1" >&2
  exit 1
}

restore_url() {
  if [ -n "${RESTORE_DATABASE_URL+set}" ]; then
    [ -n "$RESTORE_DATABASE_URL" ] || die "RESTORE_DATABASE_URL в оточенні порожній."
    printf '%s' "$RESTORE_DATABASE_URL"
    return
  fi

  local env_file
  for env_file in "$PROJECT_ROOT/.env.local" "$PROJECT_ROOT/.env"; do
    if [ -f "$env_file" ]; then
      source "$env_file" >&2
      break
    fi
  done

  if [ -n "$RESTORE_DATABASE_URL" ]; then
    printf '%s' "$RESTORE_DATABASE_URL"
  elif [[ "$DATABASE_URL" =~ postgres\.([a-z0-9]+):([^@]+)@([^:/]+):([0-9]+)/ ]]; then
    local ref="${BASH_REMATCH[1]}" pass="${BASH_REMATCH[2]}" host="${BASH_REMATCH[3]}"
    if [[ "$host" == *pooler* ]]; then
      printf '%s' "postgresql://postgres.${ref}:${pass}@${host}:5432/postgres?sslmode=require"
    else
      printf '%s' "postgresql://postgres:${pass}@db.${ref}.supabase.co:5432/postgres?sslmode=require"
    fi
  else
    die "Встанови RESTORE_DATABASE_URL (порт 5432) або DATABASE_URL з pooler для автопобудови."
  fi
}

# libpq відхиляє URL з параметрами, які розуміє лише Prisma
strip_prisma_params() {
  local base="${1%\?*}" query="${1##*\?}" kept="" param
  if [ "$base" = "$1" ] || [[ "$query" == *@* ]]; then
    printf '%s' "$1"
    return
  fi

  local IFS='&'
  for param in $query; do
    case "$param" in
      pgbouncer=* | connection_limit=* | pool_timeout=* | socket_timeout=* | statement_cache_size=* | schema=*) ;;
      *) kept="${kept:+$kept&}$param" ;;
    esac
  done
  printf '%s' "$base${kept:+?$kept}"
}

CLEAN=0
BACKUP_FILE=""
for arg in "$@"; do
  case "$arg" in
    --clean) CLEAN=1 ;;
    -*) die "Невідома опція: $arg. Використання: $0 [--clean] [файл.sql]" ;;
    *)
      [ -z "$BACKUP_FILE" ] || die "Вкажи лише один файл бекапу: $BACKUP_FILE або $arg"
      [ -f "$arg" ] || die "Файл бекапу не знайдено: $arg"
      BACKUP_FILE="$arg"
      ;;
  esac
done

if [ -z "$BACKUP_FILE" ]; then
  BACKUP_FILE="$(ls -t "$PROJECT_ROOT"/.migration-backup/backup_*.sql 2>/dev/null | head -1 || true)"
  [ -n "$BACKUP_FILE" ] || die "У .migration-backup/ немає бекапів. Вкажи файл: $0 [--clean] path/to/backup.sql"
fi

# Обірваний COPY psql вважає завершеним, тож неповний файл відновився б частково без помилки
tail -n 20 "$BACKUP_FILE" | grep '^-- PostgreSQL database dump complete' > /dev/null \
  || die "Бекап неповний (немає кінцевого рядка pg_dump): $BACKUP_FILE"
grep -q '^COPY public\.' "$BACKUP_FILE" || die "У бекапі немає даних public (COPY public.…): $BACKUP_FILE"

CLEAN_SCHEMAS="'public'"
if grep -q '^COPY auth\.users ' "$BACKUP_FILE"; then
  CLEAN_SCHEMAS="'public', 'auth'"
fi

RESTORE_URL="$(restore_url)"
RESTORE_URL="$(strip_prisma_params "$RESTORE_URL")"

IMPORT_TMP="$(mktemp)"
trap 'rm -f "$IMPORT_TMP"' EXIT

# Помилки libpq цитують URL разом з паролем
TARGET="$(psql "$RESTORE_URL" -X -A -t -q -v ON_ERROR_STOP=1 2> "$IMPORT_TMP" <<'SQL'
SELECT 1 \g /dev/null
\echo :HOST|:PORT|:DBNAME|:USER
SQL
)" || {
  sed 's/"[^"]*@/"***@/g' "$IMPORT_TMP" >&2
  die "Не вдалося підключитися до цільової БД."
}
IFS='|' read -r TARGET_HOST TARGET_PORT TARGET_DB TARGET_USER <<< "$TARGET"
[ -n "$TARGET_HOST" ] || die "Не вдалося визначити хост цільової БД."

echo "📥 Відновлення з бекапу"
echo "   Файл:   $BACKUP_FILE"
echo "   Хост:   $TARGET_HOST"
echo "   Порт:   $TARGET_PORT"
echo "   База:   $TARGET_DB"
# Хост pooler спільний для всіх проєктів регіону, розрізняє їх лише ref
if [[ "$TARGET_USER" == postgres.* ]]; then
  echo "   Проєкт: ${TARGET_USER#postgres.}"
fi
if [ "$CLEAN" = "1" ]; then
  echo "   ⚠️  --clean: усі дані в схемах $CLEAN_SCHEMAS буде замінено даними бекапу"
fi
echo ""
printf 'Введи хост цільової БД для підтвердження: '
CONFIRM=""
read -r CONFIRM || true
echo ""
[ "$CONFIRM" = "$TARGET_HOST" ] || die "Хост не підтверджено. Нічого не змінено."

{
  echo "SET LOCAL session_replication_role = replica;"

  # Без CASCADE: таблиця поза цими схемами має дати помилку, а не тихо очиститися
  if [ "$CLEAN" = "1" ]; then
    cat <<SQL
DO \$clean\$
DECLARE tables text;
BEGIN
  SELECT string_agg(format('%I.%I', schemaname, tablename), ', ') INTO tables
  FROM pg_catalog.pg_tables
  WHERE schemaname IN ($CLEAN_SCHEMAS)
    AND (schemaname, tablename) NOT IN (('public', '_prisma_migrations'), ('auth', 'schema_migrations'));
  IF tables IS NOT NULL THEN
    EXECUTE 'TRUNCATE ' || tables;
  END IF;
END
\$clean\$;
SQL
  fi

  # Історія міграцій описує схему цілі, а не дані, тому з бекапу не береться.
  # BEGIN/COMMIT з файлу розірвали б спільну транзакцію, \connect змінив би підтверджену ціль.
  LC_ALL=C awk '
    in_copy { if (!skip) print; if ($0 == "\\.") { in_copy = 0; skip = 0 } next }
    /^COPY .* FROM stdin;$/ {
      in_copy = 1
      skip = /^COPY (auth\.schema_migrations|public\._prisma_migrations) /
      if (!skip) print
      next
    }
    /^\\(un)?restrict / { next }
    /^\\/ { print "Недозволена команда psql у бекапі: " $0 > "/dev/stderr"; exit 1 }
    toupper($0) ~ /^[ \t]*(BEGIN|COMMIT|END|ROLLBACK|ABORT|START TRANSACTION)[^A-Z_].*$/ { next }
    { print }
  ' "$BACKUP_FILE"
} > "$IMPORT_TMP" || die "Не вдалося підготувати імпорт. Нічого не змінено."

if psql "$RESTORE_URL" -X -q -o /dev/null -v ON_ERROR_STOP=1 --single-transaction -f "$IMPORT_TMP"; then
  echo "✅ Відновлення завершено."
else
  die "Помилка імпорту, транзакцію скасовано: цільова БД лишилася без змін. Причина — у лозі вище."
fi
