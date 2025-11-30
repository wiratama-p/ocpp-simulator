import { OCPPValidator } from '../validator';
import { MessageType, Action } from '../types';

describe('OCPPValidator', () => {
  describe('validateMessage', () => {
    it('should validate a valid CALL message', () => {
      const message = [
        MessageType.CALL,
        '12345',
        Action.BOOT_NOTIFICATION,
        { chargePointVendor: 'Test', chargePointModel: 'Model1' },
      ];

      const result = OCPPValidator.validateMessage(message);
      expect(result).toEqual(message);
    });

    it('should validate a valid CALLRESULT message', () => {
      const message = [MessageType.CALLRESULT, '12345', { status: 'Accepted' }];

      const result = OCPPValidator.validateMessage(message);
      expect(result).toEqual(message);
    });

    it('should validate a valid CALLERROR message', () => {
      const message = [
        MessageType.CALLERROR,
        '12345',
        'InternalError',
        'Error occurred',
        {},
      ];

      const result = OCPPValidator.validateMessage(message);
      expect(result).toEqual(message);
    });

    it('should throw error for invalid message format', () => {
      const message = ['invalid', 'message'];

      expect(() => OCPPValidator.validateMessage(message)).toThrow();
    });
  });

  describe('validateRequest', () => {
    it('should validate BootNotification request', () => {
      const payload = {
        chargePointVendor: 'TestVendor',
        chargePointModel: 'TestModel',
        chargePointSerialNumber: 'SN123',
      };

      const result = OCPPValidator.validateRequest(Action.BOOT_NOTIFICATION, payload);
      expect(result).toEqual(payload);
    });

    it('should validate StartTransaction request', () => {
      const payload = {
        connectorId: 1,
        idTag: 'TAG123',
        meterStart: 0,
        timestamp: '2024-01-01T00:00:00Z',
      };

      const result = OCPPValidator.validateRequest(Action.START_TRANSACTION, payload);
      expect(result).toEqual(payload);
    });

    it('should throw error for invalid BootNotification request', () => {
      const payload = {
        chargePointVendor: 'A'.repeat(30), // Too long
        chargePointModel: 'Model',
      };

      expect(() =>
        OCPPValidator.validateRequest(Action.BOOT_NOTIFICATION, payload)
      ).toThrow();
    });

    it('should throw error for unknown action', () => {
      const payload = {};

      expect(() => OCPPValidator.validateRequest('UnknownAction', payload)).toThrow();
    });
  });

  describe('message type guards', () => {
    it('should identify CALL message', () => {
      const message: [number, string, string, Record<string, unknown>] = [
        MessageType.CALL,
        '123',
        'Action',
        {},
      ];

      expect(OCPPValidator.isCallMessage(message)).toBe(true);
      expect(OCPPValidator.isCallResultMessage(message)).toBe(false);
      expect(OCPPValidator.isCallErrorMessage(message)).toBe(false);
    });

    it('should identify CALLRESULT message', () => {
      const message: [number, string, Record<string, unknown>] = [
        MessageType.CALLRESULT,
        '123',
        {},
      ];

      expect(OCPPValidator.isCallMessage(message)).toBe(false);
      expect(OCPPValidator.isCallResultMessage(message)).toBe(true);
      expect(OCPPValidator.isCallErrorMessage(message)).toBe(false);
    });

    it('should identify CALLERROR message', () => {
      const message: [number, string, string, string, Record<string, unknown>] = [
        MessageType.CALLERROR,
        '123',
        'Error',
        'Description',
        {},
      ];

      expect(OCPPValidator.isCallMessage(message)).toBe(false);
      expect(OCPPValidator.isCallResultMessage(message)).toBe(false);
      expect(OCPPValidator.isCallErrorMessage(message)).toBe(true);
    });
  });
});

