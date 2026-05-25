import { createApp } from './app';
import { logger } from './config/logger';
import { connectRedis, disconnectRedis } from './config/redis.config';
import { pool } from './db/pool';

async function bootstrap() {
  try {
    await pool.query('SELECT 1');
    logger.info('PostgreSQL connected');

    await connectRedis();

    const app = createApp();
    const port = Number(process.env.PORT ?? 3000);

    const server = app.listen(port, () => {
      logger.info({ port }, 'VideoEval API listening');
    });

    const shutdown = async (signal: string) => {
      logger.info({ signal }, 'Shutting down');
      server.close(async () => {
        await disconnectRedis();
        await pool.end();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => {
      void shutdown('SIGINT');
    });

    process.on('SIGTERM', () => {
      void shutdown('SIGTERM');
    });
  } catch (error) {
    logger.error({ err: error }, 'Failed to bootstrap server');
    process.exit(1);
  }
}

void bootstrap();
