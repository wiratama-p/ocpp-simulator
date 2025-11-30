import http from 'http';
import { config } from './config';
import { logger } from './utils/logger';
import { database } from './database';
import { OCPPServer } from './websocket/OCPPServer';

let server: http.Server;
let ocppServer: OCPPServer;

async function start(): Promise<void> {
  try {
    logger.info('Starting OCPP Simulator Server...');

    // Connect to database
    logger.info('Connecting to database...');
    await database.connect();
    logger.info('Database connected');

    // Create HTTP server
    server = http.createServer((req, res) => {
      if (req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ 
          status: 'ok', 
          timestamp: new Date().toISOString(),
          connections: ocppServer?.getConnectionManager().getConnectionCount() || 0,
        }));
      } else if (req.url === '/') {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('OCPP 1.6j WebSocket Server\nConnect at: ws://localhost:' + config.port + '/ocpp/{chargePointId}');
      } else {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not Found');
      }
    });

    // Start OCPP WebSocket server
    ocppServer = new OCPPServer();
    ocppServer.start(server);

    // Start HTTP server
    server.listen(config.port, config.host, () => {
      logger.info(
        { host: config.host, port: config.port },
        'Server is running'
      );
      logger.info(
        `WebSocket endpoint: ws://${config.host}:${config.port}/ocpp/{chargePointId}`
      );
      logger.info(
        `Health check: http://${config.host}:${config.port}/health`
      );
    });

    // Handle graceful shutdown
    setupGracefulShutdown();
  } catch (error) {
    logger.error({ error }, 'Failed to start server');
    process.exit(1);
  }
}

function setupGracefulShutdown(): void {
  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Received shutdown signal');

    try {
      // Close OCPP server
      if (ocppServer) {
        logger.info('Closing OCPP server...');
        await ocppServer.shutdown();
      }

      // Close HTTP server
      if (server) {
        logger.info('Closing HTTP server...');
        await new Promise<void>((resolve, reject) => {
          server.close((error) => {
            if (error) {
              reject(error);
            } else {
              resolve();
            }
          });
        });
      }

      // Disconnect from database
      logger.info('Disconnecting from database...');
      await database.disconnect();

      logger.info('Graceful shutdown complete');
      process.exit(0);
    } catch (error) {
      logger.error({ error }, 'Error during shutdown');
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  // Handle uncaught errors
  process.on('uncaughtException', (error) => {
    logger.error({ error }, 'Uncaught exception');
    shutdown('uncaughtException');
  });

  process.on('unhandledRejection', (reason) => {
    logger.error({ reason }, 'Unhandled rejection');
    shutdown('unhandledRejection');
  });
}

// Start the server
start();

