import { readFileSync } from 'fs';
import { join } from 'path';
import { database } from './index';
import { logger } from '../utils/logger';

async function migrate(): Promise<void> {
  try {
    logger.info('Starting database migration...');
    
    await database.connect();

    // Read and execute schema
    const schemaPath = join(__dirname, 'schema.sql');
    const schema = readFileSync(schemaPath, 'utf-8');
    
    logger.info('Executing schema...');
    await database.query(schema);
    logger.info('Schema executed successfully');

    // Read and execute seed data
    const seedPath = join(__dirname, 'seed.sql');
    const seed = readFileSync(seedPath, 'utf-8');
    
    logger.info('Executing seed data...');
    await database.query(seed);
    logger.info('Seed data executed successfully');

    logger.info('Migration complete!');
    
    await database.disconnect();
    process.exit(0);
  } catch (error) {
    logger.error({ error }, 'Migration failed');
    await database.disconnect();
    process.exit(1);
  }
}

migrate();

