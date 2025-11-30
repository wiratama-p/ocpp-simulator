import { database } from '../database';
import { logger } from '../utils/logger';

export interface Heartbeat {
  time: Date;
  chargingStationId: number;
  chargePointId: string;
}

export class HeartbeatRepository {
  async insert(chargingStationId: number, chargePointId: string): Promise<void> {
    try {
      await database.query(
        `INSERT INTO heartbeats (time, charging_station_id, charge_point_id)
         VALUES (NOW(), $1, $2)`,
        [chargingStationId, chargePointId]
      );
    } catch (error) {
      logger.error({ error, chargingStationId, chargePointId }, 'Error inserting heartbeat');
      throw error;
    }
  }

  async findRecent(chargingStationId: number, limit = 100): Promise<Heartbeat[]> {
    try {
      const result = await database.query<Heartbeat>(
        `SELECT * FROM heartbeats 
         WHERE charging_station_id = $1 
         ORDER BY time DESC 
         LIMIT $2`,
        [chargingStationId, limit]
      );
      return result.rows;
    } catch (error) {
      logger.error({ error, chargingStationId }, 'Error finding heartbeats');
      throw error;
    }
  }
}

