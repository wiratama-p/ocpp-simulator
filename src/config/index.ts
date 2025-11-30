import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const configSchema = z.object({
  port: z.number().default(8080),
  host: z.string().default('0.0.0.0'),
  nodeEnv: z.enum(['development', 'production', 'test']).default('development'),
  database: z.object({
    host: z.string().default('localhost'),
    port: z.number().default(5432),
    name: z.string(),
    user: z.string(),
    password: z.string(),
    poolMin: z.number().default(2),
    poolMax: z.number().default(10),
  }),
  logging: z.object({
    level: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  }),
  websocket: z.object({
    heartbeatInterval: z.number().default(60000),
    connectionTimeout: z.number().default(300000),
  }),
});

export type Config = z.infer<typeof configSchema>;

function loadConfig(): Config {
  const rawConfig = {
    port: parseInt(process.env.PORT || '8080', 10),
    host: process.env.HOST || '0.0.0.0',
    nodeEnv: process.env.NODE_ENV || 'development',
    database: {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      name: process.env.DB_NAME || 'ocpp_db',
      user: process.env.DB_USER || 'ocpp_user',
      password: process.env.DB_PASSWORD || 'ocpp_password',
      poolMin: parseInt(process.env.DB_POOL_MIN || '2', 10),
      poolMax: parseInt(process.env.DB_POOL_MAX || '10', 10),
    },
    logging: {
      level: process.env.LOG_LEVEL || 'info',
    },
    websocket: {
      heartbeatInterval: parseInt(process.env.WS_HEARTBEAT_INTERVAL || '60000', 10),
      connectionTimeout: parseInt(process.env.WS_CONNECTION_TIMEOUT || '300000', 10),
    },
  };

  return configSchema.parse(rawConfig);
}

export const config = loadConfig();

