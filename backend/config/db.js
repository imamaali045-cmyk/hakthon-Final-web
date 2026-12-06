import fs from 'fs';
import os from 'os';
import path from 'path';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let memoryServer = null;
let isConnected = false;
let connectPromise = null;
let dbStatus = {
  dbMode: 'connecting',
  dbName: 'sahulat',
  fallbackReason: null,
};

export function getDbStatus() {
  return {
    ...dbStatus,
    readyState: mongoose.connection.readyState,
  };
}

function sanitizeDbError(err) {
  const msg = String(err?.message || 'connection failed');
  return msg.replace(/mongodb(\+srv)?:\/\/[^\s]+/gi, '[redacted-uri]');
}

function hasExplicitDbName(uri) {
  try {
    const afterHost = uri.replace(/^mongodb(\+srv)?:\/\/[^/]+/, '');
    const pathPart = afterHost.split('?')[0].replace(/^\/+/, '').trim();
    return pathPart.length > 0;
  } catch {
    return false;
  }
}

async function startEmbeddedMongo(fallbackReason = null) {
  if (!memoryServer) {
    const cacheDir = path.resolve(
      process.cwd(),
      'node_modules/.cache/mongodb-memory-server'
    );
    const persistentDir = path.join(os.tmpdir(), 'sahulat-mongo-data');
    try {
      fs.mkdirSync(persistentDir, { recursive: true });
      memoryServer = await MongoMemoryServer.create({
        instance: {
          dbName: 'sahulat',
          dbPath: persistentDir,
          storageEngine: 'wiredTiger',
        },
        binary: {
          downloadDir: cacheDir,
        },
      });
    } catch {
      memoryServer = await MongoMemoryServer.create({
        instance: {
          dbName: 'sahulat',
        },
        binary: {
          downloadDir: cacheDir,
        },
      });
    }
  }
  const uri = memoryServer.getUri('sahulat');
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  isConnected = true;
  dbStatus = {
    dbMode: 'embedded',
    dbName: mongoose.connection.name || 'sahulat',
    fallbackReason,
  };
  console.log('[Sahulat DB] Connected to embedded MongoDB instance');
  return mongoose.connection;
}

export async function connectDB() {
  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (connectPromise) {
    return connectPromise;
  }

  connectPromise = (async () => {
    const rawUri = process.env.MONGODB_URI?.trim() || '';
    const configuredUri = rawUri.replace(/^["']|["']$/g, '').trim();
    const isRealUri =
      Boolean(configuredUri) &&
      configuredUri !== 'MY_MONGODB_URI' &&
      (configuredUri.startsWith('mongodb://') ||
        configuredUri.startsWith('mongodb+srv://'));

    if (isRealUri) {
      const isLocalTarget =
        configuredUri.includes('127.0.0.1') ||
        configuredUri.includes('localhost');
      try {
        console.log('[Sahulat DB] Connecting to configured MONGODB_URI');
        mongoose.set('strictQuery', true);
        const connectOptions = {
          serverSelectionTimeoutMS: isLocalTarget ? 2000 : 10000,
        };
        if (!hasExplicitDbName(configuredUri)) {
          connectOptions.dbName = 'sahulat';
        }
        await mongoose.connect(configuredUri, connectOptions);
        isConnected = true;
        dbStatus = {
          dbMode: 'configured',
          dbName: mongoose.connection.name || 'sahulat',
          fallbackReason: null,
        };
        return mongoose.connection;
      } catch (err) {
        const reason = sanitizeDbError(err);
        console.warn(
          `[Sahulat DB] Could not reach MONGODB_URI (${reason}). Falling back to embedded MongoDB.`
        );
        if (mongoose.connection.readyState !== 0) {
          await mongoose.disconnect().catch(() => {});
        }
        return startEmbeddedMongo(reason);
      }
    }

    return startEmbeddedMongo(
      configuredUri ? 'invalid MONGODB_URI format' : 'MONGODB_URI not configured'
    );
  })();

  try {
    return await connectPromise;
  } finally {
    connectPromise = null;
  }
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  isConnected = false;
}
