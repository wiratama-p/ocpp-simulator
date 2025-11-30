#!/bin/bash
set -e

# This script runs during PostgreSQL initialization
# It ensures TimescaleDB extension is available

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    CREATE EXTENSION IF NOT EXISTS timescaledb CASCADE;
EOSQL

echo "TimescaleDB extension initialized"

