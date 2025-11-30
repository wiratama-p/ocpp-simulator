-- Enable TimescaleDB extension
CREATE EXTENSION IF NOT EXISTS timescaledb;

-- Charging Stations table
-- Stores information about registered charging stations
CREATE TABLE IF NOT EXISTS charging_stations (
    id SERIAL PRIMARY KEY,
    charge_point_id VARCHAR(255) UNIQUE NOT NULL,
    vendor VARCHAR(255) NOT NULL,
    model VARCHAR(255) NOT NULL,
    serial_number VARCHAR(255),
    firmware_version VARCHAR(100),
    iccid VARCHAR(100),
    imsi VARCHAR(100),
    meter_type VARCHAR(100),
    meter_serial_number VARCHAR(255),
    is_online BOOLEAN DEFAULT false,
    last_seen_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_charging_stations_charge_point_id ON charging_stations(charge_point_id);
CREATE INDEX idx_charging_stations_is_online ON charging_stations(is_online);

-- Connectors table
-- Stores connector information for each charging station
CREATE TABLE IF NOT EXISTS connectors (
    id SERIAL PRIMARY KEY,
    charging_station_id INTEGER NOT NULL REFERENCES charging_stations(id) ON DELETE CASCADE,
    connector_id INTEGER NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'Available',
    error_code VARCHAR(50) DEFAULT 'NoError',
    info VARCHAR(255),
    vendor_id VARCHAR(255),
    vendor_error_code VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE(charging_station_id, connector_id)
);

CREATE INDEX idx_connectors_charging_station_id ON connectors(charging_station_id);
CREATE INDEX idx_connectors_status ON connectors(status);

-- Charging Sessions (Transactions) table
-- Stores information about charging sessions
CREATE TABLE IF NOT EXISTS charging_sessions (
    id SERIAL PRIMARY KEY,
    transaction_id INTEGER UNIQUE NOT NULL,
    charging_station_id INTEGER NOT NULL REFERENCES charging_stations(id),
    connector_id INTEGER NOT NULL,
    id_tag VARCHAR(255) NOT NULL,
    meter_start INTEGER NOT NULL,
    meter_stop INTEGER,
    start_timestamp TIMESTAMPTZ NOT NULL,
    stop_timestamp TIMESTAMPTZ,
    stop_reason VARCHAR(100),
    consumed_energy INTEGER,
    duration_seconds INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_charging_sessions_transaction_id ON charging_sessions(transaction_id);
CREATE INDEX idx_charging_sessions_charging_station_id ON charging_sessions(charging_station_id);
CREATE INDEX idx_charging_sessions_id_tag ON charging_sessions(id_tag);
CREATE INDEX idx_charging_sessions_start_timestamp ON charging_sessions(start_timestamp);
CREATE INDEX idx_charging_sessions_stop_timestamp ON charging_sessions(stop_timestamp);

-- Meter Values table (TimescaleDB hypertable for time-series data)
-- Stores meter readings during charging sessions
CREATE TABLE IF NOT EXISTS meter_values (
    time TIMESTAMPTZ NOT NULL,
    charging_station_id INTEGER NOT NULL REFERENCES charging_stations(id),
    connector_id INTEGER NOT NULL,
    transaction_id INTEGER REFERENCES charging_sessions(transaction_id),
    measurand VARCHAR(100) NOT NULL,
    phase VARCHAR(50),
    unit VARCHAR(50) NOT NULL,
    value NUMERIC NOT NULL,
    context VARCHAR(50) DEFAULT 'Sample.Periodic',
    format VARCHAR(50) DEFAULT 'Raw',
    location VARCHAR(50) DEFAULT 'Outlet'
);

-- Convert meter_values to hypertable for time-series optimization
SELECT create_hypertable('meter_values', 'time', if_not_exists => TRUE);

-- Create indexes for efficient querying
CREATE INDEX idx_meter_values_time ON meter_values(time DESC);
CREATE INDEX idx_meter_values_charging_station_id ON meter_values(charging_station_id, time DESC);
CREATE INDEX idx_meter_values_transaction_id ON meter_values(transaction_id, time DESC) WHERE transaction_id IS NOT NULL;
CREATE INDEX idx_meter_values_measurand ON meter_values(measurand, time DESC);

-- Add compression policy for meter_values (compress data older than 7 days)
ALTER TABLE meter_values SET (
    timescaledb.compress,
    timescaledb.compress_segmentby = 'charging_station_id,connector_id,measurand'
);

SELECT add_compression_policy('meter_values', INTERVAL '7 days', if_not_exists => TRUE);

-- Create continuous aggregate for hourly energy consumption
CREATE MATERIALIZED VIEW IF NOT EXISTS meter_values_hourly
WITH (timescaledb.continuous) AS
SELECT
    time_bucket('1 hour', time) AS bucket,
    charging_station_id,
    connector_id,
    transaction_id,
    measurand,
    AVG(value) as avg_value,
    MAX(value) as max_value,
    MIN(value) as min_value,
    COUNT(*) as sample_count
FROM meter_values
GROUP BY bucket, charging_station_id, connector_id, transaction_id, measurand
WITH NO DATA;

-- Add refresh policy for the continuous aggregate
SELECT add_continuous_aggregate_policy('meter_values_hourly',
    start_offset => INTERVAL '3 hours',
    end_offset => INTERVAL '1 hour',
    schedule_interval => INTERVAL '1 hour',
    if_not_exists => TRUE
);

-- Heartbeat table (for monitoring connection health)
CREATE TABLE IF NOT EXISTS heartbeats (
    time TIMESTAMPTZ NOT NULL,
    charging_station_id INTEGER NOT NULL REFERENCES charging_stations(id),
    charge_point_id VARCHAR(255) NOT NULL
);

-- Convert heartbeats to hypertable
SELECT create_hypertable('heartbeats', 'time', if_not_exists => TRUE);

CREATE INDEX idx_heartbeats_time ON heartbeats(time DESC);
CREATE INDEX idx_heartbeats_charging_station_id ON heartbeats(charging_station_id, time DESC);

-- Add compression and retention policies for heartbeats
ALTER TABLE heartbeats SET (
    timescaledb.compress,
    timescaledb.compress_segmentby = 'charging_station_id'
);

SELECT add_compression_policy('heartbeats', INTERVAL '7 days', if_not_exists => TRUE);
SELECT add_retention_policy('heartbeats', INTERVAL '30 days', if_not_exists => TRUE);

-- Status Notifications table (for audit trail)
CREATE TABLE IF NOT EXISTS status_notifications (
    time TIMESTAMPTZ NOT NULL,
    charging_station_id INTEGER NOT NULL REFERENCES charging_stations(id),
    connector_id INTEGER NOT NULL,
    status VARCHAR(50) NOT NULL,
    error_code VARCHAR(50) NOT NULL,
    info VARCHAR(255),
    vendor_id VARCHAR(255),
    vendor_error_code VARCHAR(255)
);

-- Convert status_notifications to hypertable
SELECT create_hypertable('status_notifications', 'time', if_not_exists => TRUE);

CREATE INDEX idx_status_notifications_time ON status_notifications(time DESC);
CREATE INDEX idx_status_notifications_charging_station_id ON status_notifications(charging_station_id, time DESC);

-- Add compression for status_notifications
ALTER TABLE status_notifications SET (
    timescaledb.compress,
    timescaledb.compress_segmentby = 'charging_station_id,connector_id'
);

SELECT add_compression_policy('status_notifications', INTERVAL '7 days', if_not_exists => TRUE);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updating updated_at
CREATE TRIGGER update_charging_stations_updated_at BEFORE UPDATE ON charging_stations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_connectors_updated_at BEFORE UPDATE ON connectors
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_charging_sessions_updated_at BEFORE UPDATE ON charging_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

