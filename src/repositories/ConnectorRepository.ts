import { database } from '../database';
import { logger } from '../utils/logger';
import { ChargePointStatus, ChargePointErrorCode } from '../ocpp/types';

export interface Connector {
  id: number;
  chargingStationId: number;
  connectorId: number;
  status: string;
  errorCode: string;
  info?: string;
  vendorId?: string;
  vendorErrorCode?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpdateConnectorStatusParams {
  chargingStationId: number;
  connectorId: number;
  status: ChargePointStatus;
  errorCode: ChargePointErrorCode;
  info?: string;
  vendorId?: string;
  vendorErrorCode?: string;
}

export class ConnectorRepository {
  async findByChargingStationAndConnectorId(
    chargingStationId: number,
    connectorId: number
  ): Promise<Connector | null> {
    try {
      const result = await database.query<Connector>(
        'SELECT * FROM connectors WHERE charging_station_id = $1 AND connector_id = $2',
        [chargingStationId, connectorId]
      );
      return result.rows[0] || null;
    } catch (error) {
      logger.error({ error, chargingStationId, connectorId }, 'Error finding connector');
      throw error;
    }
  }

  async upsertConnectorStatus(params: UpdateConnectorStatusParams): Promise<Connector> {
    try {
      const result = await database.query<Connector>(
        `INSERT INTO connectors (
          charging_station_id, connector_id, status, error_code,
          info, vendor_id, vendor_error_code
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (charging_station_id, connector_id) DO UPDATE SET
          status = EXCLUDED.status,
          error_code = EXCLUDED.error_code,
          info = EXCLUDED.info,
          vendor_id = EXCLUDED.vendor_id,
          vendor_error_code = EXCLUDED.vendor_error_code,
          updated_at = NOW()
        RETURNING *`,
        [
          params.chargingStationId,
          params.connectorId,
          params.status,
          params.errorCode,
          params.info,
          params.vendorId,
          params.vendorErrorCode,
        ]
      );
      return result.rows[0];
    } catch (error) {
      logger.error({ error, params }, 'Error upserting connector status');
      throw error;
    }
  }

  async findByChargingStationId(chargingStationId: number): Promise<Connector[]> {
    try {
      const result = await database.query<Connector>(
        'SELECT * FROM connectors WHERE charging_station_id = $1 ORDER BY connector_id',
        [chargingStationId]
      );
      return result.rows;
    } catch (error) {
      logger.error({ error, chargingStationId }, 'Error finding connectors');
      throw error;
    }
  }
}

