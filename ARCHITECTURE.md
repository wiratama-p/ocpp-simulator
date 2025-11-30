# Architecture Documentation

## System Overview

The OCPP 1.6j WebSocket Server is designed to handle multiple concurrent charging stations, process OCPP messages, and store time-series data efficiently using PostgreSQL with TimescaleDB.

## Architecture Principles

1. **Separation of Concerns**: Clear boundaries between layers
2. **Type Safety**: TypeScript for compile-time safety, Zod for runtime validation
3. **Scalability**: Designed for high-volume meter data ingestion
4. **Reliability**: Message queuing, graceful shutdown, error recovery
5. **Observability**: Structured logging, health checks

## System Components

### 1. WebSocket Layer

**OCPPServer** (`src/websocket/OCPPServer.ts`)
- Manages WebSocket server lifecycle
- Routes messages to handlers
- Handles OCPP message types (CALL, CALLRESULT, CALLERROR)
- Implements graceful shutdown

**ConnectionManager** (`src/websocket/ConnectionManager.ts`)
- Tracks active connections per charging station
- Implements ping/pong heartbeat mechanism
- Manages message queuing for disconnected clients
- Handles connection cleanup

**Design Decisions:**
- One connection per charging station (identified by charge point ID)
- Message queue persists during temporary disconnections
- Automatic reconnection support through queue processing

### 2. Message Processing Layer

**MessageHandler** (`src/handlers/MessageHandler.ts`)
- Processes validated OCPP messages
- Implements business logic for each action
- Coordinates database operations
- Generates OCPP-compliant responses

**OCPPValidator** (`src/ocpp/validator.ts`)
- Validates message structure using Zod schemas
- Ensures OCPP protocol compliance
- Provides type guards for message types

**Message Flow:**
```
WebSocket → Parse → Validate Format → Validate Payload → Handle → Respond
```

### 3. Data Access Layer

**Repositories** (`src/repositories/`)
- Abstraction over database operations
- Encapsulates SQL queries
- Handles transactions
- Provides domain-specific interfaces

**Repository Pattern Benefits:**
- Testability (easy to mock)
- Maintainability (centralized data access)
- Flexibility (can swap implementations)

**Repositories:**
- `ChargingStationRepository`: Station CRUD operations
- `ConnectorRepository`: Connector status management
- `ChargingSessionRepository`: Transaction lifecycle
- `MeterValueRepository`: Time-series meter data
- `HeartbeatRepository`: Connection health records
- `StatusNotificationRepository`: Status change audit trail

### 4. Database Layer

**Database** (`src/database/index.ts`)
- PostgreSQL connection pool management
- Query execution with logging
- Transaction support
- Health monitoring

**Schema** (`src/database/schema.sql`)
- Regular tables for entities
- TimescaleDB hypertables for time-series
- Indexes for query optimization
- Triggers for automatic updates

## Data Flow

### BootNotification Flow

```
1. Charging Station → WebSocket CALL [BootNotification]
2. OCPPServer receives message
3. Validates OCPP message format
4. Validates BootNotification payload
5. MessageHandler.handleBootNotification()
   ├─▶ ChargingStationRepository.upsert()
   │   └─▶ INSERT/UPDATE charging_stations
   └─▶ ChargingStationRepository.updateOnlineStatus()
       └─▶ UPDATE charging_stations SET is_online = true
6. Generate response with currentTime and interval
7. Send CALLRESULT back to station
```

### StartTransaction Flow

```
1. Charging Station → WebSocket CALL [StartTransaction]
2. Validate message and payload
3. MessageHandler.handleStartTransaction()
   ├─▶ Find charging station by charge_point_id
   ├─▶ Verify connector exists
   ├─▶ Generate unique transaction_id
   └─▶ ChargingSessionRepository.create()
       └─▶ INSERT INTO charging_sessions
4. Respond with transaction_id and authorization
```

### MeterValues Flow (High Volume)

```
1. Charging Station → WebSocket CALL [MeterValues]
   (may contain multiple meter values with multiple sampled values)
2. Validate message and payload
3. MessageHandler.handleMeterValues()
   └─▶ MeterValueRepository.insertBatch()
       ├─▶ Begin transaction
       ├─▶ INSERT INTO meter_values (multiple rows)
       └─▶ Commit transaction
4. TimescaleDB automatically:
   ├─▶ Partitions data by time
   ├─▶ Updates continuous aggregates
   └─▶ Applies compression (if policy triggers)
5. Respond with empty CALLRESULT
```

## Database Design Rationale

### Why TimescaleDB?

1. **Time-Series Optimization**
   - Meter values are inherently time-series data
   - Automatic partitioning improves query performance
   - Efficient storage through compression

2. **Compression**
   - Reduces storage by ~90% for historical data
   - Automatically applied to old data (7+ days)
   - Segmented by charging_station_id and measurand

3. **Continuous Aggregates**
   - Pre-computed hourly statistics
   - Materialized view auto-refresh
   - Fast analytics queries

4. **Retention Policies**
   - Automatic cleanup of old data
   - Configurable retention periods
   - Reduces maintenance burden

### Table Design

**Hypertables (Time-Series):**
- `meter_values`: High-volume readings
- `heartbeats`: Connection monitoring
- `status_notifications`: Status audit trail

**Regular Tables:**
- `charging_stations`: Low-volume, frequently updated
- `connectors`: Low-volume, frequently updated
- `charging_sessions`: Moderate volume, transaction-like

**Rationale:**
- Hypertables optimize for time-range queries and compression
- Regular tables optimize for random access and frequent updates
- Proper indexing strategy for both types

