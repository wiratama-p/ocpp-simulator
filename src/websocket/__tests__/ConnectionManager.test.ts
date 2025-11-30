import WebSocket from 'ws';
import { ConnectionManager } from '../ConnectionManager';

// Mock WebSocket
jest.mock('ws');

describe('ConnectionManager', () => {
  let connectionManager: ConnectionManager;
  let mockWebSocket: jest.Mocked<WebSocket>;

  beforeEach(() => {
    connectionManager = new ConnectionManager();
    mockWebSocket = {
      on: jest.fn(),
      send: jest.fn(),
      close: jest.fn(),
      terminate: jest.fn(),
      ping: jest.fn(),
      readyState: WebSocket.OPEN,
    } as any;
  });

  afterEach(() => {
    connectionManager.stopHeartbeatMonitoring();
  });

  describe('addConnection', () => {
    it('should add a new connection', () => {
      connectionManager.addConnection('CP001', mockWebSocket);

      expect(connectionManager.isConnected('CP001')).toBe(true);
      expect(connectionManager.getConnectionCount()).toBe(1);
    });

    it('should set up pong listener', () => {
      connectionManager.addConnection('CP001', mockWebSocket);

      expect(mockWebSocket.on).toHaveBeenCalledWith('pong', expect.any(Function));
    });
  });

  describe('removeConnection', () => {
    it('should remove an existing connection', () => {
      connectionManager.addConnection('CP001', mockWebSocket);
      connectionManager.removeConnection('CP001');

      expect(connectionManager.isConnected('CP001')).toBe(false);
      expect(connectionManager.getConnectionCount()).toBe(0);
    });

    it('should handle removing non-existent connection', () => {
      expect(() => connectionManager.removeConnection('UNKNOWN')).not.toThrow();
    });
  });

  describe('sendMessage', () => {
    it('should send message to connected client', () => {
      connectionManager.addConnection('CP001', mockWebSocket);

      const message = { test: 'data' };
      const result = connectionManager.sendMessage('CP001', message);

      expect(result).toBe(true);
      expect(mockWebSocket.send).toHaveBeenCalledWith(JSON.stringify(message));
    });

    it('should queue message if connection is not open', () => {
      const closedWebSocket = {
        on: jest.fn(),
        send: jest.fn(),
        close: jest.fn(),
        terminate: jest.fn(),
        ping: jest.fn(),
        readyState: WebSocket.CLOSED,
      } as any;
      
      connectionManager.addConnection('CP001', closedWebSocket);

      const message = { test: 'data' };
      const result = connectionManager.sendMessage('CP001', message);

      expect(result).toBe(false);
      expect(closedWebSocket.send).not.toHaveBeenCalled();

      const connection = connectionManager.getConnection('CP001');
      expect(connection?.messageQueue).toContainEqual(message);
    });
  });

  describe('queueMessage', () => {
    it('should add message to queue', () => {
      connectionManager.addConnection('CP001', mockWebSocket);

      const message = { test: 'data' };
      connectionManager.queueMessage('CP001', message);

      const connection = connectionManager.getConnection('CP001');
      expect(connection?.messageQueue).toContainEqual(message);
    });
  });

  describe('getConnectionCount', () => {
    it('should return correct number of connections', () => {
      expect(connectionManager.getConnectionCount()).toBe(0);

      connectionManager.addConnection('CP001', mockWebSocket);
      expect(connectionManager.getConnectionCount()).toBe(1);

      const mockWebSocket2 = { ...mockWebSocket } as any;
      connectionManager.addConnection('CP002', mockWebSocket2);
      expect(connectionManager.getConnectionCount()).toBe(2);
    });
  });
});

