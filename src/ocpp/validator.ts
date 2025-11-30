import { z } from 'zod';
import {
  Action,
  BootNotificationRequestSchema,
  HeartbeatRequestSchema,
  StatusNotificationRequestSchema,
  StartTransactionRequestSchema,
  StopTransactionRequestSchema,
  MeterValuesRequestSchema,
  AuthorizeRequestSchema,
  OCPPMessageSchema,
  OCPPMessage,
  MessageType,
} from './types';
import { logger } from '../utils/logger';

export class OCPPValidator {
  static validateMessage(data: unknown): OCPPMessage {
    try {
      return OCPPMessageSchema.parse(data);
    } catch (error) {
      if (error instanceof z.ZodError) {
        logger.error({ error: error.errors }, 'Invalid OCPP message format');
        throw new Error(`Invalid OCPP message format: ${JSON.stringify(error.errors)}`);
      }
      throw error;
    }
  }

  static validateRequest(action: string, payload: unknown): unknown {
    try {
      switch (action) {
        case Action.BOOT_NOTIFICATION:
          return BootNotificationRequestSchema.parse(payload);
        case Action.HEARTBEAT:
          return HeartbeatRequestSchema.parse(payload);
        case Action.STATUS_NOTIFICATION:
          return StatusNotificationRequestSchema.parse(payload);
        case Action.START_TRANSACTION:
          return StartTransactionRequestSchema.parse(payload);
        case Action.STOP_TRANSACTION:
          return StopTransactionRequestSchema.parse(payload);
        case Action.METER_VALUES:
          return MeterValuesRequestSchema.parse(payload);
        case Action.AUTHORIZE:
          return AuthorizeRequestSchema.parse(payload);
        default:
          throw new Error(`Unknown action: ${action}`);
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        logger.error({ error: error.errors, action }, 'Invalid request payload');
        throw new Error(`Invalid ${action} request: ${JSON.stringify(error.errors)}`);
      }
      throw error;
    }
  }

  static isCallMessage(message: OCPPMessage): message is [MessageType.CALL, string, string, Record<string, unknown>] {
    return message[0] === MessageType.CALL;
  }

  static isCallResultMessage(message: OCPPMessage): message is [MessageType.CALLRESULT, string, Record<string, unknown>] {
    return message[0] === MessageType.CALLRESULT;
  }

  static isCallErrorMessage(message: OCPPMessage): message is [MessageType.CALLERROR, string, string, string, Record<string, unknown>] {
    return message[0] === MessageType.CALLERROR;
  }
}

