import WebSocket from 'ws';
import { logger } from '../utils/logger';
import { config } from '../config';

export interface ChargePointConnection {
  chargePointId: string;
  ws: WebSocket;
  isAlive: boolean;
  connectedAt: Date;
  lastMessageAt: Date;
  messageQueue: unknown[];
}

export class ConnectionManager {
  private connections: Map<string, ChargePointConnection> = new Map();
  private heartbeatInterval?: NodeJS.Timeout;

  constructor() {
    this.startHeartbeatMonitoring();
  }

  addConnection(chargePointId: string, ws: WebSocket): void {
    const connection: ChargePointConnection = {
      chargePointId,
      ws,
      isAlive: true,
      connectedAt: new Date(),
      lastMessageAt: new Date(),
      messageQueue: [],
    };

    this.connections.set(chargePointId, connection);
    
    logger.info(
      { chargePointId, totalConnections: this.connections.size },
      'Charge point connected'
    );

    // Set up ping/pong for this connection
    ws.on('pong', () => {
      const conn = this.connections.get(chargePointId);
      if (conn) {
        conn.isAlive = true;
      }
    });
  }

  removeConnection(chargePointId: string): void {
    const connection = this.connections.get(chargePointId);
    
    if (connection) {
      // Process any queued messages before closing
      if (connection.messageQueue.length > 0) {
        logger.warn(
          { chargePointId, queuedMessages: connection.messageQueue.length },
          'Removing connection with queued messages'
        );
      }

      this.connections.delete(chargePointId);
      
      logger.info(
        { chargePointId, totalConnections: this.connections.size },
        'Charge point disconnected'
      );
    }
  }

  getConnection(chargePointId: string): ChargePointConnection | undefined {
    return this.connections.get(chargePointId);
  }

  isConnected(chargePointId: string): boolean {
    const connection = this.connections.get(chargePointId);
    return connection !== undefined && connection.ws.readyState === WebSocket.OPEN;
  }

  updateLastMessage(chargePointId: string): void {
    const connection = this.connections.get(chargePointId);
    if (connection) {
      connection.lastMessageAt = new Date();
    }
  }

  queueMessage(chargePointId: string, message: unknown): void {
    const connection = this.connections.get(chargePointId);
    if (connection) {
      connection.messageQueue.push(message);
      logger.debug(
        { chargePointId, queueSize: connection.messageQueue.length },
        'Message queued'
      );
    }
  }

  sendMessage(chargePointId: string, message: unknown): boolean {
    const connection = this.connections.get(chargePointId);
    
    if (!connection || connection.ws.readyState !== WebSocket.OPEN) {
      logger.warn({ chargePointId }, 'Cannot send message: connection not available');
      this.queueMessage(chargePointId, message);
      return false;
    }

    try {
      const messageStr = JSON.stringify(message);
      connection.ws.send(messageStr);
      connection.lastMessageAt = new Date();
      
      logger.debug({ chargePointId, message }, 'Message sent');
      return true;
    } catch (error) {
      logger.error({ error, chargePointId }, 'Error sending message');
      this.queueMessage(chargePointId, message);
      return false;
    }
  }

  processQueue(chargePointId: string): void {
    const connection = this.connections.get(chargePointId);
    
    if (!connection || connection.messageQueue.length === 0) {
      return;
    }

    logger.info(
      { chargePointId, queueSize: connection.messageQueue.length },
      'Processing message queue'
    );

    const queue = [...connection.messageQueue];
    connection.messageQueue = [];

    for (const message of queue) {
      if (!this.sendMessage(chargePointId, message)) {
        // If send fails, message will be requeued
        break;
      }
    }
  }

  getAllConnections(): ChargePointConnection[] {
    return Array.from(this.connections.values());
  }

  getConnectionCount(): number {
    return this.connections.size;
  }

  private startHeartbeatMonitoring(): void {
    const interval = config.websocket.heartbeatInterval;
    
    this.heartbeatInterval = setInterval(() => {
      this.connections.forEach((connection, chargePointId) => {
        if (!connection.isAlive) {
          logger.warn({ chargePointId }, 'Connection timeout, terminating');
          connection.ws.terminate();
          this.removeConnection(chargePointId);
          return;
        }

        connection.isAlive = false;
        connection.ws.ping();
      });
    }, interval);

    logger.info({ interval }, 'Heartbeat monitoring started');
  }

  stopHeartbeatMonitoring(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = undefined;
      logger.info('Heartbeat monitoring stopped');
    }
  }

  async shutdown(): Promise<void> {
    logger.info('Shutting down connection manager');
    
    this.stopHeartbeatMonitoring();

    // Close all connections gracefully
    const closePromises: Promise<void>[] = [];
    
    this.connections.forEach((connection, chargePointId) => {
      // Process any remaining queued messages
      this.processQueue(chargePointId);

      // Close connection
      closePromises.push(
        new Promise((resolve) => {
          connection.ws.once('close', () => resolve());
          connection.ws.close(1000, 'Server shutting down');
          
          // Force close after timeout
          setTimeout(() => {
            if (connection.ws.readyState !== WebSocket.CLOSED) {
              connection.ws.terminate();
            }
            resolve();
          }, 5000);
        })
      );
    });

    await Promise.all(closePromises);
    this.connections.clear();
    
    logger.info('All connections closed');
  }
}

