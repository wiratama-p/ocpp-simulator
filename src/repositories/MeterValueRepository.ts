import { database } from '../database';
import { logger } from '../utils/logger';
import { SampledValue } from '../ocpp/types';

export interface MeterValueRecord {
  time: Date;
  chargingStationId: number;
  connectorId: number;
  transactionId?: number;
  measurand: string;
  phase?: string;
  unit: string;
  value: number;
  context?: string;
  format?: string;
  location?: string;
}

export interface InsertMeterValueParams {
  timestamp: Date;
  chargingStationId: number;
  connectorId: number;
  transactionId?: number;
  sampledValue: SampledValue;
}

export class MeterValueRepository {
  async insert(params: InsertMeterValueParams): Promise<void> {
    try {
      await database.query(
        `INSERT INTO meter_values (
          time, charging_station_id, connector_id, transaction_id,
          measurand, phase, unit, value, context, format, location
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          params.timestamp,
          params.chargingStationId,
          params.connectorId,
          params.transactionId,
          params.sampledValue.measurand || 'Energy.Active.Import.Register',
          params.sampledValue.phase,
          params.sampledValue.unit || 'Wh',
          parseFloat(params.sampledValue.value),
          params.sampledValue.context || 'Sample.Periodic',
          params.sampledValue.format || 'Raw',
          params.sampledValue.location || 'Outlet',
        ]
      );
    } catch (error) {
      logger.error({ error, params }, 'Error inserting meter value');
      throw error;
    }
  }

  async insertBatch(values: InsertMeterValueParams[]): Promise<void> {
    if (values.length === 0) return;

    try {
      const client = await database.getClient();
      try {
        await client.query('BEGIN');
        
        for (const params of values) {
          await client.query(
            `INSERT INTO meter_values (
              time, charging_station_id, connector_id, transaction_id,
              measurand, phase, unit, value, context, format, location
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
            [
              params.timestamp,
              params.chargingStationId,
              params.connectorId,
              params.transactionId,
              params.sampledValue.measurand || 'Energy.Active.Import.Register',
              params.sampledValue.phase,
              params.sampledValue.unit || 'Wh',
              parseFloat(params.sampledValue.value),
              params.sampledValue.context || 'Sample.Periodic',
              params.sampledValue.format || 'Raw',
              params.sampledValue.location || 'Outlet',
            ]
          );
        }
        
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    } catch (error) {
      logger.error({ error, count: values.length }, 'Error inserting meter values batch');
      throw error;
    }
  }

  async findByTransactionId(transactionId: number, limit = 1000): Promise<MeterValueRecord[]> {
    try {
      const result = await database.query<MeterValueRecord>(
        `SELECT * FROM meter_values 
         WHERE transaction_id = $1 
         ORDER BY time DESC 
         LIMIT $2`,
        [transactionId, limit]
      );
      return result.rows;
    } catch (error) {
      logger.error({ error, transactionId }, 'Error finding meter values');
      throw error;
    }
  }
}

