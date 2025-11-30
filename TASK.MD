Build a TypeScript microservice that implements OCPP 1.6j protocol for electric vehicle charging stations.

*Test your implementation with:* https://ocpp-simulator.vercel.app/

## Requirements

### WebSocket Server
Implement OCPP 1.6j WebSocket server supporting these messages:
- BootNotification - Station registration
- Heartbeat - Connection keep-alive
- StatusNotification - Connector status updates
- StartTransaction - Begin charging session
- StopTransaction - End charging session
- MeterValues - Energy consumption readings

### Database Design
Use PostgreSQL with TimescaleDB extension:
- Design for high-volume meter data ingestion
- Include proper indexing strategy
- What tables could leverage timescaledb columnar storage, compression and aggregates?

### Connection Management
- Handle multiple concurrent WebSocket connections
- Manage connection state per charging station
- Handle reconnections and message queuing
- Graceful shutdown without data loss

## Technical Stack
- TypeScript
- Node.js 20+
- PostgreSQL 17 with TimescaleDB
- WebSocket library of choice
- Message validation (recommended: Zod)
- Docker for deployment

## Testing
Write tests covering:
- OCPP message handling
- Database operations
- Connection management
- Error scenarios

Use the provided OCPP simulator to verify your implementation works correctly.

## Deliverables

### 1. Source Code
Complete TypeScript implementation with:
- Proper project structure
- Environment configuration
- Error handling
- Logging

### 2. Database Schema
- Migration files
- Schema documentation
- Seed data for testing

### 3. Docker Setup
- Dockerfile
- docker-compose.yml with PostgreSQL/TimescaleDB
- Should run with docker-compose up

### 4. Documentation
- README with setup instructions
- Architecture overview
- OCPP implementation details
- Database design rationale
