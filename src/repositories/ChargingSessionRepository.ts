import { database } from '../database';
import { logger } from '../utils/logger';
import { Reason } from '../ocpp/types';

export interface ChargingSession {
  id: number;
  transactionId: number;
  chargingStationId: number;
  connectorId: number;
  idTag: string;
  meterStart: number;
  meterStop?: number;
  startTimestamp: Date;
  stopTimestamp?: Date;
  stopReason?: string;
  consumedEnergy?: number;
  durationSeconds?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateChargingSessionParams {
  transactionId: number;
  chargingStationId: number;
  connectorId: number;
  idTag: string;
  meterStart: number;
  startTimestamp: Date;
}

export interface StopChargingSessionParams {
  transactionId: number;
  meterStop: number;
  stopTimestamp: Date;
  stopReason?: Reason;
}

export class ChargingSessionRepository {
  async create(params: CreateChargingSessionParams): Promise<ChargingSession> {
    try {
      const result = await database.query<ChargingSession>(
        `INSERT INTO charging_sessions (
          transaction_id, charging_station_id, connector_id,
          id_tag, meter_start, start_timestamp
        ) VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *`,
        [
          params.transactionId,
          params.chargingStationId,
          params.connectorId,
          params.idTag,
          params.meterStart,
          params.startTimestamp,
        ]
      );
      return result.rows[0];
    } catch (error) {
      logger.error({ error, params }, 'Error creating charging session');
      throw error;
    }
  }

  async stop(params: StopChargingSessionParams): Promise<ChargingSession> {
    try {
      const result = await database.query<ChargingSession>(
        `UPDATE charging_sessions SET
          meter_stop = $2,
          stop_timestamp = $3,
          stop_reason = $4,
          consumed_energy = $2 - meter_start,
          duration_seconds = EXTRACT(EPOCH FROM ($3::timestamptz - start_timestamp)),
          updated_at = NOW()
        WHERE transaction_id = $1
        RETURNING *`,
        [
          params.transactionId,
          params.meterStop,
          params.stopTimestamp,
          params.stopReason,
        ]
      );
      
      if (result.rows.length === 0) {
        throw new Error(`Charging session not found for transaction ${params.transactionId}`);
      }
      
      return result.rows[0];
    } catch (error) {
      logger.error({ error, params }, 'Error stopping charging session');
      throw error;
    }
  }

  async findByTransactionId(transactionId: number): Promise<ChargingSession | null> {
    try {
      const result = await database.query<ChargingSession>(
        'SELECT * FROM charging_sessions WHERE transaction_id = $1',
        [transactionId]
      );
      return result.rows[0] || null;
    } catch (error) {
      logger.error({ error, transactionId }, 'Error finding charging session');
      throw error;
    }
  }

  async findActiveByChargingStationAndConnector(
    chargingStationId: number,
    connectorId: number
  ): Promise<ChargingSession | null> {
    try {
      const result = await database.query<ChargingSession>(
        `SELECT * FROM charging_sessions 
         WHERE charging_station_id = $1 
         AND connector_id = $2 
         AND stop_timestamp IS NULL
         ORDER BY start_timestamp DESC
         LIMIT 1`,
        [chargingStationId, connectorId]
      );
      return result.rows[0] || null;
    } catch (error) {
      logger.error({ error, chargingStationId, connectorId }, 'Error finding active session');
      throw error;
    }
  }

  async generateTransactionId(): Promise<number> {
    try {
      const result = await database.query<{ next_id: number }>(
        "SELECT COALESCE(MAX(transaction_id), 0) + 1 as next_id FROM charging_sessions"
      );
      return result.rows[0].next_id;
    } catch (error) {
      logger.error({ error }, 'Error generating transaction ID');
      throw error;
    }
  }
}

