import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  attachBackendErrorHandlers,
  createSahulatBackend,
  initializeDatabaseAndSeed,
} from './backend/index.js';
import { disconnectDB } from './backend/config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const PORT = 3000;
  const { app, httpServer } = createSahulatBackend();

  // Warm up MongoDB and seed data in background while HTTP server binds port 3000
  initializeDatabaseAndSeed().catch((err) => {
    console.error('[Sahulat DB] Background initialization warning:', err);
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        return next();
      }
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        return res.sendFile(indexFile);
      }
      return res.status(404).send('Build output not found.');
    });
  }

  attachBackendErrorHandlers(app);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[Sahulat] Full-stack server running on http://0.0.0.0:${PORT}`);
  });

  const shutdown = async () => {
    httpServer.close();
    await disconnectDB().catch(() => {});
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((error) => {
  console.error('[Sahulat] Failed to start server:', error);
  process.exit(1);
});
