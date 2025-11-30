-- Seed data for testing

-- Insert a test charging station
INSERT INTO charging_stations (
    charge_point_id,
    vendor,
    model,
    serial_number,
    firmware_version,
    is_online
) VALUES (
    'TEST_CP_001',
    'TestVendor',
    'TestModel',
    'SN123456',
    '1.0.0',
    false
) ON CONFLICT (charge_point_id) DO NOTHING;

-- Insert connectors for the test charging station
INSERT INTO connectors (
    charging_station_id,
    connector_id,
    status,
    error_code
)
SELECT
    cs.id,
    1,
    'Available',
    'NoError'
FROM charging_stations cs
WHERE cs.charge_point_id = 'TEST_CP_001'
ON CONFLICT (charging_station_id, connector_id) DO NOTHING;

INSERT INTO connectors (
    charging_station_id,
    connector_id,
    status,
    error_code
)
SELECT
    cs.id,
    2,
    'Available',
    'NoError'
FROM charging_stations cs
WHERE cs.charge_point_id = 'TEST_CP_001'
ON CONFLICT (charging_station_id, connector_id) DO NOTHING;

