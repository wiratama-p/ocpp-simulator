import {
  BootNotificationRequest,
  BootNotificationResponse,
  HeartbeatRequest,
  HeartbeatResponse,
  StatusNotificationRequest,
  StatusNotificationResponse,
  StartTransactionRequest,
  StartTransactionResponse,
  StopTransactionRequest,
  StopTransactionResponse,
  MeterValuesRequest,
  MeterValuesResponse,
  AuthorizeRequest,
  AuthorizeResponse,
  RegistrationStatus,
  AuthorizationStatus,
} from '../ocpp/types';
import { ChargingStationRepository } from '../repositories/ChargingStationRepository';
import { ConnectorRepository } from '../repositories/ConnectorRepository';
import { ChargingSessionRepository } from '../repositories/ChargingSessionRepository';
import { HeartbeatRepository } from '../repositories/HeartbeatRepository';
import { MeterValueRepository } from '../repositories/MeterValueRepository';
import { StatusNotificationRepository } from '../repositories/StatusNotificationRepository';
import { logger } from '../utils/logger';

export class MessageHandler {
  private chargingStationRepo: ChargingStationRepository;
  private connectorRepo: ConnectorRepository;
  private sessionRepo: ChargingSessionRepository;
  private heartbeatRepo: HeartbeatRepository;
  private meterValueRepo: MeterValueRepository;
  private statusNotificationRepo: StatusNotificationRepository;

  constructor() {
    this.chargingStationRepo = new ChargingStationRepository();
    this.connectorRepo = new ConnectorRepository();
    this.sessionRepo = new ChargingSessionRepository();
    this.heartbeatRepo = new HeartbeatRepository();
    this.meterValueRepo = new MeterValueRepository();
    this.statusNotificationRepo = new StatusNotificationRepository();
  }

  async handleBootNotification(
    chargePointId: string,
    request: BootNotificationRequest
  ): Promise<BootNotificationResponse> {
    logger.info({ chargePointId, request }, 'Handling BootNotification');

    try {
      // Upsert charging station
      const station = await this.chargingStationRepo.upsert({
        chargePointId,
        vendor: request.chargePointVendor,
        model: request.chargePointModel,
        serialNumber: request.chargePointSerialNumber,
        firmwareVersion: request.firmwareVersion,
        iccid: request.iccid,
        imsi: request.imsi,
        meterType: request.meterType,
        meterSerialNumber: request.meterSerialNumber,
      });

      await this.chargingStationRepo.updateOnlineStatus(chargePointId, true);

      logger.info({ chargePointId, stationId: station.id }, 'BootNotification accepted');

      return {
        status: RegistrationStatus.ACCEPTED,
        currentTime: new Date().toISOString(),
        interval: 60, // Heartbeat interval in seconds
      };
    } catch (error) {
      logger.error({ error, chargePointId }, 'Error handling BootNotification');
      throw error;
    }
  }

  async handleHeartbeat(
    chargePointId: string,
    _request: HeartbeatRequest
  ): Promise<HeartbeatResponse> {
    logger.debug({ chargePointId }, 'Handling Heartbeat');

    try {
      const station = await this.chargingStationRepo.findByChargePointId(chargePointId);
      
      if (station) {
        await this.heartbeatRepo.insert(station.id, chargePointId);
        await this.chargingStationRepo.updateLastSeen(chargePointId);
      }

      return {
        currentTime: new Date().toISOString(),
      };
    } catch (error) {
      logger.error({ error, chargePointId }, 'Error handling Heartbeat');
      throw error;
    }
  }

  async handleStatusNotification(
    chargePointId: string,
    request: StatusNotificationRequest
  ): Promise<StatusNotificationResponse> {
    logger.info({ chargePointId, request }, 'Handling StatusNotification');

    try {
      const station = await this.chargingStationRepo.findByChargePointId(chargePointId);
      
      if (!station) {
        throw new Error(`Charging station not found: ${chargePointId}`);
      }

      // Update connector status
      await this.connectorRepo.upsertConnectorStatus({
        chargingStationId: station.id,
        connectorId: request.connectorId,
        status: request.status,
        errorCode: request.errorCode,
        info: request.info,
        vendorId: request.vendorId,
        vendorErrorCode: request.vendorErrorCode,
      });

      // Insert status notification record
      await this.statusNotificationRepo.insert({
        timestamp: request.timestamp ? new Date(request.timestamp) : new Date(),
        chargingStationId: station.id,
        connectorId: request.connectorId,
        status: request.status,
        errorCode: request.errorCode,
        info: request.info,
        vendorId: request.vendorId,
        vendorErrorCode: request.vendorErrorCode,
      });

      return {};
    } catch (error) {
      logger.error({ error, chargePointId }, 'Error handling StatusNotification');
      throw error;
    }
  }

