import WebSocket, { WebSocketServer } from 'ws';
import { Server } from 'http';
import { logger, createChildLogger } from '../utils/logger';
import { ConnectionManager } from './ConnectionManager';
import { MessageHandler } from '../handlers/MessageHandler';
import { OCPPValidator } from '../ocpp/validator';
import {
  MessageType,
  Action,
  OCPPMessage,
  OCPPErrorCode,
  BootNotificationRequest,
  HeartbeatRequest,
  StatusNotificationRequest,
  StartTransactionRequest,
  StopTransactionRequest,
  MeterValuesRequest,
  AuthorizeRequest,
} from '../ocpp/types';
import { ChargingStationRepository } from '../repositories/ChargingStationRepository';

export class OCPPServer {
  private wss?: WebSocketServer;
  private connectionManager: ConnectionManager;
  private messageHandler: MessageHandler;
  private chargingStationRepo: ChargingStationRepository;
  private pendingCalls: Map<string, { chargePointId: string; action: string; sentAt: Date }> = new Map();

  constructor() {
    this.connectionManager = new ConnectionManager();
    this.messageHandler = new MessageHandler();
    this.chargingStationRepo = new ChargingStationRepository();
  }

  start(server: Server): void {
    this.wss = new WebSocketServer({ 
      server,
      // Don't set a fixed path - we'll handle path validation in handleConnection
    });

    this.wss.on('connection', this.handleConnection.bind(this));
    this.wss.on('error', (error) => {
      logger.error({ error }, 'WebSocket server error');
    });

    logger.info({ path: '/ocpp/{chargePointId}' }, 'OCPP WebSocket server started');
  }

  private handleConnection(ws: WebSocket, req: Request): void {
    // Extract charge point ID from URL path
    // Expected format: /ocpp/{chargePointId}
    const url = req.url || '';
    
    // Check if the path starts with /ocpp/
    if (!url.startsWith('/ocpp/')) {
      logger.warn({ url }, 'Connection rejected: invalid path (expected /ocpp/{chargePointId})');
      ws.close(1008, 'Invalid path. Expected format: /ocpp/{chargePointId}');
      return;
    }
    
    const pathParts = url.split('/').filter(p => p);
    const chargePointId = pathParts.length > 1 ? pathParts[1] : null;

    if (!chargePointId) {
      logger.warn({ url }, 'Connection rejected: missing charge point ID');
      ws.close(1008, 'Missing charge point ID in URL. Expected format: /ocpp/{chargePointId}');
      return;
    }

    const connectionLogger = createChildLogger({ chargePointId });
    connectionLogger.info('New WebSocket connection');

    // Add connection to manager
    this.connectionManager.addConnection(chargePointId, ws);

    // Process any queued messages
    this.connectionManager.processQueue(chargePointId);

    // Set up event handlers
    ws.on('message', async (data: WebSocket.Data) => {
      await this.handleMessage(chargePointId, data, connectionLogger);
    });

    ws.on('close', async (code: number, reason: Buffer) => {
      connectionLogger.info({ code, reason: reason.toString() }, 'Connection closed');
      this.connectionManager.removeConnection(chargePointId);
      
      // Update station status
      try {
        await this.chargingStationRepo.updateOnlineStatus(chargePointId, false);
      } catch (error) {
        connectionLogger.error({ error }, 'Error updating offline status');
      }
    });

    ws.on('error', (error) => {
      connectionLogger.error({ error }, 'WebSocket error');
    });
  }

  private async handleMessage(
    chargePointId: string,
    data: WebSocket.Data,
    log: ReturnType<typeof createChildLogger>
  ): Promise<void> {
    try {
      const messageStr = data.toString();
      log.debug({ message: messageStr }, 'Received message');

      // Update connection activity
      this.connectionManager.updateLastMessage(chargePointId);

      // Parse and validate message
      const message = JSON.parse(messageStr);
      const validatedMessage = OCPPValidator.validateMessage(message);

      // Handle different message types
      if (OCPPValidator.isCallMessage(validatedMessage)) {
        await this.handleCall(chargePointId, validatedMessage, log);
      } else if (OCPPValidator.isCallResultMessage(validatedMessage)) {
        await this.handleCallResult(chargePointId, validatedMessage, log);
      } else if (OCPPValidator.isCallErrorMessage(validatedMessage)) {
        await this.handleCallError(chargePointId, validatedMessage, log);
      }
    } catch (error) {
      log.error({ error }, 'Error handling message');
      
      // Send error response if possible
      try {
        const message = JSON.parse(data.toString());
        if (Array.isArray(message) && message.length >= 2) {
          const messageId = message[1];
          this.sendCallError(
            chargePointId,
            messageId,
            OCPPErrorCode.INTERNAL_ERROR,
            'Internal server error',
            {}
          );
        }
      } catch (sendError) {
        log.error({ error: sendError }, 'Error sending error response');
      }
    }
  }

