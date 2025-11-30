import { database } from '../database';
import { logger } from '../utils/logger';
import { ChargePointStatus, ChargePointErrorCode } from '../ocpp/types';

export interface StatusNotificationRecord {
  time: Date;
  chargingStationId: number;
  connectorId: number;
  status: string;
  errorCode: string;
  info?: string;
  vendorId?: string;
  vendorErrorCode?: string;
}

export interface InsertStatusNotificationParams {
  timestamp: Date;
  chargingStationId: number;
  connectorId: number;
  status: ChargePointStatus;
  errorCode: ChargePointErrorCode;
  info?: string;
  vendorId?: string;
  vendorErrorCode?: string;
}

export class StatusNotificationRepository {
  async insert(params: InsertStatusNotificationParams): Promise<void> {
    try {
      await database.query(
        `INSERT INTO status_notifications (
          time, charging_station_id, connector_id, status,
          error_code, info, vendor_id, vendor_error_code
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          params.timestamp,
          params.chargingStationId,
          params.connectorId,
          params.status,
          params.errorCode,
          params.info,
          params.vendorId,
          params.vendorErrorCode,
        ]
      );
    } catch (error) {
      logger.error({ error, params }, 'Error inserting status notification');
      throw error;
    }
  }

  async findRecent(chargingStationId: number, limit = 100): Promise<StatusNotificationRecord[]> {
    try {
      const result = await database.query<StatusNotificationRecord>(
        `SELECT * FROM status_notifications 
         WHERE charging_station_id = $1 
         ORDER BY time DESC 
         LIMIT $2`,
        [chargingStationId, limit]
      );
      return result.rows;
    } catch (error) {
      logger.error({ error, chargingStationId }, 'Error finding status notifications');
      throw error;
    }
  }
}

