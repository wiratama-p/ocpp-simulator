import { MessageHandler } from '../MessageHandler';
import { ChargingStationRepository } from '../../repositories/ChargingStationRepository';
import { ConnectorRepository } from '../../repositories/ConnectorRepository';
import { ChargingSessionRepository } from '../../repositories/ChargingSessionRepository';
import {
  RegistrationStatus,
  ChargePointStatus,
  ChargePointErrorCode,
  AuthorizationStatus,
} from '../../ocpp/types';

// Mock all repositories
jest.mock('../../repositories/ChargingStationRepository');
jest.mock('../../repositories/ConnectorRepository');
jest.mock('../../repositories/ChargingSessionRepository');
jest.mock('../../repositories/HeartbeatRepository');
jest.mock('../../repositories/MeterValueRepository');
jest.mock('../../repositories/StatusNotificationRepository');

describe('MessageHandler', () => {
  let handler: MessageHandler;

  beforeEach(() => {
    jest.clearAllMocks();
    handler = new MessageHandler();
  });

  describe('handleBootNotification', () => {
    it('should accept boot notification and create station', async () => {
      const request = {
        chargePointVendor: 'TestVendor',
        chargePointModel: 'TestModel',
        chargePointSerialNumber: 'SN123',
      };

      const mockStation = {
        id: 1,
        chargePointId: 'CP001',
        vendor: request.chargePointVendor,
        model: request.chargePointModel,
        isOnline: true,
      };

      // Setup mocks before calling the method
      const upsertSpy = jest.spyOn(ChargingStationRepository.prototype, 'upsert').mockResolvedValue(mockStation as any);
      const updateStatusSpy = jest.spyOn(ChargingStationRepository.prototype, 'updateOnlineStatus').mockResolvedValue(undefined);

      const response = await handler.handleBootNotification('CP001', request);

      expect(response.status).toBe(RegistrationStatus.ACCEPTED);
      expect(response.interval).toBe(60);
      expect(response.currentTime).toBeDefined();
      expect(upsertSpy).toHaveBeenCalled();
      expect(updateStatusSpy).toHaveBeenCalledWith('CP001', true);

      upsertSpy.mockRestore();
      updateStatusSpy.mockRestore();
    });
  });

  describe('handleHeartbeat', () => {
    it('should respond with current time', async () => {
      const mockStation = {
        id: 1,
        chargePointId: 'CP001',
        vendor: 'Test',
        model: 'Model',
        isOnline: true,
      };

      const findSpy = jest.spyOn(ChargingStationRepository.prototype, 'findByChargePointId').mockResolvedValue(mockStation as any);
      const insertSpy = jest.spyOn(require('../../repositories/HeartbeatRepository').HeartbeatRepository.prototype, 'insert').mockResolvedValue(undefined);
      const updateLastSeenSpy = jest.spyOn(ChargingStationRepository.prototype, 'updateLastSeen').mockResolvedValue(undefined);

      const response = await handler.handleHeartbeat('CP001', {});

      expect(response.currentTime).toBeDefined();
      expect(new Date(response.currentTime)).toBeInstanceOf(Date);

      findSpy.mockRestore();
      insertSpy.mockRestore();
      updateLastSeenSpy.mockRestore();
    });
  });

  describe('handleStatusNotification', () => {
    it('should update connector status', async () => {
      const request = {
        connectorId: 1,
        status: ChargePointStatus.AVAILABLE,
        errorCode: ChargePointErrorCode.NO_ERROR,
      };

      const mockStation = {
        id: 1,
        chargePointId: 'CP001',
        vendor: 'Test',
        model: 'Model',
        isOnline: true,
      };

      const findSpy = jest.spyOn(ChargingStationRepository.prototype, 'findByChargePointId').mockResolvedValue(mockStation as any);
      const upsertSpy = jest.spyOn(ConnectorRepository.prototype, 'upsertConnectorStatus').mockResolvedValue({} as any);
      const insertSpy = jest.spyOn(require('../../repositories/StatusNotificationRepository').StatusNotificationRepository.prototype, 'insert').mockResolvedValue(undefined);

      const response = await handler.handleStatusNotification('CP001', request);

      expect(response).toEqual({});
      expect(upsertSpy).toHaveBeenCalled();

      findSpy.mockRestore();
      upsertSpy.mockRestore();
      insertSpy.mockRestore();
    });
  });

  describe('handleStartTransaction', () => {
    it('should start a transaction', async () => {
      const request = {
        connectorId: 1,
        idTag: 'TAG123',
        meterStart: 0,
        timestamp: '2024-01-01T00:00:00Z',
      };

      const mockStation = {
        id: 1,
        chargePointId: 'CP001',
        vendor: 'Test',
        model: 'Model',
        isOnline: true,
      };

      const mockConnector = {
        id: 1,
        chargingStationId: 1,
        connectorId: 1,
        status: 'Available',
      };

      const findStationSpy = jest.spyOn(ChargingStationRepository.prototype, 'findByChargePointId').mockResolvedValue(mockStation as any);
      const findConnectorSpy = jest.spyOn(ConnectorRepository.prototype, 'findByChargingStationAndConnectorId').mockResolvedValue(mockConnector as any);
      const generateIdSpy = jest.spyOn(ChargingSessionRepository.prototype, 'generateTransactionId').mockResolvedValue(1);
      const createSpy = jest.spyOn(ChargingSessionRepository.prototype, 'create').mockResolvedValue({} as any);

      const response = await handler.handleStartTransaction('CP001', request);

      expect(response.transactionId).toBe(1);
      expect(response.idTagInfo.status).toBe(AuthorizationStatus.ACCEPTED);
      expect(createSpy).toHaveBeenCalled();

      findStationSpy.mockRestore();
      findConnectorSpy.mockRestore();
      generateIdSpy.mockRestore();
      createSpy.mockRestore();
    });
  });

  describe('handleAuthorize', () => {
    it('should accept authorization', async () => {
      const request = { idTag: 'TAG123' };

      const response = await handler.handleAuthorize('CP001', request);

      expect(response.idTagInfo.status).toBe(AuthorizationStatus.ACCEPTED);
    });
  });
});

