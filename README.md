# OCPP 1.6j WebSocket Server

A TypeScript-based implementation of the OCPP 1.6j (Open Charge Point Protocol) WebSocket server for electric vehicle charging stations. This server supports multiple concurrent connections, message queuing, and high-volume meter data ingestion using PostgreSQL with TimescaleDB.

## Quick Navigation

- [Features](#features)
- [Quick Start](#quick-start)
- [OCPP Message Documentation](#ocpp-implementation-details)
  - [Message Format](#message-format)
  - [BootNotification](#bootnotification)
  - [Heartbeat](#heartbeat)
  - [StatusNotification](#statusnotification)
  - [Authorize](#authorize)
  - [StartTransaction](#starttransaction)
  - [StopTransaction](#stoptransaction)
  - [MeterValues](#metervalues)
- [Testing Guide](#testing-ocpp-messages)
- [Configuration](#configuration)
- [Troubleshooting](#troubleshooting)

## Features

- **OCPP 1.6j Protocol Support**
  - BootNotification - Station registration
  - Heartbeat - Connection keep-alive
  - StatusNotification - Connector status updates
  - StartTransaction - Begin charging session
  - StopTransaction - End charging session
  - MeterValues - Energy consumption readings
  - Authorize - ID tag authorization

- **Connection Management**
  - Multiple concurrent WebSocket connections
  - Connection state tracking per charging station
  - Automatic reconnection handling
  - Message queuing for offline stations
  - Graceful shutdown without data loss

- **Time-Series Database**
  - PostgreSQL 17 with TimescaleDB extension
  - Optimized for high-volume meter data
  - Automatic compression for historical data
  - Continuous aggregates for analytics
  - Data retention policies

- **Production Ready**
  - TypeScript for type safety
  - Zod for runtime validation
  - Comprehensive error handling
  - Structured logging with Pino
  - Health check endpoints
  - Docker support

## Prerequisites

- Node.js 20+
- Docker and Docker Compose (for containerized deployment)
- PostgreSQL 17 with TimescaleDB (if running locally)

## Quick Start

### Using Docker (Recommended)

1. **Clone the repository**

```bash
git clone <repository-url>
cd ocpp-simulator
```

2. **Start all services**

```bash
docker-compose up -d
```

This will:
- Start PostgreSQL with TimescaleDB
- Run database migrations
- Start the OCPP WebSocket server

3. **Verify the server is running**

```bash
curl http://localhost:8080/health
```

You should see: `{"status":"ok","timestamp":"...","connections":0}`

4. **Connect a charging station**

The WebSocket endpoint is available at:
```
ws://localhost:8080/ocpp/{chargePointId}
```

Replace `{chargePointId}` with your charging station's unique identifier.

### Local Development

1. **Install dependencies**

```bash
npm install
```

2. **Set up environment variables**

```bash
cp .env.example .env
```

Edit `.env` with your database credentials.

3. **Start PostgreSQL with TimescaleDB**

```bash
docker run -d \
  --name timescaledb \
  -p 5432:5432 \
  -e POSTGRES_PASSWORD=ocpp_password \
  -e POSTGRES_USER=ocpp_user \
  -e POSTGRES_DB=ocpp_db \
  timescale/timescaledb:latest-pg17
```

4. **Run database migrations**

```bash
npm run build
npm run migrate
```

5. **Start the development server**

```bash
npm run dev
```

The server will start on `http://localhost:8080`.

## Testing

### Run Tests

```bash
npm test
```

### Run Tests with Coverage

```bash
npm test -- --coverage
```

### Test with OCPP Simulator

Use the online OCPP simulator at: https://ocpp-simulator.vercel.app/

1. Set the WebSocket URL to: `ws://localhost:8080/ocpp/TEST_CP_001`
2. Click "Connect"
3. Send various OCPP messages to test the implementation

## Project Structure

```
ocpp-simulator/
├── src/
│   ├── config/              # Configuration management
│   │   └── index.ts
│   ├── database/            # Database connection and migrations
│   │   ├── index.ts
│   │   ├── migrate.ts
│   │   ├── schema.sql
│   │   └── seed.sql
│   ├── handlers/            # OCPP message handlers
│   │   └── MessageHandler.ts
│   ├── ocpp/                # OCPP types and validation
│   │   ├── types.ts
│   │   └── validator.ts
│   ├── repositories/        # Database repositories
│   │   ├── ChargingSessionRepository.ts
│   │   ├── ChargingStationRepository.ts
│   │   ├── ConnectorRepository.ts
│   │   ├── HeartbeatRepository.ts
│   │   ├── MeterValueRepository.ts
│   │   └── StatusNotificationRepository.ts
│   ├── utils/               # Utilities
│   │   └── logger.ts
│   ├── websocket/           # WebSocket server implementation
│   │   ├── ConnectionManager.ts
│   │   └── OCPPServer.ts
│   └── index.ts             # Application entry point
├── Dockerfile               # Docker image definition
├── docker-compose.yml       # Multi-container setup
├── package.json
├── tsconfig.json
└── README.md
```

## Architecture

### High-Level Overview

```
┌─────────────────┐
│ Charging Station│
│    (Client)     │
└────────┬────────┘
         │ WebSocket
         │ OCPP 1.6j
         ▼
┌─────────────────────────────────────┐
│     OCPP WebSocket Server           │
│  ┌───────────────────────────────┐  │
│  │   Connection Manager          │  │
│  │  - Multi-client handling      │  │
│  │  - Message queuing            │  │
│  │  - Heartbeat monitoring       │  │
│  └───────────────────────────────┘  │
│  ┌───────────────────────────────┐  │
│  │   Message Handler             │  │
│  │  - Message validation (Zod)   │  │
│  │  - Business logic             │  │
│  │  - Response generation        │  │
│  └───────────────────────────────┘  │
│  ┌───────────────────────────────┐  │
│  │   Repositories                │  │
│  │  - Database operations        │  │
│  │  - Transaction management     │  │
│  └───────────────────────────────┘  │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│  PostgreSQL + TimescaleDB           │
│  - Charging stations                │
│  - Transactions                     │
│  - Meter values (hypertable)        │
│  - Status notifications (hypertable)│
│  - Heartbeats (hypertable)          │
└─────────────────────────────────────┘
```

### WebSocket Connection Flow

1. **Connection Establishment**
   - Client connects to `ws://server:8080/ocpp/{chargePointId}`
   - Server validates charge point ID
   - Connection added to ConnectionManager

2. **Message Exchange**
   - Client sends CALL message (request)
   - Server validates message format
   - Server processes request through MessageHandler
   - Server responds with CALLRESULT or CALLERROR

3. **Connection Management**
   - Periodic ping/pong for liveness check
   - Automatic reconnection handling
   - Message queuing for disconnected clients

4. **Graceful Shutdown**
   - Process queued messages
   - Close connections gracefully
   - Save state to database

### Message Processing Pipeline

```
WebSocket Message
  │
  ├─▶ Parse JSON
  │
  ├─▶ Validate OCPP format (Zod)
  │
  ├─▶ Identify message type (CALL/CALLRESULT/CALLERROR)
  │
  ├─▶ Validate action-specific payload
  │
  ├─▶ Execute business logic
  │   ├─▶ Database operations
  │   └─▶ State updates
  │
  └─▶ Send response
```

## Database Design

### Schema Overview

The database uses PostgreSQL 17 with TimescaleDB for time-series optimization.

#### Regular Tables

**charging_stations**
- Stores charging station information
- Tracks online/offline status
- Indexed on `charge_point_id`

**connectors**
- Stores connector information per station
- Tracks current status and errors
- Foreign key to `charging_stations`

**charging_sessions**
- Stores transaction/session information
- Links to station and connector
- Calculates consumed energy and duration
- Indexed on `transaction_id` and timestamps

#### TimescaleDB Hypertables

**meter_values**
- Time-series data for energy consumption
- Partitioned by time for efficient queries
- Compressed after 7 days
- Supports multiple measurands (voltage, current, power, energy)

**heartbeats**
- Connection health monitoring
- Compressed after 7 days
- Retained for 30 days (automatic deletion)

**status_notifications**
- Audit trail for connector status changes
- Compressed after 7 days

### TimescaleDB Optimizations

1. **Hypertables**: Automatic partitioning by time
2. **Compression**: Reduces storage by ~90% for old data
3. **Continuous Aggregates**: Pre-computed hourly statistics
4. **Retention Policies**: Automatic data cleanup
5. **Indexes**: Optimized for time-range queries

### Example Queries

**Get latest meter values for a transaction:**
```sql
SELECT time, measurand, value, unit
FROM meter_values
WHERE transaction_id = 123
ORDER BY time DESC
LIMIT 100;
```

**Get hourly energy consumption:**
```sql
SELECT bucket, AVG(avg_value) as avg_energy
FROM meter_values_hourly
WHERE charging_station_id = 1
  AND measurand = 'Energy.Active.Import.Register'
  AND bucket >= NOW() - INTERVAL '24 hours'
GROUP BY bucket
ORDER BY bucket;
```

## OCPP Implementation Details

### Message Format

OCPP 1.6j uses JSON messages sent over WebSocket. All messages follow this format:

**CALL (Request from Charge Point to Central System):**
```json
[MessageTypeId, UniqueId, Action, Payload]
[2, "unique-msg-id", "BootNotification", {...}]
```

**CALLRESULT (Successful Response):**
```json
[MessageTypeId, UniqueId, Payload]
[3, "unique-msg-id", {...}]
```

**CALLERROR (Error Response):**
```json
[MessageTypeId, UniqueId, ErrorCode, ErrorDescription, ErrorDetails]
[4, "unique-msg-id", "InternalError", "Database connection failed", {}]
```

**Message Components:**
- `MessageTypeId`: 
  - `2` = CALL (request)
  - `3` = CALLRESULT (success response)
  - `4` = CALLERROR (error response)
- `UniqueId`: String to match requests with responses (e.g., `"msg-12345"`)
- `Action`: OCPP action name (e.g., `"BootNotification"`)
- `Payload`: JSON object with action-specific data

### Supported Messages

#### BootNotification
Registers a charging station with the server.

**Request:**
```json
[2, "unique-msg-id", "BootNotification", {
  "chargePointVendor": "VendorName",
  "chargePointModel": "ModelName",
  "chargePointSerialNumber": "SN123456",
  "firmwareVersion": "1.0.0"
}]
```

**Response:**
```json
[3, "unique-msg-id", {
  "status": "Accepted",
  "currentTime": "2024-01-01T12:00:00Z",
  "interval": 60
}]
```

#### Heartbeat
Keeps connection alive and synchronizes time.

**Request:**
```json
[2, "unique-msg-id-2", "Heartbeat", {}]
```

**Response:**
```json
[3, "unique-msg-id-2", {
  "currentTime": "2024-01-01T12:01:00Z"
}]
```

#### StatusNotification
Updates connector status (Available, Charging, Faulted, etc.).

**Request:**
```json
[2, "unique-msg-id-3", "StatusNotification", {
  "connectorId": 1,
  "status": "Available",
  "errorCode": "NoError",
  "info": "Ready to charge",
  "timestamp": "2024-01-01T12:02:00Z",
  "vendorId": "VendorName",
  "vendorErrorCode": ""
}]
```

**Response:**
```json
[3, "unique-msg-id-3", {}]
```

**Supported Status Values:**
- `Available` - Connector is available for charging
- `Preparing` - Connector is preparing to charge
- `Charging` - Vehicle is charging
- `SuspendedEVSE` - Charging suspended by EVSE
- `SuspendedEV` - Charging suspended by vehicle
- `Finishing` - Charging session finishing
- `Reserved` - Connector is reserved
- `Unavailable` - Connector is unavailable
- `Faulted` - Connector has a fault

**Error Codes:**
- `NoError` - No error
- `ConnectorLockFailure` - Failed to lock connector
- `EVCommunicationError` - Communication error with vehicle
- `GroundFailure` - Ground fault detected
- `HighTemperature` - High temperature detected
- `InternalError` - Internal error
- `OverCurrentFailure` - Over current detected
- `PowerMeterFailure` - Power meter failure
- `PowerSwitchFailure` - Power switch failure
- `ReaderFailure` - Card reader failure
- `WeakSignal` - Weak signal

#### Authorize
Validates an ID tag (RFID card) before starting a transaction.

**Request:**
```json
[2, "unique-msg-id-4", "Authorize", {
  "idTag": "CARD123456"
}]
```

**Response:**
```json
[3, "unique-msg-id-4", {
  "idTagInfo": {
    "status": "Accepted",
    "expiryDate": "2025-12-31T23:59:59Z",
    "parentIdTag": ""
  }
}]
```

**Authorization Status:**
- `Accepted` - ID tag is valid
- `Blocked` - ID tag is blocked
- `Expired` - ID tag has expired
- `Invalid` - ID tag is invalid
- `ConcurrentTx` - ID tag already in use

#### StartTransaction
Begins a charging session.

**Request:**
```json
[2, "unique-msg-id-5", "StartTransaction", {
  "connectorId": 1,
  "idTag": "CARD123456",
  "meterStart": 0,
  "timestamp": "2024-01-01T12:05:00Z",
  "reservationId": 123
}]
```

**Response:**
```json
[3, "unique-msg-id-5", {
  "transactionId": 1,
  "idTagInfo": {
    "status": "Accepted",
    "expiryDate": "2025-12-31T23:59:59Z",
    "parentIdTag": ""
  }
}]
```

**Response includes:**
- Unique transaction ID (used for subsequent meter values and stop transaction)
- Authorization status

#### StopTransaction
Ends a charging session.

**Request:**
```json
[2, "unique-msg-id-6", "StopTransaction", {
  "transactionId": 1,
  "idTag": "CARD123456",
  "timestamp": "2024-01-01T13:05:00Z",
  "meterStop": 15000,
  "reason": "Local",
  "transactionData": [
    {
      "timestamp": "2024-01-01T12:35:00Z",
      "sampledValue": [
        {
          "value": "7500",
          "context": "Sample.Periodic",
          "measurand": "Energy.Active.Import.Register",
          "unit": "Wh"
        }
      ]
    }
  ]
}]
```

**Response:**
```json
[3, "unique-msg-id-6", {
  "idTagInfo": {
    "status": "Accepted"
  }
}]
```

**Stop Reasons:**
- `EmergencyStop` - Emergency stop button pressed
- `EVDisconnected` - Vehicle disconnected
- `HardReset` - Hard reset command
- `Local` - Stopped locally at charging station
- `Other` - Other reason
- `PowerLoss` - Loss of power
- `Reboot` - Reboot command
- `Remote` - Stopped remotely by central system
- `SoftReset` - Soft reset command
- `UnlockCommand` - Unlock command received
- `DeAuthorized` - User deauthorized

**Calculates:**
- Total energy consumed (meterStop - meterStart)
- Session duration
- Cost (if applicable)

#### MeterValues
Sends energy consumption readings during a charging session.

**Request:**
```json
[2, "unique-msg-id-7", "MeterValues", {
  "connectorId": 1,
  "transactionId": 1,
  "meterValue": [
    {
      "timestamp": "2024-01-01T12:30:00Z",
      "sampledValue": [
        {
          "value": "7200.5",
          "context": "Sample.Periodic",
          "format": "Raw",
          "measurand": "Energy.Active.Import.Register",
          "phase": null,
          "location": "Outlet",
          "unit": "Wh"
        },
        {
          "value": "230.5",
          "context": "Sample.Periodic",
          "format": "Raw",
          "measurand": "Voltage",
          "phase": "L1",
          "location": "Outlet",
          "unit": "V"
        },
        {
          "value": "16.2",
          "context": "Sample.Periodic",
          "format": "Raw",
          "measurand": "Current.Import",
          "phase": "L1",
          "location": "Outlet",
          "unit": "A"
        },
        {
          "value": "3.7",
          "context": "Sample.Periodic",
          "format": "Raw",
          "measurand": "Power.Active.Import",
          "phase": null,
          "location": "Outlet",
          "unit": "kW"
        }
      ]
    }
  ]
}]
```

**Response:**
```json
[3, "unique-msg-id-7", {}]
```

**Field Details:**
- `phase`: Can be `null` for single-phase measurements or one of the valid phase identifiers for three-phase systems
- `context`: Defaults to `"Sample.Periodic"` if not specified
- `format`: Defaults to `"Raw"` if not specified
- `measurand`: Defaults to `"Energy.Active.Import.Register"` if not specified
- `location`: Defaults to `"Outlet"` if not specified
- `unit`: Inferred from measurand if not specified

**Phase Values:**
- `null` - Single-phase or phase not applicable
- `"L1"`, `"L2"`, `"L3"` - Individual phases
- `"N"` - Neutral
- `"L1-N"`, `"L2-N"`, `"L3-N"` - Phase to neutral
- `"L1-L2"`, `"L2-L3"`, `"L3-L1"` - Phase to phase

**Supported Measurands:**
- `Energy.Active.Import.Register` - Total imported energy (Wh, kWh)
- `Power.Active.Import` - Active power imported (W, kW)
- `Current.Import` - Instantaneous current (A)
- `Voltage` - Instantaneous voltage (V)
- `Current.Offered` - Maximum current offered (A)
- `Power.Offered` - Maximum power offered (W, kW)
- `Temperature` - Temperature reading (Celsius)
- `SoC` - State of Charge (%)
- `Frequency` - Power frequency (Hz)
- `Power.Factor` - Power factor

**Contexts:**
- `Sample.Periodic` - Regular periodic sample
- `Sample.Clock` - Sample at clock-aligned interval
- `Transaction.Begin` - Value at transaction start
- `Transaction.End` - Value at transaction end
- `Interruption.Begin` - Value when interruption begins
- `Interruption.End` - Value when interruption ends

**Measurement Locations:**
- `Inlet` - Inlet of the charging station
- `Outlet` - Outlet of the charging station (to vehicle)
- `Body` - Body of the charging station
      ]
    }
  ]
}]
```

**Response:**
```json
[3, "unique-msg-id-7", {}]
```

**Supported Measurands:**
- `Energy.Active.Import.Register` - Total imported energy (Wh, kWh)
- `Power.Active.Import` - Active power imported (W, kW)
- `Current.Import` - Instantaneous current (A)
- `Voltage` - Instantaneous voltage (V)
- `Current.Offered` - Maximum current offered (A)
- `Power.Offered` - Maximum power offered (W, kW)
- `Temperature` - Temperature reading (Celsius)
- `SoC` - State of Charge (%)
- `Frequency` - Power frequency (Hz)
- `Power.Factor` - Power factor

**Contexts:**
- `Sample.Periodic` - Regular periodic sample
- `Sample.Clock` - Sample at clock-aligned interval
- `Transaction.Begin` - Value at transaction start
- `Transaction.End` - Value at transaction end
- `Interruption.Begin` - Value when interruption begins
- `Interruption.End` - Value when interruption ends

**Measurement Locations:**
- `Inlet` - Inlet of the charging station
- `Outlet` - Outlet of the charging station (to vehicle)
- `Body` - Body of the charging station

## Testing OCPP Messages

### Complete Charging Session Flow

Here's a typical sequence of OCPP messages for a complete charging session:

1. **Connect WebSocket**
   ```
   ws://localhost:8080/ocpp/STATION_001
   ```

2. **Boot Notification** (when station starts)
   ```json
   [2, "msg-001", "BootNotification", {
     "chargePointVendor": "MyVendor",
     "chargePointModel": "Model-X"
   }]
   ```

3. **Heartbeat** (periodic, every 60 seconds)
   ```json
   [2, "msg-002", "Heartbeat", {}]
   ```

4. **Status Notification** (connector becomes available)
   ```json
   [2, "msg-003", "StatusNotification", {
     "connectorId": 1,
     "status": "Available",
     "errorCode": "NoError"
   }]
   ```

5. **Authorize** (user presents RFID card)
   ```json
   [2, "msg-004", "Authorize", {
     "idTag": "USER12345"
   }]
   ```

6. **Start Transaction** (charging begins)
   ```json
   [2, "msg-005", "StartTransaction", {
     "connectorId": 1,
     "idTag": "USER12345",
     "meterStart": 0,
     "timestamp": "2024-01-01T12:00:00Z"
   }]
   ```

7. **Status Notification** (connector charging)
   ```json
   [2, "msg-006", "StatusNotification", {
     "connectorId": 1,
     "status": "Charging",
     "errorCode": "NoError"
   }]
   ```

8. **Meter Values** (periodic during charging)
   ```json
   [2, "msg-007", "MeterValues", {
     "connectorId": 1,
     "transactionId": 1,
     "meterValue": [{
       "timestamp": "2024-01-01T12:30:00Z",
       "sampledValue": [{
         "value": "5000",
         "measurand": "Energy.Active.Import.Register",
         "unit": "Wh"
       }]
     }]
   }]
   ```

9. **Stop Transaction** (charging ends)
   ```json
   [2, "msg-008", "StopTransaction", {
     "transactionId": 1,
     "idTag": "USER12345",
     "timestamp": "2024-01-01T13:00:00Z",
     "meterStop": 10000,
     "reason": "Local"
   }]
   ```

10. **Status Notification** (connector available again)
    ```json
    [2, "msg-009", "StatusNotification", {
      "connectorId": 1,
      "status": "Available",
      "errorCode": "NoError"
    }]
    ```

### Testing with Browser Console

Open your browser's developer console (F12) and run:

```javascript
const ws = new WebSocket('ws://localhost:8080/ocpp/STATION_001');
let messageId = 1;

function sendMessage(action, payload) {
  const msg = [2, `msg-${messageId++}`, action, payload];
  console.log('📤 Sending:', action);
  ws.send(JSON.stringify(msg));
}

ws.onopen = () => {
  console.log('✅ Connected');
  
  // Send boot notification
  sendMessage('BootNotification', {
    chargePointVendor: 'TestVendor',
    chargePointModel: 'TestModel'
  });
  
  // After connection, you can send other messages:
  // sendMessage('Heartbeat', {});
  // sendMessage('StatusNotification', { connectorId: 1, status: 'Available', errorCode: 'NoError' });
  // sendMessage('Authorize', { idTag: 'CARD123' });
};

ws.onmessage = (event) => {
  const response = JSON.parse(event.data);
  console.log('📨 Received:', response);
};

ws.onerror = (error) => {
  console.error('❌ Error:', error);
};
```

### Error Handling

The server implements OCPP-compliant error codes:
- `NotImplemented` - Feature not supported
- `InternalError` - Server-side error
- `ProtocolError` - Invalid message format
- `PropertyConstraintViolation` - Invalid property value
- `TypeConstraintViolation` - Invalid property type

**Error Response Format:**
```json
[4, "unique-msg-id", "ProtocolError", "Invalid message format", {
  "details": "Additional error information"
}]
```

### Message Validation

All messages are validated using Zod schemas:
- Type checking
- String length limits
- Required/optional fields
- Enum validation
- Numeric constraints

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | 8080 |
| `HOST` | Bind address | 0.0.0.0 |
| `NODE_ENV` | Environment | development |
| `DB_HOST` | PostgreSQL host | localhost |
| `DB_PORT` | PostgreSQL port | 5432 |
| `DB_NAME` | Database name | ocpp_db |
| `DB_USER` | Database user | ocpp_user |
| `DB_PASSWORD` | Database password | ocpp_password |
| `DB_POOL_MIN` | Min pool size | 2 |
| `DB_POOL_MAX` | Max pool size | 10 |
| `LOG_LEVEL` | Logging level | info |
| `WS_HEARTBEAT_INTERVAL` | WebSocket ping interval (ms) | 60000 |
| `WS_CONNECTION_TIMEOUT` | Connection timeout (ms) | 300000 |

## API Endpoints

### HTTP Endpoints

**Health Check**
```
GET /health
```
Returns server status and connection count.

**Root**
```
GET /
```
Returns basic server information.

### WebSocket Endpoint

```
WS /ocpp/{chargePointId}
```
Main OCPP WebSocket endpoint. Replace `{chargePointId}` with your station's unique identifier.

## Monitoring

### Logs

Logs are output in JSON format (production) or pretty-printed (development).

**Log Levels:**
- `fatal` - Critical errors
- `error` - Errors
- `warn` - Warnings
- `info` - General information
- `debug` - Debug information
- `trace` - Trace information

### Metrics

Monitor these key metrics:
- Active WebSocket connections
- Message processing rate
- Database query performance
- Memory usage
- CPU usage

### Database Monitoring

```sql
-- Check TimescaleDB compression
SELECT * FROM timescaledb_information.compressed_chunk_stats;

-- Check hypertable size
SELECT * FROM timescaledb_information.hypertables;

-- Check continuous aggregate status
SELECT * FROM timescaledb_information.continuous_aggregates;
```

## Performance Considerations

1. **Database Connection Pooling**: Configured with min/max connections
2. **Batch Inserts**: Meter values are inserted in batches
3. **Compression**: Old data is automatically compressed
4. **Indexes**: Strategic indexes on time-series tables
5. **Message Queuing**: Messages queued during disconnection

## Troubleshooting

### Connection Issues

**Problem:** Client can't connect

**Solutions:**
1. Check if server is running: `curl http://localhost:8080/health`
2. Verify WebSocket URL format: `ws://host:port/ocpp/{chargePointId}`
3. Check firewall rules
4. Review server logs for connection errors

### Database Issues

**Problem:** Migration fails

**Solutions:**
1. Ensure PostgreSQL is running
2. Check database credentials
3. Verify TimescaleDB extension is installed
4. Review migration logs

**Problem:** Slow queries

**Solutions:**
1. Check index usage: `EXPLAIN ANALYZE <query>`
2. Verify compression is working
3. Review continuous aggregate refresh policies
4. Consider adjusting retention policies

## Contributing

1. Fork the repository
2. Create a feature branch
3. Write tests for new features
4. Ensure all tests pass
5. Submit a pull request

## License

MIT

## References

- [OCPP 1.6j Specification](https://www.openchargealliance.org/protocols/ocpp-16/)
- [TimescaleDB Documentation](https://docs.timescale.com/)
- [WebSocket Protocol](https://datatracker.ietf.org/doc/html/rfc6455)

