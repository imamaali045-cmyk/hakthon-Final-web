import http from 'http';
import path from 'path';
import fs from 'fs';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { pathToFileURL } from 'url';

import { connectDB, getDbStatus } from './config/db.js';
import { getUploadDir } from './config/cloudinary.js';
import { seedDatabaseIfEmpty } from './config/seed.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';

import authRoutes from './routes/authRoutes.js';
import serviceRoutes from './routes/serviceRoutes.js';
import providerRoutes from './routes/providerRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import walletRoutes from './routes/walletRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

dotenv.config();

export function createSahulatBackend() {
  const app = express();
  const httpServer = http.createServer(app);

  const allowedOrigin = (origin, callback) => {
    if (!origin) return callback(null, true);
    const appUrl = process.env.APP_URL?.trim();
    if (
       origin.startsWith('http://localhost:') ||
      origin.startsWith('http://127.0.0.1:') ||
      (appUrl && origin === appUrl) ||
      origin.endsWith('.run.app') ||
      origin.endsWith('.vercel.app')
    ) {
      return callback(null, true);
    }
    return callback(null, false);
  };

  app.use(
    cors({
      origin: allowedOrigin,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Confined upload file serving when local fallback storage is active
  app.get('/api/uploads/:filename', (req, res, next) => {
    try {
      const uploadDir = getUploadDir();
      const safeName = path.basename(req.params.filename || '');
      const resolvedPath = path.resolve(uploadDir, safeName);
      if (!resolvedPath.startsWith(uploadDir + path.sep) || !fs.existsSync(resolvedPath)) {
        return res.status(404).json({ message: 'Document file not found.' });
      }
      return res.sendFile(resolvedPath);
    } catch (error) {
      next(error);
    }
  });

  let initPromise = null;
  const ensureDbReady = async (req, _res, next) => {
    if (req.path === '/health') return next();
    try {
      if (!initPromise) {
        initPromise = initializeDatabaseAndSeed();
      }
      await initPromise;
      next();
    } catch (err) {
      initPromise = null;
      next(err);
    }
  };

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'sahulat-api', database: getDbStatus() });
  });

  app.use('/api', ensureDbReady);
  app.use('/api/auth', authRoutes);
  app.use('/api/services', serviceRoutes);
  app.use('/api/providers', providerRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/wallet', walletRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin', adminRoutes);

  return { app, httpServer };
}

export function attachBackendErrorHandlers(app) {
  app.use(notFoundHandler);
  app.use(errorHandler);
}

let sharedSeedPromise = null;
export async function initializeDatabaseAndSeed() {
  if (!sharedSeedPromise) {
    sharedSeedPromise = (async () => {
      await connectDB();
      await seedDatabaseIfEmpty();
    })().catch((err) => {
      sharedSeedPromise = null;
      throw err;
    });
  }
  return sharedSeedPromise;
}

const isExecutedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isExecutedDirectly) {
  const PORT = Number(process.env.PORT) || 5000;
  const { app, httpServer } = createSahulatBackend();
  attachBackendErrorHandlers(app);

  initializeDatabaseAndSeed()
    .then(() => {
      httpServer.listen(PORT, '0.0.0.0', () => {
        console.log(`[Sahulat API] Backend listening on port ${PORT}`);
      });
    })
    .catch((err) => {
      console.error('[Sahulat API] Startup error:', err);
      process.exit(1);
    });
}
