process.env.NODE_ENV = process.env.NODE_ENV ?? 'test';
process.env.PORT = process.env.PORT ?? '3000';
process.env.API_PREFIX = process.env.API_PREFIX ?? '/api/v1';
process.env.CORS_ORIGIN = process.env.CORS_ORIGIN ?? 'http://localhost:3001';
process.env.DB_HOST = process.env.DB_HOST ?? 'localhost';
process.env.DB_PORT = process.env.DB_PORT ?? '5432';
process.env.DB_NAME = process.env.DB_NAME ?? 'videoeval';
process.env.DB_USER = process.env.DB_USER ?? 'admin';
process.env.DB_PASSWORD = process.env.DB_PASSWORD ?? 'admin';
process.env.JWT_ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET ?? '12345678901234567890123456789012';
process.env.JWT_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET ?? 'abcdefghijklmnopqrstuvwxyz123456';
process.env.REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';
