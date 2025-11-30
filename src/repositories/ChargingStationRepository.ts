import { database } from '../database';
import { logger } from '../utils/logger';

export interface ChargingStation {
  id: number;
  chargePointId: string;
  vendor: string;
  model: string;
  serialNumber?: string;
  firmwareVersion?: string;
  iccid?: string;
  imsi?: string;
  meterType?: string;
  meterSerialNumber?: string;
  isOnline: boolean;
  lastSeenAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateChargingStationParams {
  chargePointId: string;
  vendor: string;
  model: string;
  serialNumber?: string;
  firmwareVersion?: string;
  iccid?: string;
  imsi?: string;
  meterType?: string;
  meterSerialNumber?: string;
}

export class ChargingStationRepository {
  async findByChargePointId(chargePointId: string): Promise<ChargingStation | null> {
    try {
      const result = await database.query<ChargingStation>(
        'SELECT * FROM charging_stations WHERE charge_point_id = $1',
        [chargePointId]
      );
      return result.rows[0] || null;
    } catch (error) {
      logger.error({ error, chargePointId }, 'Error finding charging station');
      throw error;
    }
  }

  async create(params: CreateChargingStationParams): Promise<ChargingStation> {
    try {
      const result = await database.query<ChargingStation>(
        `INSERT INTO charging_stations (
          charge_point_id, vendor, model, serial_number, 
          firmware_version, iccid, imsi, meter_type, 
          meter_serial_number, is_online
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *`,
        [
          params.chargePointId,
          params.vendor,
          params.model,
          params.serialNumber,
          params.firmwareVersion,
          params.iccid,
          params.imsi,
          params.meterType,
          params.meterSerialNumber,
          false,
        ]
      );
      return result.rows[0];
    } catch (error) {
      logger.error({ error, params }, 'Error creating charging station');
      throw error;
    }
  }

  async upsert(params: CreateChargingStationParams): Promise<ChargingStation> {
    try {
      const result = await database.query<ChargingStation>(
        `INSERT INTO charging_stations (
          charge_point_id, vendor, model, serial_number, 
          firmware_version, iccid, imsi, meter_type, 
          meter_serial_number, is_online
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (charge_point_id) DO UPDATE SET
          vendor = EXCLUDED.vendor,
          model = EXCLUDED.model,
          serial_number = EXCLUDED.serial_number,
          firmware_version = EXCLUDED.firmware_version,
          iccid = EXCLUDED.iccid,
          imsi = EXCLUDED.imsi,
          meter_type = EXCLUDED.meter_type,
          meter_serial_number = EXCLUDED.meter_serial_number,
          updated_at = NOW()
        RETURNING *`,
        [
          params.chargePointId,
          params.vendor,
          params.model,
          params.serialNumber,
          params.firmwareVersion,
          params.iccid,
          params.imsi,
          params.meterType,
          params.meterSerialNumber,
          false,
        ]
      );
      return result.rows[0];
    } catch (error) {
      logger.error({ error, params }, 'Error upserting charging station');
      throw error;
    }
  }

  async updateOnlineStatus(chargePointId: string, isOnline: boolean): Promise<void> {
    try {
      await database.query(
        `UPDATE charging_stations 
         SET is_online = $1, last_seen_at = NOW(), updated_at = NOW()
         WHERE charge_point_id = $2`,
        [isOnline, chargePointId]
      );
    } catch (error) {
      logger.error({ error, chargePointId, isOnline }, 'Error updating online status');
      throw error;
    }
  }

  async updateLastSeen(chargePointId: string): Promise<void> {
    try {
      await database.query(
        `UPDATE charging_stations 
         SET last_seen_at = NOW(), updated_at = NOW()
         WHERE charge_point_id = $1`,
        [chargePointId]
      );
    } catch (error) {
      logger.error({ error, chargePointId }, 'Error updating last seen');
      throw error;
    }
  }

  async findAll(): Promise<ChargingStation[]> {
    try {
      const result = await database.query<ChargingStation>(
        'SELECT * FROM charging_stations ORDER BY created_at DESC'
      );
      return result.rows;
    } catch (error) {
      logger.error({ error }, 'Error finding all charging stations');
      throw error;
    }
  }
}