### Indexing Strategy

**Time-Series Tables:**
```sql
-- Optimized for time-range queries
CREATE INDEX idx_meter_values_time ON meter_values(time DESC);

-- Optimized for station-specific queries
CREATE INDEX idx_meter_values_charging_station_id 
  ON meter_values(charging_station_id, time DESC);

-- Optimized for transaction queries
CREATE INDEX idx_meter_values_transaction_id 
  ON meter_values(transaction_id, time DESC) 
  WHERE transaction_id IS NOT NULL;
```

**Regular Tables:**
```sql
-- Unique constraint for lookups
CREATE INDEX idx_charging_stations_charge_point_id 
  ON charging_stations(charge_point_id);

-- Filter queries
CREATE INDEX idx_charging_stations_is_online 
  ON charging_stations(is_online);
```

## Connection Management

### Heartbeat Mechanism

The server implements two types of heartbeats:

1. **WebSocket Ping/Pong**
   - Low-level WebSocket keepalive
   - Detects network failures
   - Interval: 60 seconds (configurable)

2. **OCPP Heartbeat**
   - Application-level message
   - Synchronizes time
   - Records to database

### Message Queuing

**Purpose**: Prevent data loss during temporary disconnections

**Implementation**:
1. Each connection has a message queue
2. Messages are queued if connection is not OPEN
3. Queue is processed on reconnection
4. Warning logged if connection closed with queued messages

**Considerations**:
- Memory usage grows with queue size
- No persistence (queue lost on server restart)
- Could be enhanced with Redis for durability

### Graceful Shutdown

**Process**:
1. Stop accepting new connections
2. Stop heartbeat monitoring
3. Process queued messages
4. Close connections gracefully (WebSocket close handshake)
5. Force close after timeout (5 seconds)
6. Disconnect database
7. Exit

**Ensures**:
- No data loss
- Clean connection closure
- Database consistency

## Error Handling

### Validation Errors

**Zod Validation**:
- Catches type errors
- Validates string lengths
- Checks required fields
- Validates enums

**Response**:
- CALLERROR with `FormationViolation` or `PropertyConstraintViolation`
- Detailed error message
- Logged for debugging

### Database Errors

**Handling**:
- Log error with context
- Rollback transaction if applicable
- Send CALLERROR with `InternalError`
- Keep connection alive for retry

### WebSocket Errors

**Handling**:
- Log error
- Attempt graceful close
- Clean up connection state
- Update station offline status

## Scalability Considerations

### Current Design

- **Single Process**: Node.js single-threaded
- **Connection Limit**: Limited by OS file descriptors
- **Database Pool**: Configurable (2-10 connections)

### Scaling Strategies

1. **Horizontal Scaling**
   - Multiple server instances
   - Load balancer with sticky sessions (charge point ID)
   - Shared database

2. **Database Optimization**
   - Read replicas for analytics
   - Connection pooling (PgBouncer)
   - Partition tuning

3. **Caching**
   - Redis for session state
   - Cache charging station metadata
   - Message queue persistence

4. **Monitoring**
   - Prometheus metrics
   - Grafana dashboards
   - Alert on connection limits

## Security Considerations

### Current Implementation

- Basic WebSocket authentication (URL-based)
- No encryption (plain WebSocket)
- Database password in environment variables

### Production Recommendations

1. **Transport Security**
   - Use WSS (WebSocket Secure)
   - TLS certificate
   - Reverse proxy (nginx)

2. **Authentication**
   - Basic Authentication header
   - OAuth2/JWT tokens
   - Client certificates

3. **Authorization**
   - Role-based access control
   - Charge point whitelist
   - Rate limiting

4. **Database Security**
   - SSL connections
   - Least privilege principle
   - Regular security updates

5. **Secret Management**
   - Use secret management service (Vault, AWS Secrets Manager)
   - Don't commit secrets to git
   - Rotate credentials regularly

## Testing Strategy

### Unit Tests
- Repository methods
- Message handlers
- Validators
- Connection manager

### Integration Tests
- Database operations
- WebSocket message flow
- End-to-end OCPP sequences

### Load Tests
- Multiple concurrent connections
- High-volume meter values
- Database performance

### Manual Testing
- Use online OCPP simulator
- Test reconnection scenarios
- Verify graceful shutdown

## Future Enhancements

1. **OCPP 2.0.1 Support**
   - Newer protocol version
   - Enhanced features

2. **Remote Commands**
   - RemoteStartTransaction
   - RemoteStopTransaction
   - Reset
   - UnlockConnector

3. **Smart Charging**
   - Load balancing
   - Dynamic power allocation
   - Grid integration

4. **Analytics Dashboard**
   - Real-time monitoring
   - Historical trends
   - Alert management

5. **Multi-Tenancy**
   - Operator isolation
   - Per-tenant configuration
   - Billing integration

## Performance Benchmarks

### Target Metrics

- **Connection Capacity**: 1,000+ concurrent stations
- **Message Throughput**: 10,000+ messages/second
- **Database Write**: 50,000+ meter values/second
- **Latency**: <100ms message processing

### Optimization Techniques

1. **Batch Inserts**: Group meter values
2. **Connection Pooling**: Reuse database connections
3. **Compression**: Reduce storage and I/O
4. **Indexes**: Optimize query performance
5. **Async Processing**: Non-blocking I/O

## Conclusion

This architecture provides a solid foundation for an OCPP WebSocket server with room for growth. The design prioritizes reliability, performance, and maintainability while leveraging modern tools and best practices.