  private async handleCall(
    chargePointId: string,
    message: [MessageType.CALL, string, string, Record<string, unknown>],
    log: ReturnType<typeof createChildLogger>
  ): Promise<void> {
    const [, messageId, action, payload] = message;
    
    log.info({ messageId, action }, 'Handling CALL');

    try {
      // Validate request payload
      const validatedPayload = OCPPValidator.validateRequest(action, payload);

      // Handle the action
      let response: unknown;
      
      switch (action) {
        case Action.BOOT_NOTIFICATION:
          response = await this.messageHandler.handleBootNotification(
            chargePointId,
            validatedPayload as BootNotificationRequest
          );
          break;
          
        case Action.HEARTBEAT:
          response = await this.messageHandler.handleHeartbeat(
            chargePointId,
            validatedPayload as HeartbeatRequest
          );
          break;
          
        case Action.STATUS_NOTIFICATION:
          response = await this.messageHandler.handleStatusNotification(
            chargePointId,
            validatedPayload as StatusNotificationRequest
          );
          break;
          
        case Action.START_TRANSACTION:
          response = await this.messageHandler.handleStartTransaction(
            chargePointId,
            validatedPayload as StartTransactionRequest
          );
          break;
          
        case Action.STOP_TRANSACTION:
          response = await this.messageHandler.handleStopTransaction(
            chargePointId,
            validatedPayload as StopTransactionRequest
          );
          break;
          
        case Action.METER_VALUES:
          response = await this.messageHandler.handleMeterValues(
            chargePointId,
            validatedPayload as MeterValuesRequest
          );
          break;
          
        case Action.AUTHORIZE:
          response = await this.messageHandler.handleAuthorize(
            chargePointId,
            validatedPayload as AuthorizeRequest
          );
          break;
          
        default:
          throw new Error(`Unsupported action: ${action}`);
      }

      // Send response
      this.sendCallResult(chargePointId, messageId, response);
    } catch (error) {
      log.error({ error, action, messageId }, 'Error handling CALL');
      
      const errorCode = error instanceof Error && error.message.includes('not found')
        ? OCPPErrorCode.GENERIC_ERROR
        : OCPPErrorCode.INTERNAL_ERROR;
      
      this.sendCallError(
        chargePointId,
        messageId,
        errorCode,
        error instanceof Error ? error.message : 'Unknown error',
        {}
      );
    }
  }

  private async handleCallResult(
    _chargePointId: string,
    message: [MessageType.CALLRESULT, string, Record<string, unknown>],
    log: ReturnType<typeof createChildLogger>
  ): Promise<void> {
    const [, messageId, payload] = message;
    
    log.info({ messageId, payload }, 'Received CALLRESULT');
    
    // Remove from pending calls
    this.pendingCalls.delete(messageId);
  }

  private async handleCallError(
    _chargePointId: string,
    message: [MessageType.CALLERROR, string, string, string, Record<string, unknown>],
    log: ReturnType<typeof createChildLogger>
  ): Promise<void> {
    const [, messageId, errorCode, errorDescription, errorDetails] = message;
    
    log.error(
      { messageId, errorCode, errorDescription, errorDetails },
      'Received CALLERROR'
    );
    
    // Remove from pending calls
    this.pendingCalls.delete(messageId);
  }

  private sendCallResult(
    chargePointId: string,
    messageId: string,
    payload: unknown
  ): void {
    const message: OCPPMessage = [MessageType.CALLRESULT, messageId, payload as Record<string, unknown>];
    this.connectionManager.sendMessage(chargePointId, message);
  }

  private sendCallError(
    chargePointId: string,
    messageId: string,
    errorCode: OCPPErrorCode,
    errorDescription: string,
    errorDetails: Record<string, unknown>
  ): void {
    const message: OCPPMessage = [
      MessageType.CALLERROR,
      messageId,
      errorCode,
      errorDescription,
      errorDetails,
    ];
    this.connectionManager.sendMessage(chargePointId, message);
  }

  async shutdown(): Promise<void> {
    logger.info('Shutting down OCPP server');
    
    // Close all connections
    await this.connectionManager.shutdown();

    // Close WebSocket server
    if (this.wss) {
      await new Promise<void>((resolve, reject) => {
        this.wss!.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });
    }

    logger.info('OCPP server shut down');
  }

  getConnectionManager(): ConnectionManager {
    return this.connectionManager;
  }
}