  async handleStartTransaction(
    chargePointId: string,
    request: StartTransactionRequest
  ): Promise<StartTransactionResponse> {
    logger.info({ chargePointId, request }, 'Handling StartTransaction');

    try {
      const station = await this.chargingStationRepo.findByChargePointId(chargePointId);
      
      if (!station) {
        throw new Error(`Charging station not found: ${chargePointId}`);
      }

      // Check if connector exists
      const connector = await this.connectorRepo.findByChargingStationAndConnectorId(
        station.id,
        request.connectorId
      );

      if (!connector) {
        throw new Error(
          `Connector ${request.connectorId} not found for station ${chargePointId}`
        );
      }

      // Generate transaction ID
      const transactionId = await this.sessionRepo.generateTransactionId();

      // Create charging session
      await this.sessionRepo.create({
        transactionId,
        chargingStationId: station.id,
        connectorId: request.connectorId,
        idTag: request.idTag,
        meterStart: request.meterStart,
        startTimestamp: new Date(request.timestamp),
      });

      logger.info(
        { chargePointId, transactionId, connectorId: request.connectorId },
        'Transaction started'
      );

      return {
        transactionId,
        idTagInfo: {
          status: AuthorizationStatus.ACCEPTED,
        },
      };
    } catch (error) {
      logger.error({ error, chargePointId }, 'Error handling StartTransaction');
      throw error;
    }
  }

  async handleStopTransaction(
    chargePointId: string,
    request: StopTransactionRequest
  ): Promise<StopTransactionResponse> {
    logger.info({ chargePointId, request }, 'Handling StopTransaction');

    try {
      const session = await this.sessionRepo.findByTransactionId(request.transactionId);
      
      if (!session) {
        throw new Error(`Transaction not found: ${request.transactionId}`);
      }

      // Stop the session
      await this.sessionRepo.stop({
        transactionId: request.transactionId,
        meterStop: request.meterStop,
        stopTimestamp: new Date(request.timestamp),
        stopReason: request.reason,
      });

      logger.info(
        { chargePointId, transactionId: request.transactionId },
        'Transaction stopped'
      );

      return {
        idTagInfo: {
          status: AuthorizationStatus.ACCEPTED,
        },
      };
    } catch (error) {
      logger.error({ error, chargePointId }, 'Error handling StopTransaction');
      throw error;
    }
  }

  async handleMeterValues(
    chargePointId: string,
    request: MeterValuesRequest
  ): Promise<MeterValuesResponse> {
    logger.debug({ chargePointId, connectorId: request.connectorId }, 'Handling MeterValues');

    try {
      const station = await this.chargingStationRepo.findByChargePointId(chargePointId);
      
      if (!station) {
        throw new Error(`Charging station not found: ${chargePointId}`);
      }

      // Process each meter value
      const meterValueInserts = [];
      
      for (const meterValue of request.meterValue) {
        const timestamp = new Date(meterValue.timestamp);
        
        for (const sampledValue of meterValue.sampledValue) {
          meterValueInserts.push({
            timestamp,
            chargingStationId: station.id,
            connectorId: request.connectorId,
            transactionId: request.transactionId,
            sampledValue,
          });
        }
      }

      // Batch insert meter values
      await this.meterValueRepo.insertBatch(meterValueInserts);

      logger.debug(
        { chargePointId, count: meterValueInserts.length },
        'Meter values inserted'
      );

      return {};
    } catch (error) {
      logger.error({ error, chargePointId }, 'Error handling MeterValues');
      throw error;
    }
  }

  async handleAuthorize(
    chargePointId: string,
    request: AuthorizeRequest
  ): Promise<AuthorizeResponse> {
    logger.info({ chargePointId, idTag: request.idTag }, 'Handling Authorize');

    try {
      // In a real implementation, you would check the idTag against a database
      // For this demo, we'll accept all tags
      return {
        idTagInfo: {
          status: AuthorizationStatus.ACCEPTED,
        },
      };
    } catch (error) {
      logger.error({ error, chargePointId }, 'Error handling Authorize');
      throw error;
    }
  }
}

