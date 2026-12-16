import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDatabase } from './db/database.js';
import { createAuthRouter } from './routes/auth.js';
import { createStatsRouter } from './routes/stats.js';
import { createCoursesRouter } from './routes/courses.js';
import { createRegistrationsRouter } from './routes/registrations.js';
import { createAdminRouter } from './routes/admin.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp(options = {}) {
  const defaultDbPath = path.resolve(__dirname, '../../data/university.db');
  const dbPath = options.dbPath || process.env.DB_PATH || defaultDbPath;
  const db = initDatabase(dbPath);

  const app = express();

  const allowedOrigin = process.env.CLIENT_ORIGIN || true;
  app.use(
    cors({
      origin: allowedOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', database: 'sqlite', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/stats', createStatsRouter(db));
  app.use('/api/courses', createCoursesRouter(db));
  app.use('/api/registrations', createRegistrationsRouter(db));
  app.use('/api/admin', createAdminRouter(db));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return { app, db };
}
