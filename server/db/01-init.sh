#!/bin/bash
# Se ejecuta SOLO la primera vez que arranca PostgreSQL (volumen vacío)
set -e
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" <<-EOSQL
  CREATE USER n8n WITH PASSWORD '${N8N_DB_PASSWORD}';
  CREATE DATABASE n8n OWNER n8n;
  CREATE USER agencia WITH PASSWORD '${AGENCIA_DB_PASSWORD}';
  CREATE DATABASE agencia OWNER agencia;
EOSQL
psql -v ON_ERROR_STOP=1 --username agencia --dbname agencia -f /schema/schema.sql
